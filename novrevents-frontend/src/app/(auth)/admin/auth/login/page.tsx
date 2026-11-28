import { Button } from '@/components/ui/button'
import { Notice } from '@/components/states'

export const metadata = { title: 'Staff sign-in', robots: { index: false, follow: false } }

export default async function StaffLogin({ searchParams }: { searchParams: Promise<{ sso?: string }> }) {
  const { sso } = await searchParams
  return <section className="identity-flow staff-entry">
    <h1>Staff entrance.</h1>
    <p className="entry-intro">Sign in with the Zoho account on your NovrEvents staff invitation.</p>
    {sso && <Notice tone="error">{sso === 'unavailable' ? 'Staff sign-in is currently unavailable.' : 'Access was declined. Check the account on your invitation and try again.'}</Notice>}
    <Button asChild size="lg" variant="outline" className="mt-5 w-full">
      <a href="/api/v1/auth/zoho/start"><img src="/brand/zoho.svg" alt="" width={55} height={24} />Continue with Zoho</a>
    </Button>
  </section>
}
