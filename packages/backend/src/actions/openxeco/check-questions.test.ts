import { beforeEach, describe, expect, it, vi } from 'vitest'
import { oxeCheckQuestions } from '@/actions/openxeco/check-questions.js'
import { MAPPING_BY_QUESTION_REF, QUESTION_TO_ENTITY_MAPPING } from '@/actions/openxeco/constants.js'
import { getQuestions } from '@/actions/openxeco/internal/get-questions.js'
import type { OxeFormQuestion } from '@/actions/openxeco/types.js'
import { makeLogger } from '@/actions/atlas/test-support/fakes.js'
import type { DB } from '@/types.js'
import { compareTaxonomyOptions } from '@/actions/openxeco/utils/compare-taxonomy-options.js'
import { createOxeLog } from '@/actions/openxeco/internal/create-log.js'

vi.mock('@/actions/openxeco/internal/get-questions.js', () => ({ getQuestions: vi.fn() }))
vi.mock('@/actions/openxeco/internal/create-log.js', () => ({ createOxeLog: vi.fn() }))
vi.mock('@/actions/openxeco/utils/compare-taxonomy-options.js', () => ({ compareTaxonomyOptions: vi.fn() }))

const localRefs = [...MAPPING_BY_QUESTION_REF.keys()]
const makeQuestions = (references: (string | null)[]): OxeFormQuestion[] =>
  references.map((reference, position) => ({
    id: position + 1,
    form_id: 1,
    value: 'Question text',
    type: 'TEXT',
    reference,
    status: 'active',
    position,
    options: null,
  }))

