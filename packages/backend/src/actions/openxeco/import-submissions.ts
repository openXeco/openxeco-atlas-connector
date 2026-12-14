import type { ActionArgsWithDb, ActionResult } from '@/types.js'
import { oxeImportSubmissionsSchema, oxeStoredAnswerSchema } from '@/actions/openxeco/constants.js'
import type { OxeImportSubmissionResult, OxeImportSubmissionsResult } from '@/actions/openxeco/types.js'
import type { CreateOrUpdateEntity } from '@/actions/entities/types.js'
import { validateEntity, createEntityInTransaction } from '@/actions/entities/common.js'
import { transformOxeAnswers } from '@/actions/openxeco/utils/transformer.js'
import { validateEntityTaxonomies } from '@/actions/openxeco/internal/validate-entity-taxonomies.js'
import { createOxeLog } from '@/actions/openxeco/internal/create-log.js'
import { oxeSubmissions, taxonomies, type OxeSubmission, type Taxonomy } from '@/db/schema.js'
import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'

const checkSubmissionState = (
  submission: OxeSubmission | undefined,
): { eligible: true; submission: OxeSubmission } | { eligible: false; reason: string } => {
  if (!submission) {
    return { eligible: false, reason: 'Submission not found.' }
  }

  if (submission.importStatus !== 'pending') {
    return { eligible: false, reason: 'Submission has already been imported or rejected.' }
  }

  return { eligible: true, submission }
}

const prepareSubmissionEntity = (
  submission: OxeSubmission,
  localTaxonomies: Taxonomy[],
): { body: CreateOrUpdateEntity } | { skipped: string } => {
  const answers = z.array(oxeStoredAnswerSchema).safeParse(submission.answers)
  if (!answers.success || answers.data.some((answer) => answer.user_id !== submission.sourceUserId)) {
    return { skipped: 'Stored answers are invalid or belong to another source user.' }
  }

  try {
    const { entity, validationIssues } = transformOxeAnswers(answers.data, localTaxonomies)
    if (validationIssues.errors.length) {
      return { skipped: 'Submission has validation errors and requires review.' }
    }
    return { body: validateEntity({ ...entity, status: 'draft' }) }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { skipped: 'Submission has validation errors and requires review.' }
    }
    throw error
  }
}

export const oxeImportSubmissions = async ({
  userId,
  data,
  db,
  logger,
}: ActionArgsWithDb<unknown> & { userId: string }): Promise<ActionResult<OxeImportSubmissionsResult>> => {
  const actorId = z.string().uuid().safeParse(userId)

  if (!actorId.success) {
    return {
      success: false,
      code: 'validation',
      message: 'Please provide a valid processing user ID.',
      error: actorId.error,
    }
  }

  const selection = oxeImportSubmissionsSchema.safeParse(data)
  if (!selection.success) {
    return {
      success: false,
      code: 'validation',
      error: selection.error,
      additionalPayload: { issues: selection.error.issues },
    }
  }

  const { candidateIds } = selection.data
  if (!candidateIds.length) {
    return {
      success: true,
      data: { created: [], skipped: [], failed: [] },
    }
  }

  try {
    const [submissions, localTaxonomies] = await Promise.all([
      db.select().from(oxeSubmissions).where(inArray(oxeSubmissions.id, candidateIds)),
      db.select().from(taxonomies),
    ])

    const submissionsById = new Map(submissions.map((submission) => [submission.id, submission]))
    const prepared = new Set<string>()
    const result: OxeImportSubmissionsResult = { created: [], skipped: [], failed: [] }

    for (const submissionId of candidateIds) {
      const state = checkSubmissionState(submissionsById.get(submissionId))
      if (!state.eligible) {
        result.skipped.push({ submissionId, reason: state.reason })
        continue
      }

      const { submission } = state

      try {
        const preparation = prepareSubmissionEntity(submission, localTaxonomies)
        if ('skipped' in preparation) {
          result.skipped.push({ submissionId, reason: preparation.skipped })
          continue
        }

        prepared.add(submissionId)
      } catch (error) {
        logger.error(error)
        result.failed.push({ submissionId, reason: 'Failed to prepare submission for import.' })
      }
    }

    for (const submissionId of prepared) {
      try {
        const outcome = await db.transaction(
          async (tx): Promise<{ created: OxeImportSubmissionResult } | { skipped: string }> => {
            const [currentSubmission] = await tx
              .select()
              .from(oxeSubmissions)
              .where(eq(oxeSubmissions.id, submissionId))
              .for('update')

            const state = checkSubmissionState(currentSubmission)
            if (!state.eligible) {
              return { skipped: state.reason }
            }

            const { submission } = state
            const currentTaxonomies = await tx.select().from(taxonomies)
            const preparation = prepareSubmissionEntity(submission, currentTaxonomies)
            if ('skipped' in preparation) {
              return { skipped: preparation.skipped }
            }

            const { body } = preparation
            await validateEntityTaxonomies(body, tx)
            const entity = await createEntityInTransaction(body, tx)
            const processedAt = new Date()
            const [updated] = await tx
              .update(oxeSubmissions)
              .set({
                entityId: entity.id,
                importStatus: 'imported',
                processedBy: actorId.data,
                processedAt,
              })
              .where(and(eq(oxeSubmissions.id, submissionId), eq(oxeSubmissions.importStatus, 'pending')))
              .returning({ id: oxeSubmissions.id })

            if (!updated) {
              throw new Error('Submission status changed before import could be completed.')
            }

            await createOxeLog(
              {
                operation: 'import',
                level: 'success',
                message: 'openXeco submission imported successfully.',
                details: {
                  submissionId,
                  sourceUserId: submission.sourceUserId,
                  entityId: entity.id,
                  processedBy: actorId.data,
                  processedAt,
                  bulk: true,
                },
              },
              tx,
            )

            return { created: { submissionId, entityId: entity.id, importStatus: 'imported' } }
          },
        )

        if ('created' in outcome) {
          result.created.push(outcome.created)
        } else {
          result.skipped.push({ submissionId, reason: outcome.skipped })
        }
      } catch (error) {
        if (error instanceof z.ZodError) {
          result.skipped.push({ submissionId, reason: 'Submission has validation errors and requires review.' })
        } else {
          logger.error(error)
          result.failed.push({ submissionId, reason: 'Failed to import submission.' })
        }
      }
    }

    try {
      await createOxeLog(
        {
          operation: 'import-multiple',
          level: result.failed.length || result.skipped.length ? 'warn' : 'success',
          message: `Bulk import completed. Created: ${result.created.length}. Skipped: ${result.skipped.length}. Failed: ${result.failed.length}.`,
          details: {
            processedBy: actorId.data,
            processedAt: new Date(),
            candidateIds,
            selectedCount: candidateIds.length,
            createdCount: result.created.length,
            skippedCount: result.skipped.length,
            failedCount: result.failed.length,
            ...result,
          },
        },
        db,
      )
    } catch (error) {
      logger.error(error, 'Failed to record the bulk submission import summary.')
      return {
        success: true,
        data: result,
        message: 'Bulk import completed, but its summary audit event could not be saved.',
      }
    }

    return { success: true, data: result }
  } catch (error) {
    logger.error(error)
    return {
      success: false,
      code: 'unexpected',
      message: 'Failed to prepare submissions for bulk import.',
      error: error as Error,
    }
  }
}
