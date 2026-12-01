import { entities, type Entity } from '@/db/schema.js'

import type { ActionArgsWithDb, ActionResult } from '@/types.js'

export const getEntities = async ({ db }: ActionArgsWithDb): Promise<ActionResult<Entity[]>> => {
  try {
    const results = await db.select().from(entities).orderBy(entities.name)

    return {
      success: true,
      data: results,
    }
  } catch (e) {
    return {
      success: false,
      code: 'unexpected',
      message: (e as Error).message,
    }
  }
}
