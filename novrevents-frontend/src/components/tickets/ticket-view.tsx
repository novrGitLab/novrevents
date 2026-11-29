'use client'

import { formatNaira } from '@/lib/format'
import { Award, CalendarDays, Download, Globe, MapPin } from '@/components/ui/icons'
import Link from 'next/link'
import { useLayoutEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { openTicketCheckout } from '@/lib/ticket-checkout'
import { errorMessage } from '@/lib/api/errors'
import { REGISTRATION_STATUS_VARIANT } from '@/components/events/labels'
import { Notice } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Schema } from '@/lib/api/client'
import { ProductSignature } from '@/components/brand'
import { dateBadge, formatDateTime } from '@/lib/format'
import { useAuthProviders } from '@/lib/auth-providers'

export type MyRegistration = Schema<'MyRegistration'>

const STATUS_TEXT = {
  PENDING: 'Awaiting review',
  CONFIRMED: 'Confirmed',
  DECLINED: 'Not approved',
  CANCELLED: 'Cancelled',
} as const

export function registrationStatusLabel(registration: MyRegistration) {
  if (registration.testPaymentVerified) return 'Test payment verified'
  if (registration.status === 'PENDING' && registration.amountKobo && registration.paymentDueAt) return 'Payment due'
  return STATUS_TEXT[registration.status]
}

/**
 * A registration with its ticket. `ticketBase` is the URL that serves this ticket's PDF and QR
 * image (the signed-in route or the guest private-link route).
 */
