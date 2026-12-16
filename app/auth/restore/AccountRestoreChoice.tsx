'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2, RotateCcw } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { brand } from '@/config/brand';

interface AccountRestoreChoiceProps {
  purgeDateLabel: string | null;
  destination: string;
}

export default function AccountRestoreChoice({ purgeDateLabel, destination }: AccountRestoreChoiceProps) {
  const [phase, setPhase] = useState<'choosing' | 'restoring' | 'signing_out' | 'kept' | 'lapsed'>('choosing');
  const [error, setError] = useState<string | null>(null);

  const signOutHere = async () => {
    await createClient().auth.signOut();
  };

  const restore = async () => {
    setPhase('restoring');
    setError(null);
    try {
      const res = await fetch('/api/auth/restore-account', { method: 'POST' });
      if (res.ok) {
        window.location.assign(destination);
        return;
      }
      if (res.status === 410) {
        await signOutHere().catch(() => undefined);
        setPhase('lapsed');
        return;
      }
      if (res.status === 429) {
        setError('Too many attempts. Please wait a few minutes and try again.');
      } else {
        setError('We could not restore your account. Please try again.');
      }
    } catch {
      setError('We could not restore your account. Please try again.');
    }
    setPhase('choosing');
  };

  const keepDeletion = async () => {
    setPhase('signing_out');
    setError(null);
    try {
      await signOutHere();
      setPhase('kept');
    } catch {
      setError('We could not sign you out. Please try again.');
      setPhase('choosing');
    }
  };

  return (
    <main style={{ minHeight: '72vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 20px' }}>
      <div
        style={{
          width: '100%',
          maxWidth: 480,
          background: 'var(--bg-secondary, #FFFFFF)',
          border: '1px solid var(--border-color, rgba(0,0,0,0.1))',
          borderRadius: 24,
          padding: '36px 30px',
          textAlign: 'center',
          boxShadow: '0 14px 36px -18px rgba(0,0,0,0.12)',
        }}
      >
        {phase === 'kept' ? (
          <>
            <CheckCircle2 size={36} style={{ margin: '0 auto 14px', color: '#0E7A58' }} aria-hidden="true" />
            <h1 style={{ margin: '0 0 10px', fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>
              You are signed out
            </h1>
            <p style={{ margin: '0 0 24px', fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {purgeDateLabel
                ? `Your ${brand.name} account stays scheduled for deletion on ${purgeDateLabel}.`
                : `Your ${brand.name} account stays scheduled for deletion.`}{' '}
              Sign in again before then if you change your mind.
            </p>
            <Link
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '12px 22px',
                borderRadius: 12,
                background: 'var(--bg-tertiary, #F3F4F6)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Go to home page
            </Link>
          </>
        ) : phase === 'lapsed' ? (
          <>
            <AlertCircle size={36} style={{ margin: '0 auto 14px', color: '#DC2626' }} aria-hidden="true" />
            <h1 style={{ margin: '0 0 10px', fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>
              Restore window closed
            </h1>
            <p style={{ margin: '0 0 24px', fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              This account can no longer be restored and is being permanently removed. You have been signed out.
            </p>
            <Link
              href="/signup"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '12px 22px',
                borderRadius: 12,
                background: 'var(--color-action, #0E7A58)',
                color: '#FFFFFF',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Create a new account
            </Link>
          </>
        ) : (
          <>
            <RotateCcw size={34} style={{ margin: '0 auto 14px', color: 'var(--color-action, #0E7A58)' }} aria-hidden="true" />
            <h1 style={{ margin: '0 0 10px', fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>
              Restore your account?
            </h1>
            <p style={{ margin: '0 0 22px', fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {purgeDateLabel
                ? `This ${brand.name} account is scheduled for deletion on ${purgeDateLabel}.`
                : `This ${brand.name} account is scheduled for deletion.`}{' '}
              Choose whether to restore your profile and resume access, or keep the deletion scheduled.
            </p>

            {error && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '10px 12px',
                  marginBottom: 16,
                  borderRadius: 12,
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#991B1B',
                  fontSize: 13.5,
                  textAlign: 'left',
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                onClick={restore}
                disabled={phase !== 'choosing'}
                style={{
                  width: '100%',
                  padding: '13px 20px',
                  borderRadius: 14,
                  border: 0,
                  background: 'var(--color-action, #0E7A58)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: 15,
                  cursor: phase !== 'choosing' ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                {phase === 'restoring' && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                <span>Restore my account</span>
              </button>

              <button
                type="button"
                onClick={keepDeletion}
                disabled={phase !== 'choosing'}
                style={{
                  width: '100%',
                  padding: '12px 20px',
                  borderRadius: 14,
                  border: '1px solid var(--border-color, rgba(0,0,0,0.14))',
                  background: 'transparent',
                  color: 'var(--text-primary)',
                  fontWeight: 600,
                  fontSize: 14.5,
                  cursor: phase !== 'choosing' ? 'not-allowed' : 'pointer',
                }}
              >
                {phase === 'signing_out' ? 'Signing out...' : 'Keep deletion scheduled and sign out'}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
