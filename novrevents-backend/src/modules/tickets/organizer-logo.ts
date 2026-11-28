import sharp from 'sharp'
import type { Prisma } from '../../lib/db.js'
import { storage } from '../../lib/storage/index.js'

export const ticketOrganizerFields = {
  organizerName: true,
  logoKey: true,
  organization: { select: { name: true, logoKey: true, status: true } },
  owner: {
    select: {
      status: true,
      profile: { select: { visibility: true, publicFields: true, avatarKey: true } },
    },
  },
} as const satisfies Prisma.EventSelect

export function ticketOrganizer(
  event: Prisma.EventGetPayload<{ select: typeof ticketOrganizerFields }>,
) {
  const org = event.organization?.status === 'ACTIVE' ? event.organization : null
  const profile =
    event.owner.status === 'ACTIVE' && event.owner.profile?.visibility === 'PUBLIC'
      ? event.owner.profile
      : null
  const name =
    org && org.name.trim().toLowerCase() !== event.organizerName.trim().toLowerCase()
      ? event.organizerName + ' · ' + org.name
      : event.organizerName
  const keys = [
    org?.logoKey,
    event.logoKey,
    profile?.publicFields.includes('avatar') ? profile.avatarKey : null,
  ].filter((key): key is string => !!key?.startsWith('public/'))
  return { name, keys }
}

export async function organizerLogo(keys: Array<string | null | undefined>) {
  const maxBytes = 2 * 1024 * 1024
  for (const key of new Set(keys)) {
    if (!key?.startsWith('public/')) continue
    const file = await storage.get(key).catch(() => null)
    if (!file) continue
    try {
      if (file.size !== null && file.size > maxBytes) continue
      let length = 0
      const chunks: Buffer[] = []
      for await (const part of file.stream) {
        const bytes = Buffer.from(part)
        length += bytes.length
        if (length > maxBytes) break
        chunks.push(bytes)
      }
      if (!length || length > maxBytes) continue
      const { data, info } = await sharp(Buffer.concat(chunks), { limitInputPixels: 16_000_000 })
        .rotate()
        .resize({ width: 320, height: 160, fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer({ resolveWithObject: true })
      return {
        src: 'data:image/png;base64,' + data.toString('base64'),
        ratio: info.width / info.height,
      }
    } catch {
      continue
    } finally {
      file.stream.destroy()
    }
  }
  return null
}
