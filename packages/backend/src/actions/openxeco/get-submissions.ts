import type { ActionArgsWithDb, ActionResult } from '@/types.js'
import { oxeLogs, oxeSubmissions, users, type OxeSubmission } from '@/db/schema.js'
import { desc, eq, getTableColumns } from 'drizzle-orm'

export const oxeGetSubmissions = async ({
  db,
}: ActionArgsWithDb): Promise<
  ActionResult<{ submissions: (OxeSubmission & { processedByEmail: string | null })[]; lastSyncedAt: Date | null }>
> => {
  try {
    const [submissions, [lastSync]] = await Promise.all([
      db
        .select({ ...getTableColumns(oxeSubmissions), processedByEmail: users.email })
        .from(oxeSubmissions)
        .leftJoin(users, eq(oxeSubmissions.processedBy, users.id))
        .orderBy(desc(oxeSubmissions.submissionDate), desc(oxeSubmissions.id)),
      db
        .select({ createdAt: oxeLogs.createdAt })
        .from(oxeLogs)
        .where(eq(oxeLogs.operation, 'check-submissions'))
        .orderBy(desc(oxeLogs.createdAt), desc(oxeLogs.id))
        .limit(1),
    ])

    return {
      success: true,
      data: { submissions, lastSyncedAt: lastSync?.createdAt ?? null },
    }
  } catch (error) {
    return {
      success: false,
      code: 'unexpected',
      message: `Failed to get submissions. Reason: ${(error as Error).message}`,
      error: error as Error,
    }
  }
}
