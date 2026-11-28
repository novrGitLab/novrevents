'use client'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/common'

export function PriceEditor({
  id,
  initial,
  save,
}: {
  id: string
  initial: number
  save: (price: number) => Promise<boolean>
}) {
  const details = useRef<HTMLDetailsElement>(null)
  const [value, setValue] = useState(String(initial / 100))
  const [busy, setBusy] = useState(false)
  return (
    <details
      ref={details}
      className="type-design-editor"
      onToggle={(e) => {
        if (e.currentTarget.open) setValue(String(initial / 100))
      }}
    >
      <summary>
        Admission price <span>Edit price</span>
      </summary>
      <form
        className="mt-3 flex max-w-md flex-wrap items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy) return
          setBusy(true)
          try {
            if ((await save(Math.round(Number(value) * 100))) && details.current) details.current.open = false
          } finally {
            setBusy(false)
          }
        }}
      >
        <Field label="Price in naira (0 for free admission)" htmlFor={'price-' + id}>
          <Input
            id={'price-' + id}
            type="number"
            min="0"
            max="20000000"
            step=".01"
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </Field>
        <Button type="submit" size="sm" loading={busy}>
          Save price
        </Button>
      </form>
    </details>
  )
}
