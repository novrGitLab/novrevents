'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Label, Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorState, LoadingState, Notice } from '@/components/states'
import { api, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { formatNaira } from '@/lib/format'

export function AddOnEditor({ eventId }: { eventId: string }) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const queryClient = useQueryClient()
  const queryKey = ['event', eventId, 'add-ons']
  const path = { id: eventId }
  const catalog = useQuery({
    queryKey,
    queryFn: () => unwrap(api.GET('/api/v1/events/{id}/add-ons', { params: { path } })),
  })
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/events/{id}/add-ons', {
          params: { path },
          body: { name: name.trim(), priceKobo: Math.round(Number(price) * 100) },
        }),
      ),
    onSuccess: async () => {
      setName('')
      setPrice('')
      await queryClient.invalidateQueries({ queryKey })
    },
  })
  const archive = useMutation({
    mutationFn: (addOnId: string) =>
      unwrap(api.DELETE('/api/v1/events/{id}/add-ons/{addOnId}', { params: { path: { ...path, addOnId } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ticket add-ons</CardTitle>
        <CardDescription>
          Offer optional extras with admission. Each attendee can choose one of each.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {catalog.isPending ? (
          <LoadingState rows={1} />
        ) : catalog.isError ? (
          <ErrorState error={catalog.error} retry={() => void catalog.refetch()} />
        ) : (
          <ul className="divide-y">
            {catalog.data.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span>
                  {item.name} · {item.priceKobo ? formatNaira(item.priceKobo) : 'Free'}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={archive.isPending}
                  onClick={() => archive.mutate(item.id)}
                  aria-label={'Stop offering ' + item.name}
                >
                  Stop offering
                </Button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,0.4fr)_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault()
            create.mutate()
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="addon-name">Add-on name</Label>
            <Input
              id="addon-name"
              value={name}
              maxLength={80}
              required
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="addon-price">Price (₦)</Label>
            <Input
              id="addon-price"
              type="number"
              min="0"
              max="20000000"
              step="0.01"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
          <Button type="submit" loading={create.isPending} disabled={!name.trim() || !price}>
            Add extra
          </Button>
        </form>
        {(create.error || archive.error) && (
          <Notice tone="error">{errorMessage(create.error ?? archive.error)}</Notice>
        )}
      </CardContent>
    </Card>
  )
}
