import { createHmac } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '../lib/db.js'
import { admitStaff } from '../modules/auth/zoho.js'
import { createTestApp, createUser, TestClient, uniqueEmail } from './helpers.js'

const meta = { ip: '127.0.0.1', userAgent: 'integration-test' }
const staffDesk = '/api/v1/admin/planning-requests'
let app: FastifyInstance

function currentCode(manualKey: string) {
  const bits = Array.from(manualKey, (letter) =>
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(letter).toString(2).padStart(5, '0'),
  ).join('')
  const secret = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const digest = createHmac('sha1', secret).update(counter).digest()
  const offset = digest[digest.length - 1]! & 15
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0')
}

async function staffClient(token: string) {
  const client = new TestClient(app)
  client.setSessionCookie(token)
  await client.get('/api/v1/auth/session')
  return client
}

beforeAll(async () => {
  app = await createTestApp()
})
afterAll(async () => {
  await app.close()
})

describe('staff sessions after a verified Zoho identity', () => {
  it('requires an active invitation and binds it to the verified subject and staff factor', async () => {
    const user = await createUser(app)
    const identity = { email: user.email, sub: crypto.randomUUID(), email_verified: true as const }
    await expect(admitStaff(identity, meta)).rejects.toThrow()
    await prisma.adminAccessInvitation.create({
      data: { email: user.email, expiresAt: new Date(Date.now() + 60000) },
    })
    const staff = await staffClient(await admitStaff(identity, meta))
    expect((await staff.get(staffDesk)).status).toBe(403)
    expect((await staff.get('/api/v1/auth/mfa/status')).body).toMatchObject({
      staff: true,
      pending: true,
      enabled: false,
    })

    const regular = new TestClient(app)
    const login = await regular.post('/api/v1/auth/login', {
      identifier: user.email,
      password: user.password,
    })
    expect(login.body).toMatchObject({ authenticated: true, user: { role: 'USER' } })
    expect((await regular.get(staffDesk)).status).toBe(403)
    expect((await regular.get('/api/v1/auth/mfa/status')).body).toMatchObject({
      staff: false,
      enabled: false,
    })

    const enrollment = await staff.post<{ manual: string }>('/api/v1/auth/mfa/enroll')
    expect(enrollment.status).toBe(200)
    const code = currentCode(enrollment.body.manual)
    const previous = staff.sessionCookie!
    expect((await staff.post('/api/v1/auth/mfa/verify', { code })).body).toEqual({ next: '/admin' })
    expect(staff.sessionCookie).not.toBe(previous)
    expect((await staff.get('/api/v1/auth/session')).body).toMatchObject({
      authenticated: true,
      user: { role: 'ADMIN' },
    })
    expect((await staff.get(staffDesk)).status).toBe(200)
    expect((await staff.post('/api/v1/auth/mfa/disable', { code })).status).toBe(403)
    expect((await (await staffClient(previous)).get(staffDesk)).status).toBe(401)

    const again = await staffClient(await admitStaff(identity, meta))
    expect((await again.post('/api/v1/auth/mfa/verify', { code })).status).toBe(400)
    expect((await again.get(staffDesk)).status).toBe(403)
    await expect(admitStaff({ ...identity, sub: crypto.randomUUID() }, meta)).rejects.toThrow()
    await prisma.user.update({ where: { id: user.id }, data: { status: 'SUSPENDED' } })
    await expect(admitStaff(identity, meta)).rejects.toThrow()
    expect((await staff.get(staffDesk)).status).toBe(401)
  })

  it('shows a pending invitation in the directory and lets staff cancel it', async () => {
    const staff = await createUser(app, { admin: true })
    const member = await createUser(app)
    const directory = () => staff.client.get('/api/v1/admin/users', { query: { q: member.email } })
    const endpoint = '/api/v1/admin/users/' + member.id + '/role'
    expect((await staff.client.post(endpoint, { role: 'ADMIN' })).status).toBe(200)
    expect((await directory()).body).toMatchObject({
      items: [{ id: member.id, role: 'USER', staffInvitationExpiresAt: expect.any(String) }],
    })
    expect((await staff.client.post(endpoint, { role: 'USER' })).status).toBe(200)
    expect((await directory()).body).toMatchObject({
      items: [{ id: member.id, role: 'USER', staffInvitationExpiresAt: null }],
    })
    expect((await member.client.get(staffDesk)).status).toBe(403)
  })

  it('denies expired invitations and gives anonymous callers no enrollment or staff access', async () => {
    const identity = {
      email: uniqueEmail(),
      sub: crypto.randomUUID(),
      email_verified: true as const,
    }
    await prisma.adminAccessInvitation.create({
      data: { email: identity.email, expiresAt: new Date(Date.now() - 1000) },
    })
    await expect(admitStaff(identity, meta)).rejects.toThrow()
    const anonymous = new TestClient(app)
    expect((await anonymous.get(staffDesk)).status).toBe(401)
    expect((await anonymous.post('/api/v1/auth/mfa/enroll')).status).toBe(401)
  })
})
