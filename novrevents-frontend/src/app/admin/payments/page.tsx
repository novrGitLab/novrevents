'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '@/lib/api/client'
import { StaffTable, StaffFilters } from '@/components/admin/staff-register'
import { PageHeader, Pagination } from '@/components/common'
import { LoadingState, ErrorState, EmptyState } from '@/components/states'
import { formatNaira, formatDateTime } from '@/lib/format'
const outcomes = [
  { value: 'RECONCILE', label: 'Needs reconciliation' },
  { value: 'PAID', label: 'Ticket issued' },
  { value: 'TEST_PAID', label: 'Test receipts' },
  { value: 'OPEN', label: 'Awaiting payment' },
  { value: 'CLOSED', label: 'Closed' },
] as const
type Outcome = (typeof outcomes)[number]['value']
export default function PaymentsPage() {
  const [outcome, setOutcome] = useState<Outcome>('RECONCILE'),
    [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['admin', 'payments', outcome, page],
    queryFn: () =>
      unwrap(api.GET('/api/v1/admin/payments', { params: { query: { page, pageSize: 20, outcome } } })),
  })
  return (
    <>
      <PageHeader
        title="Ticket payments"
        description="Review Paystack attempts, issued tickets and sandbox receipts."
      />
      <StaffFilters
        label="Payment status"
        value={outcome}
        options={outcomes}
        onChange={(v) => {
          setOutcome(v)
          setPage(1)
        }}
      />
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : !query.data.total ? (
        <EmptyState compact title="No payments with this status" />
      ) : (
        <>
          <StaffTable
            label="Ticket payments"
            rows={query.data.items}
            rowKey={(r) => r.reference}
            columns={[
              { label: 'Event', width: '30%', cell: (r) => <strong>{r.title}</strong> },
              { label: 'Paystack reference', width: '33%', cell: (r) => r.reference },
              { label: 'Amount', cell: (r) => formatNaira(r.amountKobo) },
              { label: 'Initiated', cell: (r) => formatDateTime(r.createdAt) },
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
