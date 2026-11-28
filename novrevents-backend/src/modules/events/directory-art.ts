import { z } from 'zod'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { prisma } from '../../lib/db.js'
import { responses } from '../../lib/http.js'
import { requireAdmin } from '../../middleware/auth.js'
import { audit } from '../../lib/audit.js'
import { eventTypeSchema } from './event.schemas.js'

const photos=z.enum(['highlife','wedding','workshop','cyber','culture','anniversary','community','opening','planning'])
const entry=z.object({type:eventTypeSchema,photo:photos})
export const directoryArtRoutes: FastifyPluginAsyncZod=async app=>{
  app.get('/public/directory-art',{schema:{response:responses({200:z.object({items:z.array(entry)})})}},async()=>{
    const rows=await prisma.systemSetting.findMany({where:{key:{startsWith:'directory-art:'}},select:{key:true,value:true}})
    return {items:rows.flatMap(row=>{const parsed=entry.safeParse({type:row.key.slice('directory-art:'.length),photo:row.value});return parsed.success?[parsed.data]:[]})}
  })
  app.put('/admin/directory-art',{schema:{body:entry,response:responses({200:entry})}},async req=>{
    const auth=requireAdmin(req), key='directory-art:'+req.body.type
    await prisma.systemSetting.upsert({where:{key},create:{key,value:req.body.photo,updatedById:auth.userId},update:{value:req.body.photo,updatedById:auth.userId}})
    await audit(req,{action:'admin.directory-art.update',targetType:'event-type',targetId:req.body.type,metadata:{photo:req.body.photo}})
    return req.body
  })
}
