import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { db } from '../config/database.js'
import { requireAdmin } from '../middleware/auth.js'
import { handleRouteError } from '@/utils/reply-helpers.js'
import { appActions } from '@/actions/app/index.js'

export const atlasSettingsSchema = z.object({
  baseUrl: z.string().url('Invalid URL').optional(),
  apiKey: z.string().optional(),
  username: z.string().optional(),
  password: z.string().optional(),
})

export async function settingsRoutes(fastify: FastifyInstance): Promise<void> {
  const actions = appActions(db, fastify.log)

  // Get general settings
  fastify.get(
    '/general',
    {
      schema: {
        tags: ['settings'],
        description: 'Get the general application settings.',
      },
      preHandler: requireAdmin,
    },
    async (_request, reply) => {
      try {
        const result = await actions.getGeneralSettings()

        return reply.send(result.data)
      } catch (e) {
        handleRouteError(e, reply, fastify.log)
      }
    },
  )

  // Update general settings
  fastify.patch(
    '/general',
    {
      schema: {
        tags: ['settings'],
        description: 'Update the general application settings.',
      },
      preHandler: requireAdmin,
    },
    async (request, reply) => {
      try {
        await actions.setGeneralSettings(request.body)

        return reply.send({ message: 'General settings updated successfully' })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )
}
