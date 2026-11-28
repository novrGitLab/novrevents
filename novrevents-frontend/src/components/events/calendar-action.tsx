'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { CalendarPlus, Download } from '@/components/ui/icons'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

type CalendarEvent = {
  title: string
  slug: string
  startsAt: string
  endsAt: string
  timezone: string
  visibility: string
  mode: string
  venueName: string | null
  address: string | null
  city: string | null
  country: string | null
}

export function CalendarAction({ event, accessKey }: { event: CalendarEvent; accessKey?: string }) {
  const [open, setOpen] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const location =
    event.mode === 'VIRTUAL'
      ? 'Online'
      : [event.venueName, event.address, event.city, event.country].filter(Boolean).join(', ')
  const stamp = (date: string) =>
    new Date(date)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z')
  const google = new URL('https://calendar.google.com/calendar/render')
  google.search = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: stamp(event.startsAt) + '/' + stamp(event.endsAt),
    ctz: event.timezone,
    location,
  }).toString()
  const file =
    '/api/v1/public/events/' +
    encodeURIComponent(event.slug) +
    '/calendar.ics' +
    (accessKey ? '?key=' + encodeURIComponent(accessKey) : '')
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setDownloaded(false)
          setOpen(true)
        }}
      >
        <CalendarPlus /> Add to calendar
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add to calendar</DialogTitle>
          <DialogDescription>{event.title}</DialogDescription>
        </DialogHeader>
        <div className="mt-4 grid gap-3">
          {event.visibility === 'PUBLIC' && !accessKey && (
            <Button asChild>
              <a href={google.href} target="_blank" rel="noreferrer">
                Open in Google Calendar
              </a>
            </Button>
          )}
          <Button asChild variant="outline">
            <a href={file} download={event.slug + '.ics'} onClick={() => setDownloaded(true)}>
              <Download /> Download calendar file (.ics)
            </a>
          </Button>
          <p className="text-muted-foreground text-sm" role="status">
            {downloaded
              ? 'Open the downloaded file in your calendar app to add the event.'
              : 'Use the calendar file with Apple Calendar, Outlook or another calendar app.'}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
