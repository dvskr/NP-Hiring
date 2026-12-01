"use client"

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { safeInternalPath } from '@/lib/auth/safe-redirect'
import { SIGNUP_RETURN_METADATA_KEY, authSwitchHref, isApplyReturnPath } from '@/lib/apply-intent'
import { Loader2, AlertCircle, CheckCircle, Eye, EyeOff, Bell, ArrowRight, User, Building2, Mail } from 'lucide-react'
import { trackSignUp } from '@/lib/analytics'
import GoogleSignInButton from './GoogleSignInButton'
import {
  inputStyle, inputWithRightIcon, inputWithLeftIcon, labelStyle, helperStyle,
  eyeBtnStyle, errorBannerStyle, optInCardStyle, linkStyle,
} from './authTokens'
import { brand } from '@/config/brand'

type Role = 'seeker' | 'employer';

const FREE_EMAIL_DOMAINS = [
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com',
  'aol.com', 'icloud.com', 'mail.com', 'protonmail.com',
  'ymail.com', 'live.com', 'msn.com', 'googlemail.com'
];

/* ─── CTA per role ─── */
const ctaStyle = (role: Role, loading: boolean): React.CSSProperties => ({
  width: '100%',
  padding: '13px 24px',
  borderRadius: '14px',
  border: 'none',
  background: role === 'employer'
    ? 'linear-gradient(145deg, #B45309, #92400E)'
    : 'linear-gradient(145deg, #BE185D, #9D174D)',
  color: '#fff',
  fontWeight: 700,
  fontSize: '15px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  cursor: loading ? 'not-allowed' : 'pointer',
  opacity: loading ? 0.6 : 1,
  boxShadow: role === 'employer'
    ? '0 4px 14px rgba(180,83,9,0.3), inset 0 1px 0 rgba(255,255,255,0.1)'
    : '0 4px 14px rgba(190,24,93,0.3), inset 0 1px 0 rgba(255,255,255,0.1)',
  transition: 'all 0.2s',
});

