import type { ActionArgsWithDb, ActionResult } from '@/types.js'
import { taxonomies } from '@/db/schema.js'
import type { OxeSubmissionDetail } from '@/actions/openxeco/types.js'
import { oxeStoredAnswerSchema } from '@/actions/openxeco/constants.js'
import { transformOxeAnswers } from '@/actions/openxeco/utils/transformer.js'
import { z } from 'zod'

export const oxeGetSubmission = async ({ id, db }: ActionArgsWithDb): Promise<ActionResult<OxeSubmissionDetail>> => {
  const submissionId = z.string().uuid().safeParse(id)

  if (!submissionId.success) {
    return {
      success: false,
      code: 'validation',
      message: 'Please provide a valid submission ID.',
      error: submissionId.error,
    }
  }

  try {
    const submission = await db.query.oxeSubmissions.findFirst({
      where: { id: submissionId.data },
      with: {
        fetchedByUser: {
          columns: {
            id: true,
            email: true,
          },
        },
        processedByUser: {
          columns: {
            id: true,
            email: true,
          },
        },
        entity: {
          columns: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!submission) {
      return {
        success: false,
        code: 'notFound',
        message: `Submission with id ${submissionId.data} not found.`,
      }
    }

    const answers = z.array(oxeStoredAnswerSchema).parse(submission.answers)
    const localTaxonomies = await db.select().from(taxonomies)
    const { entity: prefill } = transformOxeAnswers(answers, localTaxonomies)

    return {
      success: true,
      data: { ...submission, prefill },
    }
  } catch (error) {
    return {
      success: false,
      code: 'unexpected',
      message: `Failed to get submission. Reason: ${(error as Error).message}`,
      error: error as Error,
    }
  }
}
