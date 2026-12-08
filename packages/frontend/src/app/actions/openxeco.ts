'use server'

import type {
  ActionState,
  ActionStateWithErrors,
  EntityFormData,
  OxeQuestionsResult,
  OxeSubmissionsResult,
} from '@/types'
import { getApiClient } from '@/lib/api-client'
import { entitySchema, loginSchema } from '@/schema'
import { ApiClientError } from '@/lib/errors'
import { z } from 'zod'

const isOpenXecoUnconfigured = (
  error: unknown,
): error is ApiClientError & { payload: { reason: 'openxeco_not_configured' } } =>
  error instanceof ApiClientError && error.payload?.reason === 'openxeco_not_configured'

const importFieldIssuesSchema = z.array(
  z.object({ path: z.array(z.union([z.string(), z.number()])), message: z.string() }),
)

export type OxeDraftImportState =
  | { success: true; entityId: string }
  | { success: false; error: string; fieldIssues?: z.infer<typeof importFieldIssuesSchema> }

export const oxeImportDraft = async (
  id: string,
  _previous: OxeDraftImportState | null,
  values: EntityFormData,
): Promise<OxeDraftImportState> => {
  if (!z.string().uuid().safeParse(id).success) {
    return { success: false, error: 'Invalid submission ID. Return to the submissions list.' }
  }

  const body = entitySchema.safeParse({ ...values, status: 'draft' })
  if (!body.success) {
    return { success: false, error: 'Check the highlighted fields and try again.', fieldIssues: body.error.issues }
  }

  try {
    const result = await getApiClient().post<{ data: { entityId: string } }>(`/openxeco/submissions/${id}`, body.data, {
      credentials: 'include',
    })
    return { success: true, entityId: result.data.entityId }
  } catch (error) {
    if (error instanceof ApiClientError) {
      if (isOpenXecoUnconfigured(error)) {
        return { success: false, error: error.message }
      }
      if (error.statusCode === 400) {
        const issues = importFieldIssuesSchema.safeParse(error.payload?.issues)
        if (issues.success && issues.data.length) {
          return { success: false, error: 'Check the highlighted fields and try again.', fieldIssues: issues.data }
        }
      }
      if (error.statusCode === 404) {
        return { success: false, error: 'This submission is no longer available. Return to the submissions list.' }
      }
      if (error.statusCode === 409) {
        return { success: false, error: 'This submission can no longer be imported. Check its status in the list.' }
      }
      if (error.statusCode === 401 || error.statusCode === 403) {
        return { success: false, error: 'Your connector session could not authorize this import.' }
      }
    }
    return { success: false, error: 'Unable to import this submission. Please try again.' }
  }
}

type OxeBulkImportResult = {
  created: { submissionId: string; entityId: string }[]
  skipped: { submissionId: string; reason: string }[]
  failed: { submissionId: string; reason: string }[]
}

export type OxeBulkImportState =
  | { success: true; data: OxeBulkImportResult; message?: string }
  | { success: false; error: string }

export const oxeImportSelectedSubmissions = async (candidateIds: string[]): Promise<OxeBulkImportState> => {
  const ids = z.array(z.string().uuid()).min(1).safeParse(candidateIds)
  if (!ids.success) {
    return { success: false, error: 'Select at least one valid submission.' }
  }

  try {
    const result = await getApiClient().post<{ data: OxeBulkImportResult; message?: string }>(
      '/openxeco/submissions/import-bulk',
      { candidateIds: ids.data },
      { credentials: 'include' },
    )
    return { success: true, ...result }
  } catch (error) {
    if (isOpenXecoUnconfigured(error)) {
      return { success: false, error: error.message }
    }
    if (error instanceof ApiClientError && (error.statusCode === 401 || error.statusCode === 403)) {
      return { success: false, error: 'Your connector session could not authorize this import.' }
    }
    return { success: false, error: 'Unable to confirm the bulk import outcome. Check the queue before trying again.' }
  }
}

