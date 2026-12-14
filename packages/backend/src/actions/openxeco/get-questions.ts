import type { ActionArgsWithDb, ActionResult } from '@/types.js'
import type { GetOxeQuestionsResult, TaxonomyComparison, OxeFieldMapping } from '@/actions/openxeco/types.js'
import { MAPPING_BY_QUESTION_REF } from '@/actions/openxeco/constants.js'
import { oxeLogs } from '@/db/schema.js'
import { desc, eq } from 'drizzle-orm'

export const oxeGetQuestions = async ({
  db,
}: ActionArgsWithDb): Promise<ActionResult<GetOxeQuestionsResult<TaxonomyComparison>>> => {
  try {
    const [lastCheck] = await db
      .select()
      .from(oxeLogs)
      .where(eq(oxeLogs.operation, 'check-questions'))
      .orderBy(desc(oxeLogs.createdAt), desc(oxeLogs.id))
      .limit(1)

    return {
      success: true,
      data: {
        questions: Array.from(MAPPING_BY_QUESTION_REF.values()) as OxeFieldMapping[],
        lastCheck: lastCheck ?? null,
      } as GetOxeQuestionsResult<TaxonomyComparison>,
    }
  } catch (error) {
    return {
      success: false,
      code: 'unexpected',
      message: `Failed to get questions. Reason: ${(error as Error).message}`,
      error: error as Error,
    }
  }
}
