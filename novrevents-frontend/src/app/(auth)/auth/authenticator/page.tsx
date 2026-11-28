'use client'
import { safeNextPath } from '@/lib/utils'
import Link from 'next/link'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, ensureCsrfToken, unwrap } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { Field, fieldAria } from '@/components/common'
import { OtpInput } from '@/components/ui/otp-input'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/states'

export default function AuthenticatorPage() {
  const status = useQuery({
    queryKey: ['authenticator'],
    queryFn: () => unwrap(api.GET('/api/v1/auth/mfa/status')),
    retry: false,
  })
  const [setup, setSetup] = useState<{ qr: string; manual: string } | null>(null)
  const [code, setCode] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const data = status.data
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !data) return
    setBusy(true)
    setError('')
    try {
      await ensureCsrfToken()
      if (!data.enabled && !setup) {
        setSetup(await unwrap(api.POST('/api/v1/auth/mfa/enroll')))
        return
      }
      if (data.enabled && !data.pending && !data.staff) {
        await unwrap(api.POST('/api/v1/auth/mfa/disable', { body: { code } }))
        window.location.replace('/dashboard/settings')
      } else {
        const result = await unwrap(api.POST('/api/v1/auth/mfa/verify', { body: { code } }))
        const next = new URLSearchParams(window.location.search).get('next')
        window.location.replace(!data.staff && next ? safeNextPath(next) : result.next)
      }
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }
  if (data?.staff && data.enabled && !data.pending) {
    return (
      <section className="identity-flow">
        <h1>Staff authenticator</h1>
        <p>
          Two-step verification is active. Your authenticator is required each time you sign in to the staff
          portal.
        </p>
        <Button asChild>
          <Link href="/admin">Return to staff portal</Link>
        </Button>
      </section>
    )
  }
  return (
    <section className="identity-flow">
      <h1>{data?.pending && data.enabled ? 'Enter your code.' : 'Your authenticator.'}</h1>
      {status.isError ? (
        <p>
          Your session has expired. Return to{' '}
          <a className="ink-link" href="/auth/login">
            member sign-in
          </a>{' '}
          or the{' '}
          <a className="ink-link" href="/admin/auth/login">
            staff entrance
          </a>
          .
        </p>
      ) : !data ? (
        <p role="status">Checking your account…</p>
      ) : (
        <form className="entry-fields" onSubmit={submit}>
          <p>
            {data.enabled
              ? data.pending
                ? 'Enter the six-digit code from your authenticator app.'
                : 'Two-step verification is on. Enter a fresh code to turn it off.'
              : data.staff
                ? 'Staff accounts require an authenticator. Add NovrEvents Staff to your authenticator app to continue.'
                : 'Add NovrEvents to an authenticator app for an extra check at sign-in.'}
          </p>
          {setup && (
            <>
              <img
                src={setup.qr}
                width={240}
                height={240}
                alt="Scan this setup code in your authenticator app"
              />
              <details>
                <summary>Enter a setup key manually</summary>
                <code className="break-all">{setup.manual}</code>
              </details>
            </>
          )}
          {(setup || data.enabled) && (
            <Field htmlFor="authenticator-code" label="Authenticator code" error={error}>
              <OtpInput
                {...fieldAria('authenticator-code', error)}
                value={code}
                disabled={busy}
                onValueChange={(nextCode) => {
                  setCode(nextCode)
                  setError('')
                }}
              />
            </Field>
          )}
          {error && !setup && !data.enabled && <Notice tone="error">{error}</Notice>}
          <Button loading={busy} type="submit">
            {data.enabled && !data.pending
              ? 'Turn off two-step verification'
              : setup || data.enabled
                ? 'Verify code'
                : 'Set up authenticator'}
          </Button>
        </form>
      )}
    </section>
  )
}
