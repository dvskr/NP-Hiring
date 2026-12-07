"use client"

import { useState } from 'react'
import Link from 'next/link'
import { Loader2, AlertCircle, CheckCircle, ArrowLeft, ArrowRight } from 'lucide-react'
import AuthLayout, { Accent } from '@/components/auth/AuthLayout'
import {
  inputStyle, labelStyle, errorBannerStyle, errorTextStyle, ctaButtonStyle, secondaryButtonStyle,
} from '@/components/auth/authTokens'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          // /auth/confirm handles BOTH PKCE (?code=) and implicit flow
          // (#access_token=), the latter being what Supabase recovery emails
          // use, and the server-side /auth/callback can't read URL hashes,
          // so pointing recovery there bounces users to the login page.
          redirectTo: `${window.location.origin}/auth/confirm?type=recovery`,
        }),
      })
      if (!res.ok) {
        if (res.status === 429) {
          setError('Too many reset attempts. Please try again in an hour.')
        } else {
          setError('We could not send the reset email. Please try again.')
        }
        return
      }
      // The server returns the same 200 OK whether or not the email
      // exists, so the same success UI shows either way (no account
      // enumeration).
      setSuccess(true)
    } catch {
      setError('An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  // The sign in page's frame and picture (components/auth/AuthLayout.tsx).
  return (
    <AuthLayout heading={<>Reset your <Accent>password</Accent></>} picture="sign-in">
      {success ? (
        <div className="nb-done">
          <div className="nb-done__tile" aria-hidden="true">
            <CheckCircle size={28} strokeWidth={2.2} />
          </div>
          <h2 className="nb-done__title">Check your email</h2>
          <p className="nb-done__text">
            We have sent a password reset link to <strong>{email}</strong>.
          </p>
          <Link href="/login" className="nb-btn nb-btn--quiet" style={{ ...secondaryButtonStyle, marginTop: '6px' }}>
            <ArrowLeft size={17} strokeWidth={2.6} aria-hidden="true" /> Back to login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="nb-form">
          {error && (
            <div role="alert" style={errorBannerStyle}>
              <AlertCircle size={20} aria-hidden="true" style={{ color: '#9F1239', flexShrink: 0, marginTop: '1px' }} />
              <p style={errorTextStyle}>{error}</p>
            </div>
          )}
          <div>
            <label htmlFor="reset-email" style={labelStyle}>Email address</label>
            <input id="reset-email" type="email" value={email}
              onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
              className="nb-input" style={inputStyle} placeholder="you@example.com" />
          </div>
          <button type="submit" disabled={loading} className="nb-btn nb-btn--berry" style={ctaButtonStyle(loading)}>
            {loading
              ? <><Loader2 size={20} className="nb-spin" aria-hidden="true" /> Sending...</>
              : <>Send reset link <ArrowRight size={19} strokeWidth={2.6} aria-hidden="true" /></>}
          </button>
          <Link href="/login" className="nb-link nb-link--quiet" style={{ justifyContent: 'center', gap: '6px' }}>
            <ArrowLeft size={16} strokeWidth={2.6} aria-hidden="true" /> Back to login
          </Link>
        </form>
      )}
    </AuthLayout>
  )
}
