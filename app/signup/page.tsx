import { brand } from '@/config/brand'
import { redirect } from 'next/navigation'
import SignUpForm from '@/components/auth/SignUpForm'
import AuthLayout, { AuthFormWaiting, SIGN_UP_HEADING } from '@/components/auth/AuthLayout'
import { getCurrentUser } from '@/lib/auth/protect'
import { safeInternalPath } from '@/lib/auth/safe-redirect'
import { Suspense } from 'react'

export const metadata = {
  // P7 runtime fix D7: root layout template appends `| ${brand.name}`.
  title: 'Create Account',
  description: `Create your free ${brand.name} account. Save jobs, set up alerts, and get matched with ${brand.niche.descriptor} positions.`,
  // Page is noindexed via middleware X-Robots-Tag (per app/robots.ts P2.3
  // unblock window). Self-canonical consolidates ?redirectTo=… variants
  // to the bare /signup URL.
  alternates: { canonical: `${brand.baseUrl}/signup` },
  robots: { index: false, follow: true },
}

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; next?: string }>
}) {
  const currentUser = await getCurrentUser()
  const params = await searchParams
  // The auth forms honour ?next= as well as ?redirectTo=; so does this
  // server redirect for a visitor who is already signed in (for example a
  // job's Apply gate reached in a second tab after signing in).
  const safeRedirect = safeInternalPath(params.redirectTo || params.next, '/dashboard')
  if (currentUser) {
    redirect(safeRedirect)
  }

  return (
    // P0 #18: the fabricated first-name-only testimonial was removed, for the
    // same E-E-A-T reason as the purged /about testimonials (app/about/
    // AboutClient.tsx SEO Fix H11). Reinstate ONLY with a real, opted-in,
    // attributable quote. SignUpForm draws the page's frame
    // (components/auth/AuthLayout.tsx): its role switch sets the line under
    // the heading and the link to sign in.
    <Suspense
      fallback={
        <AuthLayout heading={SIGN_UP_HEADING} picture="sign-up" kicker="My name is" wide>
          <AuthFormWaiting />
        </AuthLayout>
      }
    >
      <SignUpForm />
    </Suspense>
  )
}
