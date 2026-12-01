import type { SWRConfiguration } from 'swr'
import { ApiClientError } from '@/lib/errors'

export async function apiFetcher<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
    },
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'An error occurred' }))
    const message =
      typeof error?.message === 'string'
        ? error.message
        : typeof error?.error === 'string'
          ? error.error
          : 'An error occurred'
    throw new ApiClientError(message, response.status)
  }

  return response.json()
}

export const swrDefaultOptions: SWRConfiguration = {
  revalidateOnFocus: false,
  refreshInterval: 60000,
}
