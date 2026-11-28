'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuthProviders } from '@/lib/auth-providers'
import { Button } from '@/components/ui/button'
import { api, ensureCsrfToken, unwrap, type Schema } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { POLICY_VERSION } from '@/lib/policy'

export function GoogleButton({
  mode,
  consent = false,
  divider = false,
  next, onPopupSession, onFullRedirect,
}: {
  onPopupSession?: (session: Schema<'Session'>) => Promise<void>
  onFullRedirect?: () => void
  mode: 'login' | 'register' | 'link' | 'continue' | 'sender'
  next?: string
  divider?: boolean
  consent?: boolean
}) {
  const providers = useAuthProviders()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cleanup = useRef<() => void>(() => {})
  useEffect(() => () => cleanup.current(), [])
  if (!providers.data?.google) return null
  async function begin() {
    if (mode === 'register' && !consent) {
      setError('Accept the terms above to register with Google.')
      return
    }
    cleanup.current()
    const pop = onPopupSession ? window.open('about:blank', '_blank', 'popup,width=500,height=660') : null
    if(pop) pop.opener = null
    setBusy(true)
    setError('')
    try {
      await ensureCsrfToken()
      let destination = next
      if (pop && onPopupSession) {
        const finish = onPopupSession
        const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('novrevents-member-entry') : null
        let checking = false
        let active = true
        async function verify() {
          if (!active || checking) return
          checking = true
          try {
            const session = await unwrap(api.GET('/api/v1/auth/session'))
            if(active && session.authenticated) {
              cleanup.current()
              await finish(session)
            }
          } catch { /* The visitor can finish using the original dialog. */ }
          finally { checking = false }
        }
        const focused = () => { void verify() }
        if(channel) channel.onmessage = focused
        window.addEventListener('focus', focused)
        const timeout = window.setTimeout(() => cleanup.current(), 600000)
        cleanup.current = () => {
          active = false
          channel?.close()
          window.removeEventListener('focus', focused)
          window.clearTimeout(timeout)
          cleanup.current = () => {}
        }
        destination = '/auth/complete'
      }
      const body =
        mode === 'continue'
          ? ({ mode, acceptTerms: true, policyVersion: POLICY_VERSION, next: destination } as const)
          : mode === 'register'
            ? ({ mode, acceptTerms: true, policyVersion: POLICY_VERSION } as const)
            : { mode }
      const { url } = await unwrap(api.POST('/api/v1/auth/google/start', { body }))
      if(pop) {
        pop.location.replace(url)
        setBusy(false)
      } else {
        onFullRedirect?.()
        window.location.assign(url)
      }
    } catch (cause) {
      pop?.close()
      cleanup.current()
      setError(errorMessage(cause))
      setBusy(false)
    }
  }
  return (
    <div className="my-4">
      {divider && <div className="entry-divider mb-4">or</div>}
      <Button type="button" className="w-full" variant="outline" loading={busy} onClick={begin}>
        {!busy && <img src="/brand/google-g.svg" width={20} height={20} alt="" />}
        {mode === 'sender'
          ? 'Authorize sender and send test email'
          : mode === 'link'
            ? 'Link Google account'
            : 'Continue with Google'}
      </Button>
      {error && (
        <p role="alert" className="text-destructive mt-2 text-sm">
          {error}
        </p>
      )}
    </div>
  )
}
