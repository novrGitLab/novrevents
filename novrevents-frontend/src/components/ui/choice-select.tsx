'use client'
import './choice-select.css'
import { useId } from 'react'
import { Select } from 'radix-ui'
import { Check, ChevronDown } from './icons'

export function ChoiceSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
  disabled?: boolean
}) {
  const id = useId()
  const selected = options.findIndex((option) => option.value === value)
  return (
    <div className="choice-field">
      <label htmlFor={id}>{label}</label>
      <Select.Root
        value={selected < 0 ? '' : String(selected)}
        disabled={disabled}
        onValueChange={(key) => {
          const option = options[Number(key)]
          if (option) onChange(option.value)
        }}
      >
        <Select.Trigger id={id} className="choice-trigger">
          <Select.Value />
          <Select.Icon>
            <ChevronDown aria-hidden className="size-4" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content position="popper" sideOffset={4} className="choice-popover">
            <Select.Viewport>
              {options.map((option, index) => (
                <Select.Item key={option.value} value={String(index)} className="choice-option">
                  <Select.ItemText>{option.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check aria-hidden className="size-4" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  )
}
