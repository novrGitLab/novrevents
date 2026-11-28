import { randomBytes } from 'node:crypto'
import * as oidc from 'openid-client'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { appUrl, env } from '../../config/env.js'
import { hashPassword, signValue, verifySignedValue } from '../../lib/crypto.js'
import { prisma } from '../../lib/db.js'
import { forbidden } from '../../lib/errors.js'
import { limits } from '../../plugins/rate-limit.js'
import { claimAdminInvitation } from './admin-invitation.js'
import { createSession, sessionMaxAgeSeconds } from './auth.service.js'

const callback = appUrl + '/api/v1/auth/zoho/callback'
const issuer = new URL('https://accounts.zoho.com')
const cookieName = 'novr_events_staff_flow'
const cookie = { path: '/api/v1/auth/zoho', httpOnly: true, secure: env.COOKIE_SECURE, sameSite: 'lax' as const }
const flowSchema = z.object({ state: z.string(), nonce: z.string(), verifier: z.string(), expires: z.number() })
const identitySchema = z.object({ sub: z.string().min(1).max(255), email: z.email(), email_verified: z.literal(true), name: z.string().optional() })
let discovery: Promise<oidc.Configuration> | undefined

function client() {
  if (!env.ZOHO_CLIENT_ID || !env.ZOHO_CLIENT_SECRET) throw new Error('Zoho is unconfigured')
  discovery ??= oidc.discovery(issuer, env.ZOHO_CLIENT_ID, {
    client_secret: env.ZOHO_CLIENT_SECRET, id_token_signed_response_alg: 'RS256',
  }, oidc.ClientSecretPost(), { execute: [oidc.enableNonRepudiationChecks], timeout: 10 }).catch(error => {
    discovery = undefined
    throw error
  })
  return discovery
}

export async function admitStaff(identity: z.infer<typeof identitySchema>, meta: { ip: string; userAgent: string | null }) {
  const email = identity.email.trim().toLowerCase()
  return prisma.$transaction(async tx => {
    let user = await tx.user.findUnique({ where: { email } })
    if (user && (user.status !== 'ACTIVE' || (user.zohoSubject && user.zohoSubject !== identity.sub))) throw forbidden()
    if (!user?.zohoSubject) {
      const invitation = await tx.adminAccessInvitation.findUnique({ where: { email } })
      if (!invitation || invitation.expiresAt <= new Date()) throw forbidden()
      if (!user) {
        user = await tx.user.create({ data: {
          email, passwordHash: await hashPassword(randomBytes(32).toString('base64url')), emailVerifiedAt: new Date(),
          profile: { create: { username: 'staff-' + randomBytes(8).toString('hex'), displayName: identity.name?.slice(0,100) || email.split('@')[0] } },
        } })
      } else {
        await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } })
      }
      if (!(await claimAdminInvitation(tx, user.id, email))) throw forbidden()
      await tx.user.update({ where: { id: user.id }, data: { zohoSubject: identity.sub } })
    } else if (user.role !== 'ADMIN') throw forbidden()
    await tx.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
    return createSession(tx, user.id, meta, true)
  })
}

export const zohoRoutes: FastifyPluginAsyncZod = async app => {
  app.get('/auth/zoho/start', { config: { rateLimit: limits.auth } }, async (_req, reply) => {
    reply.header('Cache-Control', 'no-store')
    try {
      const provider = await client()
      const flow = { state: oidc.randomState(), nonce: oidc.randomNonce(), verifier: oidc.randomPKCECodeVerifier(), expires: Date.now()+600000 }
      const url = oidc.buildAuthorizationUrl(provider, { redirect_uri: callback, response_type: 'code', scope: 'openid email profile',
        state: flow.state, nonce: flow.nonce, code_challenge_method: 'S256', code_challenge: await oidc.calculatePKCECodeChallenge(flow.verifier) })
      reply.setCookie(cookieName, signValue('zoho-staff', Buffer.from(JSON.stringify(flow)).toString('base64url')), { ...cookie, maxAge: 600 })
      return reply.redirect(url.href)
    } catch { return reply.redirect(appUrl+'/admin/auth/login?sso=unavailable') }
  })
  app.get('/auth/zoho/callback', { config: { rateLimit: limits.auth } }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store').clearCookie(cookieName,cookie)
    try {
      const payload = verifySignedValue('zoho-staff', req.cookies[cookieName] || '')
      if (!payload) throw forbidden()
      const flow = flowSchema.parse(JSON.parse(Buffer.from(payload,'base64url').toString()))
      if (flow.expires <= Date.now()) throw forbidden()
      const url = new URL(callback)
      url.search = new URL(req.raw.url!, appUrl).search
      const tokens = await oidc.authorizationCodeGrant(await client(),url,{ expectedState: flow.state, expectedNonce: flow.nonce, pkceCodeVerifier: flow.verifier, idTokenExpected: true })
      const identity = identitySchema.parse(tokens.claims())
      const token = await admitStaff(identity,{ ip:req.ip, userAgent:req.headers['user-agent'] ?? null })
      reply.setCookie(env.SESSION_COOKIE_NAME,token,{ ...cookie, path:'/', maxAge:sessionMaxAgeSeconds, ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}) })
      return reply.redirect(appUrl+'/auth/authenticator')
    } catch { return reply.redirect(appUrl+'/admin/auth/login?sso=denied') }
  })
}
