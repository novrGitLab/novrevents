import sharp from 'sharp'
import { storeImage } from '../lib/uploads.js'
import { verifyPendingPayments } from '../modules/payments/paystack.js'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { env } from '../config/env.js'
import { prisma } from '../lib/db.js'
import {
  approveRegistration,
  expireCheckouts,
  recordCharge,
} from '../modules/registrations/registration.service.js'
import {
  createEventWithRegistration,
  createTestApp,
  createUser,
  submit,
  type TestUser,
} from './helpers.js'

let app: FastifyInstance
let organizer: TestUser
const originalMode = env.PAYSTACK_MODE
const original = env.PAYSTACK_SECRET_KEY
beforeAll(async () => {
  app = await createTestApp()
  organizer = await createUser(app)
  env.PAYSTACK_MODE = 'live'
  env.PAYSTACK_SECRET_KEY = 'fixture-only'
  await prisma.user.update({
    where: { id: organizer.id },
    data: { payoutSubaccount: 'ACCT_fixture' },
  })
})
afterAll(async () => {
  env.PAYSTACK_MODE = originalMode
  env.PAYSTACK_SECRET_KEY = original
  await app.close()
})

async function held(review: boolean) {
  const { event, form } = await createEventWithRegistration(organizer, {
    settings: { autoAccept: !review },
  })
  await prisma.ticketType.updateMany({ where: { eventId: event.id }, data: { priceKobo: 325000 } })
  if (env.PAYSTACK_MODE === 'test')
    await prisma.event.update({ where: { id: event.id }, data: { visibility: 'UNLISTED' } })
  const email = 'checkout-' + crypto.randomUUID() + '@example.test'
  const response = await submit(app, form.slug, { full_name: 'Ticket holder', email })
  expect(response.status).toBe(201)
  expect(response.body.registration?.status).toBe('PENDING')
  const reg = await prisma.registration.findFirstOrThrow({
    where: { eventId: event.id },
    include: { ticket: true },
  })
  expect(reg.ticket).toBeNull()
  expect(reg.amountKobo).toEqual(325000)
  const ref = 'nev-' + crypto.randomUUID()
  await prisma.paymentAttempt.create({ data: { reference: ref, registrationId: reg.id } })
  const data = {
    reference: ref,
    amount: 325000,
    currency: 'NGN',
    domain: env.PAYSTACK_MODE,
    status: 'success',
    customer: { email },
    paid_at: new Date().toISOString(),
  }
  return { reg, ref, data, event }
}

it('approves a reviewed order without issuing a ticket and fulfils one verified charge once', async () => {
  const { reg, ref, data } = await held(true)
  expect(reg.paymentDueAt).toBeNull()
  const approved = await approveRegistration(reg.id, organizer.id)
  expect(approved.status).toBe('PENDING')
  expect(approved.paymentDueAt).toBeTruthy()
  await Promise.all([recordCharge(ref, data), recordCharge(ref, data)])
  expect(await prisma.ticket.count({ where: { registrationId: reg.id } })).toBe(1)
  expect(await prisma.registration.findUnique({ where: { id: reg.id } })).toMatchObject({
    status: 'CONFIRMED',
    paidReference: ref,
  })
})

it('retains a mismatched payment for reconciliation and releases an expired seat', async () => {
  const { reg, ref, data, event } = await held(false)
  await recordCharge(ref, { ...data, amount: 100 })
  expect(await prisma.paymentAttempt.findUnique({ where: { reference: ref } })).toMatchObject({
    outcome: 'RECONCILE',
  })
  await expireCheckouts(new Date(reg.paymentDueAt!.getTime() + 1))
  expect(await prisma.ticket.count({ where: { registrationId: reg.id } })).toBe(0)
  expect(await prisma.event.findUnique({ where: { id: event.id } })).toMatchObject({
    registeredCount: 0,
  })
})

it('recovers a paid checkout without a webhook or returning browser', async () => {
  const { reg, ref, data } = await held(false)
  const fake = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    if (String(url).endsWith('/' + ref)) return Response.json({ status: true, data })
    throw new Error('No fixture for this reference')
  })
  try {
    await verifyPendingPayments(new Date(Date.now() + 500))
    expect(await prisma.paymentAttempt.findUnique({ where: { reference: ref } })).toMatchObject({
      outcome: 'PAID',
    })
    expect(await prisma.ticket.count({ where: { registrationId: reg.id } })).toBe(1)
  } finally {
    fake.mockRestore()
  }
})

