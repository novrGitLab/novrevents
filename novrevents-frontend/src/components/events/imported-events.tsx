'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api/client'

/** External listings never offer platform tickets or claim organizer ownership. */
export function ImportedEvents() {
  const [page, setPage] = useState(1)
  const [location, setLocation] = useState('')
  const query = useQuery({
    queryKey: ['imported-events', page, location],
    queryFn: async () => {
      const result = await api.GET('/api/v1/public/imported-events', {
        params: { query: { page, pageSize: 12, location: location || undefined } },
      })
      if (!result.data) throw new Error('Could not load external events')
      return result.data
    },
  })
  return (
    <section
      aria-labelledby="external-events-title"
      className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-10"
    >
      <p className="eyebrow">Across Nigeria</p>
      <h2 id="external-events-title" className="marketing-heading mt-2">
        More cybersecurity events
      </h2>
      <p className="text-muted-foreground mt-3">
        Events hosted by other organizers. Visit their website for current details and registration.
      </p>
      <label className="mt-5 block text-sm">
        State or city
        <input
          className="ml-3 rounded border bg-transparent px-3 py-2"
          value={location}
          onChange={(e) => {
            setLocation(e.target.value)
            setPage(1)
          }}
          placeholder="Anywhere in Nigeria"
        />
      </label>
      {query.isPending && (
        <p role="status" className="mt-5">
          Loading events…
        </p>
      )}
      {query.isError && (
        <p role="alert" className="mt-5">
          Could not load events.{' '}
          <button onClick={() => void query.refetch()} className="underline">
            Try again
          </button>
        </p>
      )}
      {query.data && !query.data.items.length && (
        <p className="text-muted-foreground mt-5">No upcoming external events found for this location.</p>
      )}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {query.data?.items.map((event) => (
          <article key={event.id} className="rounded-lg border p-6">
            <p className="text-muted-foreground text-sm">Externally hosted</p>
            <h3 className="mt-2 text-xl font-medium">{event.title}</h3>
            <p className="mt-3">
              {new Intl.DateTimeFormat('en-NG', {
                dateStyle: 'medium',
                ...(event.datePrecision === 'datetime' ? { timeStyle: 'short' } : {}),
                timeZone: 'Africa/Lagos',
              }).format(new Date(event.startsAt))}
              {event.datePrecision === 'date' ? ' · Time to be announced' : ' · WAT'}
            </p>
            <p className="text-muted-foreground mt-2">
              {[event.city, event.region, event.country === 'NG' ? 'Nigeria' : event.country]
                .filter(Boolean)
                .join(', ')}
            </p>
            {event.venue && <p className="text-muted-foreground mt-1">{event.venue}</p>}
            {event.organizer && <p className="mt-2">By {event.organizer}</p>}
            <a
              href={event.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary mt-5 inline-block underline"
            >
              View organizer’s event ↗
            </a>
          </article>
        ))}
      </div>
      {query.data && query.data.total > 12 && (
        <div className="mt-5 flex items-center gap-5">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>Page {page}</span>
          <button disabled={page * 12 >= query.data.total} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  )
}
