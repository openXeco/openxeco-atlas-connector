import Fastify from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import { envSchema } from '@/config/schema.js'
import { getTestEnvironment } from '@/test-support/fixtures.js'
import { oxeRoutes } from './openxeco.js'

const { config, oxeActions } = vi.hoisted(() => ({
  config: { OXE_BASE_URL: undefined as string | undefined, OXE_FORM_ID: undefined as number | undefined },
  oxeActions: vi.fn(() => ({ getSubmissions: async () => ({ data: { submissions: [] } }) })),
}))

vi.mock('@/config/index.js', () => ({ config }))
vi.mock('@/config/database.js', () => ({ db: {} }))
vi.mock('@/actions/openxeco/index.js', () => ({ oxeActions }))
vi.mock('@/middleware/auth.js', () => ({ authenticate: async () => {} }))

describe('openXeco route availability', () => {
  it.each([
    [undefined, undefined],
    ['https://example.test', undefined],
    [undefined, '10'],
    ['', ''],
    ['https://example.test', ' '],
  ])('disables openXeco with URL %s and form %s', async (url, form) => {
    const parsed = envSchema.parse({ ...getTestEnvironment(), OXE_BASE_URL: url, OXE_FORM_ID: form })
    Object.assign(config, { OXE_BASE_URL: parsed.OXE_BASE_URL, OXE_FORM_ID: parsed.OXE_FORM_ID })
    const app = Fastify()
    try {
      await app.register(oxeRoutes, { prefix: '/openxeco' })
      expect(oxeActions).not.toHaveBeenCalled()
      for (const [method, path] of [
        ['GET', ''],
        ['POST', '/connect'],
        ['PATCH', '/submissions/1'],
      ] as const) {
        const response = await app.inject({ method, url: `/openxeco${path}` })
        expect(response.statusCode).toBe(503)
        expect(response.json().reason).toBe('openxeco_not_configured')
      }
    } finally {
      await app.close()
    }
  })

  it('serves configured routes', async () => {
    Object.assign(config, { OXE_BASE_URL: 'https://example.test', OXE_FORM_ID: 10 })
    const app = Fastify()
    try {
      await app.register(oxeRoutes, { prefix: '/openxeco' })
      const response = await app.inject({ method: 'GET', url: '/openxeco/submissions' })
      expect(response.statusCode).toBe(200)
      expect(response.json().data).toEqual([])
    } finally {
      await app.close()
    }
  })
})
