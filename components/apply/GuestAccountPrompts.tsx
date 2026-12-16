/**
 * Prompts rendered in Guest Easy Apply when the email belongs to an existing account
 * or when a visitor prefers to sign in first.
 */
import type { ReactNode } from 'react';
import Link from 'next/link';
import { brand } from '@/config/brand';
import { forgotPasswordWithReturn } from '@/lib/auth/password-reset-paths';

export function renderAccountExistsNotice(onSignIn?: () => void): ReactNode {
  const returnPath = typeof window !== 'undefined' ? `${window.location.pathname}?apply=1` : '/jobs';
  return (
    <div
      role="alert"
      className="p-3 rounded-xl text-sm"
      style={{
        backgroundColor: 'rgba(13,148,136,0.06)',
        border: '1px solid rgba(13,148,136,0.2)',
        color: 'var(--text-primary)',
      }}
    >
      <p>This email already has a {brand.name} account. Sign in to apply with your saved profile.</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {onSignIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
            style={{ background: 'var(--color-action, #0E7A58)' }}
          >
            Sign in to apply
          </button>
        )}
        <Link
          href={forgotPasswordWithReturn(returnPath)}
          className="text-sm font-semibold underline"
          style={{ color: 'var(--color-primary-text, var(--text-primary))' }}
        >
          Set a password
        </Link>
      </div>
    </div>
  );
}

export function renderGuestSignInLine(onSignIn?: () => void): ReactNode {
  if (!onSignIn) return null;
  return (
    <p className="text-center text-xs" style={{ color: 'var(--text-tertiary)' }}>
      Already have an account?{' '}
      <button
        type="button"
        onClick={onSignIn}
        className="font-semibold underline"
        style={{ color: 'var(--color-primary-text, var(--text-primary))' }}
      >
        Sign in
      </button>
    </p>
  );
}
