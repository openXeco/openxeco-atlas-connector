import { getOxeSessionManager } from '@/actions/openxeco/utils/openxeco-session.js'
import { config } from '@/config/index.js'
import type { Logger } from '@/types.js'
import type { OxeUser } from '@/actions/openxeco/types.js'
import { oxeSubmissionSchema } from '@/actions/openxeco/constants.js'
import { z } from 'zod'

const sourceUserIdSchema = z.number().int().positive()
const userSchema = z.object({ email: oxeSubmissionSchema.shape.userEmail }).passthrough()

export const getUser = async (userId: string, sourceUserId: number, logger: Logger): Promise<OxeUser> => {
  const id = sourceUserIdSchema.parse(sourceUserId)
  const client = getOxeSessionManager({ appConfig: config, logger })
  const user = await client.get<unknown>(userId, `/user/get_user/${id}`)

  return userSchema.parse(user)
}
