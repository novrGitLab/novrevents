'use client'
import type { Schema } from '@/lib/api/client'
export type ImportedSummary = Schema<'ImportedEventSummary'>
export function ImportedEventCard({ event }: { event: ImportedSummary }) {
  const date = new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    ...(event.datePrecision === 'datetime' ? { timeStyle: 'short' } : {}),
    timeZone: 'Africa/Lagos',
  }).format(new Date(event.startsAt))
  return (
    <article className="bg-card rounded-lg border p-6">
      <p className="text-muted-foreground text-sm">Externally hosted</p>
      <h3 className="mt-2 text-xl font-medium">
        <a href={event.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
          {event.title}
        </a>
      </h3>
      <p className="mt-3">
        {date}
        {event.datePrecision === 'date' ? ' · Time to be announced' : ' · WAT'}
      </p>
      <p className="text-muted-foreground mt-2">
        {[...new Set([event.city, event.region, 'Nigeria'].filter(Boolean))].join(', ')}
      </p>
      {event.venue && <p className="mt-1 text-sm">{event.venue}</p>}
      {event.organizer && <p className="mt-2 text-sm">By {event.organizer}</p>}
      <a
        href={event.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary mt-5 inline-block underline"
      >
        View organizer’s event ↗
      </a>
    </article>
  )
}
