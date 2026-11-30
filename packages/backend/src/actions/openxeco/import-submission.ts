import type { ActionArgsWithDb, ActionResult } from '@/types.js'
import { entities, oxeSubmissions } from '@/db/schema.js'
import type { OxeImportSubmissionResult } from '@/actions/openxeco/types.js'
import { validateEntity, createEntityInTransaction } from '@/actions/entities/common.js'
import { validateEntityTaxonomies } from '@/actions/openxeco/internal/validate-entity-taxonomies.js'
import { createOxeLog } from '@/actions/openxeco/internal/create-log.js'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

export const oxeImportSubmission = async ({
  id,
  userId,
  data,
  db,
  logger,
}: ActionArgsWithDb<unknown> & { userId: string }): Promise<ActionResult<OxeImportSubmissionResult>> => {
  const submissionId = z.string().uuid().safeParse(id)

  if (!submissionId.success) {
    return {
      success: false,
      code: 'validation',
      message: 'Please provide a valid submission ID.',
      error: submissionId.error,
    }
  }

  const actorId = z.string().uuid().safeParse(userId)
  if (!actorId.success) {
    return {
      success: false,
      code: 'validation',
      message: 'Please provide a valid processing user ID.',
      error: actorId.error,
    }
  }

  try {
    return await db.transaction(async (tx): Promise<ActionResult<OxeImportSubmissionResult>> => {
      const [submission] = await tx
        .select()
        .from(oxeSubmissions)
        .where(eq(oxeSubmissions.id, submissionId.data))
        .for('update')

      if (!submission) {
        return {
          success: false,
          code: 'notFound',
          message: `Submission with id ${submissionId.data} not found.`,
        }
      }

      if (submission.importStatus === 'rejected') {
        return {
          success: false,
          code: 'conflict',
          message: 'Rejected submissions cannot be imported.',
        }
      }

      if (submission.importStatus === 'imported' && submission.entityId) {
        const [entity] = await tx.select({ id: entities.id }).from(entities).where(eq(entities.id, submission.entityId))

        if (entity) {
          return {
            success: true,
            data: {
              submissionId: submission.id,
              entityId: entity.id,
              importStatus: 'imported',
            },
          }
        }
      }

      const body = validateEntity({ ...z.object({}).passthrough().parse(data), status: 'draft' })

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
        .where(and(eq(oxeSubmissions.id, submission.id), eq(oxeSubmissions.importStatus, submission.importStatus)))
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
            submissionId: submission.id,
            sourceUserId: submission.sourceUserId,
            entityId: entity.id,
            processedBy: actorId.data,
            processedAt,
            recreated: submission.importStatus === 'imported',
          },
        },
        tx,
      )

      return {
        success: true,
        data: {
          submissionId: submission.id,
          entityId: entity.id,
          importStatus: 'imported',
        },
      }
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        code: 'validation',
        error,
        additionalPayload: { issues: error.issues },
      }
    }

    logger.error(error)
    return {
      success: false,
      code: 'unexpected',
      message: 'Failed to import submission.',
      error: error as Error,
    }
  }
}