it('verifies a sandbox payment once, releases its hold and never issues admission', async () => {
  env.PAYSTACK_MODE = 'test'
  try {
    await prisma.user.update({
      where: { id: organizer.id },
      data: { payoutTestSubaccount: 'ACCT_sandbox' },
    })
    const { reg, ref, data, event } = await held(false)
    expect(reg.checkoutSubaccount).toBeNull()
    expect(reg.centrallyCollected).toBe(true)
    expect(reg.paymentMode).toBe('test')
    await Promise.all([recordCharge(ref, data), recordCharge(ref, data)])
    expect(await prisma.paymentAttempt.findUnique({ where: { reference: ref } })).toMatchObject({
      outcome: 'TEST_PAID',
    })
    expect(await prisma.event.findUnique({ where: { id: event.id } })).toMatchObject({
      registeredCount: 0,
    })
    expect(await prisma.ticket.count({ where: { registrationId: reg.id } })).toBe(0)
    const samples = await prisma.message.findMany({ where: { registrationId: reg.id, type: 'TICKET_DELIVERY' } })
    expect(samples).toHaveLength(1)
    expect(samples[0]?.data).toMatchObject({ attachments: [{ kind: 'test-ticket', id: ref }] })
    const { renderTestTicketPdf } = await import('../modules/tickets/ticket-pdf.js')
    expect((await renderTestTicketPdf(ref))?.content.subarray(0, 5).toString()).toBe('%PDF-')
  } finally {
    env.PAYSTACK_MODE = 'live'
  }
})

it('accepts an unsplit test checkout without an organizer payout account', async () => {
  env.PAYSTACK_MODE = 'test'
  try {
    await prisma.user.update({ where: { id: organizer.id }, data: { payoutTestSubaccount: null } })
    const { reg } = await held(false)
    expect(reg.paymentMode).toBe('test')
    expect(reg.checkoutSubaccount).toBeNull()
  } finally {
    env.PAYSTACK_MODE = 'live'
  }
})

it('requires an explicit price or complimentary tier before issuing admission to a paid listing', async () => {
  const { event, form } = await createEventWithRegistration(organizer)
  const image = await sharp({
    create: { width: 80, height: 32, channels: 3, background: '#335545' },
  })
    .png()
    .toBuffer()
  const logoKey = await storeImage('logos', image)
  await prisma.event.update({
    where: { id: event.id },
    data: { isPaid: true, priceInfo: 'NGN 45,000', organizerName: 'Print Studio Host', logoKey },
  })
  const tier = await prisma.ticketType.findFirstOrThrow({ where: { eventId: event.id } })
  const answers = {
    full_name: 'Pricing QA',
    email: 'pricing-' + crypto.randomUUID() + '@example.test',
  }
  expect((await submit(app, form.slug, answers)).status).toBe(409)
  expect(await prisma.registration.count({ where: { eventId: event.id } })).toBe(0)
  const edit = '/api/v1/events/' + event.id + '/ticket-types/' + tier.id
  expect((await organizer.client.patch(edit, { design: 'BOARDING' })).status).toBe(200)
  expect((await submit(app, form.slug, answers)).status).toBe(409)
  expect((await organizer.client.patch(edit, { priceKobo: 0 })).status).toBe(200)
  const guest = await submit(app, form.slug, answers)
  expect(guest.body.registration?.status).toBe('CONFIRMED')
  const token = new URL(guest.body.registration!.manageUrl).pathname.split('/').pop()!
  const endpoint = '/api/v1/public/registrations/' + token + '/ticket'
  for (const design of ['STUDIO', 'BOX_OFFICE', 'BOARDING', 'GALLERY']) {
    expect((await organizer.client.patch(edit, { design })).status).toBe(200)
    for (const layout of ['landscape', 'portrait']) {
      const surface = await organizer.client.get(endpoint, { query: { format: 'pass', layout } })
      const download = await organizer.client.get(endpoint, { query: { format: 'pdf', layout } })
      expect(surface.status).toBe(200)
      const svg = surface.raw.toString()
      expect(svg).toContain('Pricing QA')
      expect(svg).toContain('Print Studio Host')
      expect(svg).toContain('>ORGANIZER</text>')
      expect(svg).toContain('aria-label="Organizer logo"')
      expect(svg.match(/<image /g)).toHaveLength(2)
      expect(download.raw.subarray(0, 5).toString()).toBe('%PDF-')
    }
  }
})

it('prices optional extras once, holds complimentary admission for payment and preserves purchased extras after withdrawal', async () => {
  const { event, form } = await createEventWithRegistration(organizer)
  const path = '/api/v1/events/' + event.id + '/add-ons'
  const extra = await organizer.client.post<{id:string}>(path, {name:'Workshop materials', priceKobo:125000})
  expect(extra.status).toBe(201)
  expect((await organizer.client.post(path, {name:'workshop materials', priceKobo:125000})).status).toBe(409)
  const ids=[extra.body.id]
  const buyer=await createUser(app)
  const registration=await submit(app,form.slug,{full_name:'Workshop guest',email:buyer.email},{client:buyer.client,addOnIds:ids})
  expect(registration.body.registration?.status).toBe('PENDING')
  const row=await prisma.registration.findFirstOrThrow({where:{eventId:event.id,userId:buyer.id}})
  expect(row.amountKobo).toBe(125000)
  expect(await prisma.ticket.count({where:{registrationId:row.id}})).toBe(0)
  expect((await organizer.client.delete(path+'/'+extra.body.id)).status).toBe(200)
  expect((await prisma.registration.findUniqueOrThrow({where:{id:row.id}})).addOnItems).toEqual([{id:ids[0],name:'Workshop materials',priceKobo:125000}])
  expect((await submit(app,form.slug,{full_name:'Late guest',email:'late@example.test'},{addOnIds:ids})).status).toBe(409)
})
