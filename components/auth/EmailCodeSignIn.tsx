'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { AlertCircle, ArrowLeft, ArrowRight, Loader2, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { CODE_INCOMPLETE, CODE_NOT_CHECKED, codeDigits, isCodeShaped } from '@/lib/auth/email-code';
import { checkEmailCode, requestSignInCode, type CodeRequestOutcome } from './email-code-flow';
import { inputStyle, labelStyle, errorBannerStyle } from './authTokens';

type BrowserClient = ReturnType<typeof createClient>;

const NOT_SENT: Record<Exclude<CodeRequestOutcome, 'sent'>, string> = {
  limited: 'Too many codes asked for. Try again later, or sign in with your password.',
  error: 'We could not send a code. Try again in a moment.',
};

export interface EmailCodeSignInProps {
  readonly role: 'seeker' | 'employer';
  readonly initialEmail: string;
  readonly ctaStyle: React.CSSProperties;
  readonly onSignedIn: (supabase: BrowserClient, user: User) => Promise<string | null>;
  readonly onUsePassword: (email: string) => void;
}

export default function EmailCodeSignIn({
  role,
  initialEmail,
  ctaStyle,
  onSignedIn,
  onUsePassword,
}: EmailCodeSignInProps) {
  const [step, setStep] = useState<'address' | 'code'>('address');
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const addressRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const errorId = useId();

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  useEffect(() => {
    (step === 'code' ? codeRef : addressRef).current?.focus();
  }, [step]);

  const startCooldown = () => {
    setCooldown(60);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const askForCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy.current) return;
    setError(null);
    if (cooldown > 0) {
      setStep('code');
      return;
    }
    busy.current = true;
    setSending(true);
    try {
      const outcome = await requestSignInCode(email);
      if (outcome === 'sent') {
        setCode('');
        setResent(false);
        startCooldown();
        setStep('code');
      } else {
        setError(NOT_SENT[outcome]);
      }
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  const sendNewCode = async () => {
    if (busy.current || cooldown > 0) return;
    setError(null);
    busy.current = true;
    setSending(true);
    try {
      const outcome = await requestSignInCode(email);
      if (outcome === 'sent') {
        setCode('');
        setResent(true);
        startCooldown();
      } else {
        setError(NOT_SENT[outcome]);
      }
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  const signInWithCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy.current) return;
    setError(null);
    if (!isCodeShaped(code)) {
      setError(CODE_INCOMPLETE);
      return;
    }
    busy.current = true;
    setChecking(true);
    let done = false;
    try {
      const supabase = createClient();
      const checked = await checkEmailCode(supabase.auth, email, code);
      if (checked.kind === 'refused') {
        setError(checked.message);
        return;
      }
      const closed = await onSignedIn(supabase, checked.user);
      if (closed) setError(closed);
      else done = true;
    } catch {
      setError(CODE_NOT_CHECKED);
    } finally {
      if (!done) {
        busy.current = false;
        setChecking(false);
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {step === 'address' ? (
        <form onSubmit={askForCode} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && (
            <div role="alert" style={errorBannerStyle}>
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <p id={errorId} style={{ fontSize: 14, margin: 0 }}>{error}</p>
            </div>
          )}
          <div>
            <label htmlFor="login-code-email" style={labelStyle}>
              {role === 'employer' ? 'Work Email' : 'Email address'}
            </label>
            <input
              ref={addressRef}
              id="login-code-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              style={inputStyle}
              placeholder={role === 'employer' ? 'hiring@company.com' : 'you@example.com'}
            />
            <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--text-tertiary)' }}>
              We will email you a one-time numeric code to type here. No link to open.
            </p>
          </div>
          <button type="submit" disabled={sending} style={ctaStyle}>
            {sending ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> Sending...
              </>
            ) : (
              <>
                Email me a code <ArrowRight size={17} aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={signInWithCode} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 12,
              background: '#ECFDF5',
              border: '1px solid #A7F3D0',
              color: '#065F46',
              fontSize: 13.5,
            }}
          >
            <Mail size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <span>
              {resent
                ? `We sent a new code to ${email}. Use the newest code.`
                : `If an account exists for ${email}, we sent a sign-in code.`}
            </span>
          </div>
          {error && (
            <div role="alert" style={errorBannerStyle}>
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <p id={errorId} style={{ fontSize: 14, margin: 0 }}>{error}</p>
            </div>
          )}
          <div>
            <label htmlFor="login-otp-code" style={labelStyle}>Sign-in code</label>
            <input
              ref={codeRef}
              id="login-otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(codeDigits(e.target.value))}
              placeholder="123456"
              style={{
                ...inputStyle,
                letterSpacing: '0.25em',
                textAlign: 'center',
                fontWeight: 700,
                fontSize: 18,
              }}
            />
          </div>
          <button type="submit" disabled={checking} style={ctaStyle}>
            {checking ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> Checking code...
              </>
            ) : (
              <>
                Sign in with code <ArrowRight size={17} aria-hidden="true" />
              </>
            )}
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
            <button
              type="button"
              onClick={sendNewCode}
              disabled={sending || cooldown > 0}
              style={{ background: 'none', border: 0, padding: 0, cursor: cooldown > 0 ? 'default' : 'pointer', textDecoration: 'underline', color: 'var(--text-secondary)' }}
            >
              {cooldown > 0 ? `Send new code (${cooldown}s)` : 'Send a new code'}
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setCode('');
                setStep('address');
              }}
              style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', textDecoration: 'underline', color: 'var(--text-secondary)' }}
            >
              Change email
            </button>
          </div>
        </form>
      )}

      <button
        type="button"
        onClick={() => onUsePassword(email)}
        style={{
          background: 'none',
          border: 0,
          padding: 0,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          fontSize: 13.5,
          fontWeight: 600,
          color: 'var(--text-secondary)',
        }}
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>Sign in with password instead</span>
      </button>
    </div>
  );
}
