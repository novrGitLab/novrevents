'use client'
import { LocalInboxLink } from './local-inbox-link'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { GoogleButton } from '@/components/auth/google-button'
import { HumanCheck } from '@/components/auth/human-check'
import { Field, fieldAria } from '@/components/common'
import { Input } from '@/components/ui/input'
import { OtpInput } from '@/components/ui/otp-input'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/states'
import { useApplySession } from '@/hooks/use-session'
import { api, ensureCsrfToken, unwrap } from '@/lib/api/client'
import { useAuthProviders } from '@/lib/auth-providers'
import { errorMessage, hasCode } from '@/lib/api/errors'
import { POLICY_VERSION } from '@/lib/policy'
type Step = 'email' | 'human' | 'code' | 'create' | 'password'
export function AccountEntry({ next, googleFailed = false, onAuthenticated, rememberReturn }: {
  next: string
  googleFailed?: boolean
  onAuthenticated?: () => void
  rememberReturn?: () => void
}) {
  const router = useRouter()
  const apply = useApplySession()
  async function finish(session: Parameters<typeof apply>[0] & {mfaRequired?: boolean}, welcome = false) {
    await apply(session)
    if(session.mfaRequired) {
      rememberReturn?.()
      router.replace('/auth/authenticator?next='+encodeURIComponent(next))
    } else if(onAuthenticated) {
      onAuthenticated()
    } else {
      router.replace(welcome && next === '/dashboard' ? '/auth/welcome' : next)
    }
  }
  const providers = useAuthProviders()
  const emailPaused = providers.data?.accountEmail === false
  const [requestedStep, setStep] = useState<Step>('email')
  const step =
    emailPaused && (requestedStep === 'email' || requestedStep === 'human') ? 'password' : requestedStep
  const [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [password, setPassword] = useState('')
  const [challenge, setChallenge] = useState(''),
    [proof, setProof] = useState(''),
    [captcha, setCaptcha] = useState('')
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(
      googleFailed
        ? 'Google sign-in could not finish. Try again or continue with email.'
        : '',
    )
  const [humanKey, setHumanKey] = useState(0)
  function move(to: Step) {
    setStep(to)
    setError('')
    setCode('')
    setPassword('')
    setCaptcha('')
  }
  async function go(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await ensureCsrfToken()
      if (step === 'email') {
        move('human')
        return
      }
      if (step === 'human') {
        const sent = await unwrap(api.POST('/api/v1/auth/entry', { body: { email: email.trim(), captcha } }))
        setChallenge(sent.challengeId)
        move('code')
        return
      }
      if (step === 'code') {
        const verified = await unwrap(
          api.POST('/api/v1/auth/entry/verify', { body: { challengeId: challenge, code } }),
        )
        if (verified.step === 'password') {
          setProof(verified.proof)
          move('create')
          return
        }
        await finish(verified.session)
        return
      }
      if (step === 'create') {
        const session = await unwrap(
          api.POST('/api/v1/auth/entry/finish', {
            body: { email: email.trim(), proof, password, acceptTerms: true, policyVersion: POLICY_VERSION },
          }),
        )
        await finish(session, true)
        return
      }
      const session = await unwrap(
        api.POST('/api/v1/auth/login', {
          body: { identifier: email.trim(), password },
        }),
      )
      await finish(session)
    } catch (cause) {
      setError(errorMessage(cause))
      if (hasCode(cause, 'EMAIL_UNAVAILABLE')) {
        setStep('password')
        void providers.refetch()
      } else if (step === 'human') {
        setCaptcha('')
        setHumanKey((k) => k + 1)
      }
    } finally {
      setBusy(false)
    }
  }
  const title = {
        email: 'Continue to NovrEvents',
        human: 'One quick check',
        code: 'Check your email',
        create: 'Set your password',
        password: 'Use your password',
      }[step]
  return (
    <div className="identity-flow">
      {onAuthenticated ? <h3 className="font-semibold">{title}</h3> : <h1>{title}</h1>}
      <p className="entry-intro">
        {step === 'email'
            ? 'Enter your email to sign in or create an account.'
            : step === 'human'
              ? 'Complete the human check to receive your code.'
              : step === 'code'
                ? 'Enter the six-digit code sent to ' + email + '.'
                : step === 'create'
                  ? 'Your email is verified. Choose a password of at least 10 characters.'
                  : 'Enter your email or username and password.'}
      </p>
      {emailPaused && step === 'password' && (
        <Notice tone="info">Email codes are temporarily unavailable.</Notice>
      )}
      <form onSubmit={go} className="entry-fields">
        {error && step !== 'code' && <Notice tone="error">{error}</Notice>}
        {(step === 'email' || step === 'password') && (
          <Field label={step === 'email' ? 'Email address' : 'Email or username'} htmlFor="entry-email">
            <Input
              id="entry-email"
              type={step === 'email' ? 'email' : 'text'}
              required
              maxLength={254}
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
        )}
        {step === 'human' && <HumanCheck key={humanKey} onChange={setCaptcha} />}
        {step === 'code' && (
          <Field htmlFor="entry-code" label="Verification code" error={error}>
            <OtpInput
              {...fieldAria('entry-code', error)}
              autoFocus
              value={code}
              disabled={busy}
              onValueChange={(nextCode) => {
                setCode(nextCode)
                setError('')
              }}
            />
          </Field>
        )}
        {(step === 'password' || step === 'create') && (
          <Field htmlFor="entry-password" label={step === 'create' ? 'New password' : 'Password'}>
            <Input
              id="entry-password"
              type="password"
              autoComplete={step === 'create' ? 'new-password' : 'current-password'}
              minLength={step === 'create' ? 10 : 1}
              maxLength={200}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        )}
        {(step === 'email' ||
          step === 'create' ||
          (emailPaused && step === 'password' && providers.data?.google)) && (
          <p className="entry-legal">
            By continuing, you agree to the <Link href="/legal/terms-of-use">Terms of use</Link> and
            acknowledge the <Link href="/legal/privacy-policy">Privacy policy</Link>.
          </p>
        )}
        <Button
          type="submit"
          size="lg"
          loading={busy}
          disabled={(step === 'email' && providers.isPending) || (step === 'human' && !captcha)}
        >
          {step === 'human'
            ? 'Send code'
            : step === 'code'
              ? 'Verify code'
              : step === 'create'
                ? 'Save password and continue'
                : step === 'password'
                  ? 'Sign in'
                  : 'Continue'}
        </Button>
      </form>
      {(step === 'email' || (emailPaused && step === 'password')) && (
        <GoogleButton divider mode="continue" consent next={next} onPopupSession={onAuthenticated ? finish : undefined} onFullRedirect={rememberReturn} />
      )}
      {step === 'code' && <LocalInboxLink enabled={providers.data?.localInbox}/>}
      <div className="entry-options">
        {step === 'code' && (
          <Button variant="link" onClick={() => move('human')}>
            Request another code
          </Button>
        )}
        {step === 'password' && <Link href="/auth/forgot-password">Forgot your password?</Link>}
        {step !== 'password' && (
          <Button variant="link" onClick={() => move('password')}>
            Use a password instead
          </Button>
        )}
        {!emailPaused && step !== 'email' && (
          <Button variant="link" onClick={() => move('email')}>
            Change email
          </Button>
        )}
      </div>
    </div>
  )
}
