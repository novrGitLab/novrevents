'use client'

import { useQuery } from '@tanstack/react-query'
import * as React from 'react'
import { PageHeader, Pagination } from '@/components/common'
import { EmptyState, ErrorState, LoadingState } from '@/components/states'
import { StaffTable } from '@/components/admin/staff-register'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api, unwrap } from '@/lib/api/client'
import { keys } from '@/lib/api/keys'
import { formatDateTime } from '@/lib/format'

export default function AuditLogsPage() {
  const [action, setAction] = React.useState('')
  const [from, setFrom] = React.useState('')
  const [to, setTo] = React.useState('')
  const [applied, setApplied] = React.useState({ action: '', from: '', to: '' })
  const [page, setPage] = React.useState(1)
  const params = {
    page,
    pageSize: 50,
    action: applied.action || undefined,
    from: applied.from || undefined,
    to: applied.to || undefined,
  }
  const query = useQuery({
    queryKey: keys.admin('audit', params),
    queryFn: () => unwrap(api.GET('/api/v1/admin/audit-logs', { params: { query: params } })),
    placeholderData: (previous) => previous,
  })

  return (
    <>
      <PageHeader title="Audit log" description="Sensitive operations across the platform, newest first." />
      <form
        className="staff-toolbar"
        onSubmit={(event) => {
          event.preventDefault()
          setApplied({ action: action.trim(), from, to })
          setPage(1)
        }}
      >
        <label>
          <span>Action prefix</span>
          <Input
            aria-label="Action prefix"
            placeholder="Action prefix, e.g. admin. or event.publish"
            value={action}
            onChange={(event) => setAction(event.target.value)}
          />
        </label>
        <label>
          <span>From date</span>
          <Input
            max={to || undefined}
            aria-label="From date"
            type="date"
            className="sm:w-44"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label>
          <span>To date</span>
          <Input
            min={from || undefined}
            aria-label="To date"
            type="date"
            className="sm:w-44"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        <Button type="submit">Apply filters</Button>
        {(applied.action || applied.from || applied.to) && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setAction('')
              setFrom('')
              setTo('')
              setApplied({ action: '', from: '', to: '' })
              setPage(1)
            }}
          >
            Reset
          </Button>
        )}
      </form>
      {query.isPending ? (
        <LoadingState rows={6} />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState compact title="No entries" description="Nothing matches these filters." />
      ) : (
        <>
          <StaffTable
            label="Audit history"
            rows={query.data.items}
            rowKey={(e) => e.id}
            columns={[
              { label: 'Action', width: '25%', cell: (e) => <strong>{e.action}</strong> },
              { label: 'Time (UTC)', cell: (e) => formatDateTime(e.createdAt, 'UTC') },
              {
                label: 'Actor',
                cell: (e) => (
                  <>
                    {e.actorUsername ? '@' + e.actorUsername : e.actorRole.toLowerCase()}
                    <small>{e.actorEmail}</small>
                    <small>{e.ipAddress}</small>
                  </>
                ),
              },
              {
                label: 'Target',
                cell: (e) => (
                  <>
                    {e.targetType}
                    <small>{e.targetId}</small>
                  </>
                ),
              },
              {
                label: 'Details',
                cell: (e) =>
                  e.metadata && Object.keys(e.metadata).length ? (
                    <details>
                      <summary className="text-brand-text cursor-pointer">Show details</summary>
                      <pre className="mt-2 text-xs break-all whitespace-pre-wrap">
                        {JSON.stringify(e.metadata, null, 2)}
                      </pre>
                    </details>
                  ) : (
                    '—'
                  ),
              },
            ]}
          />
          <Pagination
            page={query.data.page}
            totalPages={query.data.totalPages}
            total={query.data.total}
            onPage={setPage}
          />
        </>
      )}
    </>
  )
}