export const oxeRejectSubmission = async (
  id: string,
  _previous: ActionState | null,
  formData: FormData,
): Promise<ActionState> => {
  if (!z.string().uuid().safeParse(id).success) {
    return { success: false, error: 'Invalid submission ID. Return to the submissions list.' }
  }

  const reason = formData.get('rejectionReason')
  if (reason !== null && typeof reason !== 'string') {
    return { success: false, error: 'Enter the rejection reason as text.' }
  }

  try {
    await getApiClient().patch(
      `/openxeco/submissions/${id}`,
      { importStatus: 'rejected', rejectionReason: reason?.trim() || undefined },
      { credentials: 'include' },
    )
    return { success: true, message: 'Submission rejected.' }
  } catch (error) {
    if (error instanceof ApiClientError) {
      if (isOpenXecoUnconfigured(error)) {
        return { success: false, error: error.message }
      }
      if (error.statusCode === 404) {
        return { success: false, error: 'This submission is no longer available. Return to the submissions list.' }
      }
      if (error.statusCode === 409) {
        return { success: false, error: 'This submission has already been imported and cannot be rejected.' }
      }
      if (error.statusCode === 401 || error.statusCode === 403) {
        return { success: false, error: 'Your connector session could not authorize this rejection.' }
      }
    }
    return { success: false, error: 'Unable to reject this submission. Please try again.' }
  }
}

export const oxeConnect = async (
  _initialState: unknown,
  formData: FormData,
): Promise<ActionStateWithErrors & { email: string }> => {
  const loginData = loginSchema.safeParse({ email: formData.get('email'), password: formData.get('password') })

  if (!loginData.success) {
    return {
      success: false,
      error: 'Please check the highlighted fields.',
      fieldErrors: { ...loginData.error.flatten().fieldErrors },
      email: String(formData.get('email') || ''),
    }
  }

  try {
    const apiClient = getApiClient()
    await apiClient.post('/openxeco/connect', { ...loginData.data }, { credentials: 'include' })
    return {
      success: true,
      message: 'User successfully connected to openXeco.',
      email: loginData.data.email,
    }
  } catch (error) {
    let message = 'Unable to complete the openXeco connection. Please try again.'
    if (isOpenXecoUnconfigured(error)) {
      message = error.message
    } else if (error instanceof ApiClientError && error.payload?.reason === 'invalid_openxeco_credentials') {
      message = 'Invalid email or password. Please try again.'
    } else if (error instanceof ApiClientError && error.statusCode === 502) {
      message = 'Unable to connect to openXeco. Check your email and password or try again later.'
    } else if (
      (error instanceof ApiClientError && [503, 504].includes(error.statusCode)) ||
      error instanceof TypeError ||
      (error instanceof Error && ['AbortError', 'TimeoutError'].includes(error.name))
    ) {
      message = 'The connection service is unavailable. Please try again.'
    } else if (error instanceof ApiClientError && error.statusCode === 401) {
      message = 'Your connector session could not be authenticated. Please sign in again.'
    } else if (error instanceof ApiClientError && error.statusCode === 403) {
      message = 'You do not have permission to connect to openXeco.'
    }

    return {
      success: false,
      error: message,
      email: loginData.data.email,
    }
  }
}

export const oxeCheckQuestions = async (
  _initialState: unknown,
  _formData: FormData,
): Promise<ActionStateWithErrors & { data?: OxeQuestionsResult }> => {
  const apiClient = getApiClient()
  try {
    const response = await apiClient.get<{ data: OxeQuestionsResult }>('/openxeco/questions/sync', {
      credentials: 'include',
    })

    return {
      success: true,
      message: 'Check questions result',
      data: response.data,
    }
  } catch (e) {
    return {
      success: false,
      error: `Unable to check questions. Reason ${(e as Error).message}`,
    }
  }
}

export const oxeRefreshSubmissions = async (
  _initialState: unknown,
  _formData: FormData,
): Promise<ActionStateWithErrors & { data?: OxeSubmissionsResult }> => {
  const apiClient = getApiClient()

  try {
    const response = await apiClient.post<{ data: OxeSubmissionsResult }>(
      '/openxeco/submissions',
      {},
      {
        credentials: 'include',
      },
    )

    return {
      success: true,
      message: `Refreshed submissions. Valid: ${response.data.valid}. Invalid: ${response.data.invalid}. Removed: ${response.data.removed}. Failed: ${response.data.failed}.`,
      data: response.data,
    }
  } catch (e) {
    return {
      success: false,
      error: `Unable to refresh submissions. Reason ${(e as Error).message}`,
    }
  }
}

export const oxeDisconnect = async (_initialState: unknown, _formData: FormData): Promise<ActionStateWithErrors> => {
  const apiClient = getApiClient()
  try {
    await apiClient.post('/openxeco/disconnect', {}, { credentials: 'include' })
    return {
      success: true,
      message: 'User successfully disconnected.',
    }
  } catch (error) {
    if (isOpenXecoUnconfigured(error)) {
      return { success: false, error: error.message }
    }
    return {
      success: false,
      error: 'Error logging out.',
    }
  }
}
