import { KNOWLEDGE_DOMAIN_PARENT_IDS } from '@/actions/atlas/constants.js'
import { taxonomyTypeSchema } from '@/config/constants.js'
import type { Taxonomy } from '@/db/schema.js'
import type { OxeFormQuestion, TaxonomyComparison } from '@/actions/openxeco/types.js'
import type { OxeFieldMapping } from '@/actions/openxeco/types.js'

const normalizeName = (name: string) => name.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase()

export const compareTaxonomyOptions = (
  mapping: OxeFieldMapping,
  question: OxeFormQuestion,
  taxonomies: Taxonomy[],
): TaxonomyComparison => {
  const result: TaxonomyComparison = {
    questionRef: mapping.questionRef,
    taxonomyType: mapping.taxonomyType ?? null,
    success: false,
    total: 0,
    missing: [],
    removed: [],
    ambiguous: [],
  }

  if (!taxonomyTypeSchema.safeParse(mapping.taxonomyType).success) {
    return { ...result, error: `Unsupported taxonomy type: ${mapping.taxonomyType ?? '(not configured)'}.` }
  }

  if (question.options === null || !question.options.trim()) {
    return { ...result, error: 'Question has no taxonomy options.' }
  }

  const options = new Map(
    question.options
      .split('|')
      .map((name) => [normalizeName(name), name.trim()] as const)
      .filter(([name]) => name),
  )
  result.total = options.size

  const terms = taxonomies.filter((term) => {
    if (term.taxonomyType !== mapping.taxonomyType) {
      return false
    }
    if (mapping.taxonomyParentAtlasId) {
      return term.parentId === mapping.taxonomyParentAtlasId
    }
    if (mapping.taxonomyType === 'cluster_thematic_area') {
      return KNOWLEDGE_DOMAIN_PARENT_IDS.has(term.atlasId)
    }
    return true
  })

  // An unsynced or incomplete catalogue must not be considered a successful comparison.
  if (!terms.length) {
    result.error = 'No local taxonomy terms found for this question.'
  }

  const termsByName = new Map<string, Taxonomy[]>()
  for (const term of terms) {
    const key = normalizeName(term.name)
    termsByName.set(key, [...(termsByName.get(key) ?? []), term])
  }

  result.missing = [...options].filter(([key]) => !termsByName.has(key)).map(([, name]) => name)
  result.removed = [...termsByName].filter(([key]) => !options.has(key)).map(([, matches]) => matches[0].name)
  result.ambiguous = [...termsByName].filter(([, matches]) => matches.length > 1).map(([, matches]) => matches[0].name)
  result.success = !result.error && !result.missing.length && !result.removed.length && !result.ambiguous.length

  return result
}