describe('oxeCheckQuestions', () => {
  const logger = makeLogger().logger
  const where = vi.fn().mockResolvedValue([])
  const from = vi.fn().mockReturnValue({ where })
  const select = vi.fn().mockReturnValue({ from })
  const db = { select } as unknown as DB

  beforeEach(() => {
    vi.clearAllMocks()
    where.mockResolvedValue([])
    vi.mocked(compareTaxonomyOptions).mockImplementation((mapping) => ({
      questionRef: mapping.questionRef,
      taxonomyType: mapping.taxonomyType ?? null,
      success: true,
      total: 0,
      missing: [],
      removed: [],
      ambiguous: [],
    }))
  })

  it('requires a user ID before fetching questions', async () => {
    await expect(oxeCheckQuestions({ logger, db })).resolves.toMatchObject({ success: false, code: 'validation' })
    expect(getQuestions).not.toHaveBeenCalled()
  })

  it('returns an external error when fetching questions fails', async () => {
    const error = new Error('Session expired')
    vi.mocked(getQuestions).mockRejectedValue(error)

    await expect(oxeCheckQuestions({ id: 'user-1', logger, db })).resolves.toMatchObject({
      success: false,
      code: 'external',
      error,
    })
  })

  it('compares references regardless of question order or other fields', async () => {
    vi.mocked(getQuestions).mockResolvedValue(makeQuestions([...localRefs].reverse()))

    await expect(oxeCheckQuestions({ id: 'user-1', logger, db })).resolves.toEqual({
      success: true,
      data: { success: true, total: localRefs.length, missing: [], removed: [], taxonomies: expect.any(Array) },
    })
    expect(getQuestions).toHaveBeenCalledWith('user-1', logger)
  })

  it('reports missing and removed references even when counts match', async () => {
    vi.mocked(getQuestions).mockResolvedValue(makeQuestions([...localRefs.slice(1), 'NEW-QUESTION']))

    await expect(oxeCheckQuestions({ id: 'user-1', logger, db })).resolves.toEqual({
      success: true,
      data: {
        success: false,
        total: localRefs.length,
        missing: ['NEW-QUESTION'],
        removed: [localRefs[0]],
        taxonomies: expect.any(Array),
      },
    })
  })

  it('ignores null and duplicate references while counting all upstream questions', async () => {
    vi.mocked(getQuestions).mockResolvedValue(makeQuestions([...localRefs, null, localRefs[0]]))

    await expect(oxeCheckQuestions({ id: 'user-1', logger, db })).resolves.toEqual({
      success: true,
      data: { success: true, total: localRefs.length + 2, missing: [], removed: [], taxonomies: expect.any(Array) },
    })
  })

  it('reports all local references as removed when upstream has no questions', async () => {
    vi.mocked(getQuestions).mockResolvedValue([])

    await expect(oxeCheckQuestions({ id: 'user-1', logger, db })).resolves.toEqual({
      success: true,
      data: { success: false, total: 0, missing: [], removed: localRefs, taxonomies: [] },
    })
  })

  it('requires all 15 knowledge-domain child references in addition to the parent', async () => {
    const children = Array.from({ length: 15 }, (_, index) => `FORM-ECCC-001-Q303.1.${index + 1}`)
    vi.mocked(getQuestions).mockResolvedValue(makeQuestions(localRefs.filter((ref) => !children.includes(ref))))

    await expect(oxeCheckQuestions({ id: 'user-1', logger, db })).resolves.toEqual({
      success: true,
      data: {
        success: false,
        total: localRefs.length - 15,
        missing: [],
        removed: children,
        taxonomies: expect.any(Array),
      },
    })
  })

  it('reads nested children directly from the mapping', async () => {
    const mapping = {
      label: 'Test parent',
      questionRef: 'TEST-PARENT',
      entityField: 'thematicAreaIds',
      fieldType: 'taxonomy_multi' as const,
      children: [
        {
          label: 'Test child',
          questionRef: 'TEST-CHILD',
          entityField: 'thematicAreaIds',
          fieldType: 'taxonomy_multi' as const,
          children: [
            {
              label: 'Test grandchild',
              questionRef: 'TEST-GRANDCHILD',
              entityField: 'thematicAreaIds',
              fieldType: 'taxonomy_multi' as const,
            },
          ],
        },
      ],
    }
    QUESTION_TO_ENTITY_MAPPING.push(mapping)

    try {
      vi.mocked(getQuestions).mockResolvedValue(makeQuestions([...localRefs, 'TEST-PARENT', 'TEST-CHILD']))

      await expect(oxeCheckQuestions({ id: 'user-1', logger, db })).resolves.toEqual({
        success: true,
        data: {
          success: false,
          total: localRefs.length + 2,
          missing: [],
          removed: ['TEST-GRANDCHILD'],
          taxonomies: expect.any(Array),
        },
      })
    } finally {
      QUESTION_TO_ENTITY_MAPPING.pop()
    }
  })

  it('includes taxonomy differences in the result and logs, and fetches terms once', async () => {
    vi.mocked(getQuestions).mockResolvedValue(makeQuestions(localRefs))
    const mismatch = {
      questionRef: 'FORM-ECCC-001-Q102',
      taxonomyType: 'country',
      success: false,
      total: 1,
      missing: ['Unknown country'],
      removed: ['Luxembourg'],
      ambiguous: [],
    }
    vi.mocked(compareTaxonomyOptions).mockReturnValueOnce(mismatch)

    const result = await oxeCheckQuestions({ id: 'user-1', logger, db })

    expect(result).toMatchObject({ success: true, data: { success: false, missing: [], removed: [] } })
    if (!result.success) {
      throw new Error('Expected a completed comparison')
    }
    expect(result.data.taxonomies).toContainEqual(mismatch)
    expect(createOxeLog).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'warn', details: result.data, operation: 'check-questions' }),
      db,
    )
    expect(select).toHaveBeenCalledTimes(1)
    expect(compareTaxonomyOptions).toHaveBeenCalledWith(
      expect.objectContaining({ questionRef: 'FORM-ECCC-001-Q303.1.1' }),
      expect.objectContaining({ reference: 'FORM-ECCC-001-Q303.1.1' }),
      [],
    )
  })

  it('returns an error when fetching local taxonomies fails', async () => {
    vi.mocked(getQuestions).mockResolvedValue(makeQuestions(localRefs))
    const error = new Error('Database unavailable')
    where.mockRejectedValueOnce(error)

    await expect(oxeCheckQuestions({ id: 'user-1', logger, db })).resolves.toMatchObject({
      success: false,
      code: 'external',
      error,
    })
  })
})
