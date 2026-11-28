'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StaffTable, StaffFilters, StaffSearch, StaffReview } from '@/components/admin/staff-register'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import * as React from 'react'
import { toast } from 'sonner'
import { PageHeader, Pagination, useConfirm } from '@/components/common'
import { EmptyState, ErrorState, LoadingState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { api, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { keys } from '@/lib/api/keys'
import { enumLabel, formatDate } from '@/lib/format'

type Moderation = 'CLEAR' | 'FLAGGED' | 'REMOVED'
const MODERATION_VARIANT = { CLEAR: 'outline', FLAGGED: 'warning', REMOVED: 'destructive' } as const

export default function AdminEventsPage() {
  return (
    <React.Suspense fallback={<LoadingState />}>
      <EventSearch />
    </React.Suspense>
  )
}

function EventSearch() {
  const initial = useSearchParams().get('q') ?? ''
  return <EventResults key={initial} initial={initial} />
}

function EventResults({ initial }: { initial: string }) {
  const queryClient = useQueryClient()
  const { confirm, dialog } = useConfirm()
  const [q, setQ] = React.useState(initial)
  const [search, setSearch] = React.useState(initial)
  const [moderation, setModeration] = React.useState<Moderation | ''>('')
  const [page, setPage] = React.useState(1)
  const params = { page, pageSize: 25, q: search || undefined, moderation: moderation || undefined }
  const query = useQuery({
    queryKey: keys.admin('events', params),
    queryFn: () => unwrap(api.GET('/api/v1/admin/events', { params: { query: params } })),
    placeholderData: (previous) => previous,
  })

  const moderate = (eventId: string, title: string, status: Moderation) =>
    confirm(
      {
        title:
          status === 'REMOVED'
            ? `Remove “${title}”?`
            : status === 'FLAGGED'
              ? `Flag “${title}” for review?`
              : `Clear “${title}”?`,
        description:
          status === 'REMOVED'
            ? 'The event is hidden from every public page, its open reports are resolved, and the organiser is notified. They cannot republish it.'
            : status === 'CLEAR'
              ? 'The event becomes visible again and its open reports are dismissed.'
              : 'The event stays visible but is marked for moderator review.',
        confirmLabel: status === 'REMOVED' ? 'Remove event' : 'Confirm',
        destructive: status === 'REMOVED',
        reasonLabel: 'Moderator note (shown to the organiser for removals)',
        reasonRequired: status === 'REMOVED',
      },
      async (note) => {
        try {
          await unwrap(
            api.POST('/api/v1/admin/events/{id}/moderation', {
              params: { path: { id: eventId } },
              body: { status, note: note || null },
            }),
          )
          toast.success('Moderation updated')
          await queryClient.invalidateQueries({ queryKey: ['admin'] })
        } catch (error) {
          toast.error(errorMessage(error))
          throw error
        }
      },
    )

  return (
    <>
      <PageHeader
        title="Events"
        description="All events on the platform, including drafts. Removing an event hides it everywhere."
      />
      <StaffFilters
        label="Moderation status"
        value={moderation}
        options={[
          { value: '', label: 'All events' },
          { value: 'FLAGGED', label: 'Flagged' },
          { value: 'REMOVED', label: 'Removed' },
          { value: 'CLEAR', label: 'Clear' },
        ]}
        onChange={(v) => {
          setModeration(v)
          setPage(1)
        }}
      />
      <StaffSearch
        label="Find an event"
        value={q}
        onChange={setQ}
        placeholder="Title or organizer"
        onSubmit={() => {
          setSearch(q.trim())
          setPage(1)
        }}
        onClear={
          q || search || moderation
            ? () => {
                setQ('')
                setSearch('')
                setModeration('')
                setPage(1)
              }
            : undefined
        }
      />
      {query.isPending ? (
        <LoadingState rows={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState compact title="No events found" description="Try another search or filter." />
      ) : (
        <>
          <StaffTable
            label="Event directory"
            rows={query.data.items}
            rowKey={(e) => e.id}
            columns={[
              {
                label: 'Event',
                width: '33%',
                cell: (e) => (
                  <>
                    <strong>{e.title}</strong>
                    <small>
                      {e.organizerName} · {enumLabel(e.visibility)}
                    </small>
                  </>
                ),
              },
              { label: 'Starts', cell: (e) => formatDate(e.startsAt) },
              {
                label: 'Publication',
                cell: (e) => (
                  <>
                    {enumLabel(e.status)}
                    <small>{e.registrations} registered</small>
                  </>
                ),
              },
              {
                label: 'Moderation',
                cell: (e) => (
                  <>
                    <Badge variant={MODERATION_VARIANT[e.moderationStatus]}>
                      {enumLabel(e.moderationStatus)}
                    </Badge>
                    {e.openReports > 0 && <small>{e.openReports} open reports</small>}
                  </>
                ),
              },
              {
                label: 'Event review',
                cell: (event) => (
                  <StaffReview title={event.title} description={event.owner.email}>
                    {event.status !== 'DRAFT' &&
                      event.visibility === 'PUBLIC' &&
                      event.moderationStatus !== 'REMOVED' && (
                        <Link className="text-brand-text underline" href={'/events/' + event.slug}>
                          View public event
                        </Link>
                      )}
                    {event.moderationNote && <p>Moderator note · {event.moderationNote}</p>}{' '}
                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                      {event.moderationStatus !== 'REMOVED' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive"
                          onClick={() => moderate(event.id, event.title, 'REMOVED')}
                        >
                          Remove
                        </Button>
                      )}
                      {event.moderationStatus === 'CLEAR' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => moderate(event.id, event.title, 'FLAGGED')}
                        >
                          Flag
                        </Button>
                      )}
                      {event.moderationStatus !== 'CLEAR' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => moderate(event.id, event.title, 'CLEAR')}
                        >
                          Clear
                        </Button>
                      )}
                    </div>
                  </StaffReview>
                ),
              },
            ]}
          />
          <Pagination
            page={query.data.page}
            totalPages={query.data.totalPages}
            total={query.data.total}
            onPage={setPage}
          />
        </>
      )}
      {dialog}
    </>
  )
}
