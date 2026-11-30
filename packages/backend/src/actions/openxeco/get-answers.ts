import type { ActionArgsWithDb, ActionResult } from '@/types.js'
import { oxeSubmissions, taxonomies } from '@/db/schema.js'
import { OXE_CONFIG } from '@/actions/openxeco/constants.js'
import { getAnswers } from '@/actions/openxeco/internal/get-answers.js'
import { getQuestions } from '@/actions/openxeco/internal/get-questions.js'
import { getUser } from '@/actions/openxeco/internal/get-user.js'
import { reconcileSubmissions } from '@/actions/openxeco/internal/reconcile-submissions.js'
import { prepareSubmission, type SubmissionOutcome } from '@/actions/openxeco/internal/prepare-submission.js'
import type { OxeGetAnswersResult } from '@/actions/openxeco/types.js'
import { z } from 'zod'

const questionSchema = z.array(
  z.object({
    id: z.number().int().positive(),
    reference: z.string().nullable(),
  }),
)

export const oxeGetAnswers = async ({
  id,
  db,
  logger,
}: ActionArgsWithDb): Promise<ActionResult<OxeGetAnswersResult>> => {
  if (!id) {
    return { success: false, code: 'validation', message: 'Please provide a user ID.' }
  }

  try {
    const [answersByUser, rawQuestions, existing, localTaxonomies] = await Promise.all([
      getAnswers(id, logger),
      getQuestions(id, logger),
      db
        .select({ sourceUserId: oxeSubmissions.sourceUserId, importStatus: oxeSubmissions.importStatus })
        .from(oxeSubmissions),
      db.select().from(taxonomies),
    ])
    const questions = questionSchema.parse(rawQuestions)
    const ids = new Set<number>()
    const refs = new Set<string>()
    for (const question of questions) {
      if (ids.has(question.id) || (question.reference && refs.has(question.reference))) {
        throw new Error('Duplicate openXeco question IDs or references make answer attribution ambiguous.')
      }
      ids.add(question.id)
      if (question.reference) {
        refs.add(question.reference)
      }
    }
    if (!refs.has(OXE_CONFIG.confirmationQuestionRef)) {
      return {
        success: false,
        code: 'validation',
        message: 'The configured confirmation question is missing from openXeco.',
      }
    }
    const references = new Map(questions.map((question) => [question.id, question.reference]))
    const processed = new Set(existing.filter((row) => row.importStatus !== 'pending').map((row) => row.sourceUserId))
    const outcomes = new Map<number, SubmissionOutcome>()
    const fetchedAt = new Date()
    let skippedProcessed = 0

    for (const [sourceUserId, rawAnswers] of answersByUser) {
      if (processed.has(sourceUserId)) {
        skippedProcessed++
        continue
      }
      try {
        outcomes.set(
          sourceUserId,
          await prepareSubmission({
            sourceUserId,
            rawAnswers,
            references,
            taxonomies: localTaxonomies,
            fetchedAt,
            fetchedBy: id,
            getUserEmail: async () => (await getUser(id, sourceUserId, logger)).email,
          }),
        )
      } catch (error) {
        logger.error(error)
        outcomes.set(sourceUserId, {
          kind: 'preserve',
          failed: true,
          reason: 'Unexpected submission preparation failure.',
        })
      }
    }

    const summary = await reconcileSubmissions({
      db,
      outcomes,
      sourceUserIds: new Set(answersByUser.keys()),
      skippedProcessed,
    })
    return { success: true, data: summary }
  } catch (error) {
    logger.error(error)
    return {
      success: false,
      code: 'external',
      message: `Failed to refresh submissions. Reason: ${(error as Error).message}`,
      error: error as Error,
    }
  }
}
