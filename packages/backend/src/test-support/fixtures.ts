import type { Env } from '../types.js'

export const getTestEnvironment = (overrides?: Partial<Env>): Env => ({
  NODE_ENV: 'test',
  PORT: 3001,
  HOST: '127.0.0.1',
  DATABASE_URL: 'postgres://test:test@localhost:5432/test',
  JWT_SECRET: 'test-secret-that-is-at-least-32-characters',
  JWT_EXPIRES_IN: '5m',
  JWT_REFRESH_EXPIRES_IN: '7d',
  ATLAS_BASE_URL: 'https://atlas.example/api',
  ATLAS_API_KEY: 'atlas-api-key',
  OXE_BASE_URL: 'https://openxeco.example.test/api/',
  OXE_FORM_ID: 10,
  FRONTEND_URL: 'htts://frontend.example.com',
  FRONTEND_PUBLIC_URL: 'htts://frontend.example.com',
  ...overrides,
})
