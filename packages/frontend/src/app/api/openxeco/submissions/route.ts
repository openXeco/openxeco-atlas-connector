import { NextResponse } from 'next/server'
import { handleRouteError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { getApiClient } from '@/lib/api-client'

export async function GET() {
  try {
    const apiClient = getApiClient()
    const response = await apiClient.get<{ data: unknown[] }>('/openxeco/submissions', { credentials: 'include' })

    return NextResponse.json({ ...response })
  } catch (e) {
    const error = handleRouteError(e, logger)
    return NextResponse.json(error, { status: error.statusCode })
  }
}
