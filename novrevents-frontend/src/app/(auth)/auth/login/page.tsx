'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { AccountEntry } from '@/components/auth/account-entry'
import { safeNextPath } from '@/lib/utils'

function Entry() {
  const params = useSearchParams()
  return <AccountEntry next={safeNextPath(params.get('next'))} googleFailed={params.get('google') === 'failed'} />
}

export default function LoginPage() {
  return <Suspense><Entry /></Suspense>
}
