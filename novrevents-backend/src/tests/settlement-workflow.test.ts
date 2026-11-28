import { expect, it, vi } from 'vitest'
import { env } from '../config/env.js'
import { createEventWithRegistration, createTestApp, createUser, submit } from './helpers.js'

it('takes a collected ticket through settlement review, decline, resubmission and confirmed transfer', async () => {
  const app = await createTestApp()
  const originalMode = env.PAYSTACK_MODE
  const originalKey = env.PAYSTACK_SECRET_KEY
  const amount = 125000
  const fee = 2500
  const bank = '999'
  const account = '0000000000'
  const recipient = 'RCP_workflow'
  let receipt = ''
  let buyerEmail = ''
  let paidAt = ''
  const transfers: string[] = []
  const gateway = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname
    const body = JSON.parse(String(init?.body || '{}'))
    let data
    if (path === '/bank/resolve') data = { account_number: account, account_name: 'Studio Test' }
    else if (path === '/transferrecipient')
      data = {
        recipient_code: recipient,
        details: { bank_code: bank, bank_name: 'Test Bank', account_number: account },
      }
    else if (path === '/transaction/initialize') {
      receipt = body.reference
      buyerEmail = body.email
      paidAt = new Date().toISOString()
      expect(body.amount).toBe(amount)
      data = { authorization_url: 'https://checkout.paystack.com/local-review', reference: receipt }
    } else if (path === '/transaction/verify/' + receipt)
      data = {
        reference: receipt,
        amount,
        currency: 'NGN',
        domain: 'live',
        status: 'success',
        customer: { email: buyerEmail },
        paid_at: paidAt,
        fees: fee,
      }
    else if (path === '/transfer') {
      expect(body.amount).toBe(amount - fee)
      expect(body.recipient).toBe(recipient)
      transfers.push(body.reference)
      data = { reference: body.reference }
    } else if (transfers.some((ref) => path === '/transfer/verify/' + ref))
      data = {
        reference: transfers.at(-1),
        status: 'success',
        amount: amount - fee,
        currency: 'NGN',
        recipient: { recipient_code: recipient },
      }
    else throw Error('Unexpected payment adapter route ' + path)
    return Response.json({ status: true, data })
  })
  try {
    env.PAYSTACK_MODE = 'live'
    env.PAYSTACK_SECRET_KEY = 'in-process-test-only'
    const organizer = await createUser(app)
    const staff = await createUser(app, { admin: true })
    const buyer = await createUser(app)
    const { event, form } = await createEventWithRegistration(organizer)
    const dest = await organizer.client.put('/api/v1/payout/destination', { bank, account })
    expect(dest.status).toBe(200)
    const extra = await organizer.client.post<{ id: string }>(
      '/api/v1/events/' + event.id + '/add-ons',
      { name: 'Print workshop', priceKobo: amount },
    )
    const sale = await submit(
      app,
      form.slug,
      { full_name: 'Studio guest', email: buyer.email },
      { client: buyer.client, addOnIds: [extra.body.id] },
    )
    expect(sale.status).toBe(201)
    const token = sale.body.registration!.manageUrl.split('/').at(-1)
    const checkout = await buyer.client.post('/api/v1/public/registrations/' + token + '/checkout')
    expect(checkout.status).toBe(200)
    expect((await buyer.client.post('/api/v1/payments/' + receipt + '/verify')).body).toMatchObject(
      { outcome: 'PAID' },
    )
    expect((await organizer.client.get('/api/v1/payout/balances')).body).toMatchObject({
      items: [{ id: event.id, amountKobo: amount - fee }],
    })
    const path = '/api/v1/payout/settlements'
    const request = () =>
      organizer.client.post<{ id: string; state: string; amountKobo: number }>(path, {
        eventId: event.id,
      })
    expect((await request()).status).toBe(409)
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 36 * 86400000)
    const first = await request()
    expect(first.body).toMatchObject({ state: 'REVIEW', amountKobo: amount - fee })
    const admin = '/api/v1/admin/settlements'
    expect((await staff.client.get(admin, { query: { state: 'REVIEW' } })).body).toMatchObject({
      items: expect.arrayContaining([expect.objectContaining({ id: first.body.id })]),
    })
    expect((await staff.client.post(admin + '/' + first.body.id + '/decline')).body).toMatchObject({
      state: 'DECLINED',
    })
    const second = await request()
    expect(second.body.state).toBe('REVIEW')
    expect(
      (await staff.client.post(admin + '/' + second.body.id + '/approve', { reviewed: true })).body,
    ).toMatchObject({ state: 'PAID' })
    expect((await organizer.client.get(path)).body).toMatchObject({
      items: expect.arrayContaining([
        expect.objectContaining({ id: second.body.id, state: 'PAID' }),
      ]),
    })
    expect(transfers).toHaveLength(1)
  } finally {
    gateway.mockRestore()
    vi.restoreAllMocks()
    env.PAYSTACK_MODE = originalMode
    env.PAYSTACK_SECRET_KEY = originalKey
    await app.close()
  }
}, 60000)
