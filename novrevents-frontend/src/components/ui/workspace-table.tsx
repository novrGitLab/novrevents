import type { ComponentProps, ReactNode } from 'react'
import '@/components/admin/staff-register.css'
import './workspace-table.css'

export function WorkspaceTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="staff-register workspace-table">
      <table aria-label={label}>{children}</table>
    </div>
  )
}

export function WorkspaceCell({ label, children, ...props }: ComponentProps<'td'> & { label: string }) {
  return (
    <td {...props}>
      <span className="staff-cell-label" aria-hidden="true">
        {label}
      </span>
      <div className="staff-cell">{children}</div>
    </td>
  )
}
