import type { ActionArgsWithDb, ActionResult } from '@/types.js'
import { oxeLogs, type OxeLog } from '@/db/schema.js'
import { desc } from 'drizzle-orm'

export const getOxeLogs = async ({ db }: ActionArgsWithDb): Promise<ActionResult<OxeLog[]>> => {
  try {
    return {
      success: true,
      data: await db.select().from(oxeLogs).orderBy(desc(oxeLogs.createdAt), desc(oxeLogs.id)).limit(10),
    }
  } catch (e) {
    return {
      success: false,
      code: 'unexpected',
      message: `Failed to get logs. Reason: ${(e as Error).message}`,
    }
  }
}
