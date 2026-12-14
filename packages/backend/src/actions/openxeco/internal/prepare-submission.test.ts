import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { prepareSubmission } from './prepare-submission.js'
import { requiredEntityTaxonomies } from '@/actions/atlas/test-support/fixtures.js'
import type { OxeFormAnswer } from '@/actions/openxeco/types.js'

const answer = (form_question_id: number, value: string, overrides: Partial<OxeFormAnswer> = {}): OxeFormAnswer => ({
  id: form_question_id,
  form_question_id,
  user_id: 7,
  value,
  last_date: '2026-11-01T12:00:00Z',
  sys_date: '2026-11-01T12:00:00Z',
  ...overrides,
})

const references = new Map([
  [1, 'FORM-ECCC-001-Q501'],
  [2, 'FORM-ECCC-001-Q101'],
  [3, 'FORM-ECCC-001-Q101.b'],
  [4, 'FORM-ECCC-001-Q107'],
  [5, 'FORM-ECCC-001-Q114'],
  [6, 'EXTRA'],
  [7, 'FORM-ECCC-001-Q104'],
  [8, 'FORM-ECCC-001-Q302'],
  [9, 'FORM-ECCC-001-Q102'],
  [10, 'FORM-ECCC-001-Q301'],
])

const complete = () => [
  answer(1, 'true'),
  answer(2, 'National name'),
  answer(3, 'English name'),
  answer(7, 'Luxembourg'),
  answer(8, 'Security research'),
  answer(9, 'Luxembourg'),
  answer(10, 'Research'),
]

const prepare = (rawAnswers: unknown[], getUserEmail = vi.fn().mockResolvedValue('user@example.com')) =>
  prepareSubmission({
    sourceUserId: 7,
    rawAnswers,
    references,
    taxonomies: requiredEntityTaxonomies,
    fetchedBy: '00000000-0000-4000-8000-000000000007',
    fetchedAt: new Date('2026-11-06'),
    getUserEmail,
  })

