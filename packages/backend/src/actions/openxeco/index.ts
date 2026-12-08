import type { DB, ActionArgsWithDb } from '@/types.js'
import { getOxeSessionManager } from '@/actions/openxeco/utils/openxeco-session.js'
import { config } from '@/config/index.js'
import { handleActionResult } from '@/utils/action-helpers.js'
import { oxeConnect } from '@/actions/openxeco/connect.js'
import { oxeDisconnect } from '@/actions/openxeco/disconnect.js'
import { oxeCheckConnection } from '@/actions/openxeco/check-connection.js'
import { getOxeLogs } from '@/actions/openxeco/get-logs.js'
import { oxeCheckQuestions } from '@/actions/openxeco/check-questions.js'
import { oxeGetQuestions } from '@/actions/openxeco/get-questions.js'
import { oxeGetAnswers } from '@/actions/openxeco/get-answers.js'
import { oxeGetSubmissions } from '@/actions/openxeco/get-submissions.js'
import { oxeGetSubmission } from '@/actions/openxeco/get-submission.js'
import { oxeImportSubmission } from '@/actions/openxeco/import-submission.js'
import { oxeImportSubmissions } from '@/actions/openxeco/import-submissions.js'
import { oxeUpdateSubmission } from '@/actions/openxeco/update-submission.js'

export const oxeActions = (db: DB, logger: ActionArgsWithDb['logger']) => {
  const oxeSessionManager = getOxeSessionManager({ appConfig: config, logger })

  return {
    connect: async (userId: string, { email, password }: { email: string; password: string }) =>
      handleActionResult(
        await oxeConnect({ dependencies: { oxeSessionManager }, db, logger, id: userId, data: { email, password } }),
      ),

    disconnect: async (userId: string) =>
      handleActionResult(await oxeDisconnect({ dependencies: { oxeSessionManager }, id: userId, logger })),

    checkConnection: async (userId: string) =>
      handleActionResult(await oxeCheckConnection({ dependencies: { oxeSessionManager }, id: userId, logger })),

    checkQuestions: async (userId: string) => handleActionResult(await oxeCheckQuestions({ id: userId, logger, db })),

    getQuestions: async () => handleActionResult(await oxeGetQuestions({ db, logger })),

    getAnswers: async (userId: string) => handleActionResult(await oxeGetAnswers({ id: userId, db, logger })),

    getSubmissions: async () => handleActionResult(await oxeGetSubmissions({ db, logger })),

    getSubmission: async (id: string) => handleActionResult(await oxeGetSubmission({ id, db, logger })),

    importSubmission: async (id: string, userId: string, data: unknown) =>
      handleActionResult(await oxeImportSubmission({ id, userId, data, db, logger })),

    importSubmissions: async (userId: string, data: unknown) =>
      handleActionResult(await oxeImportSubmissions({ userId, data, db, logger })),

    updateSubmission: async (id: string, userId: string, data: unknown) =>
      handleActionResult(await oxeUpdateSubmission({ id, userId, data, db, logger })),

    getOxeLogs: async () => handleActionResult(await getOxeLogs({ db, logger })),
  }
}
