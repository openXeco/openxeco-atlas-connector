import type { FastifyInstance } from 'fastify'
import { oxeActions } from '@/actions/openxeco/index.js'
import { db } from '@/config/database.js'
import { config } from '@/config/index.js'
import { authenticate } from '@/middleware/auth.js'
import { sendErrorReply, handleRouteError } from '@/utils/reply-helpers.js'
import { getIdFromRequest } from '@/utils/request-helpers.js'

export async function oxeRoutes(fastify: FastifyInstance): Promise<void> {
  if (!config.OXE_BASE_URL || config.OXE_FORM_ID === undefined) {
    for (const url of ['', '/*']) {
      fastify.route({
        method: ['GET', 'POST', 'PATCH'],
        url,
        schema: { hide: true },
        preHandler: authenticate,
        handler: async (_request, reply) =>
          reply.code(503).send({
            reason: 'openxeco_not_configured',
            message: 'openXeco is unavailable. Ask your administrator to configure the openXeco instance and form.',
          }),
      })
    }
    return
  }

  const actions = oxeActions(db, fastify.log)

  fastify.get(
    '',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Get the current user’s locally retained openXeco connection status',
        response: {
          200: {
            type: 'object',
            required: ['success', 'data'],
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'object',
                required: ['connected', 'email'],
                properties: {
                  connected: { type: 'boolean' },
                  email: { anyOf: [{ type: 'string' }, { type: 'null' }] },
                },
              },
            },
          },
        },
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      // This normally should not happen.
      if (!request.currentUser) {
        return sendErrorReply({ status: 500, payload: { error: 'User not found in request.' } }, reply)
      }

      try {
        const { data } = await actions.checkConnection(request.currentUser.userId)
        if (!data) {
          throw new Error('Missing openXeco connection status.')
        }
        return reply.send({ success: data.connected, data })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.get(
    '/submissions',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Get all locally stored openXeco submissions',
      },
      preHandler: authenticate,
    },
    async (_request, reply) => {
      try {
        const { data, message } = await actions.getSubmissions()
        if (!data) {
          throw new Error('Missing openXeco submissions.')
        }
        return reply.send({ message, data: data.submissions, meta: { lastSyncedAt: data.lastSyncedAt } })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.get(
    '/submissions/:id',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Get a locally stored openXeco submission by ID',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      try {
        const id = getIdFromRequest(request.params)
        const submission = await actions.getSubmission(id)
        return reply.send(submission)
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/submissions/import-bulk',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Import selected locally stored openXeco submissions as draft entities',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      if (!request.currentUser) {
        return sendErrorReply({ status: 500, payload: { error: 'User not found in request.' } }, reply)
      }

      try {
        const result = await actions.importSubmissions(request.currentUser.userId, request.body)
        return reply.send(result)
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/submissions/:id',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Import a locally stored openXeco submission as a draft entity',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      if (!request.currentUser) {
        return sendErrorReply({ status: 500, payload: { error: 'User not found in request.' } }, reply)
      }

      try {
        const id = getIdFromRequest(request.params)
        const result = await actions.importSubmission(id, request.currentUser.userId, request.body)
        return reply.send(result)
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.patch(
    '/submissions/:id',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Update a locally stored openXeco submission (currently supports rejection)',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      if (!request.currentUser) {
        return sendErrorReply({ status: 500, payload: { error: 'User not found in request.' } }, reply)
      }

      try {
        const id = getIdFromRequest(request.params)
        const result = await actions.updateSubmission(id, request.currentUser.userId, request.body)
        return reply.send(result)
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/submissions',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Refresh local submissions',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      // This normally should not happen.
      if (!request.currentUser) {
        return sendErrorReply({ status: 500, payload: { error: 'User not found in request.' } }, reply)
      }

      try {
        const result = await actions.getAnswers(request.currentUser.userId)
        return reply.send(result)
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.get(
    '/questions',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Get local openXeco question mappings and the latest stored check result',
      },
      preHandler: authenticate,
    },
    async (_request, reply) => {
      try {
        const questions = await actions.getQuestions()
        return reply.send(questions)
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.get(
    '/questions/sync',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Check openXeco question references against local mappings',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      // This normally should not happen.
      if (!request.currentUser) {
        return sendErrorReply({ status: 500, payload: { error: 'User not found in request.' } }, reply)
      }

      try {
        const questions = await actions.checkQuestions(request.currentUser.userId)
        return reply.send(questions)
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.get(
    '/logs',
    { schema: { tags: ['openXeco'], description: 'Get openXeco sync logs' }, preHandler: authenticate },
    async (_req, reply) => {
      try {
        const logs = await actions.getOxeLogs()
        return reply.send(logs)
      } catch (e) {
        return handleRouteError(e, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/connect',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Connects to openXeco',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      // This normally should not happen.
      if (!request.currentUser) {
        return sendErrorReply({ status: 500, payload: { error: 'User not found in request.' } }, reply)
      }

      try {
        await actions.connect(request.currentUser?.userId, request.body as { email: string; password: string })

        return reply.status(201).send({ success: true })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )

  fastify.post(
    '/disconnect',
    {
      schema: {
        tags: ['openXeco'],
        description: 'Disconnect from openXeco',
      },
      preHandler: authenticate,
    },
    async (request, reply) => {
      // This normally should not happen.
      if (!request.currentUser) {
        return sendErrorReply({ status: 500, payload: { error: 'User not found in request.' } }, reply)
      }

      try {
        await actions.disconnect(request.currentUser?.userId)

        return reply.status(201).send({ success: true })
      } catch (error) {
        return handleRouteError(error, reply, fastify.log)
      }
    },
  )
}
