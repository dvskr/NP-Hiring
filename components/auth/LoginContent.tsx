'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { safeInternalPath } from '@/lib/auth/safe-redirect';
import { loginErrorMessage } from '@/lib/auth/account-deletion-state';
import { authSwitchHref, isApplyReturnPath } from '@/lib/apply-intent';
import { Loader2, AlertCircle, Eye, EyeOff, ArrowRight, Mail, Check } from 'lucide-react';
import GoogleSignInButton from './GoogleSignInButton';
import EmailCodeSignIn from './EmailCodeSignIn';
import AuthLayout, { SIGN_IN_HEADING } from './AuthLayout';
import { RoleSwitch, OrDivider } from './AuthControls';
import {
  inputStyle, inputWithRightIcon, labelStyle, eyeBtnStyle,
  errorBannerStyle, errorTextStyle, ctaButtonStyle, resentStyle,
} from './authTokens';

type Role = 'seeker' | 'employer';

/* The line under the heading, one for each role: the design's words for a
   job seeker, the employer sign in page's own for an employer. A visitor
   sent here by a job's Apply button reads where they go next instead. */
const SEEKER_LINE = 'Access your saved jobs, applications, and profile';
const EMPLOYER_LINE = 'Manage your job postings and applicants';

export default function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Starts from ?role=employer (the employer sign in and sign up routes
  // redirect here with it), so the first paint is already the employer form.
  const [role, setRole] = useState<Role>(() => (searchParams.get('role') === 'employer' ? 'employer' : 'seeker'));
  const [email, setEmail] = useState('');
  const [useEmailCode, setUseEmailCode] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  // A guard that turned this session away says why in ?error= (requireAdmin,
  // for an account in its deletion window); without the message the bounce
  // reads as a random sign-out.
  const [error, setError] = useState<string | null>(() => loginErrorMessage(searchParams.get('error')));
  const [isUnconfirmed, setIsUnconfirmed] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  // F26: return target carried on the login URL (?redirectTo= from
  // ApplyButton, ?next= from gated pages). Validated to a same-origin path;
  // `|| undefined` lets GoogleSignInButton keep its default when absent.
  const redirectTo =
    safeInternalPath(searchParams.get('redirectTo') || searchParams.get('next'), '') || undefined;
  // Arrived from a job's Apply button (/jobs/...?apply=1).
  const applyingToJob = isApplyReturnPath(redirectTo);

  // Init role from URL param
  useEffect(() => {
    const roleParam = searchParams.get('role');
    if (roleParam === 'employer') setRole('employer');
  }, [searchParams]);

  const handleResendConfirmation = async () => {
    if (resendCooldown > 0 || !email) return;
    setResendStatus('sending');
    try {
      // `next` lets the resent link return to the page the visitor came from
      // (the job being applied for).
      const res = await fetch('/api/auth/send-confirmation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, next: redirectTo }),
      });
      if (!res.ok) {
        setResendStatus('error');
      } else {
        setResendStatus('sent');
        setResendCooldown(60);
        const timer = setInterval(() => {
          setResendCooldown((prev) => {
            if (prev <= 1) { clearInterval(timer); return 0; }
            return prev - 1;
          });
        }, 1000);
      }
    } catch {
      setResendStatus('error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setIsUnconfirmed(false);

    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });

      if (signInError) {
        const msg = signInError.message.toLowerCase();
        if (msg.includes('email not confirmed') || msg.includes('not confirmed') || msg.includes('confirm')) {
          setIsUnconfirmed(true);
          setError('Your email address has not been confirmed yet. Please check your inbox (and your spam folder) for the confirmation link.');
        } else {
          setError(signInError.message);
        }
        return;
      }

      if (data.user) {
        // If this account was soft-deleted, logging back in within the 30-day
        // grace window restores it, exactly what the delete-account flow
        // promises. The endpoint is a no-op (400) for accounts that aren't
        // deleted, so this is safe to call on every login. Same-origin fetch
        // passes the Origin-based CSRF check automatically. Never block login
        // on this probe.
        try {
          await fetch('/api/auth/restore-account', { method: 'POST' });
        } catch { /* non-blocking */ }
        router.refresh();
        // Honor a post-login return target (?redirectTo= or the ?next= that
        // /onboarding/professional and other gated pages send). Validated to a
        // safe same-origin path; falls back to the role's dashboard.
        const dest = safeInternalPath(
          searchParams.get('redirectTo') || searchParams.get('next'),
          role === 'employer' ? '/employer/dashboard' : '/dashboard',
        );
        router.push(dest);
      }
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const switchRole = (newRole: Role) => {
    setRole(newRole);
    setError(null);
    setIsUnconfirmed(false);
  };

  // Only the apply return gets its own line under the heading (owner call,
  // 2026-10-12); the design adds one plain line for each role otherwise.
  const applyLine = role !== 'employer' && applyingToJob;

  return (
    <AuthLayout
      heading={SIGN_IN_HEADING}
      line={applyLine
        ? 'Sign in to continue your application. We will bring you back to the job.'
        : role === 'employer' ? EMPLOYER_LINE : SEEKER_LINE}
      lineOnPhone={applyLine}
      picture="sign-in"
      switchTo={{
        question: "Don't have an account?",
        label: 'Create one',
        href: authSwitchHref('signup', { redirectTo, employer: role === 'employer' }),
      }}
    >
      <RoleSwitch role={role} onChange={switchRole} />

      {/* Google sign-in, for job seekers and employers. The validated return
          target goes in as it came (F26); without one the button sends the
          role to its own dashboard. */}
      <GoogleSignInButton
        mode="login"
        redirectTo={redirectTo}
        role={role}
      />
      <OrDivider />

      {useEmailCode ? (
        <EmailCodeSignIn
          role={role}
          initialEmail={email}
          ctaStyle={ctaButtonStyle(false)}
          onUsePassword={(typed) => {
            setEmail(typed);
            setUseEmailCode(false);
          }}
          onSignedIn={async (supabase) => {
            try {
              const restore = await fetch('/api/auth/restore-account', { method: 'POST' });
              if (restore.status === 410) {
                await supabase.auth.signOut();
                return 'This account was deleted and its restore window has closed. Create a new account to continue.';
              }
            } catch { /* transient */ }
            router.refresh();
            router.push(redirectTo ?? (role === 'employer' ? '/employer/dashboard' : '/dashboard'));
            return null;
          }}
        />
      ) : (
      <form onSubmit={handleSubmit} className="nb-form">
        {error && (
          <div role="alert" style={errorBannerStyle}>
            <AlertCircle size={20} aria-hidden="true" style={{ color: '#9F1239', flexShrink: 0, marginTop: '1px' }} />
            <div>
              <p style={errorTextStyle}>{error}</p>
              {isUnconfirmed && (
                <div style={{ marginTop: '6px' }}>
                  {resendStatus === 'sent' && <p style={resentStyle}><Check size={16} strokeWidth={2.6} aria-hidden="true" /> Confirmation email resent.</p>}
                  {resendStatus === 'error' && <p style={{ ...errorTextStyle, marginBottom: '2px' }}>Unable to resend. Please try again.</p>}
                  <button type="button" onClick={handleResendConfirmation}
                    disabled={resendCooldown > 0 || resendStatus === 'sending'}
                    className="nb-text-btn">
                    <Mail size={15} aria-hidden="true" />
                    {resendStatus === 'sending' ? 'Sending...' :
                     resendCooldown > 0 ? `Resend in ${resendCooldown}s` :
                     'Resend confirmation email'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Email */}
        <div>
          <label htmlFor="login-email" style={labelStyle}>
            {role === 'employer' ? 'Work email' : 'Email address'}
          </label>
          <input id="login-email" type="email" value={email}
            onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
            className="nb-input" style={inputStyle}
            placeholder={role === 'employer' ? 'hiring@company.com' : 'you@example.com'} />
        </div>

        {/* Password */}
        <div>
          <label htmlFor="login-password" style={labelStyle}>Password</label>
          <div style={{ position: 'relative' }}>
            <input id="login-password" type={showPassword ? 'text' : 'password'} value={password}
              onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password"
              className="nb-input" style={inputWithRightIcon} placeholder="Enter your password" />
            <button type="button" onClick={() => setShowPassword(!showPassword)} style={eyeBtnStyle} className="nb-eye"
              aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Forgot password. B67: the old remember-my-session checkbox was
            decorative: @supabase/ssr manages session cookies itself and
            offers no cheap per-login persistence toggle, so it was
            removed rather than shipped as a no-op control. */}
        <div className="nb-row-end">
          <Link href="/forgot-password" className="nb-link nb-link--quiet">
            Forgot password?
          </Link>
        </div>

        {/* Submit */}
        <button type="submit" disabled={loading} className="nb-btn nb-btn--berry" style={ctaButtonStyle(loading)}>
          {loading ? (
            <><Loader2 size={20} className="nb-spin" aria-hidden="true" /> Signing in...</>
          ) : (
            <>Sign in <ArrowRight size={19} strokeWidth={2.6} aria-hidden="true" /></>
          )}
        </button>

        <div style={{ textAlign: 'center', marginTop: 4 }}>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setUseEmailCode(true);
            }}
            className="nb-text-btn"
            style={{ justifyContent: 'center', width: '100%' }}
          >
            <Mail size={15} aria-hidden="true" />
            <span>Email me a sign-in code instead</span>
          </button>
        </div>
      </form>
      )}
    </AuthLayout>
  );
}
