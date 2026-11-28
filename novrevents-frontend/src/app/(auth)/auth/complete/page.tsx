'use client'
import { useEffect } from 'react'
import { useSession } from '@/hooks/use-session'

export default function CompleteSignIn() {
  const {isAuthenticated,data} = useSession()
  useEffect(() => {
    if(data?.mfaRequired) {
      window.location.replace('/auth/authenticator?next=%2Fauth%2Fcomplete')
    } else if(isAuthenticated) {
      if(typeof BroadcastChannel === 'function') {
        const channel = new BroadcastChannel('novrevents-member-entry')
        channel.postMessage('complete')
        channel.close()
      }
      window.close()
    }
  },[isAuthenticated,data?.mfaRequired])
  return <section className="identity-flow"><h1>{isAuthenticated ? 'Signed in.' : 'Checking your sign-in.'}</h1>
    {isAuthenticated && <p>Return to your event to continue.</p>}</section>
}
