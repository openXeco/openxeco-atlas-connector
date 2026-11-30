import type { Entity } from '@/db/schema.js'
import { validateEntity, createEntityInTransaction } from '@/actions/entities/common.js'
import type { ActionArgsWithDb, ActionResult } from '@/types.js'
import { z } from 'zod'

export const createEntity = async ({ data, db, logger }: ActionArgsWithDb<unknown>): Promise<ActionResult<Entity>> => {
  try {
    const body = validateEntity(data)

    return await db.transaction(async (tx) => {
      const entity = await createEntityInTransaction(body, tx)

      return {
        success: true,
        data: entity,
      }
    })
  } catch (e) {
    if (e instanceof z.ZodError) {
      return {
        success: false,
        code: 'validation',
        error: e,
      }
    }

    logger.error(e)
    return {
      success: false,
      code: 'unexpected',
      message: (e as Error).message,
    }
  }
}