describe('prepareSubmission', () => {
  it('selects newest date before highest ID, and highest ID for equal dates', async () => {
    const answers = [
      answer(2, 'old', { id: 100, last_date: '2026-10-01' }),
      answer(2, 'new', { id: 2 }),
      answer(2, 'tie', { id: 3 }),
    ]

    for (const order of [answers, [...answers].reverse()]) {
      expect(await prepare([answer(1, 'true'), ...order])).toMatchObject({
        kind: 'save',
        submission: { companyName: 'tie' },
      })
    }
  })

  it('uses highest ID for a group with an unusable date, independently of response order', async () => {
    const answers = [
      answer(2, 'latest', { id: 2 }),
      answer(2, 'bad', { id: 4, last_date: 'bad' }),
      answer(2, 'highest', { id: 9, last_date: '2026-10-01' }),
    ]

    for (const order of [answers, [...answers].reverse(), [answers[1], answers[0], answers[2]]]) {
      expect(await prepare([answer(1, 'true'), ...order])).toMatchObject({
        kind: 'save',
        submission: { companyName: 'highest' },
      })
    }
  })

  it.each([undefined, '', '   '])('flags missing or blank expertise as a Q302 error: %s', async (value) => {
    const answers = complete().filter((item) => item.form_question_id !== 8)
    if (value !== undefined) {
      answers.push(answer(8, value))
    }

    expect(await prepare(answers)).toMatchObject({
      kind: 'save',
      submission: {
        validationStatus: 'invalid',
        validationIssues: {
          errors: expect.arrayContaining([
            expect.objectContaining({
              field: 'expertiseDescription',
              questionRef: 'FORM-ECCC-001-Q302',
              message: 'Expertise description is required',
            }),
          ]),
        },
      },
    })
  })

  it.each([{ cityAnswers: [] }, { cityAnswers: [answer(7, '  ')] }])(
    'flags missing or blank city as a Q104 error: $cityAnswers',
    async ({ cityAnswers }) => {
      const result = await prepare([...complete().filter((item) => item.form_question_id !== 7), ...cityAnswers])

      expect(result).toMatchObject({
        kind: 'save',
        submission: {
          validationStatus: 'invalid',
          validationIssues: {
            errors: expect.arrayContaining([
              expect.objectContaining({ field: 'city', questionRef: 'FORM-ECCC-001-Q104' }),
            ]),
          },
        },
      })
    },
  )

  it('saves raw answers with entity fields, preserving unknown questions as warnings', async () => {
    const result = await prepare([...complete(), answer(6, 'extra'), answer(999, 'unknown')])

    expect(result).toMatchObject({ kind: 'save', submission: { validationStatus: 'valid' } })

    if (result.kind !== 'save') {
      throw new Error('Expected save')
    }

    expect(result.submission.answers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ questionRef: 'FORM-ECCC-001-Q101', field: 'nameNational', value: 'National name' }),
        expect.objectContaining({ questionRef: 'EXTRA', field: null, value: 'extra' }),
        expect.objectContaining({ questionRef: null, field: null, value: 'unknown' }),
      ]),
    )
    expect(result.submission.validationIssues.warnings).toHaveLength(2)
  })

  it('keeps Q114 text handling separate from Q501 eligibility', async () => {
    expect(
      await prepare([...complete(), answer(5, 'I accept the Confidentiality and Data Protection Notes')]),
    ).toMatchObject({ kind: 'save', submission: { validationStatus: 'valid' } })
    expect(await prepare([answer(5, 'I accept the Confidentiality and Data Protection Notes')])).toMatchObject({
      kind: 'remove',
      failed: false,
    })
  })

  it.each(['false', '0', 'no'])('removes unconfirmed submissions: %s', async (value) => {
    expect(await prepare([answer(1, value)])).toMatchObject({ kind: 'remove', failed: false })
  })

  it.each([
    { answers: [answer(1, 'unrecognized')] },
    { answers: [answer(1, 'true', { last_date: 'bad' })] },
    { answers: [answer(1, 'true'), { broken: true }] },
    { answers: [answer(1, 'true', { user_id: 9 })] },
  ])('removes structurally unusable submissions: $answers', async ({ answers }) => {
    expect(await prepare(answers)).toMatchObject({ kind: 'remove', failed: true })
  })

  it('attributes website, missing English name and metadata errors to questions', async () => {
    const result = await prepare([answer(1, 'true'), answer(2, ''), answer(4, 'not-a-url')])

    if (result.kind !== 'save') {
      throw new Error('Expected save')
    }

    expect(result.submission.validationStatus).toBe('invalid')
    expect(result.submission.validationIssues.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'website', questionRef: 'FORM-ECCC-001-Q107' }),
        expect.objectContaining({ field: 'name', questionRef: 'FORM-ECCC-001-Q101.b' }),
        expect.objectContaining({ field: 'companyName', questionRef: 'FORM-ECCC-001-Q101' }),
      ]),
    )
  })

  it('preserves previous data when the user endpoint cannot be fetched', async () => {
    expect(await prepare(complete(), vi.fn().mockRejectedValue(new Error('Timeout')))).toMatchObject({
      kind: 'preserve',
      failed: true,
    })
  })

  it('stores invalid user email issues without a question reference', async () => {
    const parsed = z.object({ email: z.string().email() }).safeParse({ email: 'invalid' })
    if (parsed.success) {
      throw new Error('Expected invalid email')
    }

    const result = await prepare(complete(), vi.fn().mockRejectedValue(parsed.error))

    if (result.kind !== 'save') {
      throw new Error('Expected save')
    }
    const issues = result.submission.validationIssues.errors.filter((issue) => issue.field === 'userEmail')

    expect(issues).toHaveLength(1)
    expect(issues[0].questionRef).toBeUndefined()
  })
})
