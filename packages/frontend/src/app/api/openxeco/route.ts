import { NextResponse } from 'next/server'
import { handleRouteError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { getApiClient } from '@/lib/api-client'
import type { OxeConnectionStatusResponse } from '@/types'

export async function GET() {
  try {
    const apiClient = getApiClient()
    const response = await apiClient.get<OxeConnectionStatusResponse>('/openxeco', { credentials: 'include' })

    return NextResponse.json(response)
  } catch (e) {
    const error = handleRouteError(e, logger)
    return NextResponse.json(error, { status: error.statusCode })
  }
}
