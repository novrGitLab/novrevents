'use client'
import { useRef, useState, type ComponentProps } from 'react'
import { Popover } from 'radix-ui'
import { DayPicker, type DateRange } from 'react-day-picker'
import { CalendarDays } from '@/components/ui/icons'
import { Button } from './button'

function fromIso(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}
function asIso(date?: Date) {
  return date
    ? [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-')
    : ''
}
export function CalendarField({ ref: forwardedRef, ...props }: ComponentProps<'input'>) {
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [currentValue, setCurrentValue] = useState<string>()
  const selected = fromIso(props.value ?? currentValue ?? props.defaultValue)
  const min = fromIso(props.min),
    max = fromIso(props.max)
  function choose(date: Date | undefined) {
    const field = input.current
    if (!field) return
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, asIso(date))
    field.dispatchEvent(new Event('input', { bubbles: true }))
    field.dispatchEvent(new Event('change', { bubbles: true }))
    setOpen(false)
  }
  return (
    <div className="calendar-field">
      <input
        {...props}
        type="date"
        ref={(element) => {
          input.current = element
          if (typeof forwardedRef === 'function') return forwardedRef(element)
          if (forwardedRef) forwardedRef.current = element
        }}
      />
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          if (next) setCurrentValue(input.current?.value)
          setOpen(next)
        }}
      >
        <Popover.Trigger asChild>
          <button
            type="button"
            aria-label="Open date picker"
            disabled={props.disabled || props.readOnly}
            className="calendar-trigger"
          >
            <CalendarDays aria-hidden="true" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="calendar-sheet"
            sideOffset={5}
            collisionPadding={10}
            aria-label="Choose a date"
          >
            <DayPicker
              mode="single"
              autoFocus
              selected={selected}
              onSelect={choose}
              defaultMonth={selected}
              startMonth={min}
              endMonth={max}
              disabled={[...(min ? [{ before: min }] : []), ...(max ? [{ after: max }] : [])]}
            />
            {!props.required && (
              <Button variant="ghost" size="sm" type="button" onClick={() => choose(undefined)}>
                Clear date
              </Button>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
export function DateRangePicker({
  from,
  to,
  onChange,
}: {
  from: string
  to: string
  onChange: (range: { from: string; to: string }) => void
}) {
  const [open, setOpen] = useState(false)
  const [selection, setSelection] = useState<DateRange | undefined>()
  const display = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const dateLabel = (value: string) => (fromIso(value) ? display.format(fromIso(value)) : null)
  return (
    <Popover.Root
      open={open}
      onOpenChange={(v) => {
        if (v) setSelection({ from: fromIso(from), to: fromIso(to) })
        setOpen(v)
      }}
    >
      <Popover.Trigger asChild>
        <Button variant="outline" type="button">
          <CalendarDays />
          {from || to
            ? (dateLabel(from) || 'Any date') + ' – ' + (dateLabel(to) || 'Any date')
            : 'Choose date range'}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="calendar-sheet"
          sideOffset={5}
          collisionPadding={10}
          aria-label="Choose date range"
        >
          <DayPicker
            mode="range"
            autoFocus
            selected={selection}
            onSelect={setSelection}
            defaultMonth={selection?.from}
          />
          <div className="flex justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() => {
                onChange({ from: '', to: '' })
                setOpen(false)
              }}
            >
              Clear dates
            </Button>
            <Button
              size="sm"
              type="button"
              disabled={!selection?.from}
              onClick={() => {
                onChange({ from: asIso(selection?.from), to: asIso(selection?.to ?? selection?.from) })
                setOpen(false)
              }}
            >
              Apply dates
            </Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
