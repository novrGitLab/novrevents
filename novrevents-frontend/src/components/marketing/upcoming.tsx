import type { ImportedSummary } from '@/components/events/imported-events'
import { EventCard, type EventSummary } from '@/components/events/event-card'
import { apiUrl } from '@/lib/server-api'

/** The next three public events from the live directory. Refreshed every five minutes. */
async function fetchUpcoming(): Promise<Array<EventSummary | ImportedSummary>> {
  try {
    const response = await fetch(
      `${apiUrl}/api/v1/public/events?page=1&pageSize=3&timeframe=upcoming&sort=soonest`,
      { next: { revalidate: 300 } },
    )
    if (!response.ok) return []
    const body = (await response.json()) as { items?: Array<EventSummary | ImportedSummary> }
    return body.items ?? []
  } catch {
    return []
  }
}

/**
 * Real upcoming events from the directory. When there are none (or the API is unreachable) the
 * section is left out rather than filled with sample listings.
 */
export async function Upcoming() {
  const events = await fetchUpcoming()
  return events.length ? (
    <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-10">
      <h2 className="marketing-heading">Upcoming events</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </div>
    </section>
  ) : null
}
