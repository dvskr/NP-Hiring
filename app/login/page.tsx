import { brand } from '@/config/brand'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth/protect'
import { safeInternalPath } from '@/lib/auth/safe-redirect'
import LoginContent from '@/components/auth/LoginContent'
import AuthLayout, { AuthFormWaiting, SIGN_IN_HEADING } from '@/components/auth/AuthLayout'
import { Suspense } from 'react'

export const metadata = {
  // P7 runtime fix D7: root layout template appends `| ${brand.name}`.
  title: 'Sign In',
  description: `Sign in to your ${brand.name} account to manage saved jobs, job alerts, and applications.`,
  // Page is noindexed via middleware X-Robots-Tag (per app/robots.ts P2.3
  // unblock window). Self-canonical still emitted so any inbound link
  // variants (?redirectTo=…) consolidate to the bare /login URL.
  alternates: { canonical: `${brand.baseUrl}/login` },
  robots: { index: false, follow: true },
}

/** True for a page of the employer area, /employer and everything under it. */
function isEmployerPath(path: string): boolean {
  return path === '/employer' || path.startsWith('/employer/')
}

/** This sign in address with ?role=employer added, every other parameter kept. */
function employerSignInPath(params: Readonly<Record<string, string | string[] | undefined>>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    for (const one of [value ?? []].flat()) query.append(key, one)
  }
  query.set('role', 'employer')
  return `/login?${query.toString()}`
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; next?: string; role?: string }>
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
  // A page of the employer area sends a signed out visitor here with
  // ?next=/employer/... (requireEmployer, lib/auth/protect.ts). The form
  // opens on the employer tab for them, by the same ?role=employer that
  // /employer/login sends; an explicit ?role= is left as it is.
  if (!params.role && isEmployerPath(safeRedirect)) {
    redirect(employerSignInPath(params))
  }

  return (
    // P0 #18: the fabricated first-name-only testimonial was removed, for the
    // same E-E-A-T reason as the purged /about testimonials (app/about/
    // AboutClient.tsx SEO Fix H11). Reinstate ONLY with a real, opted-in,
    // attributable quote. LoginContent draws the page's frame
    // (components/auth/AuthLayout.tsx): its role switch sets the line under
    // the heading and the link to sign up.
    <Suspense
      fallback={
        <AuthLayout heading={SIGN_IN_HEADING} picture="sign-in">
          <AuthFormWaiting />
        </AuthLayout>
      }
    >
      <LoginContent />
    </Suspense>
  )
}
