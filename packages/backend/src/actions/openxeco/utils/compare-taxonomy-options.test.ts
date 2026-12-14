import { describe, expect, it } from 'vitest'
import { compareTaxonomyOptions } from '@/actions/openxeco/utils/compare-taxonomy-options.js'
import { QUESTION_TO_ENTITY_MAPPING } from '@/actions/openxeco/constants.js'
import type { Taxonomy } from '@/db/schema.js'
import type { OxeFormQuestion } from '@/actions/openxeco/types.js'
import type { OxeFieldMapping } from '@/actions/openxeco/types.js'

const mapping: OxeFieldMapping = {
  label: 'Sectors according to the Cybersecurity Taxonomy',
  questionRef: 'TEST',
  entityField: 'sectorIds',
  fieldType: 'taxonomy_multi',
  taxonomyType: 'sectors',
}

const question = (options: string | null): OxeFormQuestion => ({
  id: 1,
  form_id: 11,
  reference: 'TEST',
  type: 'OPTIONS',
  value: 'Test',
  status: 'ACTIVE',
  position: 1,
  options,
})

const term = (name: string, overrides: Partial<Taxonomy> = {}): Taxonomy => ({
  id: `local-${name}`,
  atlasId: `atlas-${name}`,
  name,
  taxonomyType: 'sectors',
  description: null,
  parentId: null,
  metadata: null,
  lastSyncedAt: null,
  ...overrides,
})

describe('compareTaxonomyOptions', () => {
  it('compares taxonomy_single option catalogues', () => {
    const result = compareTaxonomyOptions(
      { ...mapping, fieldType: 'taxonomy_single', taxonomyType: 'country' },
      question('Luxembourg|France'),
      [term('France', { taxonomyType: 'country' }), term('Luxembourg', { taxonomyType: 'country' })],
    )
    expect(result).toMatchObject({ success: true, total: 2, missing: [], removed: [] })
  })

  it('splits on pipes, preserves commas, normalizes whitespace, Unicode and case, and ignores order', () => {
    const result = compareTaxonomyOptions(
      mapping,
      question(' CAFE\u0301 | Assurance, Audit, and Certification | cafe\u0301 ||'),
      [term('Assurance, Audit, and Certification'), term('Café')],
    )
    expect(result).toMatchObject({ success: true, total: 2, missing: [], removed: [], ambiguous: [] })
  })

  it('reports differences in both directions and threat special characters as different', () => {
    const result = compareTaxonomyOptions(mapping, question('Health-care|New sector'), [
      term('Healthcare'),
      term('Old sector'),
    ])
    expect(result).toMatchObject({
      success: false,
      missing: ['Health-care', 'New sector'],
      removed: ['Healthcare', 'Old sector'],
    })
  })

  it('reports ambiguous normalized names', () => {
    const result = compareTaxonomyOptions(mapping, question('Health care'), [
      term('Health care'),
      term(' HEALTH  CARE ', { id: 'other' }),
    ])
    expect(result).toMatchObject({ success: false, missing: [], removed: [], ambiguous: ['Health care'] })
  })

  it.each([null, '', '  '])('reports unavailable options: %s', (options) => {
    expect(compareTaxonomyOptions(mapping, question(options), [term('Healthcare')])).toMatchObject({
      success: false,
      error: 'Question has no taxonomy options.',
    })
  })

  it('reports missing local catalogue terms', () => {
    expect(compareTaxonomyOptions(mapping, question('Healthcare'), [])).toMatchObject({
      success: false,
      missing: ['Healthcare'],
      error: 'No local taxonomy terms found for this question.',
    })
  })

  it('does not match terms from another taxonomy type', () => {
    expect(
      compareTaxonomyOptions(mapping, question('Healthcare'), [term('Healthcare', { taxonomyType: 'technologies' })]),
    ).toMatchObject({
      success: false,
      missing: ['Healthcare'],
    })
  })

  it('reports invalid or missing taxonomy configuration', () => {
    for (const taxonomyType of [undefined, 'organization_type']) {
      expect(compareTaxonomyOptions({ ...mapping, taxonomyType }, question('Company'), [])).toMatchObject({
        success: false,
        error: expect.stringContaining('Unsupported taxonomy type'),
      })
    }
  })

  it('compares the parent knowledge-domain question only against parent terms', () => {
    const parent = QUESTION_TO_ENTITY_MAPPING.find((entry) => entry.questionRef === 'FORM-ECCC-001-Q303.1')
    if (!parent?.children?.[0].taxonomyParentAtlasId) {
      throw new Error('Missing knowledge-domain configuration')
    }
    const parentId = parent.children[0].taxonomyParentAtlasId
    const result = compareTaxonomyOptions(parent, question('Assurance, Audit, and Certification'), [
      term('Assurance, Audit, and Certification', { atlasId: parentId, taxonomyType: 'cluster_thematic_area' }),
      term('Audit', { taxonomyType: 'cluster_thematic_area', parentId }),
    ])
    expect(result).toMatchObject({ success: true, removed: [] })
  })

  it('scopes child options by the explicit parent ATLAS ID, rather than the local ID', () => {
    const parent = QUESTION_TO_ENTITY_MAPPING.find((entry) => entry.questionRef === 'FORM-ECCC-001-Q303.1')
    const child = parent?.children?.[0]
    if (!child?.taxonomyParentAtlasId) {
      throw new Error('Missing child configuration')
    }
    const result = compareTaxonomyOptions(child, question('Audit|Wrong branch'), [
      term('Audit', { parentId: child.taxonomyParentAtlasId, taxonomyType: 'cluster_thematic_area' }),
      term('Audit', { parentId: 'another-parent', taxonomyType: 'cluster_thematic_area' }),
      term('Wrong branch', { parentId: 'another-parent', taxonomyType: 'cluster_thematic_area' }),
    ])
    expect(result).toMatchObject({ success: false, missing: ['Wrong branch'], removed: [], ambiguous: [] })
  })
})
