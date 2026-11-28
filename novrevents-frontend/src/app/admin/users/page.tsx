'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StaffTable, StaffFilters, StaffSearch, StaffReview } from '@/components/admin/staff-register'
import Link from 'next/link'
import * as React from 'react'
import { toast } from 'sonner'
import { PageHeader, Pagination, useConfirm } from '@/components/common'
import { EmptyState, ErrorState, LoadingState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChoiceSelect } from '@/components/ui/choice-select'
import { PayoutAccount } from '@/components/admin/payout-account'
import { Avatar } from '@/components/ui/primitives'
import { useSession } from '@/hooks/use-session'
import { api, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { keys } from '@/lib/api/keys'
import { formatDate, relativeTime } from '@/lib/format'
import { useAuthProviders } from '@/lib/auth-providers'

function accountName(user: { displayName: string; email: string }) {
  return user.displayName && user.displayName !== 'Event guest' ? user.displayName : user.email
}

export default function AdminUsersPage() {
  const emailDeliveryEnabled = useAuthProviders().data?.emailDelivery === true
  const { user: me } = useSession()
  const queryClient = useQueryClient()
  const { confirm, dialog } = useConfirm()
  const [q, setQ] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState<'' | 'ACTIVE' | 'SUSPENDED'>('')
  const [role, setRole] = React.useState<'' | 'USER' | 'ADMIN'>('')
  const totals = useQuery({
    queryKey: keys.admin('stats'),
    queryFn: () => unwrap(api.GET('/api/v1/admin/stats')),
  }).data
  const [page, setPage] = React.useState(1)
  const params = {
    page,
    pageSize: 25,
    q: search || undefined,
    role: role || undefined,
    status: status || undefined,
  }
  const query = useQuery({
    queryKey: keys.admin('users', params),
    queryFn: () => unwrap(api.GET('/api/v1/admin/users', { params: { query: params } })),
    placeholderData: (previous) => previous,
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] })

  return (
    <>
      <PageHeader title="Users" description="Find a member, review their activity and manage access." />
      <StaffFilters
        label="Account status"
        value={status}
        options={[
          { value: '', label: 'All accounts', count: totals?.users },
          { value: 'ACTIVE', label: 'Active', count: totals && totals.users - totals.suspendedUsers },
          { value: 'SUSPENDED', label: 'Suspended', count: totals?.suspendedUsers },
        ]}
        onChange={(value) => {
          setStatus(value)
          setPage(1)
        }}
      />
      <StaffSearch
        label="Find an account"
        placeholder="Name, username or email"
        value={q}
        onChange={setQ}
        onSubmit={() => {
          setSearch(q.trim())
          setPage(1)
        }}
        onClear={
          search || role || status || q
            ? () => {
                setQ('')
                setSearch('')
                setStatus('')
                setRole('')
                setPage(1)
              }
            : undefined
        }
      >
        <ChoiceSelect
          label="Access level"
          value={role}
          options={[
            { value: '', label: 'All roles' },
            { value: 'USER', label: 'Member' },
            { value: 'ADMIN', label: 'Administrator' },
          ]}
          onChange={(v) => {
            setRole(v)
            setPage(1)
          }}
        />
      </StaffSearch>
      {query.isPending ? (
        <LoadingState rows={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState compact title="No users found" description="Try another search or status." />
      ) : (
        <>
          <StaffTable
            label="User directory"
            rows={query.data.items}
            rowKey={(user) => user.id}
            columns={[
              {
                label: 'Account',
                width: '33%',
                cell: (user) => (
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar src={user.avatarUrl} name={accountName(user)} className="size-9 shrink-0" />
                    <div className="min-w-0">
                      <strong>{accountName(user)}</strong>
                      <small>{accountName(user) === user.email ? '@' + user.username : user.email}</small>
                    </div>
                  </div>
                ),
              },
              {
                label: 'Access',
                cell: (user) => (
                  <>
                    <strong>{user.role === 'ADMIN' ? 'Administrator' : 'Member'}</strong>
                    <small>{user.emailVerified ? 'Verified email' : 'Unverified email'}</small>
                    {user.staffInvitationExpiresAt && <small>Staff invitation pending</small>}
                  </>
                ),
              },
              {
                label: 'Status',
                cell: (user) => (
                  <Badge variant={user.status === 'SUSPENDED' ? 'destructive' : 'secondary'}>
                    {user.status === 'SUSPENDED' ? 'Suspended' : 'Active'}
                  </Badge>
                ),
              },
              { label: 'Joined', cell: (user) => <>{formatDate(user.createdAt)}</> },
              {
                label: 'Account review',
                cell: (user) => (
                  <StaffReview
                    title={accountName(user)}
                    description={accountName(user) === user.email ? 'Member account' : user.email}
                  >
                    <Link className="text-brand-text underline" href={'/u/' + user.username}>
                      @{user.username}
                    </Link>
                    <dl>
                      <div>
                        <dt>Events</dt>
                        <dd>{user.eventCount}</dd>
                      </div>
                      <div>
                        <dt>Registrations</dt>
                        <dd>{user.registrationCount}</dd>
                      </div>
                      <div>
                        <dt>Joined</dt>
                        <dd>{formatDate(user.createdAt)}</dd>
                      </div>
                      <div>
                        <dt>Last sign-in</dt>
                        <dd>{user.lastLoginAt ? relativeTime(user.lastLoginAt) : 'Never'}</dd>
                      </div>
                    </dl>
                    {user.staffInvitationExpiresAt && (
                      <p>Staff invitation expires {formatDate(user.staffInvitationExpiresAt)}.</p>
                    )}
                    {user.suspendedReason && <p>Suspension reason · {user.suspendedReason}</p>}
                    <PayoutAccount id={user.id} name={accountName(user)} />
                    {user.id === me?.id && <span className="text-muted-foreground text-xs">This is you</span>}
                    {user.id !== me?.id && (
                      <>
                        {user.status === 'ACTIVE' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive"
                            onClick={() =>
                              confirm(
                                {
                                  title: `Suspend ${accountName(user)}?`,
                                  description: `They are signed out everywhere, cannot sign in, and their public events are hidden.${emailDeliveryEnabled ? ' They are emailed the reason.' : ''}`,
                                  confirmLabel: 'Suspend',
                                  destructive: true,
                                  reasonLabel: 'Reason',
                                  reasonRequired: true,
                                },
                                async (reason) => {
                                  try {
                                    await unwrap(
                                      api.POST('/api/v1/admin/users/{id}/status', {
                                        params: { path: { id: user.id } },
                                        body: { status: 'SUSPENDED', reason },
                                      }),
                                    )
                                    toast.success('User suspended')
                                    await refresh()
                                  } catch (error) {
                                    toast.error(errorMessage(error))
                                    throw error
                                  }
                                },
                              )
                            }
                          >
                            Suspend
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              try {
                                await unwrap(
                                  api.POST('/api/v1/admin/users/{id}/status', {
                                    params: { path: { id: user.id } },
                                    body: { status: 'ACTIVE', reason: null },
                                  }),
                                )
                                toast.success('User reinstated')
                                await refresh()
                              } catch (error) {
                                toast.error(errorMessage(error))
                              }
                            }}
                          >
                            Reinstate
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            confirm(
                              {
                                title:
                                  user.role === 'ADMIN'
                                    ? `Remove admin access from ${accountName(user)}?`
                                    : user.staffInvitationExpiresAt
                                      ? 'Cancel this staff invitation?'
                                      : `Invite ${accountName(user)} to the staff portal?`,
                                description:
                                  'Administrators can moderate events, suspend users and change platform settings.',
                                confirmLabel:
                                  user.role === 'ADMIN'
                                    ? 'Remove admin'
                                    : user.staffInvitationExpiresAt
                                      ? 'Cancel invitation'
                                      : 'Invite to staff portal',
                              },
                              async () => {
                                try {
                                  await unwrap(
                                    api.POST('/api/v1/admin/users/{id}/role', {
                                      params: { path: { id: user.id } },
                                      body: {
                                        role:
                                          user.role === 'ADMIN' || user.staffInvitationExpiresAt
                                            ? 'USER'
                                            : 'ADMIN',
                                      },
                                    }),
                                  )
                                  toast.success(
                                    user.role === 'ADMIN'
                                      ? 'Staff access removed'
                                      : user.staffInvitationExpiresAt
                                        ? 'Invitation cancelled'
                                        : 'Staff invitation created',
                                  )
                                  await refresh()
                                } catch (error) {
                                  toast.error(errorMessage(error))
                                  throw error
                                }
                              },
                            )
                          }
                        >
                          {user.role === 'ADMIN'
                            ? 'Remove admin'
                            : user.staffInvitationExpiresAt
                              ? 'Cancel invitation'
                              : 'Invite to staff portal'}
                        </Button>
                      </>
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
      {dialog}
    </>
  )
}
