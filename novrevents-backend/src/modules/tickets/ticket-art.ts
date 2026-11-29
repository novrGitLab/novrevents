import { formatEventRange } from '../../lib/datetime.js'
import { eventLocationText } from '../events/event.dto.js'
import { ticketQrPayload } from './ticket-credential.js'
import type { Event, TicketDesign } from '../../generated/prisma/client.js'
import { ticketDesigns } from './layouts/index.js'
import type { Layout, TicketCopy } from './layouts/paper.js'

export type TicketLayout = Layout

export function ticketArt(
  ticket: {
    code: string
    status: string
    ticketType: { name: string; design: TicketDesign }
    registration: { attendeeName: string }
    event: Event
    checkIn: { checkedInAt: Date } | null
  },
  layout: Layout,
  organizer?: { name: string; logo: TicketCopy['hostLogo'] },
) {
  const { event, checkIn } = ticket
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: event.timezone, ...options }).format(date)
  const dateFormat = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } as const
  const timeFormat = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const
  const valid = ticket.status === 'VALID' && event.status !== 'CANCELLED'
  const status =
    event.status === 'CANCELLED'
      ? 'Event cancelled'
      : ticket.status === 'SAMPLE'
        ? 'Test • No entry'
        : !valid
          ? 'Ticket void'
          : checkIn
            ? 'Checked in · ' +
              format(checkIn.checkedInAt, { dateStyle: 'short', timeStyle: 'short' })
            : 'Confirmed'
  return ticketDesigns[ticket.ticketType.design](
    {
      title: event.title,
      host: organizer?.name ?? event.organizerName,
      hostLogo: organizer?.logo,
      holder: ticket.registration.attendeeName,
      tier: ticket.ticketType.name,
      venue: eventLocationText(event),
      when: formatEventRange(event.startsAt, event.endsAt, event.timezone),
      startDay: format(event.startsAt, { day: '2-digit' }),
      month: format(event.startsAt, { month: 'short' }).toUpperCase(),
      startDate: format(event.startsAt, dateFormat),
      endDate: format(event.endsAt, dateFormat),
      startTime: format(event.startsAt, timeFormat),
      endTime: format(event.endsAt, timeFormat),
      zone: event.timezone.replaceAll('_', ' '),
      status,
      code: ticket.code,
      credential: valid ? ticketQrPayload(ticket.code) : null,
    },
    layout,
  )
}
