import { OxeClient } from '@/actions/openxeco/utils/openxeco-client.js'
import type {
  OxeSession,
  OxeCredentials,
  OxeQueryParams,
  OxeClientConfig,
  OxeConnectionStatus,
} from '@/actions/openxeco/types.js'
import { OxeApiError, OxeAuthenticationError } from '@/actions/openxeco/utils/openxeco-api-error.js'
import type { Env, Logger } from '@/types.js'

class OxeSessionManager {
  private readonly sessions = new Map<string, { session: OxeSession; email: string }>()

  constructor(private readonly client: OxeClient) {}

  async connect(userId: string, credentials: OxeCredentials): Promise<void> {
    const session = await this.client.login(credentials)
    this.sessions.set(userId, { session, email: credentials.email })
  }

  disconnect(userId: string): void {
    this.sessions.delete(userId)
  }

  async get<R>(userId: string, path: string, params?: OxeQueryParams): Promise<R> {
    const connection = this.sessions.get(userId)

    if (!connection) {
      throw new OxeAuthenticationError()
    }

    try {
      return await this.client.get<R>(connection.session, path, params)
    } catch (error) {
      if (error instanceof OxeApiError && error.status === 401 && this.sessions.get(userId) === connection) {
        this.sessions.delete(userId)
      }

      throw error
    }
  }

  getConnectionStatus(userId: string): OxeConnectionStatus {
    const connection = this.sessions.get(userId)

    return {
      connected: !!connection,
      email: connection?.email ?? null,
    }
  }
}

let oxeSessionManager: OxeSessionManager | undefined

export const getOxeSessionManager = ({
  appConfig,
  logger,
  overrideOxeConfig,
}: {
  appConfig: Env
  logger: Logger
  overrideOxeConfig?: OxeClientConfig
}) => {
  if (!oxeSessionManager) {
    if (!appConfig.OXE_BASE_URL || !appConfig.FRONTEND_PUBLIC_URL) {
      throw new Error('Missing openXeco base URL or FRONTEND_PUBLIC_URL.')
    }
    const config: OxeClientConfig = {
      baseUrl: new URL(appConfig.OXE_BASE_URL),
      httpsProxy: appConfig.HTTPS_PROXY,
      origin: appConfig.FRONTEND_PUBLIC_URL,
      ...overrideOxeConfig,
    }

    config.baseUrl.pathname = `${config.baseUrl.pathname.replace(/\/+$/, '')}/`
    config.baseUrl.search = ''
    config.baseUrl.hash = ''

    const client = new OxeClient(config, logger)
    oxeSessionManager = new OxeSessionManager(client)
  }

  return oxeSessionManager
}
