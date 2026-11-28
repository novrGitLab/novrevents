'use client'
import { useState } from 'react'
import { useMutation,useQuery,useQueryClient } from '@tanstack/react-query'
import { Select,Label } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { EVENT_TYPE_LABELS } from '@/components/events/labels'
import { typeArt,artTitles } from '@/components/events/type-art'
import { api,unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
type Kind=keyof typeof EVENT_TYPE_LABELS
type Photo=keyof typeof artTitles
export function DirectoryArt(){
  const cache=useQueryClient()
  const [kind,setKind]=useState<Kind>('CONFERENCE'),[choice,setChoice]=useState<Photo|null>(null)
  const settings=useQuery({queryKey:['directory-art'],queryFn:()=>unwrap(api.GET('/api/v1/public/directory-art'))})
  const photo=choice ?? settings.data?.items.find(row=>row.type===kind)?.photo ?? typeArt[kind]
  const save=useMutation({mutationFn:()=>unwrap(api.PUT('/api/v1/admin/directory-art',{body:{type:kind,photo}})),onSuccess:()=>cache.invalidateQueries({queryKey:['directory-art']})})
  return <section className="rounded-xl border bg-card p-5"><h2 className="text-xl font-semibold">Discovery artwork</h2>
    <p className="my-2 text-sm text-muted-foreground">Choose the photograph shown for each event type in the directory.</p>
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();save.mutate()}}>
      <div><Label htmlFor="art-type">Event type</Label><Select id="art-type" value={kind} onChange={e=>{setKind(e.target.value as Kind);setChoice(null);save.reset()}}>{Object.entries(EVENT_TYPE_LABELS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</Select></div>
      <div><Label htmlFor="art-photo">Photograph</Label><Select id="art-photo" value={photo} onChange={e=>{setChoice(e.target.value as Photo);save.reset()}}>{Object.entries(artTitles).map(([key,label])=><option key={key} value={key}>{label}</option>)}</Select></div>
      <img src={'/photography/'+photo+'-480.webp'} alt={artTitles[photo]} width={240} height={120} className="h-24 rounded-lg object-cover"/>
      <Button type="submit" className="self-center" loading={save.isPending} disabled={!choice}>Save artwork</Button>
      {save.isError && <p role="alert">{errorMessage(save.error)}</p>}{save.isSuccess && <p role="status">Directory artwork saved.</p>}
    </form></section>
}
