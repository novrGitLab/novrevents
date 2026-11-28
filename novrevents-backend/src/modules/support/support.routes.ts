import { randomBytes } from 'node:crypto'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { prisma } from '../../lib/db.js'
import { audit } from '../../lib/audit.js'
import {
  emailField,
  idParams,
  pageOf,
  paginated,
  paginationQuery,
  requiredText,
  responses,
  secured,
  skipTake,
} from '../../lib/http.js'
import { requireAdmin } from '../../middleware/auth.js'
import { limits } from '../../plugins/rate-limit.js'
import { notFound } from '../../lib/errors.js'

const status = z.enum(['NEW', 'CONTACTED', 'CLOSED'])
const topic = z.enum(['EVENT', 'TICKET', 'PAYMENT', 'ACCOUNT', 'OTHER'])
const kind = z.enum(['ENQUIRY', 'COMPLAINT', 'SUGGESTION'])
const reference = z.string().regex(/^NE-[A-F0-9]{12}$/)
const code = z
  .string()
  .trim()
  .regex(/^[a-z\d][a-z\d_-]{0,119}$/i)
const fields = z
  .object({
    kind,
    topic,
    name: requiredText(2, 100),
    email: emailField,
    details: requiredText(10, 2500),
    eventCode: code.optional(),
    ticketSuffix: z
      .string()
      .trim()
      .regex(/^[a-z\d-]{4,6}$/i)
      .optional(),
    paymentReference: code.optional(),
  })
  .strict()
const body = fields.refine(
  (v) =>
    (!v.eventCode || ['EVENT', 'TICKET', 'PAYMENT'].includes(v.topic)) &&
    (!v.ticketSuffix || ['TICKET', 'PAYMENT'].includes(v.topic)) &&
    (!v.paymentReference || v.topic === 'PAYMENT'),
  { message: 'Include references only for the selected topic.' },
)
const entry = fields.extend({
  email: z.email(),
  id: z.uuid(),
  reference,
  status,
  createdAt: z.date(),
  eventCode: z.string().nullable(),
  ticketSuffix: z.string().nullable(),
  paymentReference: z.string().nullable(),
})

export const supportRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    '/public/support-requests',
    {
      config: { rateLimit: limits.report },
      schema: { tags: ['Support'], body, response: responses({ 201: z.object({ reference }) }) },
    },
    async (req, reply) => {
      const receipt = await prisma.supportRequest.create({
        data: { ...req.body, reference: 'NE-' + randomBytes(6).toString('hex').toUpperCase() },
        select: { reference: true },
      })
      return reply.code(201).send(receipt)
    },
  )
  app.get(
    '/admin/support-requests',
    {
      preHandler: async (req) => {
        requireAdmin(req)
      },
      schema: {
        tags: ['Admin'],
        ...secured,
        querystring: paginationQuery.extend({ status: status.optional() }),
        response: responses({ 200: paginated(entry) }),
      },
    },
    async (req) => {
      const { page, pageSize, status } = req.query
      const where = { status }
      const [items, total] = await prisma.$transaction([
        prisma.supportRequest.findMany({
          where,
          ...skipTake(page, pageSize),
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
        prisma.supportRequest.count({ where }),
      ])
      return pageOf(
        items.map((item) => entry.parse(item)),
        total,
        page,
        pageSize,
      )
    },
  )
  app.patch(
    '/admin/support-requests/:id',
    {
      preHandler: async (req) => {
        requireAdmin(req)
      },
      schema: {
        tags: ['Admin'],
        ...secured,
        params: idParams,
        body: z.object({ status }).strict(),
        response: responses({ 200: z.object({ ok: z.boolean() }) }),
      },
    },
    async (req) => {
      const { count } = await prisma.supportRequest.updateMany({
        where: { id: req.params.id },
        data: req.body,
      })
      if (!count) throw notFound('Support request')
      await audit(req, {
        action: 'admin.support.update',
        targetType: 'support_request',
        targetId: req.params.id,
        metadata: { status: req.body.status },
      })
      return { ok: true }
    },
  )
}
