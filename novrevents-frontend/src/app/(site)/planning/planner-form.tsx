'use client'
import { useRef, useState, type FormEvent } from 'react'
import { TicketMascot } from '@/components/marketing/ticket-mascot'
import { ArrowRight } from '@/components/ui/icons'
import { Field } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { api, ensureCsrfToken, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'

export function PlannerForm() {
  const [step, setStep] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (step === 0) {
      setStep(1)
      requestAnimationFrame(() => heading.current?.focus())
      return
    }
    const fields = new FormData(event.currentTarget)
    const value = (name: string) => String(fields.get(name) || '').trim()
    setBusy(true)
    setError('')
    try {
      await ensureCsrfToken()
      await unwrap(
        api.POST('/api/v1/public/planning-requests', {
          body: {
            name: value('name'),
            email: value('email'),
            occasion: value('occasion'),
            location: value('location'),
            date: value('date'),
            guests: Number(value('guests')),
            details: value('details'),
          },
        }),
      )
      setSent(true)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  if (sent) return <section className="brief-ticket" role="status">
    <TicketMascot small /><h2>Brief received.</h2><p>The planning team will follow up by email about your event.</p>
  </section>
  return <form ref={form} onSubmit={submit} className="brief-ticket" aria-label="Planning brief">
    <header><span>Planning brief</span><span>Step {step + 1} of 2</span></header>
    <h2 tabIndex={-1} ref={heading}>{step === 0 ? 'Set the scene.' : 'Who’s hosting?'}</h2>
    <fieldset hidden={step !== 0} className="brief-fields">
      <legend className="sr-only">Occasion and gathering</legend>
      <Field label="What’s the occasion?" htmlFor="occasion" required><Input id="occasion" name="occasion" placeholder="A wedding reception, team retreat…" minLength={2} maxLength={100} required={step === 0}/></Field>
      <Field label="City or venue" htmlFor="location" required><Input id="location" name="location" placeholder="City, neighbourhood or venue" minLength={2} maxLength={160} required={step === 0}/></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Proposed event date" htmlFor="date" required><Input id="date" name="date" type="date" required={step === 0} /></Field>
        <Field label="Estimated guest count" htmlFor="guests" required><Input id="guests" name="guests" type="number" required={step === 0} step={1} min={1} max={100000}/></Field>
      </div>
    </fieldset>
    <fieldset hidden={step !== 1} className="brief-fields">
      <legend className="sr-only">Host and contact details</legend>
      <Field label="Contact name" htmlFor="name" required><Input id="name" name="name" autoComplete="name" minLength={2} maxLength={100} required={step === 1}/></Field>
      <Field label="Email address" htmlFor="email" required><Input id="email" name="email" type="email" autoComplete="email" maxLength={254} required={step === 1}/></Field>
      <Field label="What would you like help with?" htmlFor="details" required><Textarea id="details" name="details" placeholder="Tell us about the room, the guests or the part you want a hand with." minLength={10} maxLength={2000} required={step === 1}/></Field>
    </fieldset>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <footer>{step === 1 && <Button type="button" variant="ghost" disabled={busy} onClick={() => {setStep(0); requestAnimationFrame(() => heading.current?.focus())}}>Back</Button>}
      <Button type="submit" loading={busy}>{step === 0 ? 'Continue' : 'Send planning brief'} <ArrowRight /></Button>
    </footer>
  </form>
}
