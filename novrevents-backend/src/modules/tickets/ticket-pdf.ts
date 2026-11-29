import { organizerLogo, ticketOrganizer, ticketOrganizerFields } from './organizer-logo.js'
import SVGtoPDF from 'svg-to-pdfkit'
import { prisma } from '../../lib/db.js'
import { createPdf, downloadName } from '../../lib/pdf.js'
import { registerEmailAttachment } from '../communications/outbox.js'
import { ticketArt, type TicketLayout } from './ticket-art.js'

export async function loadTicketArt(id: string, layout: TicketLayout, validOnly: boolean) {
  const ticket = await prisma.ticket.findFirst({
    where: { id, ...(validOnly ? { status: 'VALID' as const } : {}) },
    include: {
      event: {
        include: {
          organization: ticketOrganizerFields.organization,
          owner: ticketOrganizerFields.owner,
        },
      },
      ticketType: true,
      registration: true,
      checkIn: { select: { checkedInAt: true } },
    },
  })
  if (!ticket) return null
  const organizer = ticketOrganizer(ticket.event)
  const logo = await organizerLogo(organizer.keys)
  return { ...ticketArt(ticket, layout, { name: organizer.name, logo }), title: ticket.event.title }
}

export async function renderTicketPdf(
  ticketId: string,
  options: { validOnly?: boolean; layout?: TicketLayout } = {},
) {
  const art = await loadTicketArt(
    ticketId,
    options.layout ?? 'landscape',
    options.validOnly ?? false,
  )
  if (!art) return null
  return renderTicketArtwork(art)
}

export async function renderTicketArtwork(art: ReturnType<typeof ticketArt> & { title: string }) {
  const { doc, finished } = createPdf({
    size: [art.width, art.height],
    margin: 0,
    title: 'Ticket — ' + art.title,
  })
  SVGtoPDF(doc, art.svg, 0, 0, {
    assumePt: true,
    fontCallback: (family, bold, italic) => {
      if (family === 'Georgia') return italic ? 'serif-italic' : bold ? 'serif-bold' : 'serif'
      if (family === 'Courier') return 'mono'
      return bold ? 'sans-bold' : 'sans'
    },
  })
  doc.end()
  return { filename: downloadName('Ticket ' + art.title, 'pdf'), content: await finished }
}

registerEmailAttachment('ticket', (id) => renderTicketPdf(id, { validOnly: true }))

export async function renderTestTicketPdf(reference: string) {
  const attempt = await prisma.paymentAttempt.findFirst({
    where: { reference, outcome: 'TEST_PAID', registration: { paymentMode: 'test' } },
    select: {
      registration: {
        include: {
          ticketType: true,
          event: {
            include: {
              organization: ticketOrganizerFields.organization,
              owner: ticketOrganizerFields.owner,
            },
          },
        },
      },
    },
  })
  if (!attempt) return null
  const registration = attempt.registration
  const organizer = ticketOrganizer(registration.event)
  const art = ticketArt(
    {
      status: 'SAMPLE',
      code: 'TEST ONLY',
      ticketType: registration.ticketType,
      registration,
      event: registration.event,
      checkIn: null,
    },
    'landscape',
    { name: organizer.name, logo: await organizerLogo(organizer.keys) },
  )
  const title = 'Test ticket ' + registration.event.title
  const pdf = await renderTicketArtwork({ ...art, title })
  return { ...pdf, filename: downloadName(title, 'pdf') }
}

registerEmailAttachment('test-ticket', renderTestTicketPdf)
