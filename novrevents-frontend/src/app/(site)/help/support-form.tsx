'use client'
import { useRef, useState, type FormEvent } from 'react'
import { Field } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input, Select, Textarea } from '@/components/ui/input'
import { TicketMascot } from '@/components/marketing/ticket-mascot'
import { api, ensureCsrfToken, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'

const kinds = { ENQUIRY: 'Enquiry', COMPLAINT: 'Complaint', SUGGESTION: 'Suggestion' } as const
const topics = {
  EVENT: 'An event',
  TICKET: 'A ticket',
  PAYMENT: 'A payment',
  ACCOUNT: 'My account',
  OTHER: 'Something else',
} as const

export function SupportForm() {
  const [kind, setKind] = useState<keyof typeof kinds>('ENQUIRY')
  const [topic, setTopic] = useState<keyof typeof topics>('EVENT')
  const [stage, setStage] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const eventRelated = ['EVENT', 'TICKET', 'PAYMENT'].includes(topic)
  const hasTicket = topic === 'TICKET' || topic === 'PAYMENT'
  function move(n: number) {
    setStage(n)
    setError('')
    requestAnimationFrame(() => heading.current?.focus())
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    if (!stage) {
      move(1)
      return
    }
    const fields = new FormData(e.currentTarget)
    const value = (k: string) => String(fields.get(k) || '').trim()
    setBusy(true)
    setError('')
    try {
      await ensureCsrfToken()
      const r = await unwrap(
        api.POST('/api/v1/public/support-requests', {
          body: {
            kind,
            topic,
            name: value('name'),
            email: value('email'),
            details: value('details'),
            eventCode: (eventRelated && value('eventCode')) || undefined,
            ticketSuffix: (hasTicket && value('ticketSuffix')) || undefined,
            paymentReference: (topic === 'PAYMENT' && value('paymentReference')) || undefined,
          },
        }),
      )
      setReceipt(r.reference)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="brief-layout help-desk" id="help-desk">
      <div>
        <h2 className="spread-heading">
          Contact the <em>help desk.</em>
        </h2>
        <p>
          Ask about a booking, report a problem or suggest a change. If your message concerns an order,
          include the references you have so the team can find it.
        </p>
        <TicketMascot small className="brief-host" />
      </div>
      {receipt ? (
        <div className="brief-ticket" role="status">
          <h2>Message received.</h2>
          <p>
            Your case reference is <strong>{receipt}</strong>. Keep it for any follow-up about this request.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="brief-ticket" aria-label="Contact the help desk">
          <header>
            <span>Help desk</span>
            <span>Step {stage + 1} of 2</span>
          </header>
          <h2 tabIndex={-1} ref={heading}>
            {stage ? 'Where can we reach you?' : 'How can we help?'}
          </h2>
          <fieldset hidden={stage !== 0} className="brief-fields">
            <legend className="sr-only">Type of request and references</legend>
            <fieldset className="support-kind">
              <legend className="sr-only">Request type</legend>
              {(Object.keys(kinds) as (keyof typeof kinds)[]).map((k) => (
                <label key={k}>
                  <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
                  <span>{kinds[k]}</span>
                </label>
              ))}
            </fieldset>
            <Field label="What is it about?" htmlFor="support-topic">
              <Select
                id="support-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value as keyof typeof topics)}
              >
                {Object.entries(topics).map(([k, label]) => (
                  <option value={k} key={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            {eventRelated && (
              <Field label="Event code or listing slug (optional)" htmlFor="support-event">
                <Input
                  id="support-event"
                  name="eventCode"
                  maxLength={120}
                  pattern="[A-Za-z0-9][A-Za-z0-9_\-]*"
                  placeholder="e.g. cyber-risk-grc-forum"
                />
              </Field>
            )}
            {hasTicket && (
              <Field label="Last six characters of ticket code (optional)" htmlFor="support-ticket">
                <Input
                  id="support-ticket"
                  name="ticketSuffix"
                  minLength={4}
                  maxLength={6}
                  pattern="[A-Za-z0-9\-]{4,6}"
                />
              </Field>
            )}
            {topic === 'PAYMENT' && (
              <Field label="Payment reference (optional)" htmlFor="support-payment">
                <Input
                  id="support-payment"
                  name="paymentReference"
                  maxLength={120}
                  pattern="[A-Za-z0-9][A-Za-z0-9_\-]*"
                />
              </Field>
            )}
            <Field label="Your message" htmlFor="support-details" required>
              <Textarea
                id="support-details"
                name="details"
                required={!stage}
                minLength={10}
                maxLength={2500}
              />
            </Field>
          </fieldset>
          <fieldset hidden={stage !== 1} className="brief-fields">
            <legend className="sr-only">Contact details</legend>
            <Field label="Name" htmlFor="support-name" required>
              <Input
                id="support-name"
                name="name"
                autoComplete="name"
                minLength={2}
                maxLength={100}
                required={stage === 1}
              />
            </Field>
            <Field label="Email address" htmlFor="support-email" required>
              <Input
                id="support-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required={stage === 1}
              />
            </Field>
          </fieldset>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <footer>
            {stage === 1 && (
              <Button type="button" variant="ghost" onClick={() => move(0)} disabled={busy}>
                Back
              </Button>
            )}
            <Button type="submit" loading={busy}>
              {stage ? 'Send message' : 'Continue'}
            </Button>
          </footer>
        </form>
      )}
    </section>
  )
}
