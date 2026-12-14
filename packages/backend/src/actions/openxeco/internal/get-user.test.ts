import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ZodError } from 'zod'
import { getUser } from '@/actions/openxeco/internal/get-user.js'
import { makeLogger } from '@/actions/atlas/test-support/fakes.js'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/config/index.js', () => ({ config: {} }))
vi.mock('@/actions/openxeco/utils/openxeco-session.js', () => ({
  getOxeSessionManager: () => ({ get }),
}))

describe('getUser', () => {
  const logger = makeLogger().logger

  beforeEach(() => vi.resetAllMocks())

  it('fetches the source user with the connector user session and preserves response fields', async () => {
    const user = { id: 397, email: 'company@example.com', name: 'Company' }
    get.mockResolvedValue(user)

    await expect(getUser('connector-user', 397, logger)).resolves.toEqual(user)
    expect(get).toHaveBeenCalledWith('connector-user', '/user/get_user/397')
  })

  it.each([{}, { email: null }, { email: 'invalid' }])('rejects an invalid user email response: %j', async (user) => {
    get.mockResolvedValue(user)
    await expect(getUser('connector-user', 397, logger)).rejects.toBeInstanceOf(ZodError)
  })

  it.each([0, -1, 1.5, Number.NaN])('rejects an invalid source user ID before requesting: %s', async (id) => {
    await expect(getUser('connector-user', id, logger)).rejects.toBeInstanceOf(ZodError)
    expect(get).not.toHaveBeenCalled()
  })

  it('propagates upstream errors to the calling action', async () => {
    const error = new Error('OpenXeco unavailable')
    get.mockRejectedValue(error)
    await expect(getUser('connector-user', 397, logger)).rejects.toBe(error)
  })
})
