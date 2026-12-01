import type { ActionResult, ActionArgsWithDb } from '@/types.js'
import { QUESTION_TO_ENTITY_MAPPING } from '@/actions/openxeco/constants.js'
import type { OxeFieldMapping } from '@/actions/openxeco/types.js'
import { getQuestions } from '@/actions/openxeco/internal/get-questions.js'
import { createOxeLog } from '@/actions/openxeco/internal/create-log.js'
import { compareTaxonomyOptions } from '@/actions/openxeco/utils/compare-taxonomy-options.js'
import type { CheckQuestionsResult } from '@/actions/openxeco/types.js'
import { taxonomies } from '@/db/schema.js'
import { inArray } from 'drizzle-orm'

const flattenMappings = (mappings: OxeFieldMapping[]): OxeFieldMapping[] =>
  mappings.flatMap((mapping) => [mapping, ...flattenMappings(mapping.children ?? [])])

export const oxeCheckQuestions = async ({
  id,
  logger,
  db,
}: ActionArgsWithDb): Promise<ActionResult<CheckQuestionsResult>> => {
  if (!id) {
    return {
      success: false,
      code: 'validation',
      message: 'Please provide a user ID.',
    }
  }

  try {
    const questions = await getQuestions(id, logger)

    const mappings = flattenMappings(QUESTION_TO_ENTITY_MAPPING)
    const localRefs = new Set(mappings.map(({ questionRef }) => questionRef))
    const remoteRefs = new Set(questions.flatMap(({ reference }) => (reference === null ? [] : [reference])))
    const missing = [...remoteRefs].filter((reference) => !localRefs.has(reference))
    const removed = [...localRefs].filter((reference) => !remoteRefs.has(reference))

    const questionsByRef = new Map(questions.map((question) => [question.reference, question]))
    const taxonomyMappings = mappings.filter(
      (mapping) =>
        (mapping.fieldType === 'taxonomy_multi' || mapping.fieldType === 'taxonomy_single') &&
        questionsByRef.has(mapping.questionRef),
    )
    const taxonomyTypes = [
      ...new Set(taxonomyMappings.flatMap((mapping) => (mapping.taxonomyType ? [mapping.taxonomyType] : []))),
    ]
    const localTaxonomies = taxonomyTypes.length
      ? await db.select().from(taxonomies).where(inArray(taxonomies.taxonomyType, taxonomyTypes))
      : []
    const taxonomyComparisons = taxonomyMappings.flatMap((mapping) => {
      const question = questionsByRef.get(mapping.questionRef)
      return question ? [compareTaxonomyOptions(mapping, question, localTaxonomies)] : []
    })

    const result = {
      success:
        missing.length === 0 && removed.length === 0 && taxonomyComparisons.every((comparison) => comparison.success),
      total: questions.length,
      missing,
      removed,
      taxonomies: taxonomyComparisons,
    }

    await createOxeLog(
      {
        level: result.success ? 'success' : 'warn',
        message: `Check questions. Missing: ${result.missing.length}. Removed: ${result.removed.length}. Taxonomy mismatches: ${taxonomyComparisons.filter((comparison) => !comparison.success).length}.`,
        details: result,
        operation: 'check-questions',
      },
      db,
    )

    return {
      success: true,
      data: result,
    }
  } catch (error) {
    logger.error(error)
    return {
      success: false,
      code: 'external',
      message: `Failed to get questions. Reason: ${(error as Error).message}`,
      error: error as Error,
    }
  }
}
