import { getOxeSessionManager } from '@/actions/openxeco/utils/openxeco-session.js'
import { config } from '@/config/index.js'
import type { Logger } from '@/types.js'
import { z } from 'zod'

export const getAnswers = async (userId: string, logger: Logger) => {
  // Maps all answers by user_id
  const result = new Map<number, unknown[]>()

  const client = getOxeSessionManager({ appConfig: config, logger })

  const response = await client.get<unknown>(userId, `/form/get_form_answers?form_id=${config.OXE_FORM_ID}`)
  // Without a reliable user ID we cannot reconcile a snapshot without risking unrelated deletions.
  const answers = z.array(z.object({ user_id: z.number().int().positive() }).passthrough()).parse(response)

  for (const answer of answers) {
    const existingAnswers = result.get(answer.user_id)
    if (existingAnswers) {
      existingAnswers.push(answer)
    } else {
      result.set(answer.user_id, [answer])
    }
  }

  return result
}
