'use client'

import { WorkspaceTable, WorkspaceCell } from '@/components/ui/workspace-table'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, FileDown, Search, X } from '@/components/ui/icons'
import * as React from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Pagination, useConfirm } from '@/components/common'
import { canManage, useManagedEvent } from '@/components/events/event-context'
import { REGISTRATION_STATUS_VARIANT } from '@/components/events/labels'
import { AttendeeDrawer, type AttendeeAction } from '@/components/registrations/attendee-drawer'
import { EmptyState, ErrorState, LoadingState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ChoiceSelect } from '@/components/ui/choice-select'
import { Avatar } from '@/components/ui/primitives'
import { api, toQuery, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { keys } from '@/lib/api/keys'
import { enumLabel, formatDateTime, formatNumber } from '@/lib/format'
import { useAuthProviders } from '@/lib/auth-providers'

type Status = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED'

export default function RegistrationsPage() {
  const emailDeliveryEnabled = useAuthProviders().data?.emailDelivery === true
  const { event } = useManagedEvent()
  const queryClient = useQueryClient()
  const { confirm, dialog } = useConfirm()
  const manage = canManage(event)
  const [status, setStatus] = React.useState<Status | ''>('')
  const [checkedIn, setCheckedIn] = React.useState<'' | 'yes' | 'no'>('')
  const [ticketTypeId, setTicketTypeId] = React.useState('')
  const [sort, setSort] = React.useState<'newest' | 'oldest' | 'name'>('newest')
  const [q, setQ] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [openId, setOpenId] = React.useState<string | null>(null)

  const filters = {
    status: status || undefined,
    checkedIn: checkedIn || undefined,
    ticketTypeId: ticketTypeId || undefined,
    q: search || undefined,
    sort,
  }
  const list = useQuery({
    queryKey: keys.eventPart(event.id, 'registrations', { ...filters, page }),
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/events/{id}/registrations', {
          params: { path: { id: event.id }, query: { ...filters, page, pageSize: 25 } },
        }),
      ),
    placeholderData: (previous) => previous,
  })
  const ticketTypes = useQuery({
    queryKey: keys.eventPart(event.id, 'ticket-types'),
    queryFn: () =>
      unwrap(api.GET('/api/v1/events/{id}/ticket-types', { params: { path: { id: event.id } } })),
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.event(event.id) })
  const act = useMutation({
    mutationFn: async ({
      registrationId,
      action,
      reason,
    }: {
      registrationId: string
      action: 'approve' | 'decline' | 'cancel'
      reason?: string
    }) => {
      const params = { params: { path: { id: event.id, registrationId } } }
      if (action === 'approve')
        return unwrap(api.POST('/api/v1/events/{id}/registrations/{registrationId}/approve', params))
      if (action === 'decline')
        return unwrap(api.POST('/api/v1/events/{id}/registrations/{registrationId}/decline', params))
      return unwrap(
        api.POST('/api/v1/events/{id}/registrations/{registrationId}/cancel', {
          ...params,
          body: { reason: reason || null },
        }),
      )
    },
    onSuccess: async (_result, variables) => {
      toast.success(
        {
          approve: emailDeliveryEnabled ? 'Approved — ticket emailed' : 'Approved — ticket issued',
          decline: 'Registration declined',
          cancel: 'Registration cancelled',
        }[variables.action],
      )
      await refresh()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const requestCancel = (registration: { id: string; attendeeName: string }) =>
    confirm(
      {
        title: `Cancel ${registration.attendeeName}’s registration?`,
        description: emailDeliveryEnabled
          ? 'Their ticket stops working, the place is released, and they are emailed.'
          : 'Their ticket stops working and the place is released.',
        confirmLabel: 'Cancel registration',
        destructive: true,
        reasonLabel: emailDeliveryEnabled ? 'Reason (included in the email, optional)' : 'Reason (optional)',
      },
      (reason) => act.mutateAsync({ registrationId: registration.id, action: 'cancel', reason }),
    )

  const onDrawerAction = (action: AttendeeAction, registration: { id: string; name: string }) => {
    if (action === 'cancel') {
      requestCancel({ id: registration.id, attendeeName: registration.name })
      return
    }
    act.mutate({ registrationId: registration.id, action })
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="attendees-heading" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="attendees-heading" className="section-title">
              Attendees
            </h2>
            <p className="text-muted-foreground text-sm">
              Registrations come from the event’s registration form, for guests and signed-in users alike.
            </p>
          </div>
          {manage && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/events/${event.id}/tickets`}>Tickets and add-ons</Link>
            </Button>
          )}
          {manage && (
            <Button asChild variant="outline" size="sm">
              <a href={`/api/v1/events/${event.id}/registrations/export${toQuery(filters)}`}>
                <FileDown /> Export CSV
              </a>
            </Button>
          )}
        </div>
        <dl className="bg-card grid grid-cols-3 divide-x rounded-lg border shadow-xs">
          {[
            {
              label: 'Confirmed',
              value: event.counts.confirmed,
              hint: event.capacity ? `of ${formatNumber(event.capacity)}` : null,
            },
            {
              label: 'Awaiting review',
              value: event.counts.pending,
              hint: event.counts.pending > 0 ? 'Needs a decision' : null,
            },
            { label: 'Checked in', value: event.counts.checkedIn, hint: null },
          ].map((stat) => (
            <div key={stat.label} className="min-w-0 px-4 py-3 sm:px-5 sm:py-4">
              <dt className="eyebrow break-words">{stat.label}</dt>
              <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span
                  className={
                    stat.label === 'Awaiting review' && stat.value > 0
                      ? 'text-headline-md text-primary tabular-nums'
                      : 'text-headline-md tabular-nums'
                  }
                >
                  {formatNumber(stat.value)}
                </span>
                {stat.hint && <span className="text-muted-foreground text-xs">{stat.hint}</span>}
              </dd>
            </div>
          ))}
        </dl>
        <div className="space-y-3">
          <div className="grid gap-3">
            <form
              className="flex w-full max-w-xl gap-2"
              onSubmit={(formEvent) => {
                formEvent.preventDefault()
                setSearch(q.trim())
                setPage(1)
              }}
            >
              <label htmlFor="attendee-search" className="sr-only">
                Search attendees
              </label>
              <div className="relative min-w-0 flex-1">
                <Search
                  className="text-subtle-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                  aria-hidden
                />
                <Input
                  id="attendee-search"
                  type="search"
                  placeholder="Name, email or ticket code"
                  value={q}
                  onChange={(changeEvent) => setQ(changeEvent.target.value)}
                  className="pl-9"
                />
              </div>
              <Button type="submit" variant="outline">
                Search
              </Button>
            </form>
            <div className="roster-filters">
              <ChoiceSelect<Status | ''>
                label="Status"
                value={status}
                options={[
                  { value: '', label: 'Any status' },
                  { value: 'CONFIRMED', label: 'Confirmed' },
                  { value: 'PENDING', label: 'Pending' },
                  { value: 'DECLINED', label: 'Declined' },
                  { value: 'CANCELLED', label: 'Cancelled' },
                ]}
                onChange={(value) => {
                  setStatus(value)
                  setPage(1)
                }}
              />
              <ChoiceSelect<typeof checkedIn>
                label="Check-in"
                value={checkedIn}
                options={[
                  { value: '', label: 'Any check-in status' },
                  { value: 'yes', label: 'Checked in' },
                  { value: 'no', label: 'Not checked in' },
                ]}
                onChange={(value) => {
                  setCheckedIn(value)
                  setPage(1)
                }}
              />
              {(ticketTypes.data?.items.length ?? 0) > 1 && (
                <ChoiceSelect
                  label="Ticket type"
                  value={ticketTypeId}
                  options={[
                    { value: '', label: 'All ticket types' },
                    ...(ticketTypes.data?.items ?? []).map((type) => ({ value: type.id, label: type.name })),
                  ]}
                  onChange={(value) => {
                    setTicketTypeId(value)
                    setPage(1)
                  }}
                />
              )}
              <ChoiceSelect<typeof sort>
                label="Sort"
                value={sort}
                options={[
                  { value: 'newest', label: 'Newest' },
                  { value: 'oldest', label: 'Oldest' },
                  { value: 'name', label: 'Name' },
                ]}
                onChange={(value) => {
                  setSort(value)
                  setPage(1)
                }}
              />
            </div>
          </div>
          {list.isPending ? (
            <LoadingState rows={4} />
          ) : list.isError ? (
            <ErrorState error={list.error} retry={() => void list.refetch()} />
          ) : list.data.items.length === 0 ? (
            <EmptyState
              title={
                search || status || checkedIn || ticketTypeId ? 'No attendees match' : 'No registrations yet'
              }
              description={
                !event.registrationFormId
                  ? 'Create and publish a registration form to start taking registrations.'
                  : undefined
              }
            />
          ) : (
            <>
              <WorkspaceTable label="Event registrations">
                <thead className="text-muted-foreground border-b text-left text-[11px] font-semibold tracking-[0.04em] uppercase">
                  <tr>
                    <th className="p-3 pl-4 font-semibold">Attendee</th>
                    <th className="p-3 font-semibold">Ticket</th>
                    <th className="p-3 font-semibold">Status</th>
                    <th className="p-3 font-semibold">Registered</th>
                    {manage && <th className="p-3 pr-4 text-right font-semibold">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {list.data.items.map((registration) => (
                    <tr key={registration.id} className="hover:bg-brand-soft/50">
                      <WorkspaceCell label="Attendee" className="p-3 pl-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={registration.attendeeName} className="size-9 rounded-sm" />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setOpenId(registration.id)}
                              className="hover:text-brand-text rounded-sm text-left font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                            >
                              {registration.attendeeName}
                            </button>
                            <p className="text-muted-foreground text-xs">
                              {registration.attendeeEmail}
                              {registration.isGuest ? ' · guest' : ''}
                            </p>
                          </div>
                        </div>
                      </WorkspaceCell>
                      <WorkspaceCell label="Ticket" className="p-3">
                        <p>{registration.ticketType.name}</p>
                        {registration.ticket && (
                          <p className="text-muted-foreground font-mono text-xs">
                            {registration.ticket.code}
                          </p>
                        )}
                      </WorkspaceCell>
                      <WorkspaceCell label="Status" className="p-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge
                            variant={
                              registration.testPaymentVerified
                                ? 'secondary'
                                : REGISTRATION_STATUS_VARIANT[registration.status]
                            }
                          >
                            {registration.testPaymentVerified
                              ? 'Test payment verified'
                              : enumLabel(registration.status)}
                          </Badge>
                          {registration.checkedInAt && (
                            <Badge
                              variant="success"
                              title={formatDateTime(registration.checkedInAt, event.timezone)}
                            >
                              Checked in
                            </Badge>
                          )}
                        </div>
                      </WorkspaceCell>
                      <WorkspaceCell
                        label="Registered"
                        className="text-muted-foreground p-3 whitespace-nowrap"
                      >
                        {formatDateTime(registration.createdAt, event.timezone)}
                      </WorkspaceCell>
                      {manage && (
                        <WorkspaceCell label="Actions" className="p-3">
                          <div className="flex justify-end gap-1">
                            {registration.status === 'PENDING' && (
                              <>
                                <Button
                                  size="sm"
                                  onClick={() =>
                                    act.mutate({ registrationId: registration.id, action: 'approve' })
                                  }
                                  disabled={act.isPending}
                                >
                                  <Check /> Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    act.mutate({ registrationId: registration.id, action: 'decline' })
                                  }
                                  disabled={act.isPending}
                                >
                                  <X /> Decline
                                </Button>
                              </>
                            )}
                            {(registration.status === 'PENDING' || registration.status === 'CONFIRMED') &&
                              !registration.checkedInAt && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive"
                                  onClick={() => requestCancel(registration)}
                                >
                                  Cancel
                                </Button>
                              )}
                          </div>
                        </WorkspaceCell>
                      )}
                    </tr>
                  ))}
                </tbody>
              </WorkspaceTable>
              <Pagination
                page={list.data.page}
                totalPages={list.data.totalPages}
                total={list.data.total}
                onPage={setPage}
              />
            </>
          )}
        </div>
      </section>
      <AttendeeDrawer
        eventId={event.id}
        timezone={event.timezone}
        registrationFormId={event.registrationFormId}
        registrationId={openId}
        manage={manage}
        onClose={() => setOpenId(null)}
        onAction={onDrawerAction}
        busy={act.isPending}
      />

      {dialog}
    </div>
  )
}
