'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StaffTable, StaffFilters, StaffSearch } from '@/components/admin/staff-register'
import Link from 'next/link'
import * as React from 'react'
import { toast } from 'sonner'
import { PageHeader, Pagination, useConfirm } from '@/components/common'
import { EmptyState, ErrorState, LoadingState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { api, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { keys } from '@/lib/api/keys'
import { formatDate } from '@/lib/format'

export default function AdminOrganizationsPage() {
  const queryClient = useQueryClient()
  const { confirm, dialog } = useConfirm()
  const [q, setQ] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [filter, setFilter] = React.useState<'' | 'ACTIVE' | 'SUSPENDED'>('')
  const params = { status: filter || undefined, page, pageSize: 25, q: search || undefined }
  const query = useQuery({
    queryKey: keys.admin('organizations', params),
    queryFn: () => unwrap(api.GET('/api/v1/admin/organizations', { params: { query: params } })),
  })

  const setStatus = (id: string, name: string, status: 'ACTIVE' | 'SUSPENDED') =>
    confirm(
      {
        title: status === 'SUSPENDED' ? `Suspend ${name}?` : `Reinstate ${name}?`,
        description:
          status === 'SUSPENDED'
            ? 'Its events disappear from public listings and members cannot publish under it.'
            : undefined,
        confirmLabel: status === 'SUSPENDED' ? 'Suspend' : 'Reinstate',
        destructive: status === 'SUSPENDED',
      },
      async () => {
        try {
          await unwrap(
            api.POST('/api/v1/admin/organizations/{id}/status', {
              params: { path: { id } },
              body: { status },
            }),
          )
          await queryClient.invalidateQueries({ queryKey: ['admin', 'organizations'] })
        } catch (error) {
          toast.error(errorMessage(error))
          throw error
        }
      },
    )

  return (
    <>
      <PageHeader
        title="Organizations"
        description="Every organization on the platform, with its members and events."
      />
      <StaffFilters
        label="Organization status"
        value={filter}
        options={[
          { value: '', label: 'All organizations' },
          { value: 'ACTIVE', label: 'Active' },
          { value: 'SUSPENDED', label: 'Suspended' },
        ]}
        onChange={(v) => {
          setFilter(v)
          setPage(1)
        }}
      />
      <StaffSearch
        label="Find an organization"
        placeholder="Organization name"
        value={q}
        onChange={setQ}
        onSubmit={() => {
          setSearch(q.trim())
          setPage(1)
        }}
        onClear={
          search || q || filter
            ? () => {
                setSearch('')
                setQ('')
                setFilter('')
                setPage(1)
              }
            : undefined
        }
      />
      {query.isPending ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState compact title="No organizations" description={search ? 'Try another name.' : undefined} />
      ) : (
        <>
          <StaffTable
            label="Organization directory"
            rows={query.data.items}
            rowKey={(o) => o.id}
            columns={[
              {
                label: 'Organization',
                width: '34%',
                cell: (o) => (
                  <>
                    <Link href={'/o/' + o.slug}>
                      <strong>{o.name}</strong>
                    </Link>
                    <small>Created {formatDate(o.createdAt)}</small>
                  </>
                ),
              },
              { label: 'Members', cell: (o) => o.memberCount },
              { label: 'Events', cell: (o) => o.eventCount },
              {
                label: 'Status',
                cell: (o) => (
                  <Badge variant={o.status === 'SUSPENDED' ? 'destructive' : 'secondary'}>
                    {o.status === 'SUSPENDED' ? 'Suspended' : 'Active'}
                  </Badge>
                ),
              },
              {
                label: 'Access',
                cell: (org) => (
                  <Button
                    variant="outline"
                    size="sm"
                    className={org.status === 'ACTIVE' ? 'text-destructive' : undefined}
                    onClick={() =>
                      setStatus(org.id, org.name, org.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE')
                    }
                  >
                    {org.status === 'ACTIVE' ? 'Suspend' : 'Reinstate'}
                  </Button>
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
      {dialog}
    </>
  )
}
