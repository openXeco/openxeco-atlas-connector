import type { ActionArgsWithDb, ActionResult } from '@/types.js'
import { oxeSubmissions, type OxeSubmission } from '@/db/schema.js'
import { oxeUpdateSubmissionSchema } from '@/actions/openxeco/constants.js'
import { createOxeLog } from '@/actions/openxeco/internal/create-log.js'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

export const oxeUpdateSubmission = async ({
  id,
  userId,
  data,
  db,
  logger,
}: ActionArgsWithDb<unknown> & { userId: string }): Promise<ActionResult<OxeSubmission>> => {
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
    const body = oxeUpdateSubmissionSchema.parse(data)

    return await db.transaction(async (tx): Promise<ActionResult<OxeSubmission>> => {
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
          success: true,
          data: submission,
        }
      }

      if (submission.importStatus === 'imported') {
        return {
          success: false,
          code: 'conflict',
          message: 'Imported submissions cannot be rejected.',
        }
      }

      const processedAt = new Date()
      const [updated] = await tx
        .update(oxeSubmissions)
        .set({
          importStatus: body.importStatus,
          rejectionReason: body.rejectionReason || null,
          processedBy: actorId.data,
          processedAt,
        })
        .where(and(eq(oxeSubmissions.id, submission.id), eq(oxeSubmissions.importStatus, 'pending')))
        .returning()

      if (!updated) {
        throw new Error('Submission status changed before rejection could be completed.')
      }

      await createOxeLog(
        {
          operation: 'reject',
          level: 'success',
          message: 'openXeco submission rejected successfully.',
          details: {
            submissionId: submission.id,
            sourceUserId: submission.sourceUserId,
            processedBy: actorId.data,
            processedAt,
            rejectionReason: updated.rejectionReason,
          },
        },
        tx,
      )

      return {
        success: true,
        data: updated,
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
      message: 'Failed to update submission.',
      error: error as Error,
    }
  }
}
