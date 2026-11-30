import { getApiClient } from '@/lib/api-client'
import { ApiClientError } from '@/lib/errors'
import { NextResponse } from 'next/server'
import { logger } from '@/lib/logger'
import { getSessionManager } from '@/lib/session'

export async function GET() {
  const apiClient = getApiClient()
  const session = getSessionManager()

  try {
    const user = await apiClient.getCurrentUser()

    if (!user) {
      await session.destroy()
      return NextResponse.json({ error: 'User not found' }, { status: 401 })
    }

    return NextResponse.json({ data: user })
  } catch (e) {
    if (e instanceof ApiClientError && e.statusCode === 401) {
      await session.destroy()
      return NextResponse.json({ error: 'Please log in again.' }, { status: 401 })
    }

    logger.error(e)
    return NextResponse.json({ error: 'Unable to check your session. Please try again.' }, { status: 503 })
  }
}
