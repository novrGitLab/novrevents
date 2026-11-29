'use client'
import { TicketTypes } from '@/components/tickets/ticket-types'
import { AddOnEditor } from '@/components/tickets/add-on-editor'
import { canManage, useManagedEvent } from '@/components/events/event-context'

export default function TicketsAndAddOnsPage() {
  const { event } = useManagedEvent()
  if (!canManage(event)) return <p role="status">Event managers can change ticket types and add-ons.</p>
  return (
    <div className="space-y-6">
      <TicketTypes eventId={event.id} paidEvent={event.isPaid} />
      <AddOnEditor eventId={event.id} />
    </div>
  )
}