export function TicketView({
  registration,
  ticketBase,
  onCancel,
  cancelling,
}: {
  registration: MyRegistration
  ticketBase: string
  onCancel?: () => void
  cancelling?: boolean
}) {
  const paper = useRef<HTMLElement>(null)
  const [layout, setLayout] = useState<'portrait' | 'landscape' | null>(null)
  useLayoutEffect(() => {
    if (!paper.current) return
    const element = paper.current
    const measure = () => setLayout(element.getBoundingClientRect().width < 530 ? 'portrait' : 'landscape')
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const emailDeliveryEnabled = useAuthProviders().data?.emailDelivery === true
  const { event, ticket } = registration
  const payable =
    registration.status === 'PENDING' && !!registration.amountKobo && !!registration.paymentDueAt
  const pay = useMutation({
    mutationFn: () => openTicketCheckout(registration.manageUrl),
  })
  const orderTotal = registration.amountKobo ?? 0
  const addOnTotal = registration.addOnItems.reduce((sum, item) => sum + item.priceKobo, 0)
  const admissionAmount = orderTotal - addOnTotal
  const showTicket = registration.status === 'CONFIRMED' && ticket?.status === 'VALID'
  const date = dateBadge(event.startsAt, event.timezone)
  const statusText = registrationStatusLabel(registration)
  const stubLabel = showTicket ? 'Entry pass' : payable ? 'Payment hold' : registration.testPaymentVerified ? 'Test receipt' : 'Registration'
  const stubMessage = {
    PENDING: payable
      ? 'Complete payment before the hold expires.'
      : 'Your host will review your registration.',
    CANCELLED: registration.testPaymentVerified ? 'The test reservation has been released.' : 'This registration is closed.',
    DECLINED: 'This registration was declined by the host.',
    CONFIRMED: 'An entry code is currently unavailable.',
  }[registration.status]
  return (
    <article ref={paper} className="admission-pass">
      {showTicket && layout && (
        <img
          className="issued-ticket"
          src={ticketBase + '?format=pass&layout=' + layout + '&design=' + registration.ticketType.design}
          width={
            layout === 'portrait'
              ? 390
              : { STUDIO: 800, BOX_OFFICE: 640, BOARDING: 900, GALLERY: 492 }[registration.ticketType.design]
          }
          alt={'Entry ticket for ' + event.title + ' with a scannable QR code'}
        />
      )}
      <div
        className={showTicket ? 'sr-only' : 'admission-stock'}
        data-design={registration.ticketType.design ?? 'STUDIO'}
      >
        <div className="admission-face">
          <header className="pass-artwork">
            <div className="pass-topline">
              <ProductSignature />
              <span>{stubLabel}</span>
            </div>
            <div className="pass-poster">
              <div className="pass-lettering">
                <h2 className="admission-title">
                  <Link
                    tabIndex={showTicket ? -1 : undefined}
                    href={`/events/${event.slug}`}
                    className="hover:underline"
                  >
                    {event.title}
                  </Link>
                </h2>
              </div>
            </div>
          </header>
          <div className="pass-facts">
            <div className="pass-date" aria-hidden="true">
              <strong>{date.day}</strong>
              <span>{date.month}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={registration.testPaymentVerified ? 'secondary' : REGISTRATION_STATUS_VARIANT[registration.status]}>
                {statusText}
              </Badge>
              {registration.checkedInAt && <Badge variant="success">Checked in</Badge>}
              {event.status === 'CANCELLED' && <Badge variant="destructive">Event cancelled</Badge>}
            </div>
          </div>
          <dl className="pass-details">
            <div>
              <dt className="eyebrow">Attendee</dt>
              <dd className="font-medium">{registration.attendeeName}</dd>
            </div>
            <div>
              <dt className="eyebrow">Ticket type</dt>
              <dd className="font-medium">{registration.ticketType.name}</dd>
            </div>
            <div>
              <dt className="eyebrow flex items-center gap-1">
                <CalendarDays className="size-3" aria-hidden /> When
              </dt>
              <dd>{event.whenText}</dd>
            </div>
            <div>
              <dt className="eyebrow flex items-center gap-1">
                <MapPin className="size-3" aria-hidden /> Where
              </dt>
              <dd>{event.whereText}</dd>
            </div>
            <div>
              <dt className="eyebrow">Organizer</dt>
              <dd className="ticket-organizer">
                {!showTicket && event.organizerLogoUrl && <img src={event.organizerLogoUrl} alt="" />}
                <span>{event.organizerName}</span>
              </dd>
            </div>
            {ticket && (
              <div>
                <dt className="eyebrow">Ticket code</dt>
                <dd className="font-mono text-[13px] tracking-wide">{ticket.code}</dd>
              </div>
            )}
            {registration.checkedInAt && (
              <div>
                <dt className="eyebrow">Checked in</dt>
                <dd>{formatDateTime(registration.checkedInAt, event.timezone)}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="admission-stub">
          <div className="stub-content">
            <p className="stub-caption">{stubLabel}</p>
            {showTicket ? (
              <>
                <p className="text-muted-foreground max-w-48 text-center text-xs">
                  Show this code at the door. It works once.
                </p>
              </>
            ) : (
              <>
                <p className="stub-status">{statusText}</p>
                <p className="stub-note">{stubMessage}</p>
              </>
            )}
          </div>
        </div>
      </div>
      {(registration.addOnItems.length > 0 || orderTotal > 0) && (
        <section className="mx-auto mt-5 w-full max-w-3xl rounded-2xl border bg-card px-5 py-4" aria-label="Order summary">
          <h3 className="font-semibold">Order summary</h3>
          <ul className="mt-2 divide-y">
            <li className="flex items-baseline justify-between gap-4 py-2 text-sm">
              <span className="min-w-0 break-words">{registration.ticketType.name}</span>
              <span className="shrink-0 font-medium">{admissionAmount ? formatNaira(admissionAmount) : 'Free'}</span>
            </li>
            {registration.addOnItems.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-4 py-2 text-sm">
                <span className="min-w-0 break-words">{item.name}</span>
                <span className="shrink-0 font-medium">{item.priceKobo ? formatNaira(item.priceKobo) : 'Free'}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 flex items-baseline justify-between gap-4 border-t pt-3 font-semibold">
            <span>Order total</span>
            <span>{orderTotal ? formatNaira(orderTotal) : 'Free'}</span>
          </p>
        </section>
      )}
      <div className="admission-actions">
        <div className="mt-4 space-y-3 empty:hidden">
          {registration.status === 'PENDING' && !payable && (
            <Notice tone="info">
              {emailDeliveryEnabled
                ? 'The organiser is reviewing your registration. Your ticket will be emailed if it is approved.'
                : 'The organiser is reviewing your registration. Your ticket appears here if it is approved.'}
            </Notice>
          )}
          {registration.status === 'CANCELLED' && registration.cancellationReason && (
            <Notice tone={registration.testPaymentVerified ? 'info' : 'warning'} title={registration.testPaymentVerified ? 'Test checkout' : 'Reason'}>
              {registration.cancellationReason}
            </Notice>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
          {showTicket && (
            <Button asChild variant="outline" size="sm">
              <a href={`${ticketBase}?format=pdf&layout=${layout ?? 'landscape'}`} download>
                <Download /> Download PDF
              </a>
            </Button>
          )}
          {showTicket && (
            <Button asChild size="sm" variant="ghost">
              <Link href={`/events/${event.slug}`}>Event details</Link>
            </Button>
          )}
          {payable && (
            <div>
              <p className="mb-2 text-sm">
                {registration.testPayment && (
                  <strong className="block">
                    Test checkout · Use Paystack test details. No money is collected or ticket issued.
                  </strong>
                )}
                Held until {formatDateTime(registration.paymentDueAt!, event.timezone)}.
              </p>
              <Button onClick={() => pay.mutate()} loading={pay.isPending}>
                Pay{' '}
                {new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(
                  registration.amountKobo! / 100,
                )}
              </Button>
              {pay.isError && <p role="alert">{errorMessage(pay.error)}</p>}
            </div>
          )}
          {event.onlineUrl && registration.status === 'CONFIRMED' && (
            <Button asChild variant="outline" size="sm">
              <a href={event.onlineUrl} target="_blank" rel="noopener noreferrer">
                <Globe /> Join online
              </a>
            </Button>
          )}
          {registration.certificateCode && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/certificates/${registration.certificateCode}`}>
                <Award /> View certificate
              </Link>
            </Button>
          )}
          {registration.canCancel && onCancel && (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive"
              onClick={onCancel}
              loading={cancelling}
            >
              Cancel registration
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}
