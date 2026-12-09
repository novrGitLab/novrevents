import { env } from '../config/env.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../lib/db.js'
import {
  enqueueCollectorImport,
  normalizeImportedEvent,
  pullCollector,
  storeImportedEvents,
} from '../modules/collector/collector.service.js'
import { createTestApp,createUser,createPublishedEvent } from './helpers.js'
const future = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
const item = {
  kind: 'event',
  title: 'Cybersecurity Nigeria',
  sourceId: 'test-source',
  link: 'https://example.org/security?utm_source=calendar#details',
  content: 'Public organizer announcement',
  startsAt: future,
  endsAt: null,
  datePrecision: 'date',
  location: { country: 'NG', city: 'Kano', state: 'Kano' },
  organizer: 'Security community',
}
afterEach(async () => {
  await prisma.importedEvent.deleteMany()
})
describe('collector imports', () => {
  it('deduplicates repeated and concurrent pulls, including tracking URLs and different sources', async () => {
    await Promise.all([
      storeImportedEvents([item, item]),
      storeImportedEvents([{ ...item, sourceId: 'another', link: 'https://example.org/security' }]),
    ])
    expect(await prisma.importedEvent.count()).toBe(1)
    const stored = await prisma.importedEvent.findFirstOrThrow()
    expect(stored.datePrecision).toBe('date')
    expect(stored.endsAt).toBeNull()
    expect(stored.sourceUrl).toBe('https://example.org/security')
    await storeImportedEvents([{ ...item, title: 'Updated title' }])
    expect((await prisma.importedEvent.findFirstOrThrow()).title).toBe('Updated title')
  })
  it('validates country, future dates, links, cancellation and precision without inventing data', () => {
    for (const patch of [
      { location: { country: 'US' } },
      { startsAt: '2027-02-30' },
      { startsAt: '2027-02-30T10:00:00Z', datePrecision: 'datetime' },
      { startsAt: '2020-01-01' },
      { link: 'javascript:alert(1)' },
      { eventStatus: 'https://schema.org/EventCancelled' },
      { startsAt: 'bad' },
      { datePrecision: 'unknown' },
    ])
      expect(normalizeImportedEvent({ ...item, ...patch })).toBeNull()
    expect(normalizeImportedEvent(item)?.venue).toBeNull()
  })
  it('uses Events credentials and follows every page', async () => {
    const bodies = [
      { runId: 'run' },
      { status: 'completed', ok: true },
      { items: [item], nextCursor: 'page2' },
      { items: [{ ...item, title: 'second' }], nextCursor: null },
    ]
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => new Response(JSON.stringify(bodies.shift()), { status: 200 }))
    const result = await pullCollector(
      {
        baseUrl: 'http://collector:4100',
        entityCode: 'events',
        keyId: 'events-key',
        apiKey: 'test-secret',
      },
      fetcher,
    )
    expect(result).toHaveLength(2)
    expect(fetcher.mock.calls[0]?.[1]?.headers).toMatchObject({
      'x-entity-code': 'events',
      'x-key-id': 'events-key',
      'x-api-key': 'test-secret',
    })
    expect(String(fetcher.mock.calls[3]?.[0])).toContain('cursor=page2')
  })
  it('fails safely on authentication or unsuccessful runs and rejects other application identity', async () => {
    const options = {
      baseUrl: 'http://collector:4100',
      entityCode: 'events',
      keyId: 'test',
      apiKey: 'test',
    }
    await expect(
      pullCollector(
        options,
        vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 401 })),
      ),
    ).rejects.toThrow('HTTP 401')
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ runId: 'run' })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'completed', ok: false })))
    await expect(pullCollector(options, fetcher)).rejects.toThrow('unsuccessful')
    await expect(pullCollector({ ...options, entityCode: 'pulse' }, fetcher)).rejects.toThrow(
      'configuration',
    )
    expect(await prisma.importedEvent.count()).toBe(0)
  })
  it('shows imports in the public API but keeps the import trigger admin-only', async () => {
    await storeImportedEvents([item])
    const app = await createTestApp()
    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/public/imported-events?location=Kano',
      })
      expect(response.statusCode).toBe(200)
      expect(response.json().items[0].sourceUrl).toBe('https://example.org/security')
      expect(
        (await app.inject({ method: 'POST', url: '/api/v1/admin/collector/import' })).statusCode,
      ).toBe(401)
      await prisma.importedEvent.updateMany({
        data: { lastSeenAt: new Date(Date.now() - 8 * 86400000) },
      })
      expect(
        (await app.inject({ method: 'GET', url: '/api/v1/public/imported-events' })).json().items,
      ).toHaveLength(0)
    } finally {
      await app.close()
    }
  })
})

it('schedules once per interval even after queue completion releases its dedupe key', async () => {
  const previous = env.NOVR_COLLECTION_ENABLED
  try {
    env.NOVR_COLLECTION_ENABLED = true
    await prisma.job.deleteMany({ where: { type: 'collector.import' } })
    const result = await Promise.all([enqueueCollectorImport(), enqueueCollectorImport()])
    expect(result.filter(Boolean)).toHaveLength(1)
    await prisma.job.updateMany({
      where: { type: 'collector.import' },
      data: { status: 'COMPLETED', dedupeKey: null },
    })
    expect(await enqueueCollectorImport()).toBe(false)
  } finally {
    env.NOVR_COLLECTION_ENABLED = previous
    await prisma.job.deleteMany({ where: { type: 'collector.import' } })
  }
})

it('includes imported events in the first discovery count, sorting, pagination and location filters',async()=>{
 const app=await createTestApp()
 try{
  const user=await createUser(app)
  const native=await createPublishedEvent(user,{title:'Unified directory native',city:'Kano',startsAt:new Date(Date.now()+40*86400000).toISOString(),endsAt:new Date(Date.now()+41*86400000).toISOString()})
  await storeImportedEvents([{...item,title:'Unified directory imported'}])
  const request=(suffix='')=>app.inject({method:'GET',url:'/api/v1/public/events?q=Unified%20directory'+suffix})
  const first=(await request('&pageSize=1')).json()
  expect(first.total).toBe(2);expect(first.items).toHaveLength(1);expect(first.items[0].external).toBe(true)
  const second=(await request('&pageSize=1&page=2')).json();expect(second.items[0].id).toBe(native.id)
  expect((await request('&sort=latest&pageSize=1')).json().items[0].id).toBe(native.id)
  expect((await request('&location=Kano')).json().total).toBe(2)
  expect((await request('&location=Lagos')).json().total).toBe(0)
  expect((await request('&registration=open')).json().items.some((e:{external?:boolean})=>e.external)).toBe(false)
 }finally{await app.close();await prisma.importedEvent.deleteMany()}
})
