'use client'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChoiceSelect } from '@/components/ui/choice-select'
import { Button } from '@/components/ui/button'
import { EVENT_TYPE_LABELS } from '@/components/events/labels'
import { typeArt, artTitles } from '@/components/events/type-art'
import { api, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
type Kind = keyof typeof EVENT_TYPE_LABELS
type Photo = keyof typeof artTitles
export function DirectoryArt() {
  const cache = useQueryClient()
  const [kind, setKind] = useState<Kind>('CONFERENCE'),
    [choice, setChoice] = useState<Photo | null>(null)
  const settings = useQuery({
    queryKey: ['directory-art'],
    queryFn: () => unwrap(api.GET('/api/v1/public/directory-art')),
  })
  const photo = choice ?? settings.data?.items.find((row) => row.type === kind)?.photo ?? typeArt[kind]
  const save = useMutation({
    mutationFn: () => unwrap(api.PUT('/api/v1/admin/directory-art', { body: { type: kind, photo } })),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['directory-art'] }),
  })
  return (
    <section className="bg-card rounded-xl border p-5">
      <h2 className="text-xl font-semibold">Discovery artwork</h2>
      <p className="text-muted-foreground my-2 text-sm">
        Choose the photograph shown for each event type in the directory.
      </p>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
      >
        <ChoiceSelect
          label="Event type"
          value={kind}
          options={Object.entries(EVENT_TYPE_LABELS).map(([key, label]) => ({ value: key as Kind, label }))}
          onChange={(next) => {
            setKind(next)
            setChoice(null)
            save.reset()
          }}
        />
        <ChoiceSelect
          label="Photograph"
          value={photo}
          options={Object.entries(artTitles).map(([key, label]) => ({ value: key as Photo, label }))}
          onChange={(next) => {
            setChoice(next)
            save.reset()
          }}
        />
        <img
          src={'/photography/' + photo + '-480.webp'}
          alt={artTitles[photo]}
          width={240}
          height={120}
          className="h-24 rounded-lg object-cover"
        />
        <Button type="submit" className="self-center" loading={save.isPending} disabled={!choice}>
          Save artwork
        </Button>
        {save.isError && <p role="alert">{errorMessage(save.error)}</p>}
        {save.isSuccess && <p role="status">Directory artwork saved.</p>}
      </form>
    </section>
  )
}
