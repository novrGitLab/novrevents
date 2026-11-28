import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { prisma } from '../../lib/db.js'
import { conflict, notFound } from '../../lib/errors.js'
import { idParams, requiredText, responses, secured } from '../../lib/http.js'
import { requireAuth } from '../../middleware/auth.js'
import { requireEventAccess } from '../events/event-access.js'

export const addOnItem = z.object({
  id: z.uuid(),
  name: requiredText(1, 80),
  priceKobo: z.number().int().min(0).max(2000000000),
})
const catalogItem = addOnItem.extend({ isActive: z.boolean() })
export const addOnIds = z
  .array(z.uuid())
  .max(20)
  .refine((ids) => new Set(ids).size === ids.length, 'Choose each add-on once.')
export const addOnRoutes: FastifyPluginAsyncZod = async (app) => {
  const path = '/events/:id/add-ons'
  const base = { tags: ['Tickets'], ...secured, params: idParams }
  app.get(
    path,
    {
      schema: { ...base, response: responses({ 200: z.object({ items: z.array(catalogItem) }) }) },
    },
    async (req) => {
      await requireEventAccess(requireAuth(req).userId, req.params.id, 'manage')
      return {
        items: await prisma.eventAddOn.findMany({
          where: { eventId: req.params.id, isActive: true },
          orderBy: { createdAt: 'asc' },
        }),
      }
    },
  )
  app.post(
    path,
    {
      schema: {
        ...base,
        body: addOnItem.omit({ id: true }),
        response: responses({ 201: catalogItem }),
      },
    },
    async (req, reply) => {
      const eventId = req.params.id
      await requireEventAccess(requireAuth(req).userId, eventId, 'manage')
      const item = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`
        if (
          await tx.eventAddOn.findFirst({
            where: {
              eventId,
              isActive: true,
              name: { equals: req.body.name, mode: 'insensitive' },
            },
            select: { id: true },
          })
        )
          throw conflict('An add-on with this name is already offered.')
        if ((await tx.eventAddOn.count({ where: { eventId, isActive: true } })) >= 20)
          throw conflict('An event can offer up to 20 add-ons.')
        return tx.eventAddOn.create({ data: { eventId, ...req.body } })
      })
      return reply.code(201).send(item)
    },
  )
  app.delete(
    path + '/:addOnId',
    {
      schema: {
        ...base,
        params: idParams.extend({ addOnId: z.uuid() }),
        response: responses({ 200: z.object({ ok: z.boolean() }) }),
      },
    },
    async (req) => {
      const { id: eventId, addOnId } = req.params
      await requireEventAccess(requireAuth(req).userId, eventId, 'manage')
      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`
        const result = await tx.eventAddOn.updateMany({
          where: { id: addOnId, eventId },
          data: { isActive: false },
        })
        if (!result.count) throw notFound('Add-on')
      })
      return { ok: true }
    },
  )
}
