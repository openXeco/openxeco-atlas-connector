import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { db } from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { handleRouteError } from '@/utils/reply-helpers.js'
import { taxonomyTypeSchema } from '@/config/constants.js'
import { atlasActions } from '@/actions/atlas/index.js'
import { syncLogsQuerySchema } from '@/actions/atlas/get-sync-logs.js'

export const idParamSchema = z.object({ id: z.string().uuid() })

const selectCorrespondenceSchema = z.object({
  atlasId: z.string().min(1),
})

export async function syncRoutes(fastify: FastifyInstance): Promise<void> {
  const actions = atlasActions(db, fastify.log)

  // New endpoints
  fastify.post(
    '/taxonomies/:type',
    {
      schema: {
        tags: ['sync'],
        description: 'Synchronize taxonomy terms of the specified type from ATLAS.',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      try {
        const { type } = request.params as { type: string }

        const validatedType = taxonomyTypeSchema.parse(type)

        const result = await actions.syncTaxonomiesByType(validatedType)

        return reply.send({
          message: `Synced ${result.data} terms for taxonomy type: ${type}`,
          count: result.data,
        })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/taxonomies',
    {
      schema: {
        tags: ['sync'],
        description: 'Synchronize all supported taxonomy types from ATLAS.',
      },
      preHandler: authenticate,
    },
    async (_request, reply) => {
      try {
        const result = await actions.syncTaxonomies()

        return reply.send({
          message: 'Taxonomy sync completed',
          data: result.data,
        })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/entities/:id/push',
    {
      schema: {
        tags: ['sync'],
        description: 'Push a local entity to ATLAS, checking for conflicts and possible correspondences.',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      try {
        const { id } = idParamSchema.parse(request.params)
        const result = await actions.pushEntity(id)

        return reply.send({
          data: result.data,
        })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/entities/:id/correspondences',
    {
      schema: {
        tags: ['sync'],
        description: 'Link a local entity to a selected ATLAS entity and mark it as pending push.',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      try {
        const { id } = idParamSchema.parse(request.params)
        const { atlasId } = selectCorrespondenceSchema.parse(request.body)
        const result = await actions.selectCorrespondence(id, atlasId)

        return reply.send({
          data: result.data,
        })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/entities/:id/correspondences/create',
    {
      schema: {
        tags: ['sync'],
        description: 'Create a new ATLAS entity from a local entity instead of selecting an existing correspondence.',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      try {
        const { id } = idParamSchema.parse(request.params)
        const result = await actions.forceCreateEntity(id)

        return reply.send({
          data: result.data,
        })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/entities/:id/force-push',
    {
      schema: {
        tags: ['sync'],
        description: 'Resolve a synchronization conflict by overwriting the ATLAS entity with local data.',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      try {
        const { id } = idParamSchema.parse(request.params)
        const result = await actions.forcePushEntity(id)

        return reply.send({
          data: result.data,
        })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/entities/:id/force-pull',
    {
      schema: {
        tags: ['sync'],
        description: 'Resolve a synchronization conflict by replacing local entity data with ATLAS data.',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      try {
        const { id } = idParamSchema.parse(request.params)
        const result = await actions.forcePullEntity(id)

        return reply.send({
          data: result.data,
        })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.get(
    '/logs',
    {
      schema: {
        tags: ['sync'],
        description:
          'List synchronization logs with pagination and optional entity, operation, status, and date filters.',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      try {
        const query = syncLogsQuerySchema.parse(request.query)
        const result = await actions.getSyncLogs(query)

        return reply.send(result.data)
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.get(
    '/entities/:id/conflicts',
    {
      schema: {
        tags: ['sync'],
        description: 'Fetch the latest ATLAS entity and return remote values for fields that conflict with local data.',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      try {
        const { id } = idParamSchema.parse(request.params)
        const result = await actions.checkConflicts(id)

        return reply.send(result)
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )
}
