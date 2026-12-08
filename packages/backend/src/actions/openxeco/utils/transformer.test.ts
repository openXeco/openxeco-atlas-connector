import { describe, expect, it } from 'vitest'
import { transformOxeAnswers } from './transformer.js'
import type { OxeStoredAnswer } from '@/actions/openxeco/types.js'
import type { Taxonomy } from '@/db/schema.js'
const answer = (questionRef: string, field: string, value: string, id = 1): OxeStoredAnswer => ({
  id,
  form_question_id: id,
  user_id: 7,
  value,
  last_date: '2026-11-01',
  sys_date: '2026-11-01',
  questionRef,
  field,
})
const name = answer('FORM-ECCC-001-Q101.b', 'name', 'Company')

describe('transformOxeAnswers attribution', () => {
  it('links missing conditional details and the controlling question', () => {
    const { validationIssues } = transformOxeAnswers([name, answer('FORM-ECCC-001-Q106', 'isHeadquarter', 'false')], [])
    expect(validationIssues.errors).toContainEqual(
      expect.objectContaining({
        field: 'headquarterInfo',
        questionRef: 'FORM-ECCC-001-Q106.b',
        relatedQuestionRefs: ['FORM-ECCC-001-Q106'],
      }),
    )
  })

  it('preserves Q114 acceptance-text conversion', () => {
    expect(
      transformOxeAnswers(
        [
          name,
          answer(
            'FORM-ECCC-001-Q114',
            'dataProtectionConsent',
            'I accept the Confidentiality and Data Protection Notes',
          ),
        ],
        [],
      ).entity.dataProtectionConsent,
    ).toBe(true)
  })

  it('attributes an indexed merged taxonomy error to its actual source question', () => {
    const atlasId = 'f05e6b27-77b6-4c97-aed8-747b1d5f934f'
    const taxonomies = [
      { id: 'bad', atlasId: 'child', name: 'Shared', taxonomyType: 'cluster_thematic_area', parentId: atlasId },
      {
        id: '11111111-1111-4111-8111-111111111111',
        atlasId,
        name: 'Assurance',
        taxonomyType: 'cluster_thematic_area',
        parentId: null,
      },
    ] as Taxonomy[]
    const { validationIssues } = transformOxeAnswers(
      [
        name,
        answer('FORM-ECCC-001-Q303.1', 'thematicAreaIds', 'Assurance', 2),
        answer('FORM-ECCC-001-Q303.1.1', 'thematicAreaIds', 'Shared', 3),
      ],
      taxonomies,
    )
    expect(validationIssues.errors).toContainEqual(
      expect.objectContaining({
        field: 'thematicAreaIds.1',
        questionRef: 'FORM-ECCC-001-Q303.1.1',
        questionRefs: ['FORM-ECCC-001-Q303.1.1'],
      }),
    )
  })

  it('retains all contributors to a deduplicated invalid value', () => {
    const atlasId = 'f05e6b27-77b6-4c97-aed8-747b1d5f934f'
    const taxonomies = [
      { id: 'bad', atlasId, name: 'Assurance', taxonomyType: 'cluster_thematic_area', parentId: atlasId },
    ] as Taxonomy[]
    const { validationIssues } = transformOxeAnswers(
      [
        name,
        answer('FORM-ECCC-001-Q303.1', 'thematicAreaIds', 'Assurance', 2),
        answer('FORM-ECCC-001-Q303.1.1', 'thematicAreaIds', 'Assurance', 3),
      ],
      taxonomies,
    )
    const issue = validationIssues.errors.find((item) => item.field === 'thematicAreaIds.0')
    expect(issue?.questionRefs).toEqual(['FORM-ECCC-001-Q303.1', 'FORM-ECCC-001-Q303.1.1'])
    expect(issue?.questionRef).toBeUndefined()
  })
})
