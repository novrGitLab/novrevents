'use client'

import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Schema } from '@/lib/api/client'

export type TicketDesign = Schema<'TicketType'>['design']

export const ticketDesigns = {
  STUDIO: 'Studio',
  BOX_OFFICE: 'Box office',
  BOARDING: 'Boarding pass',
  GALLERY: 'Gallery',
} satisfies Record<TicketDesign, string>

export function TicketDesignPicker({
  value,
  onChange,
  disabled,
}: {
  value: TicketDesign
  onChange: (design: TicketDesign) => void
  disabled?: boolean
}) {
  const group = useId()
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape')
  return (
    <fieldset className="ticket-design-picker" disabled={disabled}>
      <legend>Ticket design</legend>
      <div className="design-options">
        {(Object.entries(ticketDesigns) as [TicketDesign, string][]).map(([design, name]) => (
          <label key={design}>
            <input
              type="radio"
              name={group}
              value={design}
              checked={value === design}
              onChange={() => onChange(design)}
            />
            <span className="design-swatch" aria-hidden="true">
              <img alt="" loading="lazy" src={`/ticket-designs/${design.toLowerCase()}-landscape.webp`} />
            </span>
            <span className="design-caption">
              {name}
              <span aria-hidden="true">{value === design ? '✓' : ''}</span>
            </span>
          </label>
        ))}
      </div>
      <details className="ticket-design-proof">
        <summary>Preview {ticketDesigns[value]}</summary>
        <div className="proof-controls" role="group" aria-label="Preview size">
          {(['landscape', 'portrait'] as const).map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={orientation === mode}
              onClick={() => setOrientation(mode)}
            >
              {mode === 'landscape' ? 'Desktop' : 'Phone'}
            </button>
          ))}
        </div>
        <img
          className="proof-sheet"
          alt={ticketDesigns[value] + ' ticket with sample event details'}
          loading="lazy"
          src={`/ticket-designs/${value.toLowerCase()}-${orientation}.webp`}
        />
      </details>
    </fieldset>
  )
}

export function EditTicketDesign({
  initial,
  ticketName,
  save,
}: {
  initial: TicketDesign
  ticketName: string
  save: (value: TicketDesign) => Promise<boolean>
}) {
  const details = useRef<HTMLDetailsElement>(null)
  const [value, setValue] = useState(initial)
  const [busy, setBusy] = useState(false)
  return (
    <details
      ref={details}
      className="type-design-editor"
      onToggle={(e) => {
        if (e.currentTarget.open) setValue(initial)
      }}
    >
      <summary aria-label={'Change ticket design for ' + ticketName}>
        {ticketDesigns[initial]} <span>Change design</span>
      </summary>
      <TicketDesignPicker value={value} onChange={setValue} disabled={busy} />
      <Button
        type="button"
        size="sm"
        loading={busy}
        disabled={value === initial}
        onClick={async () => {
          setBusy(true)
          try {
            if ((await save(value)) && details.current) details.current.open = false
          } finally {
            setBusy(false)
          }
        }}
      >
        Save design
      </Button>
    </details>
  )
}
