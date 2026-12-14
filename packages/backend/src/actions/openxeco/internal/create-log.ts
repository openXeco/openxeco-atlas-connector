import type { DB } from '@/types.js'
import { type OxeLog, oxeLogs } from '@/db/schema.js'

export const createOxeLog = async (
  { level, message, details, operation }: Pick<OxeLog, 'level' | 'message' | 'details' | 'operation'>,
  db: DB,
) => {
  return db.insert(oxeLogs).values({
    level,
    message: message.trim(),
    details,
    operation,
  })
}
