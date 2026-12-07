"use client"

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Loader2, AlertCircle, CheckCircle, Eye, EyeOff, ArrowRight } from 'lucide-react'
import AuthLayout, { Accent } from '@/components/auth/AuthLayout'
import { inputWithRightIcon, labelStyle, eyeBtnStyle, errorBannerStyle, errorTextStyle, ctaButtonStyle } from '@/components/auth/authTokens'
import { getPasswordChangeMode, type PasswordChangeMode } from './recovery-session'

function ResetPasswordContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [linkExpired, setLinkExpired] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  // 'checking' until the session is inspected; 'no-session' when there is no
  // recovery link session at all; otherwise see getPasswordChangeMode.
  const [mode, setMode] = useState<'checking' | 'no-session' | PasswordChangeMode>('checking')

  useEffect(() => {
    const errorCode = searchParams.get('error_code')
    const errorDescription = searchParams.get('error_description')
    if (errorCode === 'otp_expired' || errorDescription?.includes('expired')) {
      setLinkExpired(true)
    } else if (errorCode) {
      setError('Invalid or expired reset link. Please request a new one.')
    }
  }, [searchParams])

  useEffect(() => {
    let cancelled = false
    const inspectSession = async () => {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) { if (!cancelled) setMode('no-session'); return }
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
        const next = getPasswordChangeMode(aal?.currentAuthenticationMethods, Math.floor(Date.now() / 1000))
        if (!cancelled) setMode(next)
      } catch {
        // Fail closed: without a verifiable link session the current
        // password is required.
        if (!cancelled) setMode('reauthenticate')
      }
    }
    inspectSession()
    return () => { cancelled = true }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    if (password !== confirmPassword) { setError('Passwords do not match.'); setLoading(false); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); setLoading(false); return; }

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user?.email) { setMode('no-session'); return; }

      // Re-check at submit time: the page may have been open for a while.
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      const submitMode = getPasswordChangeMode(aal?.currentAuthenticationMethods, Math.floor(Date.now() / 1000))
      if (submitMode === 'reauthenticate') {
        setMode('reauthenticate')
        if (!currentPassword) {
          setError('Enter your current password to confirm this change. If you do not know it, request a reset link instead.')
          return
        }
        const { error: reauthError } = await supabase.auth.signInWithPassword({ email: user.email, password: currentPassword })
        if (reauthError) {
          setError('Your current password is incorrect. If you do not know it, request a reset link instead.')
          return
        }
      }

      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) { setError(updateError.message); return; }
      setSuccess(true)
      setTimeout(() => { router.push('/login') }, 3000)
    } catch {
      setError('An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  const noSession = !linkExpired && !success && mode === 'no-session'

  // The sign in page's frame and picture (components/auth/AuthLayout.tsx).
  // No line under the heading: each state's panel carries its message
  // (owner call, 2026-10-12).
  const heading = linkExpired ? <>Link <Accent>Expired</Accent></>
    : success ? <>Password <Accent>Updated</Accent></>
    : noSession ? <>Reset Link <Accent>Required</Accent></>
    : <>Set a New <Accent>Password</Accent></>

  const requestLinkStyle: React.CSSProperties = { ...ctaButtonStyle(false), width: 'auto', display: 'inline-flex', marginTop: '4px', padding: '0 26px' }

  return (
    <AuthLayout heading={heading} picture="sign-in">
      {noSession ? (
        <div className="nb-done">
          <div className="nb-done__tile nb-done__tile--alert" aria-hidden="true">
            <AlertCircle size={28} strokeWidth={2.2} />
          </div>
          <p className="nb-done__text">This page needs a valid password reset link. Links expire after 1 hour.</p>
          <Link href="/forgot-password" className="nb-btn nb-btn--berry" style={requestLinkStyle}>
            Request Reset Link
          </Link>
          <Link href="/login" className="nb-link nb-link--quiet">Return to login</Link>
        </div>
      ) : linkExpired ? (
        <div className="nb-done">
          <div className="nb-done__tile nb-done__tile--alert" aria-hidden="true">
            <AlertCircle size={28} strokeWidth={2.2} />
          </div>
          <p className="nb-done__text">For your security, reset links expire after 1 hour.</p>
          <Link href="/forgot-password" className="nb-btn nb-btn--berry" style={requestLinkStyle}>
            Request New Link
          </Link>
          <Link href="/login" className="nb-link nb-link--quiet">Return to login</Link>
        </div>
      ) : success ? (
        <div className="nb-done">
          <div className="nb-done__tile" aria-hidden="true">
            <CheckCircle size={28} strokeWidth={2.2} />
          </div>
          <p className="nb-done__text">Your password has been updated. Redirecting...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="nb-form">
          {error && (
            <div role="alert" style={errorBannerStyle}>
              <AlertCircle size={20} aria-hidden="true" style={{ color: '#9F1239', flexShrink: 0, marginTop: '1px' }} />
              <p style={errorTextStyle}>{error}</p>
            </div>
          )}
          {mode === 'reauthenticate' && (
            <div>
              <label htmlFor="reset-current" style={labelStyle}>Current password</label>
              <div style={{ position: 'relative' }}>
                <input id="reset-current" type={showCurrentPassword ? 'text' : 'password'} value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password"
                  className="nb-input" style={inputWithRightIcon} placeholder="Your current password" />
                <button type="button" onClick={() => setShowCurrentPassword(!showCurrentPassword)} style={eyeBtnStyle} className="nb-eye"
                  aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}>
                  {showCurrentPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
            </div>
          )}
          <div>
            <label htmlFor="reset-password" style={labelStyle}>New password</label>
            <div style={{ position: 'relative' }}>
              <input id="reset-password" type={showPassword ? 'text' : 'password'} value={password}
                onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password"
                className="nb-input" style={inputWithRightIcon} placeholder="Minimum 8 characters" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={eyeBtnStyle} className="nb-eye"
                aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="reset-confirm" style={labelStyle}>Confirm new password</label>
            <div style={{ position: 'relative' }}>
              <input id="reset-confirm" type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)} required autoComplete="new-password"
                className="nb-input" style={inputWithRightIcon} placeholder="Re-enter your password" />
              <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={eyeBtnStyle} className="nb-eye"
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}>
                {showConfirmPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={loading} className="nb-btn nb-btn--berry" style={ctaButtonStyle(loading)}>
            {loading
              ? <><Loader2 size={20} className="nb-spin" aria-hidden="true" /> Updating...</>
              : <>Update password <ArrowRight size={19} strokeWidth={2.6} aria-hidden="true" /></>}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={
      <AuthLayout heading={<>Set a New <Accent>Password</Accent></>} picture="sign-in">
        <div className="nb-done" aria-busy="true">
          <Loader2 size={36} className="nb-spin" aria-hidden="true" style={{ color: '#B8185F' }} />
          <p className="nb-done__text">Loading...</p>
        </div>
      </AuthLayout>
    }>
      <ResetPasswordContent />
    </Suspense>
  )
}
