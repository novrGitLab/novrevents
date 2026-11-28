'use client'
import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AccountEntry } from '@/components/auth/account-entry'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Bookmark, BookmarkCheck } from '@/components/ui/icons'
import { useSession } from '@/hooks/use-session'
import { api, ensureCsrfToken, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { cn } from '@/lib/utils'

export function SaveEventButton({
  event,
  saved,
  className,
  labelled,
  accessKey,
}: {
  event: { slug: string; title: string }
  saved: boolean
  className?: string
  labelled?: boolean
  accessKey?: string
}) {
  const session = useSession()
  const cache = useQueryClient()
  const [open, setOpen] = useState(false)
  const [next, setNext] = useState('')
  const intent = 'save-event:' + event.slug
  const { mutate, isPending } = useMutation({
    mutationFn: async (remove: boolean) => {
      await ensureCsrfToken()
      const path = { slug: event.slug }
      return remove
        ? unwrap(api.DELETE('/api/v1/public/events/{slug}/save', { params: { path } }))
        : unwrap(
            api.PUT('/api/v1/public/events/{slug}/save', { params: { path, query: { key: accessKey } } }),
          )
    },
    onSuccess: async (result) => {
      toast.success(result.saved ? 'Saved to your events' : 'Removed from saved events')
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['saved-events'] }),
        cache.invalidateQueries({ queryKey: ['public-event', event.slug] }),
      ])
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
  useEffect(() => {
    if (!session.isAuthenticated) return
    const pending = sessionStorage.getItem(intent)
    if (!pending) return
    sessionStorage.removeItem(intent)
    if (Number(pending) > Date.now()) mutate(false)
  }, [intent, session.isAuthenticated, mutate])
  const Icon = saved ? BookmarkCheck : Bookmark
  const click = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (session.isAuthenticated) mutate(saved)
    else {
      setNext(location.pathname + location.search)
      setOpen(true)
    }
  }
  return (
    <>
      {labelled ? (
        <Button size="sm" variant="outline" aria-pressed={saved} onClick={click} loading={isPending}>
          <Icon /> {saved ? 'Saved' : 'Save'}
        </Button>
      ) : (
        <button
          type="button"
          disabled={isPending}
          onClick={click}
          aria-pressed={saved}
          aria-label={saved ? 'Remove ' + event.title + ' from saved events' : 'Save ' + event.title}
          className={cn(
            'text-muted-foreground hover:bg-brand-soft hover:text-primary relative z-10 inline-flex size-8 items-center justify-center rounded-sm disabled:opacity-50',
            saved && 'text-brand-text',
            className,
          )}
        >
          <Icon className="size-4" aria-hidden />
        </button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="save-entry">
          <DialogHeader>
            <DialogTitle>Save this event</DialogTitle>
            <DialogDescription>{event.title}</DialogDescription>
          </DialogHeader>
          {open && (
            <AccountEntry
              next={next}
              rememberReturn={() => sessionStorage.setItem(intent, String(Date.now() + 600000))}
              onAuthenticated={() => {
                setOpen(false)
                mutate(false)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
