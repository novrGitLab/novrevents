import {it,expect,vi} from 'vitest'
import {env} from '../config/env.js'
import {sourceRequest} from '../modules/collector/source-admin.routes.js'
import {createTestApp,createUser} from './helpers.js'
it('protects source routes and sends only Events credentials to collector',async()=>{
 const app=await createTestApp();const original={base:env.NOVR_COLLECTION_BASE_URL,key:env.NOVR_COLLECTION_API_KEY,id:env.NOVR_COLLECTION_KEY_ID}
 try{
 expect((await app.inject({method:'GET',url:'/api/v1/admin/collector/sources'})).statusCode).toBe(401)
 const admin=await createUser(app,{admin:true});const user=await createUser(app);expect((await user.client.get('/api/v1/admin/collector/sources')).status).toBe(403)
 env.NOVR_COLLECTION_BASE_URL='http://collector:4100';env.NOVR_COLLECTION_KEY_ID='events-test';env.NOVR_COLLECTION_API_KEY='test-only'
 const fake=vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({sources:[],nextOffset:null}))).mockResolvedValueOnce(new Response(JSON.stringify({sources:[],nextOffset:null}))).mockResolvedValueOnce(new Response(null,{status:204}))
 vi.stubGlobal('fetch',fake)
 expect((await admin.client.get('/api/v1/admin/collector/sources')).status).toBe(200);await sourceRequest('sources');await sourceRequest('sources/one','DELETE')
 expect(fake.mock.calls[0]?.[1]?.headers).toMatchObject({'x-entity-code':'events','x-api-key':'test-only'})
 expect(fake.mock.calls[2]?.[1]?.method).toBe('DELETE')
 }finally{vi.unstubAllGlobals();env.NOVR_COLLECTION_BASE_URL=original.base;env.NOVR_COLLECTION_API_KEY=original.key;env.NOVR_COLLECTION_KEY_ID=original.id;await app.close()}
})
