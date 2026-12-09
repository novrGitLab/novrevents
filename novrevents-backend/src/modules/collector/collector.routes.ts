import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { prisma } from '../../lib/db.js'
import { requireAdmin } from '../../middleware/auth.js'
import { responses, secured } from '../../lib/http.js'
import { enqueueCollectorImport } from './collector.service.js'

export const importedListingSchema = z
  .object({
    external: z.literal(true),
    slug: z.string(),
    id: z.string(),
    title: z.string(),
    description: z.string(),
    sourceUrl: z.string(),
    sourceId: z.string(),
    startsAt: z.date(),
    endsAt: z.date().nullable(),
    datePrecision: z.string(),
    city: z.string().nullable(),
    region: z.string().nullable(),
    country: z.string(),
    venue: z.string().nullable(),
    organizer: z.string().nullable(),
  })
  .meta({ id: 'ImportedEventSummary' })
export const collectorRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    '/public/imported-events',
    {
      schema: {
        tags: ['Discovery'],
        summary: 'Upcoming externally hosted Nigerian security events',
        querystring: z.object({
          page: z.coerce.number().int().min(1).default(1),
          pageSize: z.coerce.number().int().min(1).max(100).default(24),
          q: z.string().max(200).optional(),
          location: z.string().max(200).optional(),
        }),
        response: responses({
          200: z.object({ items: z.array(importedListingSchema), total: z.number() }),
        }),
      },
    },
    async (request) => {
      const { page, pageSize, q, location } = request.query
      const where = {
        startsAt: { gte: new Date() },
        lastSeenAt: { gte: new Date(Date.now() - 7 * 86400000) },
        ...(q ? { title: { contains: q, mode: 'insensitive' as const } } : {}),
        ...(location
          ? {
              OR: [
                { city: { contains: location, mode: 'insensitive' as const } },
                { region: { contains: location, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      }
      const [items, total] = await Promise.all([
        prisma.importedEvent.findMany({
          where,
          orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.importedEvent.count({ where }),
      ])
      return {
        items: items.map((i) => ({ ...i, external: true as const, slug: 'external-' + i.id })),
        total,
      }
    },
  )
  app.post(
    '/admin/collector/import',
    {
      preHandler: async (request) => {
        requireAdmin(request)
      },
      schema: {
        ...secured,
        tags: ['Admin'],
        summary: 'Queue the Events collector import',
        response: responses({ 202: z.object({ queued: z.boolean() }) }),
      },
    },
    async (_request, reply) => {
      const queued = await enqueueCollectorImport()
      return reply.code(202).send({ queued })
    },
  )
}
