import { useState, type ComponentProps, type ClipboardEvent } from 'react'

const digits = [0, 1, 2, 3, 4, 5]

type OtpInputProps = Pick<
  ComponentProps<'input'>,
  'id' | 'autoFocus' | 'disabled' | 'aria-describedby' | 'aria-invalid'
> & {
  value: string
  onValueChange: (value: string) => void
}

export function OtpInput({ value, onValueChange, ...props }: OtpInputProps) {
  const [selection, setSelection] = useState({ start: 0, end: 0 })

  function syncSelection(input: HTMLInputElement) {
    setSelection({ start: input.selectionStart ?? 0, end: input.selectionEnd ?? 0 })
  }

  function paste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault()
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, digits.length)
    if (!pasted) return

    const input = event.currentTarget
    const replaceAll = pasted.length === digits.length
    const start = replaceAll ? 0 : (input.selectionStart ?? value.length)
    const end = replaceAll ? value.length : (input.selectionEnd ?? start)
    const available = digits.length - (value.length - (end - start))
    input.setRangeText(pasted.slice(0, available), start, end, 'end')
    onValueChange(input.value)
    syncSelection(input)
  }

  return (
    <div className="otp-field" dir="ltr">
      <input
        {...props}
        className="otp-field-input"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        required
        maxLength={digits.length}
        value={value}
        onChange={(event) => {
          onValueChange(event.currentTarget.value.replace(/\D/g, ''))
          syncSelection(event.currentTarget)
        }}
        onFocus={(event) => syncSelection(event.currentTarget)}
        onSelect={(event) => syncSelection(event.currentTarget)}
        onKeyDown={(event) => {
          const input = event.currentTarget
          const start = input.selectionStart ?? value.length
          if (
            /^\d$/.test(event.key) &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            value.length === digits.length &&
            start === input.selectionEnd &&
            start < value.length
          ) {
            input.setSelectionRange(start, start + 1)
          }
        }}
        onPaste={paste}
        onClick={(event) => {
          if (event.detail !== 1 || event.shiftKey) return
          const input = event.currentTarget
          const bounds = input.getBoundingClientRect()
          const index = Math.floor(((event.clientX - bounds.left) / bounds.width) * digits.length)
          const start = Math.max(0, Math.min(index, value.length))
          input.setSelectionRange(start, Math.min(start + 1, value.length))
          syncSelection(input)
        }}
      />
      {digits.map((index) => {
        const active =
          selection.start === selection.end
            ? index === Math.min(selection.start, digits.length - 1)
            : index >= selection.start && index < selection.end
        return (
          <span key={index} aria-hidden="true" className="otp-digit" data-active={active || undefined}>
            {value[index]}
          </span>
        )
      })}
    </div>
  )
}
