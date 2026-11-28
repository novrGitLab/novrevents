'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Flag } from '@/components/ui/icons'
import Link from 'next/link'
import * as React from 'react'
import { toast } from 'sonner'
import { PageHeader, Pagination, useConfirm } from '@/components/common'
import { EmptyState, ErrorState, LoadingState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StaffFilters, StaffTable, StaffReview } from '@/components/admin/staff-register'
import { api, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { keys } from '@/lib/api/keys'
import { enumLabel, formatDateTime } from '@/lib/format'

type Status = 'OPEN' | 'RESOLVED' | 'DISMISSED'

export default function AdminReportsPage() {
  const queryClient = useQueryClient()
  const { confirm, dialog } = useConfirm()
  const [status, setStatus] = React.useState<Status>('OPEN')
  const [page, setPage] = React.useState(1)
  const params = { page, pageSize: 25, status }
  const query = useQuery({
    queryKey: keys.admin('reports', params),
    queryFn: () => unwrap(api.GET('/api/v1/admin/reports', { params: { query: params } })),
  })

  const resolve = (reportId: string, next: 'RESOLVED' | 'DISMISSED') =>
    confirm(
      {
        title: next === 'RESOLVED' ? 'Mark this report as resolved?' : 'Dismiss this report?',
        confirmLabel: next === 'RESOLVED' ? 'Resolve' : 'Dismiss',
        reasonLabel: 'Note (optional)',
      },
      async (note) => {
        try {
          await unwrap(
            api.POST('/api/v1/admin/reports/{id}/resolve', {
              params: { path: { id: reportId } },
              body: { status: next, note: note || null },
            }),
          )
          await queryClient.invalidateQueries({ queryKey: ['admin'] })
        } catch (error) {
          toast.error(errorMessage(error))
          throw error
        }
      },
    )

  return (
    <>
      <PageHeader
        title="Reports"
        description="Abuse reports from users and visitors. To remove an event, use the Events page."
      />
      <StaffFilters
        label="Report status"
        value={status}
        options={[
          { value: 'OPEN', label: 'Open' },
          { value: 'RESOLVED', label: 'Resolved' },
          { value: 'DISMISSED', label: 'Dismissed' },
        ]}
        onChange={(v) => {
          setStatus(v)
          setPage(1)
        }}
      />
      <div className="mt-6">
        {query.isPending ? (
          <LoadingState rows={4} />
        ) : query.isError ? (
          <ErrorState error={query.error} retry={() => void query.refetch()} />
        ) : query.data.items.length === 0 ? (
          <EmptyState
            icon={Flag}
            compact={status !== 'OPEN'}
            title={status === 'OPEN' ? 'No open reports' : `No ${status.toLowerCase()} reports`}
            description={status === 'OPEN' ? 'Reports from visitors about events appear here.' : undefined}
          />
        ) : (
          <>
            <StaffTable
              label="Event reports"
              rows={query.data.items}
              rowKey={(r) => r.id}
              columns={[
                {
                  label: 'Reported event',
                  width: '32%',
                  cell: (r) => (
                    <>
                      <strong>{r.event.title}</strong>
                      <small>{enumLabel(r.event.moderationStatus)}</small>
                    </>
                  ),
                },
                { label: 'Reason', cell: (r) => <Badge variant="warning">{enumLabel(r.reason)}</Badge> },
                {
                  label: 'Reported by',
                  cell: (r) => r.reporterEmail || (r.isAnonymous ? 'Anonymous visitor' : 'Signed-in member'),
                },
                { label: 'Received', cell: (r) => formatDateTime(r.createdAt) },
                {
                  label: 'Case',
                  cell: (report) => (
                    <StaffReview title={report.event.title} description={enumLabel(report.reason)}>
                      {report.details && <p>{report.details}</p>}
                      {report.resolutionNote && <p>Moderator note · {report.resolutionNote}</p>}
                      {report.status === 'OPEN' && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" onClick={() => resolve(report.id, 'RESOLVED')}>
                            Resolve
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => resolve(report.id, 'DISMISSED')}>
                            Dismiss
                          </Button>
                          <Button asChild size="sm" variant="ghost">
                            <Link href={`/admin/events?q=${encodeURIComponent(report.event.title)}`}>
                              Moderate event
                            </Link>
                          </Button>
                        </div>
                      )}
                    </StaffReview>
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
      </div>
      {dialog}
    </>
  )
}
