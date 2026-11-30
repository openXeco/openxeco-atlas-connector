import type { DB } from '@/types.js'
import { oxeSubmissions } from '@/db/schema.js'
import { and, eq, inArray } from 'drizzle-orm'
import { createOxeLog } from '@/actions/openxeco/internal/create-log.js'
import type { SubmissionOutcome } from '@/actions/openxeco/internal/prepare-submission.js'
import type { OxeGetAnswersResult } from '@/actions/openxeco/types.js'

export const reconcileSubmissions = async ({
  db,
  outcomes,
  sourceUserIds,
  skippedProcessed,
}: {
  db: DB
  outcomes: Map<number, SubmissionOutcome>
  sourceUserIds: Set<number>
  skippedProcessed: number
}): Promise<OxeGetAnswersResult> => {
  const summary: OxeGetAnswersResult = {
    inserted: 0,
    updated: 0,
    valid: 0,
    invalid: 0,
    skippedProcessed,
    skippedIncomplete: 0,
    removedIncomplete: 0,
    removed: 0,
    failed: 0,
    failures: [],
  }
  await db.transaction(async (tx) => {
    const current = await tx
      .select({
        sourceUserId: oxeSubmissions.sourceUserId,
        importStatus: oxeSubmissions.importStatus,
      })
      .from(oxeSubmissions)
      .for('update')
    const currentByUser = new Map(current.map((row) => [row.sourceUserId, row]))
    const remove = new Set(
      current
        .filter((row) => row.importStatus === 'pending' && !sourceUserIds.has(row.sourceUserId))
        .map((row) => row.sourceUserId),
    )
    const incomplete = new Set<number>()

    for (const [sourceUserId, outcome] of outcomes) {
      const previous = currentByUser.get(sourceUserId)
      if (previous && previous.importStatus !== 'pending') {
        summary.skippedProcessed++
        continue
      }
      if (outcome.kind !== 'save') {
        if (outcome.failed) {
          summary.failures.push({ sourceUserId, reason: outcome.reason })
          summary.failed++
        }
        if (outcome.kind === 'remove') {
          remove.add(sourceUserId)
          if (!outcome.failed) {
            incomplete.add(sourceUserId)
            summary.skippedIncomplete++
          }
        }
        continue
      }
      const submission = outcome.submission

      const [saved] = await tx
        .insert(oxeSubmissions)
        .values({ ...submission, importStatus: 'pending' })
        .onConflictDoUpdate({
          target: oxeSubmissions.sourceUserId,
          set: submission,
          setWhere: eq(oxeSubmissions.importStatus, 'pending'),
        })
        .returning({ sourceUserId: oxeSubmissions.sourceUserId })
      if (!saved) {
        summary.skippedProcessed++
        continue
      }
      if (previous) {
        summary.updated++
      } else {
        summary.inserted++
      }
      if (submission.validationStatus === 'valid') {
        summary.valid++
      } else {
        summary.invalid++
      }
    }
    if (remove.size) {
      const removed = await tx
        .delete(oxeSubmissions)
        .where(and(inArray(oxeSubmissions.sourceUserId, [...remove]), eq(oxeSubmissions.importStatus, 'pending')))
        .returning({ sourceUserId: oxeSubmissions.sourceUserId })
      summary.removed = removed.length
      summary.removedIncomplete = removed.filter((row) => incomplete.has(row.sourceUserId)).length
    }
    await createOxeLog(
      {
        operation: 'check-submissions',
        level: summary.failed || summary.invalid ? 'warn' : 'success',
        message: `Refreshed submissions. Valid: ${summary.valid}. Invalid: ${summary.invalid}. Removed: ${summary.removed}. Failed: ${summary.failed}.`,
        details: summary,
      },
      tx,
    )
  })
  return summary
}
