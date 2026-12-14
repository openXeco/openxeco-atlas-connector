import { describe, expect, it, vi } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'
import { oxeGetQuestions } from '@/actions/openxeco/get-questions.js'
import { QUESTION_TO_ENTITY_MAPPING } from '@/actions/openxeco/constants.js'
import { oxeLogs, type OxeLog } from '@/db/schema.js'
import { makeLogger } from '@/actions/atlas/test-support/fakes.js'
import type { DB } from '@/types.js'

const makeDatabase = (logs: OxeLog[] = []) => {
  const limit = vi.fn().mockResolvedValue(logs)
  const orderBy = vi.fn().mockReturnValue({ limit })
  const where = vi.fn().mockReturnValue({ orderBy })
  const from = vi.fn().mockReturnValue({ where })
  const select = vi.fn().mockReturnValue({ from })
  return { db: { select } as unknown as DB, from, where, orderBy, limit }
}

describe('oxeGetQuestions', () => {
  const logger = makeLogger().logger
  const expectedQuestions = QUESTION_TO_ENTITY_MAPPING.flatMap((question) => [question, ...(question.children ?? [])])

  it('returns flattened local mappings and the latest check log, including its stored result', async () => {
    const log: OxeLog = {
      id: 'check-1',
      operation: 'check-questions',
      level: 'warn',
      message: 'Taxonomies differ',
      details: { success: false, total: 48, missing: [], removed: [], taxonomies: [] },
      createdAt: new Date('2026-11-02T12:00:00Z'),
    }
    const fake = makeDatabase([log])

    const result = await oxeGetQuestions({ db: fake.db, logger })
    expect(result).toEqual({
      success: true,
      data: { questions: expectedQuestions, lastCheck: log },
    })
    if (!result.success) {
      throw new Error('Expected successful question retrieval')
    }
    const questions = result.data.questions
    expect(questions.filter((question) => question.questionRef.startsWith('FORM-ECCC-001-Q303.1.'))).toHaveLength(15)
    expect(questions).toContainEqual(
      expect.objectContaining({
        questionRef: 'FORM-ECCC-001-Q303.1.1',
        entityField: 'thematicAreaIds',
      }),
    )
    expect(new Set(questions.map((question) => question.questionRef)).size).toBe(questions.length)
    expect(fake.from).toHaveBeenCalledWith(oxeLogs)
    const dialect = new PgDialect()
    expect(dialect.sqlToQuery(fake.where.mock.calls[0][0])).toMatchObject({
      sql: '"oxe_logs"."operation" = $1',
      params: ['check-questions'],
    })
    expect(fake.orderBy.mock.calls[0].map((sql) => dialect.sqlToQuery(sql).sql)).toEqual([
      '"oxe_logs"."created_at" desc',
      '"oxe_logs"."id" desc',
    ])
    expect(fake.limit).toHaveBeenCalledWith(1)
  })

  it('returns the local mappings and null when no check has been logged', async () => {
    const fake = makeDatabase()
    await expect(oxeGetQuestions({ db: fake.db, logger })).resolves.toEqual({
      success: true,
      data: { questions: expectedQuestions, lastCheck: null },
    })
  })

  it('returns an action error if reading the latest check fails', async () => {
    const fake = makeDatabase()
    const error = new Error('Database unavailable')
    fake.limit.mockRejectedValue(error)
    await expect(oxeGetQuestions({ db: fake.db, logger })).resolves.toMatchObject({
      success: false,
      code: 'unexpected',
      error,
    })
  })
})
