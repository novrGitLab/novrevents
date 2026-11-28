'use client'

import './staff-register.css'

import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

type Column<T> = { label: string; cell: (item: T) => ReactNode; width?: string }

export function StaffTable<T>({
  label,
  rows,
  rowKey,
  columns,
}: {
  label: string
  rows: T[]
  rowKey: (row: T) => string
  columns: Column<T>[]
}) {
  return (
    <div className="staff-register">
      <table aria-label={label}>
        <colgroup>
          {columns.map((col) => (
            <col key={col.label} style={{ width: col.width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((col) => (
              <th scope="col" key={col.label}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((col, i) => (
                <td key={col.label}>
                  {i > 0 && (
                    <span className="staff-cell-label" aria-hidden="true">
                      {col.label}
                    </span>
                  )}
                  <div className="staff-cell">{col.cell(row)}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function StaffFilters<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { value: T; label: string; count?: number }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div
      className="staff-filters"
      data-counts={options.some((option) => 'count' in option) || undefined}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          type="button"
          key={option.value}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {'count' in option && <span>{option.count?.toLocaleString() ?? '—'}</span>}
        </button>
      ))}
    </div>
  )
}

export function StaffSearch({
  label,
  placeholder,
  value,
  onChange,
  onSubmit,
  onClear,
  children,
}: {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onClear?: () => void
  children?: ReactNode
}) {
  return (
    <form
      className="staff-search"
      role="search"
      aria-label={label}
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <label>
        <span>{label}</span>
        <Input
          type="search"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      {children}
      <Button type="submit" variant="outline">
        Search
      </Button>
      {onClear && (
        <Button type="button" variant="ghost" onClick={onClear}>
          Reset
        </Button>
      )}
    </form>
  )
}

export function StaffReview({
  title,
  description,
  children,
  action = 'Review',
}: {
  title: string
  description: string
  children: ReactNode
  action?: string
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" aria-label={action + ' ' + title}>
          {action}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="staff-review">{children}</div>
      </DialogContent>
    </Dialog>
  )
}
