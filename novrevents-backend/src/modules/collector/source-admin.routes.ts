import type {FastifyPluginAsyncZod} from 'fastify-type-provider-zod'
import {z} from 'zod'
import {env} from '../../config/env.js'
import {requireAdmin} from '../../middleware/auth.js'
import {AppError} from '../../lib/errors.js'
import {responses,secured} from '../../lib/http.js'

export async function sourceRequest(path:string,method='GET',body?:unknown){
 if(!env.NOVR_COLLECTION_BASE_URL||!env.NOVR_COLLECTION_KEY_ID||!env.NOVR_COLLECTION_API_KEY)throw new AppError(503,'COLLECTOR_UNAVAILABLE','Collector credentials are not configured.')
 const response=await fetch(new URL('/v1/'+path,env.NOVR_COLLECTION_BASE_URL),{method,redirect:'error',signal:AbortSignal.timeout(15000),headers:{'content-type':'application/json','x-entity-code':env.NOVR_COLLECTION_ENTITY_CODE,'x-key-id':env.NOVR_COLLECTION_KEY_ID,'x-api-key':env.NOVR_COLLECTION_API_KEY},...(body===undefined?{}:{body:JSON.stringify(body)})})
 if(!response.ok){const out=z.object({error:z.object({code:z.string().optional()}).optional()}).parse(await response.json().catch(()=>({}))); throw new AppError([400,403,404,409,429].includes(response.status)?response.status:502,'COLLECTOR_REQUEST_FAILED','Collector rejected the request ('+response.status+'). '+(out.error?.code??''))}
 return response.status===204?{deleted:true}:await response.json()
}
export const sourceAdminRoutes:FastifyPluginAsyncZod=async app=>{
 app.addHook('preHandler',async request=>{requireAdmin(request)})
 app.addHook('onSend',async(_request,reply)=>{reply.header('Cache-Control','no-store')})
 const body=z.record(z.string(),z.unknown())
 app.get('/admin/collector/sources',{schema:{...secured,response:responses({200:z.object({sources:z.array(z.record(z.string(),z.unknown()))})})}},async()=>{
  const sources:Record<string,unknown>[]=[];let offset:number|null=0
  for(let page=0;page<100&&offset!==null;page++){const out=await sourceRequest('sources?limit=200&offset='+offset);const page=z.object({sources:z.array(z.record(z.string(),z.unknown())),nextOffset:z.number().nullable()}).parse(out);sources.push(...page.sources);offset=page.nextOffset}
  if(offset!==null)throw new AppError(502,'COLLECTOR_LIMIT','Too many source pages')
  return {sources}
 })
 app.post('/admin/collector/sources',{schema:{...secured,body,response:responses({201:z.unknown()})}},async(request,reply)=>reply.code(201).send(await sourceRequest('sources','POST',request.body)))
 const params=z.object({id:z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/)})
 app.patch('/admin/collector/sources/:id',{schema:{...secured,params,body,response:responses({200:z.unknown()})}},async request=>sourceRequest('sources/'+encodeURIComponent(request.params.id),'PATCH',request.body))
 app.delete('/admin/collector/sources/:id',{schema:{...secured,params,response:responses({200:z.object({deleted:z.boolean()})})}},async request=>{await sourceRequest('sources/'+encodeURIComponent(request.params.id),'DELETE');return {deleted:true}})
}
