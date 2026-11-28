import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestApp, createUser, TestClient } from './helpers.js'

let app: FastifyInstance
beforeAll(async () => {
  app = await createTestApp()
})
afterAll(async () => {
  await app.close()
})

it('saves an enquiry and permits only staff to read its contacts or change its status', async () => {
  const guest = new TestClient(app)
  const body = {
    kind: 'COMPLAINT',
    topic: 'PAYMENT',
    name: 'Test Guest',
    email: 'support@example.test',
    eventCode: 'summer-social',
    ticketSuffix: '001234',
    paymentReference: 'nev-123456',
    details: 'Please check the status of this payment.',
  }
  const posted = await guest.post<{ reference: string }>('/api/v1/public/support-requests', body)
  expect(posted.status).toBe(201)
  expect(Object.keys(posted.body)).toEqual(['reference'])
  expect(posted.body.reference).toMatch(/^NE-[A-F0-9]{12}$/)
  expect(
    (await guest.post('/api/v1/public/support-requests', { ...body, topic: 'ACCOUNT' })).status,
  ).toBe(400)
  const queue = '/api/v1/admin/support-requests'
  expect((await guest.get(queue)).status).toBe(401)
  const member = await createUser(app)
  expect((await member.client.get(queue)).status).toBe(403)
  const staff = await createUser(app, { admin: true })
  const data = await staff.client.get<{ items: { reference: string; id: string }[] }>(queue)
  const item = data.body.items.find((i) => i.reference === posted.body.reference)!
  expect(item).toMatchObject({ ...body, status: 'NEW' })
  expect((await staff.client.patch(queue + '/' + item.id, { status: 'CONTACTED' })).status).toBe(
    200,
  )
})

it('requires a valid date and positive guest count on a planning brief', async () => {
  const guest = new TestClient(app)
  const route = '/api/v1/public/planning-requests'
  const brief = {
    occasion: 'Anniversary',
    location: 'Abuja',
    name: 'Test Host',
    email: 'brief@example.test',
    details: 'Plan a family lunch.',
  }
  for (const fields of [
    {},
    { guests: 40 },
    { date: '2027-04-10' },
    { guests: 0, date: '2027-04-10' },
    { guests: 40, date: '2027-02-31' },
  ]) {
    expect((await guest.post(route, { ...brief, ...fields })).status).toBe(400)
  }
  expect((await guest.post(route, { ...brief, guests: 40, date: '2027-04-10' })).status).toBe(201)
})