export default function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [role, setRole] = useState<Role>('seeker');

  // Common fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Seeker-specific
  const [wantJobHighlights, setWantJobHighlights] = useState(true);
  const [highlightsFrequency, setHighlightsFrequency] = useState<'daily' | 'weekly'>('daily');
  const [newsletterOptIn, setNewsletterOptIn] = useState(true);

  // Employer-specific
  const [company, setCompany] = useState('');

  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  // F26: honor the return target the visitor arrived with (e.g. ApplyButton
  // sends /signup?redirectTo=/jobs/xyz?apply=1). Validated to a same-origin
  // path; empty fallback + `|| undefined` means "no redirect requested".
  const redirectTo =
    safeInternalPath(searchParams.get('redirectTo') || searchParams.get('next'), '') || undefined;
  // Arrived from a job's Apply button (/jobs/...?apply=1): the copy says the
  // candidate will be brought back to that job.
  const applyingToJob = isApplyReturnPath(redirectTo);

  useEffect(() => {
    const roleParam = searchParams.get('role');
    if (roleParam === 'employer') setRole('employer');
  }, [searchParams]);

  const handleResendConfirmation = async () => {
    if (resendCooldown > 0) return;
    setResendStatus('sending');
    try {
      // `next` lets the resent link return to the same page (the job being
      // applied for). If the endpoint ignores it, /auth/confirm still reads
      // the return path stashed in the auth metadata at sign up.
      const res = await fetch('/api/auth/send-confirmation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, next: redirectTo }),
      });
      if (!res.ok) { setResendStatus('error'); }
      else {
        setResendStatus('sent');
        setResendCooldown(60);
        const timer = setInterval(() => {
          setResendCooldown((prev) => {
            if (prev <= 1) { clearInterval(timer); return 0; }
            return prev - 1;
          });
        }, 1000);
      }
    } catch { setResendStatus('error'); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      setLoading(false);
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      setLoading(false);
      return;
    }

    // Employer: block free email
    if (role === 'employer') {
      const emailDomain = email.toLowerCase().split('@')[1];
      if (emailDomain && FREE_EMAIL_DOMAINS.includes(emailDomain)) {
        setError('Please use your company email. Free email providers (Gmail, Yahoo, etc.) are not accepted for employer accounts.');
        setLoading(false);
        return;
      }
    }

    try {
      const supabase = createClient();

      // F26: carry the return target through the email-confirmation round
      // trip — /auth/confirm reads ?next= (validated via safeInternalPath)
      // instead of hardcoding /dashboard.
      const emailRedirectTo = redirectTo
        ? `${window.location.origin}/auth/confirm?next=${encodeURIComponent(redirectTo)}`
        : `${window.location.origin}/auth/confirm`;

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo,
          data: {
            first_name: firstName,
            last_name: lastName,
            role: role === 'employer' ? 'employer' : 'job_seeker',
            company: role === 'employer' ? company : null,
            // F27: stash the opt-ins in auth metadata. When email
            // confirmation is required there is no session yet, so the
            // profile POST below can't run — ensureProfileFromAuth reads
            // these back server-side after confirmation and creates the
            // JobAlert / EmailLead / EmployerLead / Beehiiv sync.
            want_job_highlights: role === 'seeker' ? wantJobHighlights : false,
            highlights_frequency: role === 'seeker' ? highlightsFrequency : null,
            newsletter_opt_in: newsletterOptIn,
            // Apply intent survives the email confirmation round trip even
            // when the confirmation link arrives without ?next= (a resent
            // link, or a redirect that lost its query): /auth/confirm falls
            // back to this value (lib/apply-intent.ts signupReturnPath).
            [SIGNUP_RETURN_METADATA_KEY]: redirectTo ?? null,
          },
        },
      });

      if (signUpError) { setError(signUpError.message); return; }

      if (data.user) {
        const signedUpUser = data.user;
        // The profile POST requires an authenticated session cookie — in the
        // confirm-required flow it used to fire anyway and 401 silently,
        // dropping every opt-in. Only call it when a session exists
        // (autoconfirm setups); the metadata stashed above covers the rest.
        if (data.session) {
          const postProfile = () => fetch('/api/auth/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              supabaseId: signedUpUser.id,
              email: signedUpUser.email,
              firstName, lastName,
              role: role === 'employer' ? 'employer' : 'job_seeker',
              company: role === 'employer' ? company : null,
              wantJobHighlights: role === 'seeker' ? wantJobHighlights : false,
              highlightsFrequency: role === 'seeker' ? highlightsFrequency : undefined,
              newsletterOptIn,
            }),
          });

          let profileRes = await postProfile().catch(() => null);
          if (!profileRes || !profileRes.ok) {
            // One retry (cookie propagation / transient failure). A persistent
            // failure is non-fatal: ensureProfileFromAuth rebuilds the profile
            // AND the opt-ins from the auth metadata stashed above on the
            // next authenticated request, so nothing is silently lost.
            profileRes = await postProfile().catch(() => null);
          }
        }

        fetch('/api/auth/welcome', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: data.user.email }),
        }).catch(() => {});

        setSuccess(true);
        trackSignUp('email', role === 'employer' ? 'employer' : 'job_seeker');

        if (data.session) {
          router.refresh();
          // F26: apply intent (?redirectTo=/jobs/xyz?apply=1) outranks the
          // onboarding interstitial — send the user straight back to the job.
          // Otherwise: seekers go through the 1-screen professional-info
          // interstitial so headline/specialties/yearsExperience get filled
          // before they hit the dashboard. The page itself short-circuits to
          // /dashboard if the profile is already searchable (returning users
          // in autoconfirm setups), so it's safe to route everyone through it.
          router.push(
            redirectTo ?? (role === 'employer' ? '/employer/dashboard' : '/onboarding/professional')
          );
        }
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
  };

  const accent = role === 'employer' ? '#B45309' : '#BE185D';

  // ─── SUCCESS STATE ───
  if (success) {
    return (
      <>
        <div style={{
          background: '#FFFFFF', borderRadius: '20px', border: '1px solid #E2E8F0',
          boxShadow: '0 4px 24px rgba(0,0,0,0.04)', padding: '32px',
          textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center',
        }}>
          <div style={{
            width: '56px', height: '56px', borderRadius: '16px',
            background: role === 'employer' ? '#FEF3C7' : '#D1FAE5',
            color: role === 'employer' ? '#B45309' : '#059669',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <CheckCircle className="w-7 h-7" />
          </div>
          <h3 style={{ fontSize: '20px', fontWeight: 700, color: '#1A2E35', margin: 0, fontFamily: 'var(--font-lora), Georgia, serif' }}>
            Check your email
          </h3>
          <p style={{ fontSize: '14px', color: '#6B7F8A', margin: 0 }}>
            We have sent a confirmation link to <strong>{email}</strong>.
          </p>
          {applyingToJob && (
            <p style={{ fontSize: '14px', color: '#4B5E68', margin: 0 }}>
              Open the link in that email and we will take you back to the job you were applying for.
            </p>
          )}
          <p style={{ fontSize: '12px', color: '#4B5E68', margin: 0 }}>
            Check your spam or junk folder if you do not see it within a few minutes.
          </p>
          <div style={{ marginTop: '4px' }}>
            {resendStatus === 'sent' && <p style={{ fontSize: '12px', color: '#059669' }}>✓ Confirmation email resent.</p>}
            {resendStatus === 'error' && <p style={{ fontSize: '12px', color: '#DC2626' }}>Unable to resend. Please try again.</p>}
            <button type="button" onClick={handleResendConfirmation}
              disabled={resendCooldown > 0 || resendStatus === 'sending'}
              style={{ fontSize: '13px', fontWeight: 600, color: accent, background: 'none', border: 'none', cursor: 'pointer' }}>
              {resendStatus === 'sending' ? 'Sending...' :
               resendCooldown > 0 ? `Resend in ${resendCooldown}s` :
               "Did not receive it? Resend"}
            </button>
          </div>
          <Link href={authSwitchHref('login', { redirectTo, employer: role === 'employer' })} style={{ ...linkStyle, fontSize: '14px', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '8px', color: accent }}>
            Go to login <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </>
    );
  }

  // ─── MAIN FORM ───
  return (
    <>
      {/* Heading */}
      <h1 style={{
        fontSize: '28px', fontWeight: 800, color: '#1A2E35',
        fontFamily: 'var(--font-lora), Georgia, serif',
        lineHeight: 1.25, letterSpacing: '-0.5px',
        margin: role !== 'employer' && applyingToJob ? '0 0 4px' : '0 0 14px',
        textAlign: 'center',
      }}>
        Create your account
      </h1>
      {/* Only the apply return gets a line under the heading; the generic
          role taglines were removed (owner call, 2026-10-12). */}
      {role !== 'employer' && applyingToJob && (
        <p style={{ fontSize: '14px', color: '#6B7F8A', marginBottom: '14px', textAlign: 'center' }}>
          Applying takes a free account. We will bring you back to the job when you are done.
        </p>
      )}

      {/* ═══ ROLE TOGGLE ═══ */}
      <div style={{
        display: 'flex',
        background: '#F1F5F9',
        borderRadius: '14px',
        padding: '4px',
        marginBottom: '14px',
        border: '1px solid #E2E8F0',
      }}>
        <button type="button" onClick={() => switchRole('seeker')}
          style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: '8px', padding: '11px 16px', fontSize: '14px',
            fontWeight: role === 'seeker' ? 700 : 500,
            borderRadius: '11px', border: 'none', cursor: 'pointer',
            transition: 'all 0.2s ease',
            background: role === 'seeker' ? '#FFFFFF' : 'transparent',
            color: role === 'seeker' ? '#BE185D' : '#94A3B0',
            boxShadow: role === 'seeker' ? '0 2px 8px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)' : 'none',
          }}
        >
          <User className="w-4 h-4" />
          Job Seeker
        </button>
        <button type="button" onClick={() => switchRole('employer')}
          style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: '8px', padding: '11px 16px', fontSize: '14px',
            fontWeight: role === 'employer' ? 700 : 500,
            borderRadius: '11px', border: 'none', cursor: 'pointer',
            transition: 'all 0.2s ease',
            background: role === 'employer' ? '#FFFFFF' : 'transparent',
            color: role === 'employer' ? '#B45309' : '#94A3B0',
            boxShadow: role === 'employer' ? '0 2px 8px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)' : 'none',
          }}
        >
          <Building2 className="w-4 h-4" />
          Employer
        </button>
      </div>

      {/* ═══ FORM CARD ═══ */}
      <div style={{
        background: '#FFFFFF',
        borderRadius: '20px',
        border: '1px solid #E2E8F0',
        boxShadow: '0 4px 24px rgba(0,0,0,0.04)',
        padding: '24px',
      }}>
        {/* Google — seeker only */}
        {role === 'seeker' && (
          <>
            {/* GoogleSignInButton owns its own click handler and exposes no
                callback, so the OAuth cohort is tracked from this wrapper
                instead. Capture phase, so the event is queued before the
                handshake starts and the tab leaves for Google.

                Two known limits, documented rather than hidden: this counts
                the start of the handshake, so a visitor who cancels at
                Google's account chooser is still counted, and an EXISTING
                account arriving through the signup page is counted as a
                sign_up. Only /auth/callback knows which it was (it creates
                the profile row), so the authoritative event belongs there,
                server side. Until that lands, an optimistic google cohort
                beats the current state, which is no google cohort at all.
                The role is always job_seeker here: the button renders for
                seekers only, employers have no OAuth path. */}
            <div onClickCapture={() => trackSignUp('google', 'job_seeker')}>
              <GoogleSignInButton mode="signup" redirectTo={redirectTo} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '16px 0' }}>
              <div style={{ flex: 1, height: '1px', background: '#E2E8F0' }} />
              <span style={{ fontSize: '11px', fontWeight: 600, color: '#94A3B0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>or</span>
              <div style={{ flex: 1, height: '1px', background: '#E2E8F0' }} />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {error && (
            <div role="alert" style={errorBannerStyle}>
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
              <p style={{ fontSize: '13px', color: '#DC2626', margin: 0 }}>{error}</p>
            </div>
          )}

          {/* Name — stack on mobile so each input has a usable width;
              two columns from sm: (640px) up where the form has room. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="signup-firstName" style={labelStyle}>First name</label>
              <input id="signup-firstName" type="text" value={firstName}
                onChange={(e) => setFirstName(e.target.value)} required autoComplete="given-name"
                style={inputStyle} placeholder="Jane" />
            </div>
            <div>
              <label htmlFor="signup-lastName" style={labelStyle}>Last name</label>
              <input id="signup-lastName" type="text" value={lastName}
                onChange={(e) => setLastName(e.target.value)} required autoComplete="family-name"
                style={inputStyle} placeholder="Doe" />
            </div>
          </div>

          {/* Company — employer only */}
          {role === 'employer' && (
            <div>
              <label htmlFor="signup-company" style={labelStyle}>Company name</label>
              <div style={{ position: 'relative' }}>
                <Building2 className="w-4 h-4" style={{
                  position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)',
                  color: '#94A3B0', pointerEvents: 'none',
                }} />
                <input id="signup-company" type="text" value={company}
                  onChange={(e) => setCompany(e.target.value)} required
                  style={inputWithLeftIcon} placeholder="Your company" />
              </div>
            </div>
          )}

          {/* Email */}
          <div>
            <label htmlFor="signup-email" style={labelStyle}>
              {role === 'employer' ? 'Work email' : 'Email address'}
            </label>
            {role === 'employer' ? (
              <div style={{ position: 'relative' }}>
                <Mail className="w-4 h-4" style={{
                  position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)',
                  color: '#94A3B0', pointerEvents: 'none',
                }} />
                <input id="signup-email" type="email" value={email}
                  onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
                  style={inputWithLeftIcon} placeholder="hiring@company.com" />
              </div>
            ) : (
              <input id="signup-email" type="email" value={email}
                onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
                style={inputStyle} placeholder="you@example.com" />
            )}
            {/* Kept through the 2026-10-12 cleanup: a requirement the form
                enforces on submit, which the label alone does not state. */}
            {role === 'employer' && (
              <p style={helperStyle}>Gmail, Yahoo and other free email addresses are not accepted.</p>
            )}
          </div>

          {/* Password */}
          <div>
            <label htmlFor="signup-password" style={labelStyle}>Password</label>
            <div style={{ position: 'relative' }}>
              <input id="signup-password" type={showPassword ? 'text' : 'password'} value={password}
                onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password"
                style={inputWithRightIcon} placeholder="Minimum 8 characters" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={eyeBtnStyle}
                aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div>
            <label htmlFor="signup-confirmPassword" style={labelStyle}>Confirm password</label>
            <div style={{ position: 'relative' }}>
              <input id="signup-confirmPassword" type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)} required autoComplete="new-password"
                style={inputWithRightIcon} placeholder="Re-enter your password" />
              <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={eyeBtnStyle}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}>
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Opt-in — different per role */}
          {role === 'seeker' ? (
            <div style={optInCardStyle}>
              <label className="signup-highlights" style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                <input type="checkbox" checked={wantJobHighlights} onChange={(e) => setWantJobHighlights(e.target.checked)}
                  style={{ accentColor: '#BE185D', width: '15px', height: '15px', flexShrink: 0 }} />
                <Bell className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#BE185D' }} />
                <span style={{ fontWeight: 600, fontSize: '13px', color: '#1A2E35' }}>Email me job highlights</span>
                {wantJobHighlights && (
                  <span style={{ marginLeft: 'auto', display: 'flex', gap: '10px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                      <input type="radio" name="freq" value="daily" checked={highlightsFrequency === 'daily'}
                        onChange={() => setHighlightsFrequency('daily')} style={{ accentColor: '#BE185D' }} />
                      <span style={{ fontSize: '12px', color: '#4B5E68' }}>Daily</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                      <input type="radio" name="freq" value="weekly" checked={highlightsFrequency === 'weekly'}
                        onChange={() => setHighlightsFrequency('weekly')} style={{ accentColor: '#BE185D' }} />
                      <span style={{ fontSize: '12px', color: '#4B5E68' }}>Weekly</span>
                    </label>
                  </span>
                )}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #D1E7DD' }}>
                <input type="checkbox" checked={newsletterOptIn} onChange={(e) => setNewsletterOptIn(e.target.checked)}
                  style={{ accentColor: '#BE185D', width: '15px', height: '15px', flexShrink: 0 }} />
                <span style={{ fontSize: '13px', color: '#4B5E68' }}>
                  Send me career tips, salary insights, and market updates.
                </span>
              </label>
            </div>
          ) : (
            <div style={{ ...optInCardStyle, background: '#FFFBEB', borderColor: '#FCD34D' }}>
              <label style={{ display: 'flex', alignItems: 'start', gap: '10px', cursor: 'pointer' }}>
                <input type="checkbox" checked={newsletterOptIn} onChange={(e) => setNewsletterOptIn(e.target.checked)}
                  style={{ accentColor: '#B45309', width: '15px', height: '15px', marginTop: '2px', flexShrink: 0 }} />
                <span style={{ fontSize: '13px', color: '#4B5E68' }}>
                  Send me hiring tips, salary benchmarks, and {brand.niche.short} market insights.
                </span>
              </label>
            </div>
          )}

          {/* Submit */}
          <button type="submit" disabled={loading} style={ctaStyle(role, loading)}>
            {loading ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Creating account...</>
            ) : (
              <>{role === 'employer' ? 'Create employer account' : 'Create account'} <ArrowRight className="w-4 h-4" /></>
            )}
          </button>
        </form>

        {/* Login link */}
        <p style={{ textAlign: 'center', fontSize: '13px', color: '#6B7F8A', marginTop: '14px', marginBottom: 0 }}>
          Already have an account?{' '}
          <Link href={authSwitchHref('login', { redirectTo, employer: role === 'employer' })}
            style={{ fontWeight: 700, color: accent, textDecoration: 'none' }}>
            Sign in
          </Link>
        </p>
      </div>
    </>
  );
}
