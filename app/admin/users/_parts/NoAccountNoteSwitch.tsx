'use client';

import { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin/admin-fetch';

const ENDPOINT = '/api/admin/no-account-note';

export function NoAccountNoteSwitch() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void adminFetch<{ on: boolean }>(ENDPOINT).then((result) => {
      if (cancelled) return;
      if (result.ok) setOn(result.data.on === true);
      else setError(result.error);
    });
    return () => { cancelled = true; };
  }, []);

  const toggle = async () => {
    if (on === null || busy) return;
    setBusy(true);
    setError(null);
    const result = await adminFetch<{ on: boolean }>(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ on: !on }),
    });
    if (result.ok) setOn(result.data.on === true);
    else setError(result.error);
    setBusy(false);
  };

  return (
    <section
      aria-labelledby="no-account-note-title"
      style={{
        backgroundColor: '#FAFBF9',
        border: '1px solid #E2E8F0',
        borderRadius: 16,
        marginBottom: 20,
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        flexWrap: 'wrap',
      }}
    >
      <div style={{ flex: '1 1 320px', minWidth: 0 }}>
        <h2 id="no-account-note-title" style={{ color: '#3A1626', fontWeight: 700, fontSize: 15, margin: 0 }}>
          Email to an address with no account
        </h2>
        <p style={{ color: '#64748B', fontSize: 13, margin: '4px 0 0' }}>
          After a password reset request for an address no account holds, we send one short note saying so. Turn it off here to stop that note immediately; every other email is unchanged.
        </p>
        {error && (
          <p role="alert" style={{ margin: '6px 0 0', fontSize: 13, fontWeight: 600, color: '#B91C1C' }}>
            {error}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on === true}
        aria-labelledby="no-account-note-title"
        disabled={on === null || busy}
        onClick={toggle}
        style={{
          minWidth: 88,
          minHeight: 44,
          padding: '0 16px',
          borderRadius: 999,
          fontSize: 14,
          fontWeight: 700,
          cursor: on === null || busy ? 'not-allowed' : 'pointer',
          border: `1px solid ${on ? '#B8185F' : '#94A3B8'}`,
          background: on ? '#B8185F' : '#FFFFFF',
          color: on ? '#FFFFFF' : '#3A1626',
          opacity: on === null ? 0.6 : 1,
        }}
      >
        {on === null ? 'Reading' : on ? 'On' : 'Off'}
      </button>
    </section>
  );
}
