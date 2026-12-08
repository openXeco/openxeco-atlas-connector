import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'
import type { SQL } from 'drizzle-orm'
import { oxeGetAnswers } from './get-answers.js'
import { oxeSubmissions, taxonomies } from '@/db/schema.js'
import type { DB } from '@/types.js'
import { makeLogger } from '@/actions/atlas/test-support/fakes.js'
import { requiredEntityTaxonomies } from '@/actions/atlas/test-support/fixtures.js'

const mocks = vi.hoisted(() => ({
  getAnswers: vi.fn(),
  getQuestions: vi.fn(),
  getUser: vi.fn(),
  createOxeLog: vi.fn(),
}))
vi.mock('@/actions/openxeco/internal/get-answers.js', () => ({ getAnswers: mocks.getAnswers }))
vi.mock('@/actions/openxeco/internal/get-questions.js', () => ({ getQuestions: mocks.getQuestions }))
vi.mock('@/actions/openxeco/internal/get-user.js', () => ({ getUser: mocks.getUser }))
vi.mock('@/actions/openxeco/internal/create-log.js', () => ({ createOxeLog: mocks.createOxeLog }))

type Row = { sourceUserId: number; importStatus: 'pending' | 'imported' | 'rejected' }

const makeDatabase = (initial: Row[], beforeTransaction?: (rows: Row[]) => void) => {
  let rows = initial.map((row) => ({ ...row }))
  const writes: unknown[] = []
  const deletions: number[] = []
  const guards: string[] = []
  const dialect = new PgDialect()
  const transaction = vi.fn(async (callback: (tx: DB) => Promise<void>) => {
    beforeTransaction?.(rows)
    const staged = rows.map((row) => ({ ...row }))
    const tx = {
      select: () => ({ from: () => ({ for: async () => staged.map((row) => ({ ...row })) }) }),
      insert: () => ({
        values: (value: Row) => ({
          onConflictDoUpdate: (options: { setWhere: SQL }) => ({
            returning: async () => {
              guards.push(dialect.sqlToQuery(options.setWhere).sql)
              const previous = staged.find((row) => row.sourceUserId === value.sourceUserId)
              if (previous && previous.importStatus !== 'pending') {
                return []
              }
              writes.push(value)
              if (previous) {
                Object.assign(previous, value)
              } else {
                staged.push(value)
              }
              return [{ sourceUserId: value.sourceUserId }]
            },
          }),
        }),
      }),
      delete: () => ({
        where: (condition: SQL) => ({
          returning: async () => {
            const query = dialect.sqlToQuery(condition)
            guards.push(query.sql)
            const ids = query.params.filter((value): value is number => typeof value === 'number')
            const removed = staged.filter((row) => ids.includes(row.sourceUserId) && row.importStatus === 'pending')
            for (const row of removed) {
              staged.splice(staged.indexOf(row), 1)
              deletions.push(row.sourceUserId)
            }
            return removed
          },
        }),
      }),
    }
    await callback(tx as unknown as DB)
    rows = staged
  })
  const db = {
    select: () => ({
      from: async (table: unknown) => {
        if (table === oxeSubmissions) {
          return rows.map((row) => ({ ...row }))
        }
        if (table === taxonomies) {
          return requiredEntityTaxonomies
        }
        throw new Error('Unexpected table')
      },
    }),
    transaction,
  } as unknown as DB
  return { db, transaction, writes, deletions, guards, rows: () => rows }
}
const answers = (user_id: number, confirmed = 'true') => [
  { id: 1, form_question_id: 1, user_id, value: confirmed, last_date: '2026-11-01', sys_date: '2026-11-01' },
  { id: 2, form_question_id: 2, user_id, value: 'Company', last_date: '2026-11-01', sys_date: '2026-11-01' },
  { id: 3, form_question_id: 3, user_id, value: 'Company EN', last_date: '2026-11-01', sys_date: '2026-11-01' },
  { id: 4, form_question_id: 4, user_id, value: 'Luxembourg', last_date: '2026-11-01', sys_date: '2026-11-01' },
  { id: 5, form_question_id: 5, user_id, value: 'Security research', last_date: '2026-11-01', sys_date: '2026-11-01' },
  { id: 6, form_question_id: 6, user_id, value: 'Luxembourg', last_date: '2026-11-01', sys_date: '2026-11-01' },
  { id: 7, form_question_id: 7, user_id, value: 'Research', last_date: '2026-11-01', sys_date: '2026-11-01' },
]
const logger = makeLogger().logger
beforeEach(() => {
  vi.resetAllMocks()
  mocks.getQuestions.mockResolvedValue([
    { id: 1, reference: 'FORM-ECCC-001-Q501' },
    { id: 2, reference: 'FORM-ECCC-001-Q101' },
    { id: 3, reference: 'FORM-ECCC-001-Q101.b' },
    { id: 4, reference: 'FORM-ECCC-001-Q104' },
    { id: 5, reference: 'FORM-ECCC-001-Q302' },
    { id: 6, reference: 'FORM-ECCC-001-Q102' },
    { id: 7, reference: 'FORM-ECCC-001-Q301' },
  ])
  mocks.getUser.mockResolvedValue({ email: 'user@example.com' })
})
describe('oxeGetAnswers reconciliation', () => {
  it('isolates failures, removes absent/incomplete/broken pending rows, and skips processed users', async () => {
    const fake = makeDatabase([
      { sourceUserId: 1, importStatus: 'pending' },
      { sourceUserId: 2, importStatus: 'pending' },
      { sourceUserId: 3, importStatus: 'pending' },
      { sourceUserId: 4, importStatus: 'pending' },
      { sourceUserId: 5, importStatus: 'pending' },
      { sourceUserId: 6, importStatus: 'imported' },
      { sourceUserId: 7, importStatus: 'rejected' },
      { sourceUserId: 8, importStatus: 'imported' },
    ])
    mocks.getAnswers.mockResolvedValue(
      new Map<number, unknown[]>([
        [1, answers(1)],
        [2, answers(2, 'false')],
        [3, [{ user_id: 3, broken: true }]],
        [4, answers(4)],
        [6, answers(6, 'false')],
        [7, answers(7, 'false')],
        [9, answers(9)],
        [10, answers(10).filter((answer) => answer.form_question_id !== 3)],
      ]),
    )
    mocks.getUser.mockImplementation(async (_localId, sourceId) => {
      if (sourceId === 4) {
        throw new Error('Timeout')
      }
      return { email: 'user@example.com' }
    })
    const result = await oxeGetAnswers({ id: 'local-user', db: fake.db, logger })
    expect(result).toMatchObject({
      success: true,
      data: {
        inserted: 2,
        updated: 1,
        valid: 2,
        invalid: 1,
        skippedProcessed: 2,
        skippedIncomplete: 1,
        removed: 3,
        removedIncomplete: 1,
        failed: 2,
        failures: [expect.objectContaining({ sourceUserId: 3 }), expect.objectContaining({ sourceUserId: 4 })],
      },
    })
    expect(fake.deletions.sort()).toEqual([2, 3, 5])
    expect(
      fake
        .rows()
        .map((row) => row.sourceUserId)
        .sort((a, b) => a - b),
    ).toEqual([1, 4, 6, 7, 8, 9, 10])
    expect(mocks.getUser.mock.calls.map((call) => call[1])).toEqual([1, 4, 9, 10])
    expect(fake.guards.every((sql) => sql.includes('"oxe_submissions"."import_status"'))).toBe(true)
    expect(mocks.createOxeLog).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'warn', details: expect.objectContaining({ failed: 2 }) }),
      expect.anything(),
    )
  })

  it('rechecks status inside the transaction before overwriting or removing a submission', async () => {
    const fake = makeDatabase(
      [
        { sourceUserId: 1, importStatus: 'pending' },
        { sourceUserId: 2, importStatus: 'pending' },
      ],
      (rows) => {
        rows[0].importStatus = 'imported'
        rows[1].importStatus = 'rejected'
      },
    )
    mocks.getAnswers.mockResolvedValue(new Map([[1, answers(1)]]))
    expect(await oxeGetAnswers({ id: 'local', db: fake.db, logger })).toMatchObject({
      success: true,
      data: { skippedProcessed: 1, removed: 0, inserted: 0, updated: 0 },
    })
    expect(fake.writes).toHaveLength(0)
    expect(fake.deletions).toHaveLength(0)
  })

  it('reconciles an empty authoritative snapshot by deleting only pending rows', async () => {
    const fake = makeDatabase([
      { sourceUserId: 1, importStatus: 'pending' },
      { sourceUserId: 2, importStatus: 'imported' },
    ])
    mocks.getAnswers.mockResolvedValue(new Map())
    expect(await oxeGetAnswers({ id: 'local', db: fake.db, logger })).toMatchObject({
      success: true,
      data: { removed: 1 },
    })
    expect(fake.rows()).toEqual([{ sourceUserId: 2, importStatus: 'imported' }])
  })

  it.each(['answers', 'questions', 'missing-confirmation', 'duplicate-reference'])(
    'does not mutate submissions when a shared prerequisite fails: %s',
    async (failure) => {
      const fake = makeDatabase([{ sourceUserId: 1, importStatus: 'pending' }])
      mocks.getAnswers.mockResolvedValue(new Map())
      if (failure === 'answers') {
        mocks.getAnswers.mockRejectedValue(new Error('Unavailable'))
      }
      if (failure === 'questions') {
        mocks.getQuestions.mockRejectedValue(new Error('Unavailable'))
      }
      if (failure === 'missing-confirmation') {
        mocks.getQuestions.mockResolvedValue([])
      }
      if (failure === 'duplicate-reference') {
        mocks.getQuestions.mockResolvedValue([
          { id: 1, reference: 'FORM-ECCC-001-Q501' },
          { id: 2, reference: 'FORM-ECCC-001-Q501' },
        ])
      }
      expect(await oxeGetAnswers({ id: 'local', db: fake.db, logger })).toMatchObject({ success: false })
      expect(fake.transaction).not.toHaveBeenCalled()
      expect(fake.rows()).toEqual([{ sourceUserId: 1, importStatus: 'pending' }])
    },
  )

  it('rolls back reconciliation if the transactional log cannot be written', async () => {
    const fake = makeDatabase([{ sourceUserId: 1, importStatus: 'pending' }])
    mocks.getAnswers.mockResolvedValue(new Map())
    mocks.createOxeLog.mockRejectedValue(new Error('Database failure'))
    expect(await oxeGetAnswers({ id: 'local', db: fake.db, logger })).toMatchObject({ success: false })
    expect(fake.rows()).toEqual([{ sourceUserId: 1, importStatus: 'pending' }])
  })
})
