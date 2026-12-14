import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getAnswers } from './get-answers.js'
import { makeLogger } from '@/actions/atlas/test-support/fakes.js'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/config/index.js', () => ({ config: { OXE_FORM_ID: 12 } }))

vi.mock('@/actions/openxeco/utils/openxeco-session.js', () => ({ getOxeSessionManager: () => ({ get }) }))

beforeEach(() => vi.resetAllMocks())

describe('getAnswers snapshot boundary', () => {
  const logger = makeLogger().logger
  it('groups source users while leaving submission-specific malformed data for isolated validation', async () => {
    get.mockResolvedValue([
      { user_id: 7, broken: true },
      { user_id: 8, value: 'x' },
      { user_id: 7, value: 'y' },
    ])
    const grouped = await getAnswers('local', logger)
    expect(grouped.get(7)).toHaveLength(2)
    expect(grouped.get(7)).toMatchObject([
      {
        broken: true,
        user_id: 7,
      },
      {
        user_id: 7,
        value: 'y',
      },
    ])
    expect(grouped.get(8)).toHaveLength(1)
    expect(get).toHaveBeenCalledWith('local', '/form/get_form_answers?form_id=12')
  })

  it.each([null, {}, { data: [] }, [{ value: 'unassignable' }], [{ user_id: 0 }]])(
    'rejects a snapshot that cannot safely identify users: %j',
    async (response) => {
      get.mockResolvedValue(response)
      await expect(getAnswers('local', logger)).rejects.toThrow()
    },
  )

  it('accepts an empty snapshot', async () => {
    get.mockResolvedValue([])
    expect(await getAnswers('local', logger)).toEqual(new Map())
  })
})
