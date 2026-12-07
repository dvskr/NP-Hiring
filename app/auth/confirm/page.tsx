'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, AlertTriangle, Clock } from 'lucide-react'
import { inputStyle, labelStyle, errorTextStyle, ctaButtonStyle } from '@/components/auth/authTokens'
import '@/components/auth/auth-pages.css'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { safeInternalPath } from '@/lib/auth/safe-redirect'
import { authGateHref } from '@/lib/apply-intent'
import { classifyCodeExchangeFailure, confirmDestination, confirmHeading, confirmLoginHref } from './confirm-state'

/** The validated ?next= on this page's URL, or undefined when there is none. */
function explicitNextFromUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined
  return safeInternalPath(new URLSearchParams(window.location.search).get('next'), '') || undefined
}

/**
 * /auth/confirm
 * 
 * Client-side page that handles Supabase hash fragment redirects.
 * @supabase/ssr browser client does NOT auto-detect hash fragments,
 * so we manually extract access_token and refresh_token from the URL hash
 * and call setSession() to establish the auth session.
 * 
 * Handles:
 * - Magic link confirmations (#access_token=...&type=magiclink)
 * - Password reset links (#access_token=...&type=recovery)
 * 
 * The server-side /auth/callback remains for Google OAuth (PKCE with ?code=)
 */
