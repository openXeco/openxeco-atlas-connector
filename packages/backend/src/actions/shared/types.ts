import type { Logger } from '@/types.js'
import type { RequestInit, Response } from 'undici'

export interface ExternalApiError extends Error {
  readonly status: number
  readonly errors?: unknown[]
}

export type ExternalApiRequestOptions<R> = {
  fetchOptions?: RequestInit
  logger: Logger
  maxRetries?: number
  timeout?: number
  parseResponse?: (response: Response) => Promise<R>
}
