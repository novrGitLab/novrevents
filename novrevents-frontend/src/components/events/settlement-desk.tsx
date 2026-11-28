'use client'
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { StaffTable, StaffFilters, StaffReview } from '@/components/admin/staff-register'
import { Button } from '@/components/ui/button'
import { Label, Input, Select } from '@/components/ui/input'
import { Pagination, PageHeader } from '@/components/common'
import { ErrorState } from '@/components/states'
import { TicketMascot } from '@/components/marketing/ticket-mascot'

const naira = (kobo: number) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(kobo / 100)
const date = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const stateLabels: Record<string, string> = {
  REVIEW: 'Awaiting review',
  PROCESSING: 'Processing',
  PAID: 'Paid',
  FAILED: 'Transfer failed',
  REVERSED: 'Reversed',
  HELD: 'On hold',
  DECLINED: 'Declined',
}

export function SettlementDesk({ admin = false }: { admin?: boolean }) {
  const cache = useQueryClient()
  const [page, setPage] = useState(1),
    [bank, setBank] = useState(''),
    [account, setAccount] = useState(''),
    [edit, setEdit] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [state, setState] = useState('')
  const rows = useQuery({
    queryKey: ['settlement', admin, page, state],
    queryFn: () =>
      unwrap(
        api.GET(admin ? '/api/v1/admin/settlements' : '/api/v1/payout/settlements', {
          params: { query: { page, pageSize: 10, state: state || undefined } },
        }),
      ),
  })
  const destination = useQuery({
    queryKey: ['payout-destination'],
    enabled: !admin,
    queryFn: () => unwrap(api.GET('/api/v1/payout/destination')),
  })
  const banks = useQuery({
    queryKey: ['payout-banks'],
    enabled: edit && !admin,
    queryFn: () => unwrap(api.GET('/api/v1/payout/banks')),
  })
  const balances = useQuery({
    queryKey: ['payout-balances'],
    enabled: !admin,
    queryFn: () => unwrap(api.GET('/api/v1/payout/balances')),
  })
  async function run(action: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
      await Promise.all(
        ['settlement', 'payout-balances', 'payout-destination'].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      )
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-7">
      <PageHeader
        title="Settlement"
        description={
          admin
            ? 'Review organizer balances, bank destinations and transfer status.'
            : 'Choose where ticket proceeds are paid and follow each transfer.'
        }
      />
      {!admin && (
        <section className="brief-ticket">
          <header>
            <span>Payout destination</span>
            <span>NGN bank transfer</span>
          </header>
          {destination.isError ? (
            <ErrorState error={destination.error} retry={() => void destination.refetch()} />
          ) : destination.data?.account ? (
            <p className="my-4">
              {destination.data.account.accountName} · {destination.data.account.bankName} · ending{' '}
              {destination.data.account.lastFour}
            </p>
          ) : (
            <p className="my-4">Add the Nigerian bank account that should receive your event proceeds.</p>
          )}
          {!edit ? (
            <Button variant="outline" onClick={() => setEdit(true)}>
              {destination.data?.account ? 'Change bank account' : 'Add bank account'}
            </Button>
          ) : (
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                void run(async () => {
                  await unwrap(api.PUT('/api/v1/payout/destination', { body: { bank, account } }))
                  setEdit(false)
                  setAccount('')
                })
              }}
            >
              <div>
                <Label htmlFor="bank">Bank</Label>
                <Select id="bank" value={bank} required onChange={(e) => setBank(e.target.value)}>
                  <option value="">Choose a bank</option>
                  {banks.data?.items.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="nuban">Account number</Label>
                <Input
                  id="nuban"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  pattern="[0-9]{10}"
                  autoComplete="off"
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                />
              </div>
              {banks.isError && <ErrorState error={banks.error} retry={() => void banks.refetch()} />}
              <Button type="submit" loading={busy} disabled={!banks.data}>
                Verify and save
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setAccount('')
                  setEdit(false)
                }}
              >
                Cancel
              </Button>
            </form>
          )}
        </section>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {!admin && (
        <section>
          <h2 className="text-xl font-semibold">Event balances</h2>
          <p className="text-muted-foreground mb-3">
            Confirmed ticket sales become eligible three days after your event ends. Balances exclude
            processing fees and payments under review.
          </p>
          {balances.isError && <ErrorState error={balances.error} retry={() => void balances.refetch()} />}
          {balances.data?.items.length === 0 && (
            <p className="rounded-lg border p-4">No eligible ticket proceeds yet.</p>
          )}
          {balances.data?.items.map((row) => (
            <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-4">
              <div>
                <strong>{row.title}</strong>
                <p>
                  {row.sales} paid · {naira(row.amountKobo)} · available {date(row.availableAt)}
                </p>
              </div>
              <Button
                disabled={busy || !destination.data?.account || new Date(row.availableAt) > new Date()}
                onClick={() =>
                  void run(() =>
                    unwrap(api.POST('/api/v1/payout/settlements', { body: { eventId: row.id } })),
                  )
                }
              >
                Request settlement
              </Button>
            </div>
          ))}
        </section>
      )}
      <section>
        <h2 className="mb-3 text-xl font-semibold">{admin ? 'Organizer requests' : 'Settlement history'}</h2>
        {admin && (
          <StaffFilters
            label="Transfer status"
            value={state}
            onChange={(value) => {
              setState(value)
              setPage(1)
            }}
            options={[
              { value: '', label: 'All transfers' },
              ...Object.entries(stateLabels).map(([value, label]) => ({ value, label })),
            ]}
          />
        )}
        {rows.isPending ? (
          <p role="status">Loading requests…</p>
        ) : rows.isError ? (
          <ErrorState error={rows.error} retry={() => void rows.refetch()} />
        ) : rows.data.items.length === 0 ? (
          <div className="bg-card flex items-center gap-4 rounded-xl border p-5">
            <TicketMascot small className="h-16 w-auto" />
            <p>
              {state
                ? 'No settlements match this status.'
                : admin
                  ? 'New organizer requests will appear here for review.'
                  : 'Your requested payouts will appear here.'}
            </p>
          </div>
        ) : (
          <StaffTable
            label={admin ? 'Organizer settlements' : 'Settlement history'}
            rows={rows.data.items}
            rowKey={(r) => r.id}
            columns={[
              {
                label: 'Event',
                width: '30%',
                cell: (r) => (
                  <>
                    <strong>{r.event.title}</strong>
                    <small>{date(r.createdAt)}</small>
                  </>
                ),
              },
              { label: 'Destination', cell: (r) => r.destination },
              { label: 'Net amount', cell: (r) => naira(r.amountKobo) },
              { label: 'Status', cell: (r) => stateLabels[r.state] || r.state },
              {
                label: 'Details',
                cell: (row) => (
                  <StaffReview title={row.event.title} description={row.reference}>
                    <p>{row.destination}</p>
                    <strong>{naira(row.amountKobo)}</strong>
                    {admin && (
                      <TransferActions id={row.id} state={row.state} amount={naira(row.amountKobo)} />
                    )}
                  </StaffReview>
                ),
              },
            ]}
          />
        )}
        {rows.data && (
          <Pagination
            page={page}
            total={rows.data.total}
            totalPages={rows.data.totalPages}
            onPage={setPage}
          />
        )}
      </section>
    </div>
  )
}

