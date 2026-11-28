import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import QRCode from 'qrcode'
import { env } from '../../config/env.js'
import { prisma } from '../../lib/db.js'
import { responses } from '../../lib/http.js'
import { badRequest, forbidden } from '../../lib/errors.js'
import { randomToken, sha256 } from '../../lib/crypto.js'
import { requireAuth } from '../../middleware/auth.js'
import { limits } from '../../plugins/rate-limit.js'
import { sessionMaxAgeSeconds } from './auth.service.js'

const key = () => Buffer.from(hkdfSync('sha256',env.SESSION_SECRET,'NovrEvents','authenticator-v1',32))
const schema = { body:z.object({ code:z.string().regex(/^\d{6}$/) }), tags:['Auth'] }
const opts = { config:{rateLimit:{max:6,timeWindow:'5 minutes'}} }
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function base32(bytes: Buffer) {
  const bits = [...bytes].map(x => x.toString(2).padStart(8,'0')).join('')
  return (bits.match(/.{1,5}/g) || []).map(part => alphabet[parseInt(part.padEnd(5,'0'),2)]).join('')
}
function seal(secret:Buffer, context:string) {
  const iv=randomBytes(12)
  const aes=createCipheriv('aes-256-gcm',key(),iv)
  aes.setAAD(Buffer.from(context))
  const data=Buffer.concat([aes.update(secret),aes.final()])
  return [iv,aes.getAuthTag(),data].map(b=>b.toString('base64url')).join('.')
}
function open(sealed:string, context:string) {
  const [iv,tag,data]=sealed.split('.').map(p=>Buffer.from(p,'base64url'))
  const aes=createDecipheriv('aes-256-gcm',key(),iv!)
  aes.setAAD(Buffer.from(context))
  aes.setAuthTag(tag!)
  return Buffer.concat([aes.update(data!),aes.final()])
}
export function authenticatorStep(secret:Buffer,code:string,now=Date.now()) {
  const current= Math.floor(now/30000)
  for(const step of [current,current-1,current+1]) {
    const counter=Buffer.alloc(8)
    counter.writeBigUInt64BE(BigInt(step))
    const digest=createHmac('sha1',secret).update(counter).digest()
    const value=(digest.readUInt32BE(digest[19]! & 15) & 0x7fffffff) % 1000000
    const expected=String(value).padStart(6,'0')
    if(code.length===6 && timingSafeEqual(Buffer.from(expected),Buffer.from(code))) return BigInt(step)
  }
  throw badRequest('The authenticator code was not accepted.')
}
export const mfaRoutes:FastifyPluginAsyncZod=async app=>{
  app.addHook('onSend',async (_req,reply,payload)=>{reply.header('Cache-Control','no-store');return payload})
  app.get('/auth/mfa/status',{config:{rateLimit:limits.auth},schema:{tags:['Auth'],response:responses({200:z.object({staff:z.boolean(),enabled:z.boolean(),pending:z.boolean()})})}},async req=>{
    const auth=requireAuth(req)
    const staff=!!auth.staffSso
    const factor=await prisma.authenticator.findUnique({where:{userId_staff:{userId:auth.userId,staff}},select:{confirmed:true}})
    return {staff,enabled:factor?.confirmed===true,pending:!!auth.mfaPending}
  })
  app.post('/auth/mfa/enroll',{...opts,schema:{tags:['Auth'],response:responses({200:z.object({qr:z.string(),manual:z.string()})})}},async req=>{
    const auth=requireAuth(req)
    if(!auth.emailVerified) throw forbidden('Verify your email before adding an authenticator.')
    const staff=!!auth.staffSso,userId=auth.userId
    if(auth.mfaPending && !staff) throw forbidden()
    const context=userId+':'+staff
    const secret=randomBytes(20)
    const sealed=seal(secret,context)
    const where={userId_staff:{userId,staff}}
    await prisma.$transaction(async tx=>{
      const row=await tx.authenticator.findUnique({where})
      if(row?.confirmed) throw forbidden('An authenticator is already connected.')
      if(row){
        const changed=await tx.authenticator.updateMany({where:{userId,staff,confirmed:false},data:{sealed,enrollmentSession:auth.sessionId}})
        if(!changed.count) throw forbidden()
      }else await tx.authenticator.create({data:{userId,staff,sealed,enrollmentSession:auth.sessionId}})
    })
    const uri='otpauth://totp/'+encodeURIComponent('NovrEvents'+(staff?' Staff':'')+':'+auth.email)+'?'+new URLSearchParams({secret:base32(secret),issuer:staff?'NovrEvents Staff':'NovrEvents',algorithm:'SHA1',digits:'6',period:'30'})
    return {qr:await QRCode.toDataURL(uri,{width:240,margin:4}),manual:base32(secret)}
  })
  app.post('/auth/mfa/verify',{...opts,schema:{...schema,response:responses({200:z.object({next:z.string()})})}},async(req,reply)=>{
    const auth=requireAuth(req)
    const staff=!!auth.staffSso,userId=auth.userId
    if(!auth.emailVerified) throw forbidden()
    const token=randomToken(32)
    await prisma.$transaction(async tx=>{
      const where={userId_staff:{userId,staff}}
      const row=await tx.authenticator.findUniqueOrThrow({where})
      if(!row.confirmed && row.enrollmentSession!==auth.sessionId) throw forbidden()
      if(row.confirmed && !auth.mfaPending) throw forbidden()
      const step=authenticatorStep(open(row.sealed,userId+':'+staff),req.body.code)
      const used=await tx.authenticator.updateMany({where:{userId,staff,sealed:row.sealed,lastStep:{lt:step}},data:{lastStep:step,confirmed:true}})
      if(!used.count) throw badRequest('Wait for a new code in your authenticator.')
      if(!row.confirmed) await tx.session.updateMany({where:{userId,staffSso:staff,id:{not:auth.sessionId},revokedAt:null},data:{revokedAt:new Date()}})
      const session=await tx.session.updateMany({where:{id:auth.sessionId,revokedAt:null,expiresAt:{gt:new Date()},mfaPending:!!auth.mfaPending},data:{tokenHash:sha256(token),mfaPending:false,expiresAt:new Date(Date.now()+sessionMaxAgeSeconds*1000)}})
      if(!session.count) throw forbidden()
    })
    reply.setCookie(env.SESSION_COOKIE_NAME,token,{path:'/',httpOnly:true,sameSite:'lax',secure:env.COOKIE_SECURE,maxAge:sessionMaxAgeSeconds,...(env.COOKIE_DOMAIN?{domain:env.COOKIE_DOMAIN}:{})})
    return {next:staff?'/admin':'/dashboard'}
  })
  app.post('/auth/mfa/disable',{...opts,schema:{...schema,response:responses({200:z.object({ok:z.boolean()})})}},async req=>{
    const auth=requireAuth(req)
    if(auth.staffSso || auth.mfaPending) throw forbidden()
    await prisma.$transaction(async tx=>{
      const row=await tx.authenticator.findUniqueOrThrow({where:{userId_staff:{userId:auth.userId,staff:false}}})
      if(!row.confirmed) throw forbidden()
      const step=authenticatorStep(open(row.sealed,auth.userId+':false'),req.body.code)
      const removed=await tx.authenticator.deleteMany({where:{userId:auth.userId,staff:false,sealed:row.sealed,lastStep:{lt:step}}})
      if(!removed.count) throw badRequest('Use a fresh authenticator code.')
      await tx.session.updateMany({where:{userId:auth.userId,staffSso:false,id:{not:auth.sessionId},revokedAt:null},data:{revokedAt:new Date()}})
    })
    return {ok:true}
  })
}
