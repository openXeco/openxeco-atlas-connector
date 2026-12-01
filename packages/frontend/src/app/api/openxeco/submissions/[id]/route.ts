'use server'

import { type NextRequest, NextResponse } from 'next/server'
import { getApiClient } from '@/lib/api-client'
import type { OxeSubmissionDetail } from '@/types'
import { handleRouteError } from '@/lib/errors'
import { logger } from '@/lib/logger'

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/openxeco/submissions/[id]'>) {
  const { id } = await ctx.params

  try {
    const apiClient = getApiClient()
    const submissionRes = await apiClient.get<{ data: OxeSubmissionDetail }>(`/openxeco/submissions/${id}`, {
      credentials: 'include',
    })

    return NextResponse.json({ data: submissionRes.data })
  } catch (e) {
    const error = handleRouteError(e, logger)
    return NextResponse.json(error, { status: error.statusCode })
  }
}
