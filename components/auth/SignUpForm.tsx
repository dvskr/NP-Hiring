"use client"
import { heardAboutField } from '@/components/auth/heard-about-field';
import { readFirstTouch } from '@/lib/attribution/first-touch';

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { safeInternalPath } from '@/lib/auth/safe-redirect'
import { SIGNUP_RETURN_METADATA_KEY, authSwitchHref, isApplyReturnPath } from '@/lib/apply-intent'
import { Loader2, AlertCircle, CheckCircle, Eye, EyeOff, Bell, ArrowRight, Building2, Mail, Check } from 'lucide-react'
import { trackSignUp } from '@/lib/analytics'
import GoogleSignInButton from './GoogleSignInButton'
import AuthLayout, { SIGN_UP_HEADING } from './AuthLayout'
import { RoleSwitch, OrDivider } from './AuthControls'
import {
  inputStyle, inputWithRightIcon, inputWithLeftIcon, labelStyle, helperStyle,
  leftIconStyle, eyeBtnStyle, errorBannerStyle, errorTextStyle, optInCardStyle,
  ctaButtonStyle, secondaryButtonStyle, resentStyle,
} from './authTokens'
import { brand } from '@/config/brand'

type Role = 'seeker' | 'employer';

const FREE_EMAIL_DOMAINS = [
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com',
  'aol.com', 'icloud.com', 'mail.com', 'protonmail.com',
  'ymail.com', 'live.com', 'msn.com', 'googlemail.com'
];

