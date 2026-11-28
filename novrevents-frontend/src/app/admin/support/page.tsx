'use client'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader, Pagination } from '@/components/common'
import { StaffTable, StaffFilters, StaffReview } from '@/components/admin/staff-register'
import { ChoiceSelect } from '@/components/ui/choice-select'
import { EmptyState, LoadingState, ErrorState } from '@/components/states'
import { api, ensureCsrfToken, unwrap } from '@/lib/api/client'
import { enumLabel, formatDate } from '@/lib/format'
import { toast } from 'sonner'
import { errorMessage } from '@/lib/api/errors'

const statuses = [
  { value: 'NEW', label: 'New' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'CLOSED', label: 'Closed' },
] as const
type Status = (typeof statuses)[number]['value']
export default function Queue() {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<Status | ''>('')
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['admin', 'support', page, status],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/admin/support-requests', {
          params: { query: { page, pageSize: 15, status: status || undefined } },
        }),
      ),
  })
  const update = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Status }) => {
      await ensureCsrfToken()
      return unwrap(
        api.PATCH('/api/v1/admin/support-requests/{id}', { params: { path: { id } }, body: { status } }),
      )
    },
    onSuccess: async () => {
      toast.success('Request updated')
      if (query.data?.items.length === 1 && page > 1) setPage(page - 1)
      await client.invalidateQueries({ queryKey: ['admin', 'support'] })
    },
    onError: (e) => toast.error(errorMessage(e)),
  })
  return (
    <>
      <PageHeader title="Help desk" description="Track enquiries, complaints and suggestions." />
      <StaffFilters
        label="Request status"
        options={[{ value: '', label: 'All requests' }, ...statuses]}
        value={status}
        onChange={(value) => {
          setStatus(value)
          setPage(1)
        }}
      />
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState
          compact
          title="No matching requests"
          description="Requests appear here when someone submits the help form."
        />
      ) : (
        <>
          <StaffTable
            label="Help desk"
            rows={query.data.items}
            rowKey={(item) => item.id}
            columns={[
              {
                label: 'Case',
                width: '27%',
                cell: (item) => (
                  <>
                    <strong>{item.reference}</strong>
                    <small>{enumLabel(item.kind)}</small>
                  </>
                ),
              },
              {
                label: 'Contact',
                width: '26%',
                cell: (item) => (
                  <>
                    {item.name}
                    <small>
                      <a href={'mailto:' + item.email}>{item.email}</a>
                    </small>
                  </>
                ),
              },
              { label: 'Received', cell: (item) => formatDate(item.createdAt) },
              { label: 'Status', cell: (item) => enumLabel(item.status) },
              {
                label: 'Details',
                cell: (item) => (
                  <StaffReview title={item.reference} description={enumLabel(item.topic)}>
                    <p className="whitespace-pre-wrap">{item.details}</p>
                    {item.eventCode && <p>Event · {item.eventCode}</p>}
                    {item.ticketSuffix && <p>Ticket ending {item.ticketSuffix}</p>}
                    {item.paymentReference && <p>Payment · {item.paymentReference}</p>}
                    <ChoiceSelect
                      label="Request status"
                      value={item.status}
                      disabled={update.isPending}
                      options={statuses}
                      onChange={(status) => update.mutate({ id: item.id, status })}
                    />
                  </StaffReview>
                ),
              },
            ]}
          />
          <Pagination
            page={page}
            onPage={setPage}
            total={query.data.total}
            totalPages={query.data.totalPages}
          />
        </>
      )}
    </>
  )
}
