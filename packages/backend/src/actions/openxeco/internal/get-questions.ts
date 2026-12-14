import type { Logger } from '@/types.js'
import { getOxeSessionManager } from '@/actions/openxeco/utils/openxeco-session.js'
import { config } from '@/config/index.js'
import type { OxeFormQuestion } from '@/actions/openxeco/types.js'

export const getQuestions = async (userId: string, logger: Logger) => {
  const client = getOxeSessionManager({ appConfig: config, logger })

  const questions = await client.get<OxeFormQuestion[]>(
    userId,
    `/form/get_form_questions?form_id=${config.OXE_FORM_ID}`,
  )

  return questions.filter((q) => q.status === 'ACTIVE').sort((a, b) => a.position - b.position)
}