function TransferActions({ id, state, amount }: { id: string; state: string; amount: string }) {
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cache = useQueryClient()
  async function submit(action: 'approve' | 'decline' | 'reconcile') {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const params = { path: { id } }
      if (action === 'approve')
        await unwrap(api.POST('/api/v1/admin/settlements/{id}/approve', { params, body: { reviewed: true } }))
      else if (action === 'decline')
        await unwrap(api.POST('/api/v1/admin/settlements/{id}/decline', { params }))
      else await unwrap(api.POST('/api/v1/admin/settlements/{id}/reconcile', { params }))
      setChecked(false)
      await cache.invalidateQueries({ queryKey: ['settlement'] })
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      {state === 'REVIEW' && (
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-1"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
          />{' '}
          Recipient, net sales, refunds and disputes verified against Paystack.
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        {state === 'REVIEW' && (
          <Button disabled={!checked || busy} onClick={() => void submit('approve')}>
            Approve {amount} transfer
          </Button>
        )}
        {['REVIEW', 'HELD'].includes(state) && (
          <Button variant="outline" disabled={busy} onClick={() => void submit('decline')}>
            Decline
          </Button>
        )}
        {state === 'PROCESSING' && (
          <Button variant="outline" disabled={busy} onClick={() => void submit('reconcile')}>
            Check transfer status
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </>
  )
}
