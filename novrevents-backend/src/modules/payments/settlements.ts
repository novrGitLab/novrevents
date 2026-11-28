import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { env } from '../../config/env.js'
import { prisma, type Tx } from '../../lib/db.js'
import { conflict, forbidden, notFound } from '../../lib/errors.js'
import { audit } from '../../lib/audit.js'
import { idParams,responses, paginationQuery,paginated,pageOf,skipTake } from '../../lib/http.js'
import { requireVerified,requireAdmin } from '../../middleware/auth.js'
import { lockEvent } from '../registrations/registration.service.js'
import { provider } from './paystack.js'

const mode=()=>env.PAYSTACK_MODE
const destinationView={accountName:true,bankName:true,lastFour:true,updatedAt:true} as const
const destination=z.object({accountName:z.string(),bankName:z.string(),lastFour:z.string(),updatedAt:z.date()})
const settlementView={event:{select:{title:true}},id:true,eventId:true,amountKobo:true,destination:true,state:true,reference:true,createdAt:true} as const
const settlement=z.object({event:z.object({title:z.string()}),id:z.uuid(),eventId:z.uuid(),amountKobo:z.number(),destination:z.string(),state:z.string(),reference:z.string(),createdAt:z.date()})
const requestBody=z.object({eventId:z.uuid()})
const holdMs=3*86400000
const controls={config:{rateLimit:{max:6,timeWindow:'10 minutes'}}}
async function eligibleEvent(tx:Tx,eventId:string,ownerId:string){
  const event=await lockEvent(tx,eventId)
  if(event.ownerId!==ownerId)throw forbidden()
  if(event.endsAt.getTime()+holdMs>Date.now() || ['CANCELLED','DRAFT','ARCHIVED'].includes(event.status) || event.moderationStatus!=='CLEAR') throw conflict('Settlement opens three days after an eligible event ends.')
  return event
}
function net(rows:{amountKobo:number|null;feeKobo:number|null}[]){
  const total=rows.reduce((sum,row)=>{
    if(row.amountKobo===null || row.feeKobo===null || row.feeKobo>row.amountKobo) throw conflict('A payment needs fee reconciliation.')
    return sum+row.amountKobo-row.feeKobo
  },0)
  if(total<=0 || total>2147483647)throw conflict('There is no eligible balance in the supported transfer range.')
  return total
}
export async function verifyTransfer(reference:string){
  const item=await prisma.eventSettlement.findUnique({where:{reference}})
  if(!item || item.mode!==mode() || !['PROCESSING','PAID','HELD'].includes(item.state))return
  const result=z.object({reference:z.string(),status:z.string(),amount:z.number().int(),currency:z.string(),recipient:z.object({recipient_code:z.string()})}).parse(await provider('/transfer/verify/'+encodeURIComponent(reference)))
  if(result.reference!==reference || result.amount!==item.amountKobo || result.currency!=='NGN' || result.recipient.recipient_code!==item.recipient)throw conflict('Transfer details need reconciliation.')
  const state = result.status==='success'?'PAID':result.status==='reversed'?'REVERSED':result.status==='failed'?'FAILED':null
  if(state) await prisma.eventSettlement.updateMany({where:{id:item.id,state:{in:state==='REVERSED'?['PROCESSING','PAID','HELD']:['PROCESSING','HELD']}},data:{state}})
}
export async function holdDisputedSale(reference:string){
  await prisma.$transaction(async tx=>{
    const row=await tx.registration.findUnique({where:{paidReference:reference}})
    if(!row || row.paymentMode!==mode())return
    await tx.registration.update({where:{id:row.id},data:{disputed:true}})
    if(row.settlementId) await tx.eventSettlement.updateMany({where:{id:row.settlementId,state:'REVIEW'},data:{state:'HELD'}})
  })
}
export const settlementRoutes:FastifyPluginAsyncZod=async app=>{
  app.get('/payout/banks',{schema:{response:responses({200:z.object({items:z.array(z.object({name:z.string(),code:z.string()}))})})}},async req=>{
    requireVerified(req)
    const rows=z.array(z.object({name:z.string(),code:z.string(),active:z.boolean().optional()})).parse(await provider('/bank?country=nigeria&currency=NGN&perPage=100'))
    return {items:rows.filter(bank=>bank.active!==false)}
  })
  app.get('/payout/destination',{schema:{response:responses({200:z.object({account:destination.nullable()})})}},async req=>({account:await prisma.payoutDestination.findUnique({where:{ownerId_mode:{ownerId:requireVerified(req).userId,mode:mode()}},select:destinationView})}))
  app.put('/payout/destination',{...controls,schema:{body:z.object({bank:z.string().regex(/^\d{3,9}$/),account:z.string().regex(/^\d{10}$/)}),response:responses({200:destination})}},async req=>{
    const auth=requireVerified(req)
    const scope=mode()
    const resolved=z.object({account_number:z.string(),account_name:z.string().min(1)}).parse(await provider('/bank/resolve?'+new URLSearchParams({account_number:req.body.account,bank_code:req.body.bank})))
    if(resolved.account_number!==req.body.account)throw conflict('The bank could not verify this account.')
    const saved=z.object({recipient_code:z.string().startsWith('RCP_'),details:z.object({bank_name:z.string(),account_number:z.string(),bank_code:z.string()})}).parse(await provider('/transferrecipient',{type:'nuban',currency:'NGN',name:resolved.account_name,account_number:req.body.account,bank_code:req.body.bank}))
    if(saved.details.account_number!==req.body.account || saved.details.bank_code!==req.body.bank)throw conflict('Bank verification failed.')
    const data={recipient:saved.recipient_code,accountName:resolved.account_name,bankName:saved.details.bank_name,lastFour:req.body.account.slice(-4)}
    const result=await prisma.payoutDestination.upsert({where:{ownerId_mode:{ownerId:auth.userId,mode:scope}},create:{ownerId:auth.userId,mode:scope,...data},update:data,select:destinationView})
    await audit(req,{action:'payout.destination.changed',targetType:'user',targetId:auth.userId})
    return result
  })
  app.get('/payout/balances',{schema:{response:responses({200:z.object({items:z.array(z.object({id:z.string(),title:z.string(),endsAt:z.date(),availableAt:z.date(),amountKobo:z.number(),sales:z.number()}))})})}},async req=>{
    const ownerId=requireVerified(req).userId
    const balances=await prisma.registration.groupBy({by:['eventId'],where:{event:{ownerId,moderationStatus:'CLEAR',status:{notIn:['CANCELLED','DRAFT','ARCHIVED']}},centrallyCollected:true,paymentMode:mode(),checkoutSubaccount:null,status:'CONFIRMED',paidReference:{not:null},disputed:false,settlementId:null,feeKobo:{not:null}},_sum:{amountKobo:true,feeKobo:true},_count:true})
    const events=await prisma.event.findMany({where:{id:{in:balances.map(b=>b.eventId)}},select:{id:true,title:true,endsAt:true},orderBy:{endsAt:'desc'}})
    return {items:events.map(event=>{const row=balances.find(b=>b.eventId===event.id)!;return {...event,availableAt:new Date(event.endsAt.getTime()+holdMs),amountKobo:(row._sum.amountKobo||0)-(row._sum.feeKobo||0),sales:row._count}})}
  })
  for (const route of ['/payout/settlements', '/admin/settlements'] as const) {
    app.get(route, {
      schema: {
        querystring: paginationQuery.extend({ state: z.string().max(20).optional() }),
        response: responses({ 200: paginated(settlement) }),
      },
    }, async (req) => {
      const admin = route === '/admin/settlements'
      const auth = admin ? requireAdmin(req) : requireVerified(req)
      const { page, pageSize, state } = req.query
      const where = { mode: mode(), state, ...(admin ? {} : { ownerId: auth.userId }) }
      const [items, total] = await prisma.$transaction([
        prisma.eventSettlement.findMany({
          where,
          select: settlementView,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          ...skipTake(page, pageSize),
        }),
        prisma.eventSettlement.count({ where }),
      ])
      return pageOf(items, total, page, pageSize)
    })
  }
  app.post('/payout/settlements',{...controls,schema:{body:requestBody,response:responses({200:settlement})}},async req=>{
    const ownerId=requireVerified(req).userId,eventId=req.body.eventId,scope=mode()
    return prisma.$transaction(async tx=>{
      await eligibleEvent(tx,eventId,ownerId)
      const account=await tx.payoutDestination.findUnique({where:{ownerId_mode:{ownerId,mode:scope}}})
      if(!account)throw conflict('Add a verified bank account before requesting settlement.')
      const where={eventId,paymentMode:scope,centrallyCollected:true,checkoutSubaccount:null,paidReference:{not:null},status:'CONFIRMED' as const,disputed:false,settlementId:null}
      const rows=await tx.registration.findMany({where,select:{id:true,amountKobo:true,feeKobo:true}})
      const amountKobo=net(rows)
      const item=await tx.eventSettlement.create({data:{ownerId,eventId,mode:scope,amountKobo,recipient:account.recipient,destination:account.accountName+' · '+account.bankName+' · '+account.lastFour,reference:'nes-'+randomUUID()},select:settlementView})
      const claimed=await tx.registration.updateMany({where:{...where,id:{in:rows.map(r=>r.id)}},data:{settlementId:item.id}})
      if(claimed.count!==rows.length)throw conflict('The eligible balance changed. Refresh and retry.')
      return item
    })
  })
  app.post('/admin/settlements/:id/approve',{...controls,schema:{params:idParams,body:z.object({reviewed:z.literal(true)}),response:responses({200:settlement})}},async req=>{
    const reviewer=requireAdmin(req)
    const item=await prisma.$transaction(async tx=>{
      const row=await tx.eventSettlement.findUnique({where:{id:req.params.id}})
      if(!row || row.mode!==mode())throw notFound('Settlement')
      if(row.ownerId===reviewer.userId)throw forbidden('Another staff member must review this settlement.')
      if(row.state!=='REVIEW')throw conflict('This settlement already has a decision.')
      await eligibleEvent(tx,row.eventId,row.ownerId)
      const bank=await tx.payoutDestination.findUnique({where:{ownerId_mode:{ownerId:row.ownerId,mode:row.mode}}})
      const charges=await tx.registration.findMany({where:{settlementId:row.id}})
      if(bank?.recipient!==row.recipient || charges.some(c=>c.disputed || !c.paidReference || c.status!=='CONFIRMED' || !c.centrallyCollected || c.checkoutSubaccount || c.paymentMode!==row.mode) || net(charges)!==row.amountKobo)throw conflict('The destination or balance changed. Decline this request and review a new one.')
      const started=await tx.eventSettlement.updateMany({where:{id:row.id,state:'REVIEW'},data:{state:'PROCESSING',reviewerId:reviewer.userId}})
      if(!started.count)throw conflict('Another reviewer has processed this settlement.')
      return row
    })
    await audit(req,{action:'settlement.approved',targetType:'settlement',targetId:item.id,metadata:{amountKobo:item.amountKobo}})
    await provider('/transfer',{source:'balance',currency:'NGN',recipient:item.recipient,amount:item.amountKobo,reference:item.reference,reason:'NovrEvents ticket settlement'})
    await verifyTransfer(item.reference)
    return prisma.eventSettlement.findUniqueOrThrow({where:{id:item.id},select:settlementView})
  })
  app.post('/admin/settlements/:id/reconcile',{...controls,schema:{params:idParams,response:responses({200:settlement})}},async req=>{
    requireAdmin(req)
    const row=await prisma.eventSettlement.findFirstOrThrow({where:{id:req.params.id,mode:mode()}})
    await verifyTransfer(row.reference)
    return prisma.eventSettlement.findUniqueOrThrow({where:{id:row.id},select:settlementView})
  })
  app.post('/admin/settlements/:id/decline',{...controls,schema:{params:idParams,response:responses({200:settlement})}},async req=>{
    const auth=requireAdmin(req)
    return prisma.$transaction(async tx=>{
      const changed=await tx.eventSettlement.updateMany({where:{id:req.params.id,mode:mode(),state:{in:['REVIEW','HELD']},reviewerId:null,ownerId:{not:auth.userId}},data:{state:'DECLINED',reviewerId:auth.userId}})
      if(!changed.count)throw conflict('This settlement cannot be declined.')
      await tx.registration.updateMany({where:{settlementId:req.params.id},data:{settlementId:null}})
      return tx.eventSettlement.findUniqueOrThrow({where:{id:req.params.id},select:settlementView})
    })
  })
}
