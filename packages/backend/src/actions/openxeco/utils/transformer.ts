import { MAPPING_BY_QUESTION_REF, OXE_CONFIG } from '@/actions/openxeco/constants.js'
import { KNOWLEDGE_DOMAIN_PARENT_IDS } from '@/actions/atlas/constants.js'
import { createOrUpdateEntitySchema } from '@/actions/entities/constants.js'
import type { Taxonomy } from '@/db/schema.js'
import type { OxeStoredAnswer, OxeTransformedAnswers } from '@/actions/openxeco/types.js'

export const parseOxeBoolean = (value: string | undefined): boolean | undefined => {
  const normalized = value?.trim().toLowerCase()
  if (normalized && ['true', 'yes', 'oui', 'ja', '1', 'on', 'checked'].includes(normalized)) {
    return true
  }
  if (normalized && ['false', 'no', 'non', 'nein', '0', 'off', 'unchecked'].includes(normalized)) {
    return false
  }
  return undefined
}

const normalizeName = (name: string) => name.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase()

/** Builds a temporary entity payload from saved answers using only local mappings and taxonomies. */
export const transformOxeAnswers = (answers: OxeStoredAnswer[], taxonomies: Taxonomy[]): OxeTransformedAnswers => {
  const result: OxeTransformedAnswers = {
    entity: { status: 'draft' },
    validationIssues: { errors: [], warnings: [] },
  }
  const byReference = new Map(
    answers.flatMap((answer) => (answer.questionRef ? [[answer.questionRef, answer.value] as const] : [])),
  )
  // Preserve the origin of merged/deduplicated taxonomy values, including derived parent IDs.
  const origins = new Map<string, Map<unknown, Set<string>>>()
  const recordOrigin = (field: string, value: unknown, questionRef: string) => {
    const values = origins.get(field) ?? new Map<unknown, Set<string>>()
    const refs = values.get(value) ?? new Set<string>()
    refs.add(questionRef)
    values.set(value, refs)
    origins.set(field, values)
  }

  for (const answer of answers) {
    if (!answer.questionRef || !MAPPING_BY_QUESTION_REF.has(answer.questionRef)) {
      result.validationIssues.warnings.push({
        field: `answers.${answer.id}`,
        ...(answer.questionRef ? { questionRef: answer.questionRef } : {}),
        code: 'unmapped_question',
        message: `No local mapping for question ${answer.questionRef ?? answer.form_question_id}.`,
      })
    }
  }

  for (const mapping of MAPPING_BY_QUESTION_REF.values()) {
    const value = byReference.get(mapping.questionRef)?.trim()

    if (!value) {
      continue
    }

    if (mapping.conditionalOn && parseOxeBoolean(byReference.get(mapping.conditionalOn)) !== mapping.conditionalValue) {
      continue
    }

    const addError = (code: string, message: string) =>
      result.validationIssues.errors.push({
        field: mapping.entityField,
        questionRef: mapping.questionRef,
        code,
        message,
      })

    if (mapping.fieldType === 'string' || mapping.fieldType === 'conditional_string') {
      result.entity[mapping.entityField] = value
      recordOrigin(mapping.entityField, value, mapping.questionRef)
      continue
    }

    if (mapping.fieldType === 'boolean') {
      if (mapping.questionRef === OXE_CONFIG.textToBooleanQuestionRef) {
        // ugly but this is what we take from oxe
        result.entity[mapping.entityField] = value === 'I accept the Confidentiality and Data Protection Notes'
        recordOrigin(mapping.entityField, result.entity[mapping.entityField], mapping.questionRef)
        continue
      }

      const parsed = parseOxeBoolean(value)
      if (parsed === undefined) {
        addError('invalid_boolean', `Cannot interpret "${value}" as yes or no.`)
      } else {
        result.entity[mapping.entityField] = parsed
        recordOrigin(mapping.entityField, parsed, mapping.questionRef)
      }
      continue
    }

    if (!mapping.taxonomyType) {
      addError('missing_taxonomy_type', 'No taxonomy type configured for this question.')
      continue
    }

    const terms = taxonomies.filter((term) => {
      if (term.taxonomyType !== mapping.taxonomyType) {
        return false
      }

      if (mapping.taxonomyParentAtlasId) {
        return term.parentId === mapping.taxonomyParentAtlasId
      }

      return mapping.taxonomyType !== 'cluster_thematic_area' || KNOWLEDGE_DOMAIN_PARENT_IDS.has(term.atlasId)
    })

    const names = [
      ...new Set(
        (mapping.fieldType === 'taxonomy_multi' ? value.split('|') : [value]).map(normalizeName).filter(Boolean),
      ),
    ]

    const ids: string[] = []

    for (const name of names) {
      const matches = terms.filter((term) => normalizeName(term.name) === name)
      if (!matches.length) {
        addError('unknown_taxonomy', `No matching ${mapping.taxonomyType} term for "${name}".`)
      } else if (matches.length > 1) {
        addError('ambiguous_taxonomy', `Multiple ${mapping.taxonomyType} terms match "${name}".`)
      } else {
        ids.push(matches[0].id)
      }
    }

    if (ids.length && mapping.taxonomyParentAtlasId) {
      const parent = taxonomies.find(
        (term) => term.taxonomyType === mapping.taxonomyType && term.atlasId === mapping.taxonomyParentAtlasId,
      )
      if (parent) {
        ids.push(parent.id)
      } else {
        addError('missing_taxonomy_parent', 'The selected sub-domain has no local parent domain.')
      }
    }

    if (mapping.fieldType === 'taxonomy_single') {
      if (ids.length) {
        result.entity[mapping.entityField] = ids[0]
        recordOrigin(mapping.entityField, ids[0], mapping.questionRef)
      }
    } else {
      const previous = result.entity[mapping.entityField]
      result.entity[mapping.entityField] = [...new Set([...(Array.isArray(previous) ? previous : []), ...ids])]
      for (const id of ids) {
        recordOrigin(mapping.entityField, id, mapping.questionRef)
      }
    }
  }

  const validation = createOrUpdateEntitySchema.safeParse(result.entity)
  if (!validation.success) {
    for (const issue of validation.error.issues) {
      const field = String(issue.path[0] ?? '')
      const value = result.entity[field]
      const values = origins.get(field)
      const indexedRefs =
        Array.isArray(value) && typeof issue.path[1] === 'number' ? values?.get(value[issue.path[1]]) : undefined
      const mappings = [...MAPPING_BY_QUESTION_REF.values()].filter((mapping) => mapping.entityField === field)
      const questionRefs = [
        ...new Set(
          indexedRefs ??
            (values
              ? [...values.values()].flatMap((refs) => [...refs])
              : answers.flatMap((answer) =>
                  answer.field === field && answer.questionRef ? [answer.questionRef] : [],
                )),
        ),
      ]
      // Missing answers have no stored origin; use the expected form question instead.
      if (!questionRefs.length) {
        questionRefs.push(...mappings.map((mapping) => mapping.questionRef))
      }
      const relatedQuestionRefs = [
        ...new Set(mappings.flatMap((mapping) => (mapping.conditionalOn ? [mapping.conditionalOn] : []))),
      ]
      result.validationIssues.errors.push({
        field: issue.path.join('.'),
        code: issue.code,
        message: issue.message,
        ...(questionRefs.length === 1 ? { questionRef: questionRefs[0] } : {}),
        ...(questionRefs.length ? { questionRefs } : {}),
        ...(relatedQuestionRefs.length ? { relatedQuestionRefs } : {}),
      })
    }
  }

  return result
}
