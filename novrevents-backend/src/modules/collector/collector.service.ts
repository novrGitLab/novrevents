import { createHash } from 'node:crypto'
import { z } from 'zod'
import { env } from '../../config/env.js'
import { prisma } from '../../lib/db.js'
import { defineJob, enqueueJob } from '../../jobs/queue.js'

const itemSchema = z.object({
  kind: z.literal('event'),
  title: z.string().trim().min(1).max(500),
  link: z.url().max(2000),
  sourceId: z.string().min(1).max(100),
  content: z.string().max(100000).default(''),
  startsAt: z.string(),
  endsAt: z.string().nullable().optional(),
  datePrecision: z.enum(['date', 'datetime']),
  location: z.object({
    country: z.literal('NG'),
    city: z.string().nullable().optional(),
    state: z.string().nullable().optional(),
    venue: z.string().nullable().optional(),
  }),
  organizer: z.string().nullable().optional(),
  eventStatus: z.string().nullable().optional(),
})

function date(value: string, precision: string): Date | null {
  if (
    precision === 'date'
      ? !/^\d{4}-\d{2}-\d{2}$/.test(value)
      : !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  )
    return null
  const parsed = new Date(value)
  if (
    !Number.isFinite(parsed.getTime()) ||
    new Date(value.slice(0, 10)).toISOString().slice(0, 10) !== value.slice(0, 10)
  )
    return null
  return parsed
}

export function normalizeImportedEvent(input: unknown, now = new Date()) {
  const parsed = itemSchema.safeParse(input)
  if (!parsed.success) return null
  const i = parsed.data,
    startsAt = date(i.startsAt, i.datePrecision)
  const endsAt = i.endsAt ? date(i.endsAt, i.datePrecision) : null
  if (
    !startsAt ||
    startsAt < now ||
    startsAt.getTime() > now.getTime() + 730 * 86400000 ||
    (i.endsAt && (!endsAt || endsAt < startsAt)) ||
    /EventCancelled|EventPostponed/.test(i.eventStatus ?? '')
  )
    return null
  const url = new URL(i.link)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null
  url.hash = ''
  for (const key of [...url.searchParams.keys()])
    if (/^utm_/i.test(key) || ['fbclid', 'gclid'].includes(key)) url.searchParams.delete(key)
  url.searchParams.sort()
  if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, '')
  const identity = createHash('sha256')
    .update(url.href + '|' + startsAt.toISOString())
    .digest('hex')
  return {
    identity,
    sourceId: i.sourceId,
    sourceUrl: url.href,
    title: i.title,
    description: i.content,
    startsAt,
    endsAt,
    datePrecision: i.datePrecision,
    city: i.location.city ?? null,
    region: i.location.state ?? null,
    country: 'NG',
    venue: i.location.venue ?? null,
    organizer: i.organizer ?? null,
    lastSeenAt: now,
  }
}

export async function storeImportedEvents(items: unknown[], now = new Date()) {
  let imported = 0,
    skipped = 0
  // The unique identity and native database upsert protect repeated/concurrent pulls.
  for (const item of items) {
    const data = normalizeImportedEvent(item, now)
    if (!data) {
      skipped++
      continue
    }
    await prisma.importedEvent.upsert({
      where: { identity: data.identity },
      create: data,
      update: data,
    })
    imported++
  }
  return { imported, skipped }
}

type CollectorOptions = { baseUrl: string; entityCode: string; keyId: string; apiKey: string }
export async function pullCollector(options: CollectorOptions, fetcher: typeof fetch = fetch) {
  const base = new URL(options.baseUrl)
  if (
    !['http:', 'https:'].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    base.pathname !== '/' ||
    options.entityCode !== 'events'
  )
    throw new Error('Invalid Events collector configuration')
  const deadline = Date.now() + 90000
  async function request(path: string, body?: object): Promise<unknown> {
    const response = await fetcher(new URL(path, base), {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(Math.max(1, Math.min(15000, deadline - Date.now()))),
      headers: {
        'content-type': 'application/json',
        'x-entity-code': options.entityCode,
        'x-key-id': options.keyId,
        'x-api-key': options.apiKey,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    if (!response.ok) throw new Error('Collector request failed: HTTP ' + response.status)
    return response.json()
  }
  const start = z.object({ runId: z.string().min(1) }).parse(await request('/v1/collections', {}))
  let completed = false
  while (Date.now() < deadline) {
    const result = z
      .object({ status: z.string(), ok: z.boolean().nullable().optional() })
      .parse(await request('/v1/runs/' + encodeURIComponent(start.runId)))
    if (result.status === 'completed') {
      if (!result.ok) throw new Error('Collector reported unsuccessful source collection')
      completed = true
      break
    }
    if (result.status !== 'running') throw new Error('Collector run failed')
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  if (!completed) throw new Error('Collector run timed out')
  const items: unknown[] = [],
    seen = new Set<string>()
  let cursor: string | null = null
  for (let page = 0; page < 100; page++) {
    const query = cursor ? '?cursor=' + encodeURIComponent(cursor) : ''
    const result = z
      .object({ items: z.array(z.unknown()).max(1000), nextCursor: z.string().nullable() })
      .parse(await request('/v1/runs/' + encodeURIComponent(start.runId) + '/items' + query))
    items.push(...result.items)
    if (!result.nextCursor) return items
    if (seen.has(result.nextCursor)) throw new Error('Collector repeated a page cursor')
    seen.add(result.nextCursor)
    cursor = result.nextCursor
  }
  throw new Error('Collector exceeded pagination limit')
}

export async function importFromCollector() {
  if (!env.NOVR_COLLECTION_ENABLED) throw new Error('Events collector import is disabled')
  if (!env.NOVR_COLLECTION_BASE_URL || !env.NOVR_COLLECTION_KEY_ID || !env.NOVR_COLLECTION_API_KEY)
    throw new Error('Events collector credentials are incomplete')
  const items = await pullCollector({
    baseUrl: env.NOVR_COLLECTION_BASE_URL,
    entityCode: env.NOVR_COLLECTION_ENTITY_CODE,
    keyId: env.NOVR_COLLECTION_KEY_ID,
    apiKey: env.NOVR_COLLECTION_API_KEY,
  })
  return storeImportedEvents(items)
}

defineJob('collector.import', async () => {
  await importFromCollector()
})
export async function enqueueCollectorImport(now = new Date()) {
  if (!env.NOVR_COLLECTION_ENABLED) return false
  const bucket = Math.floor(now.getTime() / (env.NOVR_COLLECTION_INTERVAL_HOURS * 3600000))
  return prisma.$transaction(async (tx) => {
    // Queue completion releases dedupe keys; persisted job history prevents polling every tick.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(41002026)::text`
    const since = new Date(bucket * env.NOVR_COLLECTION_INTERVAL_HOURS * 3600000)
    if (
      await tx.job.findFirst({
        where: { type: 'collector.import', createdAt: { gte: since } },
        select: { id: true },
      })
    )
      return false
    await enqueueJob(
      tx,
      'collector.import',
      {},
      { dedupeKey: 'collector.import:' + bucket, maxAttempts: 3 },
    )
    return true
  })
}