export default function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Starts from ?role=employer (the employer sign in and sign up routes
  // redirect here with it), so the first paint is already the employer form.
  const [role, setRole] = useState<Role>(() => (searchParams.get('role') === 'employer' ? 'employer' : 'seeker'));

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
  const [heardAbout, setHeardAbout] = useState('');
  const [heardAboutDetail, setHeardAboutDetail] = useState('');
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
      // trip: /auth/confirm reads ?next= (validated via safeInternalPath)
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
            // profile POST below can't run, so ensureProfileFromAuth reads
            // these back server-side after confirmation and creates the
            // JobAlert / EmailLead / EmployerLead / Beehiiv sync.
            want_job_highlights: role === 'seeker' ? wantJobHighlights : false,
            highlights_frequency: role === 'seeker' ? highlightsFrequency : null,
            newsletter_opt_in: newsletterOptIn,
            heard_about: role === 'seeker' && heardAbout ? heardAbout : null,
            heard_about_detail: role === 'seeker' && heardAbout === 'other' && heardAboutDetail.trim() ? heardAboutDetail.trim().slice(0, 120) : null,
            first_touch: readFirstTouch(),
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
        // The profile POST requires an authenticated session cookie: in the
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
          // onboarding interstitial: send the user straight back to the job.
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

  // The frame (components/auth/AuthLayout.tsx). Only the apply return gets
  // its own line under the heading (owner call, 2026-10-12); the design adds
  // one plain line for each role otherwise: its own words for a job seeker,
  // the employer sign up's earlier words for an employer.
  const applyLine = role !== 'employer' && applyingToJob;
  const frame = {
    heading: SIGN_UP_HEADING,
    line: applyLine
      ? 'Applying takes a free account. We will bring you back to the job when you are done.'
      : role === 'employer'
        ? `Start posting jobs and hiring ${brand.niche.descriptor}s`
        : `Save jobs, set up alerts, and apply to ${brand.niche.descriptor} roles`,
    lineOnPhone: applyLine,
    picture: 'sign-up' as const,
    switchTo: {
      question: 'Already have an account?',
      label: 'Sign in',
      href: authSwitchHref('login', { redirectTo, employer: role === 'employer' }),
    },
    wide: true,
  };

  // ─── SUCCESS STATE ───
  if (success) {
    return (
      <AuthLayout {...frame}>
        <div className="nb-done">
          <div className="nb-done__tile" aria-hidden="true">
            <CheckCircle size={28} strokeWidth={2.2} />
          </div>
          <h2 className="nb-done__title">Check your email</h2>
          <p className="nb-done__text">
            We have sent a confirmation link to <strong>{email}</strong>.
          </p>
          {applyingToJob && (
            <p className="nb-done__text">
              Open the link in that email and we will take you back to the job you were applying for.
            </p>
          )}
          <p className="nb-done__text">
            Check your spam or junk folder if you do not see it within a few minutes.
          </p>
          <div>
            {resendStatus === 'sent' && <p style={{ ...resentStyle, justifyContent: 'center' }}><Check size={16} strokeWidth={2.6} aria-hidden="true" /> Confirmation email resent.</p>}
            {resendStatus === 'error' && <p style={errorTextStyle}>Unable to resend. Please try again.</p>}
            <button type="button" onClick={handleResendConfirmation}
              disabled={resendCooldown > 0 || resendStatus === 'sending'}
              className="nb-text-btn">
              {resendStatus === 'sending' ? 'Sending...' :
               resendCooldown > 0 ? `Resend in ${resendCooldown}s` :
               "Did not receive it? Resend"}
            </button>
          </div>
          <Link href={authSwitchHref('login', { redirectTo, employer: role === 'employer' })} className="nb-btn nb-btn--quiet" style={secondaryButtonStyle}>
            Go to login <ArrowRight size={17} strokeWidth={2.6} aria-hidden="true" />
          </Link>
        </div>
      </AuthLayout>
    );
  }

  // ─── MAIN FORM ───
  return (
    <AuthLayout {...frame}>
      <RoleSwitch role={role} onChange={switchRole} />

      <form onSubmit={handleSubmit} className="nb-form">
        {error && (
          <div role="alert" style={errorBannerStyle}>
            <AlertCircle size={20} aria-hidden="true" style={{ color: '#9F1239', flexShrink: 0, marginTop: '1px' }} />
            <p style={errorTextStyle}>{error}</p>
          </div>
        )}

        {/* Name: two to a row from 640 pixels;
            stacked on a phone so each input has a usable width. */}
        <div className="nb-pair">
          <div>
            <label htmlFor="signup-firstName" style={labelStyle}>First name</label>
            <input id="signup-firstName" type="text" value={firstName}
              onChange={(e) => setFirstName(e.target.value)} required autoComplete="given-name"
              className="nb-input" style={inputStyle} placeholder="Jane" />
          </div>
          <div>
            <label htmlFor="signup-lastName" style={labelStyle}>Last name</label>
            <input id="signup-lastName" type="text" value={lastName}
              onChange={(e) => setLastName(e.target.value)} required autoComplete="family-name"
              className="nb-input" style={inputStyle} placeholder="Doe" />
          </div>
        </div>

        {/* Company: employer only */}
        {role === 'employer' && (
          <div>
            <label htmlFor="signup-company" style={labelStyle}>Company name</label>
            <div style={{ position: 'relative' }}>
              <Building2 size={17} aria-hidden="true" style={leftIconStyle} />
              <input id="signup-company" type="text" value={company}
                onChange={(e) => setCompany(e.target.value)} required
                className="nb-input" style={inputWithLeftIcon} placeholder="Your company" />
            </div>
          </div>
        )}

        {/* Email across the row, the two passwords under it (stacked where
            the card is narrow, so neither cuts off its words). */}
        <div className="nb-pair nb-pair--tight nb-pair--stack-narrow">
          <div className="nb-pair__full">
            <label htmlFor="signup-email" style={labelStyle}>
              {role === 'employer' ? 'Work email' : 'Email address'}
            </label>
            {role === 'employer' ? (
              <div style={{ position: 'relative' }}>
                <Mail size={17} aria-hidden="true" style={leftIconStyle} />
                <input id="signup-email" type="email" value={email}
                  onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
                  className="nb-input" style={inputWithLeftIcon} placeholder="hiring@company.com" />
              </div>
            ) : (
              <input id="signup-email" type="email" value={email}
                onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
                className="nb-input" style={inputStyle} placeholder="you@example.com" />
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
                className="nb-input" style={inputWithRightIcon} placeholder="Minimum 8 characters" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={eyeBtnStyle} className="nb-eye"
                aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div>
            <label htmlFor="signup-confirmPassword" style={labelStyle}>Confirm password</label>
            <div style={{ position: 'relative' }}>
              <input id="signup-confirmPassword" type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)} required autoComplete="new-password"
                className="nb-input" style={inputWithRightIcon} placeholder="Re-enter your password" />
              <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={eyeBtnStyle} className="nb-eye"
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}>
                {showConfirmPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </div>

        {/* Opt-in: different per role */}
        {role === 'seeker' ? (
          <div style={optInCardStyle}>
            <div className="nb-optin__row">
              <label htmlFor="signup-highlights" className="nb-check">
                <input id="signup-highlights" type="checkbox" checked={wantJobHighlights}
                  onChange={(e) => setWantJobHighlights(e.target.checked)} />
                <Bell size={16} strokeWidth={2.3} aria-hidden="true" />
                Email me job highlights
              </label>
              {wantJobHighlights && (
                <div className="nb-freq" role="radiogroup" aria-label="How often">
                  <label htmlFor="signup-freq-daily" className="nb-radio">
                    <input id="signup-freq-daily" type="radio" name="freq" value="daily" checked={highlightsFrequency === 'daily'}
                      onChange={() => setHighlightsFrequency('daily')} />
                    Daily
                  </label>
                  <label htmlFor="signup-freq-weekly" className="nb-radio">
                    <input id="signup-freq-weekly" type="radio" name="freq" value="weekly" checked={highlightsFrequency === 'weekly'}
                      onChange={() => setHighlightsFrequency('weekly')} />
                    Weekly
                  </label>
                </div>
              )}
            </div>
            <div className="nb-optin__row">
              <label htmlFor="signup-newsletter" className="nb-check nb-check--note">
                <input id="signup-newsletter" type="checkbox" checked={newsletterOptIn}
                  onChange={(e) => setNewsletterOptIn(e.target.checked)} />
                Send me career tips, salary insights, and market updates.
              </label>
            </div>
          </div>
        ) : (
          <div style={optInCardStyle}>
            <div className="nb-optin__row">
              <label htmlFor="signup-newsletter" className="nb-check nb-check--note">
                <input id="signup-newsletter" type="checkbox" checked={newsletterOptIn}
                  onChange={(e) => setNewsletterOptIn(e.target.checked)} />
                Send me hiring tips, salary benchmarks, and {brand.niche.short} market insights.
              </label>
            </div>
          </div>
        )}

        {/* Submit */}
        {role === 'seeker' && heardAboutField({ value: heardAbout, detail: heardAboutDetail, onValue: setHeardAbout, onDetail: setHeardAboutDetail })}
          <button type="submit" disabled={loading} className="nb-btn nb-btn--berry" style={ctaButtonStyle(loading)}>
          {loading ? (
            <><Loader2 size={20} className="nb-spin" aria-hidden="true" /> Creating account...</>
          ) : (
            <>{role === 'employer' ? 'Create employer account' : 'Create account'} <ArrowRight size={19} strokeWidth={2.6} aria-hidden="true" /></>
          )}
        </button>
      </form>

      {/* Google sign-up: job seekers and employers, under the form as the
          design draws it. The return target goes in as it came (F26); the
          button falls back to the role's dashboard by itself.

          GoogleSignInButton owns its own click handler and exposes no
          callback, so the OAuth cohort is tracked from this wrapper
          instead, under the role the switch shows. Capture phase, so the
          event is queued before the handshake starts and the tab leaves
          for Google.

          Two known limits, documented rather than hidden: this counts the
          start of the handshake, so a visitor who cancels at Google's
          account chooser is still counted, and an EXISTING account
          arriving through the sign up page is counted as a sign_up. Only
          /auth/callback knows which it was (it creates the profile row),
          so the authoritative event belongs there, server side. */}
      <OrDivider />
      <div onClickCapture={() => trackSignUp('google', role === 'employer' ? 'employer' : 'job_seeker')}>
        <GoogleSignInButton
          mode="signup"
          redirectTo={redirectTo}
          role={role}
        />
      </div>
    </AuthLayout>
  );
}