export default function AuthConfirmPage() {
  const router = useRouter()
  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'expired'>('loading')
  const [message, setMessage] = useState('Confirming your account...')
  // B84: inline resend-confirmation surface for expired signup links.
  const [resendEmail, setResendEmail] = useState('')
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  const handleResendConfirmation = async () => {
    const email = resendEmail.trim()
    if (!email || resendStatus === 'sending' || resendStatus === 'sent') return
    setResendStatus('sending')
    try {
      // Carry the return target (for example the job being applied for) so
      // the new link lands back on it.
      const res = await fetch('/api/auth/send-confirmation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, next: explicitNextFromUrl() }),
      })
      setResendStatus(res.ok ? 'sent' : 'error')
    } catch {
      setResendStatus('error')
    }
  }

  useEffect(() => {
    const handleAuth = async () => {
      // Every "go log in" fallback below keeps an explicit ?next= (the job
      // being applied for), so a bad or reused link never loses the apply
      // intent. Plain /login until the URL has been read.
      let loginHref = '/login'
      try {
        const supabase = createClient()

        // --- Check for errors from Supabase (e.g. expired OTP) ---
        const urlParams = new URLSearchParams(window.location.search)
        // F26: SignUpForm threads the pre-signup destination through the
        // confirmation email as ?next= (e.g. /jobs/xyz?apply=1 from
        // ApplyButton). Validated to a same-origin path — falls back to
        // /dashboard for absent or hostile values.
        const requestedNext = safeInternalPath(urlParams.get('next'), '/dashboard')
        // B77: interstitial-first for brand-new candidates. When the
        // confirmation link carries no explicit destination, land on the
        // skippable /onboarding/professional interstitial instead of the
        // bare dashboard. The interstitial self-guards server-side —
        // employers/admins and already-searchable profiles are forwarded
        // straight to their dashboards — so this is safe for every role.
        // Explicit intent (?next=/jobs/xyz?apply=1 etc.) always wins.
        const nextPath = requestedNext === '/dashboard' ? '/onboarding/professional' : requestedNext
        // Without an explicit ?next= (a resent link, or a redirect that lost
        // its query), the return path stashed in the auth metadata at sign
        // up decides instead, so an apply intent survives the email round
        // trip (confirm-state.ts confirmDestination).
        const hasExplicitNext = requestedNext !== '/dashboard'
        loginHref = confirmLoginHref(nextPath, hasExplicitNext)
        const queryError = urlParams.get('error')
        const queryErrorCode = urlParams.get('error_code')
        const queryErrorDesc = urlParams.get('error_description')

        if (queryError || queryErrorCode) {
          console.error('Auth error from query params:', queryError, queryErrorCode, queryErrorDesc)
          if (queryErrorCode === 'otp_expired') {
            // B84: an expired RECOVERY link should mint a new reset link on
            // /forgot-password, but an expired SIGNUP/magic-link confirmation
            // must land on a resend-confirmation surface — sending those
            // users to password reset dead-ends people who never had a
            // password confirmed in the first place.
            if (urlParams.get('type') === 'recovery') {
              setStatus('error')
              setMessage('This password reset link has expired. Redirecting so you can request a new one...')
              setTimeout(() => router.push('/forgot-password'), 3000)
              return
            }
            setStatus('expired')
            setMessage('This confirmation link has expired.')
            return
          }
          setStatus('error')
          setMessage(queryErrorDesc?.replace(/\+/g, ' ') || 'Authentication failed. Please try again.')
          setTimeout(() => router.push(loginHref), 4000)
          return
        }

        // --- Strategy 1: PKCE flow (code in query params) ---
        // @supabase/ssr uses PKCE by default. Supabase's verify endpoint
        // redirects with ?code=xxx in the query string after validating the token.
        const code = urlParams.get('code')

        if (code) {
          console.log('Auth confirm - exchanging PKCE code for session')
          const { data, error } = await supabase.auth.exchangeCodeForSession(code)

          if (error) {
            console.warn('PKCE code exchange failed:', error.message)

            // Only a well formed code with no PKCE verifier in THIS browser
            // is the "opened the email in a different browser" case. Even
            // then the code cannot be checked here, so the page never claims
            // the email is confirmed (a garbage ?code= used to be reported
            // as a successful confirmation). Carry the return target into
            // login so the intent survives; login offers a resend when the
            // account is in fact still unconfirmed.
            const loginUrl = `/login?redirectTo=${encodeURIComponent(nextPath)}`
            setStatus('error')
            if (classifyCodeExchangeFailure(code, error) === 'other_browser') {
              setMessage('We could not finish signing you in on this browser. If you opened the link in a different browser from the one you signed up on, log in to continue.')
              setTimeout(() => router.push(loginUrl), 4000)
            } else {
              setMessage('This link is invalid or has expired. Redirecting to login...')
              setTimeout(() => router.push(loginHref), 3000)
            }
            return
          }

          // Determine type from the session metadata
          const isRecovery = data.session?.user?.recovery_sent_at || 
            urlParams.get('type') === 'recovery'

          if (isRecovery) {
            setMessage('Verified. Redirecting you to reset your password...')
            setStatus('success')
            router.push('/reset-password')
            return
          }

          // Email confirmation — user is now logged in
          setMessage('Email confirmed. Redirecting...')
          setStatus('success')
          // F27: bootstrap the UserProfile server-side NOW. The signup-time
          // profile POST 401'd (no session existed), so ensureProfileFromAuth
          // (invoked by GET /api/auth/profile) creates the profile plus the
          // opt-ins stashed in auth metadata (JobAlert / EmailLead /
          // EmployerLead / Beehiiv). Awaited so the welcome call below finds
          // the profile; failure is tolerated — the next authenticated
          // request runs the same idempotent bootstrap.
          try { await fetch('/api/auth/profile') } catch { /* non-blocking */ }
          // Send welcome email (fire-and-forget, dedup handled server-side)
          const userEmail = data.session?.user?.email
          if (userEmail) {
            fetch('/api/auth/welcome', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: userEmail }),
            }).catch(() => {})
          }
          const destination = confirmDestination(nextPath, hasExplicitNext, data.session?.user, Date.now())
          setTimeout(() => router.push(destination), 1500)
          return
        }

        // --- Strategy 2: Implicit flow (tokens in hash fragment) ---
        // Fallback for admin-generated links (e.g. /api/auth/send-confirmation)
        const hash = window.location.hash.substring(1) // remove '#'
        if (!hash) {
          console.log('No code or hash fragment found, redirecting to login')
          setStatus('error')
          setMessage('This link is invalid or has expired. Redirecting to login...')
          setTimeout(() => router.push(loginHref), 2000)
          return
        }

        // Parse the hash fragment
        const params = new URLSearchParams(hash)
        const accessToken = params.get('access_token')
        const refreshToken = params.get('refresh_token')
        const type = params.get('type')
        const errorParam = params.get('error')
        const errorDescription = params.get('error_description')


        if (errorParam) {
          console.error('Auth error from hash:', errorParam, errorDescription)
          setStatus('error')
          setMessage(errorDescription?.replace(/\+/g, ' ') || 'Authentication failed. Please try again.')
          setTimeout(() => router.push(loginHref), 3000)
          return
        }

        if (!accessToken || !refreshToken) {
          console.error('Missing tokens in hash fragment')
          setStatus('error')
          setMessage('Invalid authentication link. Please request a new one.')
          setTimeout(() => router.push(loginHref), 3000)
          return
        }

        // Set the session using the tokens from the hash
        const { data, error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        })

        if (error) {
          console.error('Failed to set session:', error.message)
          setStatus('error')
          setMessage('Your session has expired or is invalid. Please try again.')
          setTimeout(() => router.push(loginHref), 3000)
          return
        }


        // Handle different auth types
        if (type === 'recovery') {
          setMessage('Verified. Redirecting you to reset your password...')
          setStatus('success')
          router.push('/reset-password')
          return
        }

        // Magic link / email confirmation — user is now logged in
        setMessage('Email confirmed. Redirecting...')
        setStatus('success')
        // F27: same server-side profile + opt-in bootstrap as the PKCE path
        // above — see that comment for why this must precede the welcome call.
        try { await fetch('/api/auth/profile') } catch { /* non-blocking */ }
        // Send welcome email (fire-and-forget, dedup handled server-side)
        const userEmail2 = data.session?.user?.email
        if (userEmail2) {
          fetch('/api/auth/welcome', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: userEmail2 }),
          }).catch(() => {})
        }
        const destination = confirmDestination(nextPath, hasExplicitNext, data.session?.user ?? data.user, Date.now())
        setTimeout(() => router.push(destination), 1500)
      } catch (err) {
        console.error('Auth confirm unexpected error:', err)
        setStatus('error')
        setMessage('Something went wrong. Please try again.')
        setTimeout(() => router.push(loginHref), 3000)
      }
    }

    handleAuth()
  }, [router])

  // Berry Editorial (2026-12-07): the cream ground, a white paper card, the
  // heading in Young Serif, a round tile for the state, a berry pill. The
  // field and button states (berry focus ring, lift, press) come from
  // components/auth/auth-pages.css, shared with the sign in pages.
  return (
    <div
      className="nb-ground"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 18px',
        boxSizing: 'border-box',
        background: 'var(--be-cream)',
      }}
    >
      <div
        style={{
          textAlign: 'center',
          padding: '40px 32px 34px',
          background: 'var(--be-paper)',
          borderRadius: 'var(--be-radius-card)',
          border: '1px solid var(--be-hairline)',
          boxShadow: '0 26px 52px rgba(58, 22, 38, 0.08)',
          maxWidth: '440px',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        {status === 'loading' && (
          <div
            className="nb-spin"
            aria-hidden="true"
            style={{
              width: '40px',
              height: '40px',
              border: '3px solid var(--be-blush)',
              borderTopColor: 'var(--be-berry)',
              borderRadius: '50%',
              margin: '0 auto 20px',
            }}
          />
        )}
        {status === 'success' && (
          <div className="nb-done__tile" aria-hidden="true" style={{ margin: '0 auto 18px' }}>
            <Check size={28} strokeWidth={2.4} />
          </div>
        )}
        {status === 'error' && (
          <div className="nb-done__tile nb-done__tile--alert" aria-hidden="true" style={{ margin: '0 auto 18px' }}>
            <AlertTriangle size={28} strokeWidth={2.2} />
          </div>
        )}
        {status === 'expired' && (
          <div className="nb-done__tile nb-done__tile--alert" aria-hidden="true" style={{ margin: '0 auto 18px' }}>
            <Clock size={28} strokeWidth={2.2} />
          </div>
        )}
        <h1
          style={{
            fontFamily: 'var(--font-lora), Georgia, serif',
            color: 'var(--be-ink)',
            fontSize: '30px',
            fontWeight: 400,
            lineHeight: 1.15,
            letterSpacing: '-0.01em',
            margin: '0 0 10px',
          }}
        >
          {confirmHeading(status)}
        </h1>
        <p
          role="status"
          style={{
            // #9F1239 on white is about 8:1; the muted plum about 8:1.
            color: status === 'error' ? '#9F1239' : 'var(--be-muted)',
            fontSize: '16px',
            fontWeight: 500,
            lineHeight: 1.5,
            margin: 0,
          }}
        >
          {message}
        </p>
        {/* B84: resend-confirmation surface for expired signup links —
            keeps the user in the confirmation flow instead of bouncing
            them to password reset. */}
        {status === 'expired' && (
          <div style={{ marginTop: '22px', textAlign: 'left' }}>
            <label
              htmlFor="resend-email"
              style={labelStyle}
            >
              Enter your email address and we will send you a new confirmation link:
            </label>
            <input
              id="resend-email"
              type="email"
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="nb-input"
              style={{ ...inputStyle, marginBottom: '12px' }}
            />
            <button
              type="button"
              onClick={handleResendConfirmation}
              disabled={!resendEmail.trim() || resendStatus === 'sending' || resendStatus === 'sent'}
              className="nb-btn nb-btn--berry"
              style={{
                ...ctaButtonStyle(resendStatus === 'sending'),
                height: 'auto',
                minHeight: '52px',
                padding: '12px 22px',
                fontSize: '15.5px',
                lineHeight: 1.35,
                cursor: !resendEmail.trim() || resendStatus === 'sending' || resendStatus === 'sent' ? 'not-allowed' : 'pointer',
                opacity: !resendEmail.trim() || resendStatus === 'sending' || resendStatus === 'sent' ? 0.6 : 1,
              }}
            >
              {resendStatus === 'sending'
                ? 'Sending...'
                : resendStatus === 'sent'
                  ? '✓ Confirmation email sent. Please check your inbox.'
                  : 'Resend confirmation email'}
            </button>
            {resendStatus === 'error' && (
              <p style={{ ...errorTextStyle, fontSize: '13px', margin: '10px 0 0' }}>
                We could not send the email. Please wait a minute and try again, or sign in to resend it from your account.
              </p>
            )}
            <p className="nb-legal" style={{ fontSize: '14px', margin: '14px 0 0' }}>
              Already confirmed?{' '}
              <Link href={authGateHref('login', explicitNextFromUrl())} className="nb-link nb-link--strong">Sign in</Link>
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
