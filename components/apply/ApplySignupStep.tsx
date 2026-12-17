'use client';

import { useId, useRef, type RefObject } from 'react';
import Link from 'next/link';
import Dialog from '@/components/ui/Dialog';
import { googleBtnStyle } from '@/components/auth/authTokens';
import { emailSignUpHref, signInHref } from '@/components/apply/signup-step-paths';

export type GoogleStart = 'idle' | 'starting' | 'failed';

export interface ApplySignupStepProps {
  titleId: string;
  titleRef: RefObject<HTMLHeadingElement | null>;
  state?: string | null;
  returnPath: string;
  google: GoogleStart;
  onGoogle: () => void;
  onEmail: () => void;
  onSignIn: () => void;
  onDecline: () => void;
  onClose: () => void;
}

function googleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

const SECONDARY_STYLE = {
  minHeight: '48px',
  borderRadius: '14px',
  backgroundColor: 'transparent',
  color: '#3A1626',
  border: '1px solid #F7C6DB',
} as const;

export default function ApplySignupStep(props: ApplySignupStepProps) {
  const { titleId, titleRef, state = null, returnPath, google, onGoogle, onEmail, onSignIn, onDecline, onClose } = props;
  const starting = google === 'starting';

  return (
    <div
      className="w-full max-w-md rounded-2xl p-5 sm:p-6"
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #F7C6DB',
        boxShadow: '0 22px 48px -18px rgba(15, 23, 42, 0.28)',
      }}
    >
      <div className="flex items-start justify-between gap-3 mb-1">
        <h3
          id={titleId}
          ref={titleRef}
          tabIndex={-1}
          className="font-bold pt-2 focus:outline-none"
          style={{ color: '#3A1626', fontFamily: 'var(--font-lora), Georgia, serif', fontSize: '20px', lineHeight: 1.25 }}
        >
          Before you go: create your free profile
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="focus-ring text-xl leading-none rounded-lg flex-shrink-0"
          style={{ color: '#6B4254', minWidth: '44px', minHeight: '44px' }}
        >
          &times;
        </button>
      </div>
      <p className="mb-4" style={{ color: '#6B4254', fontSize: '15px', lineHeight: 1.5 }}>
        Employers hiring nurse practitioners search profiles and reach out directly.
      </p>

      <button
        type="button"
        onClick={() => { titleRef.current?.focus(); onGoogle(); }}
        disabled={starting}
        aria-busy={starting}
        className="focus-ring touch-manipulation"
        style={{ ...googleBtnStyle, opacity: starting ? 0.6 : 1, cursor: starting ? 'wait' : 'pointer' }}
      >
        {starting ? 'Connecting...' : <>{googleMark()}<span>Continue with Google</span></>}
      </button>
      {google === 'failed' && (
        <p role="alert" className="mt-2" style={{ fontSize: '13px', lineHeight: 1.45, color: '#B91C1C' }}>
          Google sign-in did not start. Try again, or sign up with email.
        </p>
      )}
      <Link
        href={emailSignUpHref(returnPath)}
        onClick={onEmail}
        className="focus-ring w-full mt-2 flex items-center justify-center px-4 py-2.5 font-semibold text-sm touch-manipulation"
        style={SECONDARY_STYLE}
      >
        Sign up with email
      </Link>
      <button
        type="button"
        onClick={onDecline}
        className="focus-ring w-full mt-1 px-4 text-sm font-medium underline touch-manipulation"
        style={{ minHeight: '44px', color: '#6B4254' }}
      >
        No thanks, continue to the employer
      </button>

      <p className="text-center mt-2" style={{ color: '#6B4254', fontSize: '13px', lineHeight: 1.5 }}>
        {`Your free profile comes with job alert emails for ${state ? `${state} ` : ''}NP jobs like this one. You can unsubscribe anytime.`}
      </p>
      <p className="text-xs text-center mt-1.5" style={{ color: '#6B4254' }}>
        By continuing, you agree to our{' '}
        <Link href="/terms" className="underline">Terms</Link>
        {' '}and{' '}
        <Link href="/privacy" className="underline">Privacy Policy</Link>
      </p>
      <p
        className="text-center"
        style={{
          color: '#6B4254',
          fontSize: '14px',
          marginTop: '14px',
          paddingTop: '14px',
          borderTop: '1px solid #F7C6DB',
        }}
      >
        Already have a profile?{' '}
        <Link href={signInHref(returnPath)} onClick={onSignIn} className="font-semibold underline" style={{ color: '#8C1047' }}>
          Sign in
        </Link>
      </p>
    </div>
  );
}

export function ApplySignupStepDialog(props: Omit<ApplySignupStepProps, 'titleId' | 'titleRef'>) {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <Dialog onClose={props.onClose} labelledBy={titleId} initialFocusRef={titleRef}>
      <ApplySignupStep {...props} titleId={titleId} titleRef={titleRef} />
    </Dialog>
  );
}
