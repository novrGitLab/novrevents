'use client'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Field } from '@/components/common'
import { Plus, Trash2 } from '@/components/ui/icons'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Switch } from '@/components/ui/primitives'
import { ErrorState, LoadingState } from '@/components/states'
import { api, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { keys } from '@/lib/api/keys'
import { PriceEditor } from './price-editor'
import { EditTicketDesign, TicketDesignPicker, type TicketDesign } from './design-picker'

export function TicketTypes({ eventId, paidEvent }: { eventId: string; paidEvent: boolean }) {
  const queryClient = useQueryClient()
  const [name, setName] = React.useState('')
  const [capacity, setCapacity] = React.useState('')
  const [paid, setPaid] = React.useState(paidEvent)
  const [price, setPrice] = React.useState('')
  const [design, setDesign] = React.useState<TicketDesign>('STUDIO')
  const [description, setDescription] = React.useState('')
  const queryKey = keys.eventPart(eventId, 'ticket-types')
  const query = useQuery({
    queryKey,
    queryFn: () => unwrap(api.GET('/api/v1/events/{id}/ticket-types', { params: { path: { id: eventId } } })),
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.event(eventId) })
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/events/{id}/ticket-types', {
          params: { path: { id: eventId } },
          body: {
            name,
            design,
            priceKobo: paid ? Math.round(Number(price) * 100) : 0,
            description: description || null,
            capacity: capacity ? Number(capacity) : null,
          },
        }),
      ),
    onSuccess: async () => {
      setName('')
      setCapacity('')
      setPaid(paidEvent)
      setPrice('')
      setDesign('STUDIO')
      setDescription('')
      await refresh()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
  const patch = async (
    ticketTypeId: string,
    body: { isActive?: boolean; capacity?: number | null; design?: TicketDesign; priceKobo?: number },
  ) => {
    try {
      await unwrap(
        api.PATCH('/api/v1/events/{id}/ticket-types/{ticketTypeId}', {
          params: { path: { id: eventId, ticketTypeId } },
          body,
        }),
      )
      await refresh()
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ticket types</CardTitle>
        <CardDescription>
          Each ticket type can have its own capacity inside the event capacity. Attendees choose one on the
          registration form when there is more than one.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isPending ? (
          <LoadingState rows={1} />
        ) : query.isError ? (
          <ErrorState error={query.error} />
        ) : (
          <ul className="divide-y rounded-lg border">
            {query.data.items.map((type) => (
              <li key={type.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{type.name}</p>
                  {type.priceKobo > 0 && (
                    <span>
                      {new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(
                        type.priceKobo / 100,
                      )}
                    </span>
                  )}
                  {type.description && <p className="text-muted-foreground text-xs">{type.description}</p>}
                </div>
                <span className="text-muted-foreground tabular-nums">
                  {type.registeredCount}
                  {type.capacity ? ` / ${type.capacity}` : ''} taken
                </span>
                <label className="flex items-center gap-2">
                  <Switch
                    checked={type.isActive}
                    onCheckedChange={(isActive) => void patch(type.id, { isActive })}
                    aria-label={`${type.name} available`}
                  />{' '}
                  Available
                </label>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${type.name}`}
                  disabled={type.registeredCount > 0 || query.data.items.length <= 1}
                  onClick={async () => {
                    try {
                      await unwrap(
                        api.DELETE('/api/v1/events/{id}/ticket-types/{ticketTypeId}', {
                          params: { path: { id: eventId, ticketTypeId: type.id } },
                        }),
                      )
                      await refresh()
                    } catch (error) {
                      toast.error(errorMessage(error))
                    }
                  }}
                >
                  <Trash2 />
                </Button>
                <PriceEditor
                  id={type.id}
                  initial={type.priceKobo}
                  save={(priceKobo) => patch(type.id, { priceKobo })}
                />
                <EditTicketDesign
                  initial={type.design}
                  ticketName={type.name}
                  save={(design) => patch(type.id, { design })}
                />
              </li>
            ))}
          </ul>
        )}
        <form
          className="ticket-type-compose grid gap-4 sm:grid-cols-2"
          onSubmit={(formEvent) => {
            formEvent.preventDefault()
            create.mutate()
          }}
        >
          <Field label="Name" htmlFor="tt-name">
            <Input
              id="tt-name"
              value={name}
              onChange={(changeEvent) => setName(changeEvent.target.value)}
              required
              maxLength={80}
              placeholder="e.g. Student"
            />
          </Field>
          <Field label="Description" htmlFor="tt-description">
            <Input
              id="tt-description"
              value={description}
              onChange={(changeEvent) => setDescription(changeEvent.target.value)}
              maxLength={300}
            />
          </Field>
          <Field label="Admission" htmlFor="tt-admission">
            <Select
              id="tt-admission"
              value={paid ? 'paid' : 'free'}
              onChange={(e) => setPaid(e.target.value === 'paid')}
            >
              <option value="free">Free ticket</option>
              <option value="paid">Paid ticket</option>
            </Select>
          </Field>
          {paid && (
            <Field label="Online price (NGN)" htmlFor="tt-price" required>
              <Input
                id="tt-price"
                type="number"
                min="0.01"
                max="20000000"
                step="0.01"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </Field>
          )}
          <Field label="Capacity" htmlFor="tt-capacity">
            <Input
              id="tt-capacity"
              inputMode="numeric"
              value={capacity}
              onChange={(changeEvent) => setCapacity(changeEvent.target.value.replace(/\D/g, ''))}
              placeholder="No limit"
            />
          </Field>
          <div className="sm:col-span-2">
            <TicketDesignPicker value={design} onChange={setDesign} />
          </div>
          <Button type="submit" className="w-fit" loading={create.isPending}>
            <Plus /> Add ticket type
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
