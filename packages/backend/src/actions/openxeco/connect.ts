import type { ActionResult, ActionArgsWithDb } from '@/types.js'
import type { OxeActionDependencies } from '@/actions/openxeco/types.js'
import { loginSchema } from '@/actions/auth/common.js'
import { createOxeLog } from '@/actions/openxeco/internal/create-log.js'
import { OxeApiError } from '@/actions/openxeco/utils/openxeco-api-error.js'

export const oxeConnect = async ({
  dependencies: { oxeSessionManager },
  data: { email, password },
  id: userId,
  db,
  logger,
}: ActionArgsWithDb<{ email: string; password: string }, OxeActionDependencies>): Promise<ActionResult> => {
  try {
    if (!userId || !email || !password) {
      return {
        success: false,
        code: 'validation',
        message: 'userId, email and password are required.',
      }
    }

    const credentials = loginSchema.safeParse({ email, password })
    if (!credentials.success) {
      return { success: false, code: 'validation', error: credentials.error }
    }

    try {
      await oxeSessionManager.connect(userId, credentials.data)
    } catch (error) {
      if (error instanceof OxeApiError && error.status === 401) {
        return {
          success: false,
          code: 'validation',
          message: 'Invalid openXeco email or password.',
          additionalPayload: { reason: 'invalid_openxeco_credentials' },
        }
      }

      if (
        error instanceof OxeApiError ||
        (error instanceof Error &&
          ['API transport error', 'API request timed out', 'API returned an invalid JSON response'].includes(
            error.message,
          ))
      ) {
        logger.error(error, 'Failed to connect to openXeco.')
        return {
          success: false,
          code: 'external',
          // openXeco can return 500 for both rejected credentials and service failures.
          message: 'Unable to connect to openXeco. Check your email and password or try again later.',
          error: error as Error,
        }
      }

      throw error
    }

    await createOxeLog(
      { level: 'info', message: 'Connected to openXeco', details: { email }, operation: 'connect' },
      db,
    )

    return { success: true, message: 'Login to openXeco successfully!' }
  } catch (e) {
    logger.error(e, 'Unexpected openXeco connection failure.')
    return {
      success: false,
      code: 'unexpected',
      message: 'Unable to complete the openXeco connection. Please try again.',
      error: e as Error,
    }
  }
}
