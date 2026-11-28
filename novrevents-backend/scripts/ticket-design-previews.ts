import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { ticketDesigns } from '../src/modules/tickets/layouts/index.js'
import type { TicketCopy } from '../src/modules/tickets/layouts/paper.js'

const mark = await sharp(fileURLToPath(new URL('./fixtures/studio-mark.svg', import.meta.url)))
  .png()
  .toBuffer({ resolveWithObject: true })
const sample: TicketCopy = {
  hostLogo: {
    src: 'data:image/png;base64,' + mark.data.toString('base64'),
    ratio: mark.info.width / mark.info.height,
  },
  title: 'After Hours at the Print Studio',
  host: 'The Print Studio',
  holder: 'Ada Bello',
  tier: 'Evening admission',
  venue: 'Studio Hall, Lagos, Nigeria',
  when: 'Fri, 12 Feb 2027, 18:00 – 22:00 (GMT+1)',
  startDay: '12',
  month: 'FEB',
  startDate: 'Fri, 12 Feb 2027',
  endDate: 'Fri, 12 Feb 2027',
  startTime: '18:00',
  endTime: '22:00',
  zone: 'Africa/Lagos',
  status: 'Confirmed',
  code: 'DESIGN-SAMPLE',
  credential: 'NovrEvents design preview · no admission',
}

const directory = new URL('../../novrevents-frontend/public/ticket-designs/', import.meta.url)
await mkdir(directory, { recursive: true })
for (const [design, draw] of Object.entries(ticketDesigns)) {
  for (const layout of ['landscape', 'portrait'] as const) {
    const { svg } = draw(sample, layout)
    const file = new URL(design.toLowerCase() + '-' + layout + '.webp', directory)
    await sharp(Buffer.from(svg), { density: 135 })
      .resize({ width: layout === 'portrait' ? 520 : 760 })
      .webp({ quality: 87 })
      .toFile(fileURLToPath(file))
  }
}
