'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, Loader2, Pause, CalendarDays, Trash2 } from 'lucide-react';
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import { calendar, clockHalf, inbox, mail, question } from '@/components/berry/icons/general';
import Letter from '../Letter';

/**
 * P2 #23 — retention step-down instead of all-or-nothing opt-out.
 *
 * The old page offered exactly two outcomes: delete the alert, or Cancel
 * (which called router.back() and therefore did nothing at all for someone
 * arriving from an email client). Everyone who was merely getting too much
 * mail had to delete. This page now leads with the two reversible outcomes
 * the API already supports — pause (PATCH isActive:false) and weekly instead
 * of daily (PATCH frequency:'weekly') — and keeps delete as the explicit
 * last option.
 *
 * Every action reports its own failure; nothing is claimed to have happened
 * unless the API confirmed it.
 */

type Outcome = 'paused' | 'weekly' | 'deleted';

interface AlertSummary {
  token: string;
  frequency: string;
  isActive: boolean;
}

type PendingAction = 'pause' | 'weekly' | 'delete' | null;

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [alertSummary, setAlertSummary] = useState<AlertSummary | null>(null);
  /**
   * A token belonging to a DIFFERENT alert on the same address, captured
   * before anything is deleted. Every token grants the same view (GET
   * /api/job-alerts?token= returns all alerts on the email), but the one
   * in this URL stops resolving the moment the alert behind it is deleted
   * — the route 404s "Job alert not found". Keeping a sibling lets the
   * post-delete CTA still land on the alerts the user kept.
   */
  const [siblingToken, setSiblingToken] = useState<string | null>(null);
  const [loadingAlert, setLoadingAlert] = useState(Boolean(token));
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction>(null);

  useEffect(() => {
    if (!token) {
      setFatalError('This unsubscribe link is incomplete. Please use the link in your alert email.');
    }
  }, [token]);

  /**
   * Read the alert this token belongs to so the page can offer the right
   * choices — "switch to weekly" is only shown to someone on the daily
   * digest, and "pause" is only shown for an alert that is actually running.
   * GET /api/job-alerts?token= returns every alert on that address; we pick
   * the row this link was minted for.
   */
  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function loadAlert(alertToken: string) {
      try {
        const res = await fetch(`/api/job-alerts?token=${encodeURIComponent(alertToken)}`);
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok || !data.success) {
          setFatalError(data.error || 'We couldn’t find this job alert. It may have already been removed.');
          return;
        }
        const allAlerts = (data.alerts as AlertSummary[] | undefined) ?? [];
        const match = allAlerts.find((a) => a.token === alertToken);
        if (!match) {
          setFatalError('We couldn’t find this job alert. It may have already been removed.');
          return;
        }
        setAlertSummary({ token: match.token, frequency: match.frequency, isActive: match.isActive });
        setSiblingToken(allAlerts.find((a) => a.token !== alertToken)?.token ?? null);
      } catch {
        if (!cancelled) {
          // Not fatal: the three actions below can still be attempted. We just
          // fall back to showing all of them.
          setActionError('We couldn’t load this alert’s current settings. You can still choose an option below.');
        }
      } finally {
        if (!cancelled) setLoadingAlert(false);
      }
    }

    void loadAlert(token);
    return () => { cancelled = true; };
  }, [token]);

  const patchAlert = useCallback(async (
    action: Exclude<PendingAction, null>,
    body: Record<string, unknown>,
    nextOutcome: Outcome,
  ) => {
    if (!token) return;
    setPending(action);
    setActionError(null);
    try {
      const res = await fetch(`/api/job-alerts/${encodeURIComponent(token)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || 'We couldn’t update this alert. Please try again.');
        return;
      }
      setOutcome(nextOutcome);
    } catch {
      setActionError('We couldn’t reach the server. Please try again.');
    } finally {
      setPending(null);
    }
  }, [token]);

  const handlePause = () => patchAlert('pause', { isActive: false }, 'paused');
  // Cadence only — never flip isActive here. Resuming a paused alert from the
  // unsubscribe page would be the opposite of what the visitor came to do.
  const handleWeekly = () => patchAlert('weekly', { frequency: 'weekly' }, 'weekly');

  const handleDelete = async () => {
    if (!token) return;
    setPending('delete');
    setActionError(null);
    try {
      const res = await fetch(`/api/job-alerts?token=${encodeURIComponent(token)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || 'We couldn’t delete this alert. It may have already been removed.');
        return;
      }
      setOutcome('deleted');
    } catch {
      setActionError('We couldn’t reach the server. Please try again.');
    } finally {
      setPending(null);
    }
  };

  // ── Fatal (bad/expired token) ─────────────────────────────────────────────
  if (fatalError) {
    return (
      <Letter
        tone="apricot"
        art={<BerryIconSvg size={72}>{question}</BerryIconSvg>}
        heading={<h1 className="jl-h1">Something Went Wrong</h1>}
      >
        <p className="jl-body">{fatalError}</p>
        <div className="jl-actions">
          <Link href="/jobs" className="ja-btn ja-btn--berry">
            Browse Jobs
          </Link>
        </div>
      </Letter>
    );
  }

  // ── Confirmed outcome ─────────────────────────────────────────────────────
  if (outcome) {
    const copy = {
      paused: {
        title: 'Alert Paused',
        body: 'You won’t receive this alert until you resume it. Your criteria are still saved.',
      },
      weekly: {
        title: 'Switched to Weekly',
        body: 'You’ll now get this alert once a week instead of daily. You can change the cadence or pause it anytime.',
      },
      deleted: {
        title: 'Alert Deleted',
        body: 'This job alert has been deleted. You won’t receive it again.',
      },
    }[outcome];
    // The arch's drawing for each outcome, on the leaf tint of a thing done.
    const drawing = { paused: clockHalf, weekly: calendar, deleted: inbox }[outcome];

    /**
     * After a delete this token is gone: /job-alerts/manage?token=<deleted>
     * calls GET /api/job-alerts?token=, which 404s "Job alert not found",
     * so the manage page would render an error banner and an empty list —
     * even for someone who still has other alerts. Route the deleted case
     * through a surviving sibling token when we captured one, and fall back
     * to the public alerts page (which has its own manage link) when we
     * didn't. Pause and cadence changes leave the token valid, so they keep
     * using it.
     */
    const manageHref = outcome !== 'deleted'
      ? `/job-alerts/manage?token=${encodeURIComponent(token ?? '')}`
      : siblingToken
        ? `/job-alerts/manage?token=${encodeURIComponent(siblingToken)}`
        : '/job-alerts';
    const manageLabel = outcome !== 'deleted'
      ? 'Manage This Alert'
      : siblingToken
        ? 'Manage My Other Alerts'
        : 'Create a New Alert';

    return (
      <Letter
        tone="leaf"
        art={<BerryIconSvg size={72}>{drawing}</BerryIconSvg>}
        heading={<h1 className="jl-h1">{copy.title}</h1>}
      >
        <p className="jl-body">{copy.body}</p>
        <div className="jl-actions">
          <Link href={manageHref} className="ja-btn ja-btn--berry">
            {manageLabel}
          </Link>
          <Link href="/jobs" className="ja-btn ja-btn--quiet">
            Browse Jobs
          </Link>
        </div>
      </Letter>
    );
  }

  // ── Loading the alert's current settings ──────────────────────────────────
  if (loadingAlert) {
    return <WaitLetter label="Loading your alert…" />;
  }

  // Show "switch to weekly" only when it is a real step down: the alert has to
  // be running AND on the daily digest. If the settings lookup failed we show
  // both options — the API is the final arbiter either way.
  const isRunning = !alertSummary || alertSummary.isActive;
  const canDownsellToWeekly = isRunning && (!alertSummary || alertSummary.frequency !== 'weekly');
  const canPause = isRunning;
  const busy = pending !== null;

  // No narration under the heading: the option labels say what each does
  // (owner call, 2026-10-12).
  return (
    <Letter
      tone="blush"
      art={<BerryIconSvg size={72}>{mail}</BerryIconSvg>}
      heading={
        <h1 className="jl-h1">
          {isRunning ? <>Too many <em>emails</em>?</> : <>This alert is already <em>paused</em></>}
        </h1>
      }
    >
      {actionError && (
        <div role="alert" className="ja-notice ja-notice--error">
          <AlertCircle size={20} className="ja-notice__icon" aria-hidden="true" />
          <p className="ja-notice__title">{actionError}</p>
        </div>
      )}

      <div className="jl-actions">
        {canPause && (
          <button
            type="button"
            onClick={handlePause}
            disabled={busy}
            className="ja-btn ja-btn--berry"
          >
            {pending === 'pause' ? <Loader2 size={18} className="animate-spin jl-spin" aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
            Pause this alert
          </button>
        )}

        {canDownsellToWeekly && (
          <button
            type="button"
            onClick={handleWeekly}
            disabled={busy}
            className="ja-btn ja-btn--quiet"
          >
            {pending === 'weekly' ? <Loader2 size={18} className="animate-spin jl-spin" aria-hidden="true" /> : <CalendarDays size={18} aria-hidden="true" />}
            Send it weekly instead
          </button>
        )}

        <Link
          href={`/job-alerts/manage?token=${encodeURIComponent(token ?? '')}`}
          className="ja-btn ja-btn--quiet"
        >
          Change what it sends me
        </Link>

        <button
          type="button"
          onClick={handleDelete}
          disabled={busy}
          className="ja-btn ja-btn--quiet jl-btn--danger"
        >
          {pending === 'delete' ? <Loader2 size={18} className="animate-spin jl-spin" aria-hidden="true" /> : <Trash2 size={18} aria-hidden="true" />}
          Delete this alert permanently
        </button>

        {/* Must be a real navigation, not history.back(). This page is
            reached from a digest footer link, which mail clients open in a
            fresh tab with history.length === 1 — router.back() is exactly
            the dead control the header comment above cites as the OLD
            page's defect. Leaving for /jobs changes nothing about the
            alert, which is what "keep everything as-is" promises. While an
            action runs, aria-disabled also stops the pointer (letter.css). */}
        <Link
          href="/jobs"
          aria-disabled={busy || undefined}
          className="jl-text-link"
        >
          Never mind, keep everything as-is
        </Link>
      </div>

      {/* The token MUST be carried here. This page's audience is
          email-only subscribers by design, and /job-alerts/manage without a
          token falls back to /api/auth/me and renders "Please sign in to
          manage your alerts" — a dead end for exactly the people reading
          this. It is load-bearing, not cosmetic: the digest merges a user's
          multiple alerts into ONE email under the first alert's token
          (job-alerts-service.ts), so pausing "this one alert" may not stop
          the mail, and this footnote is the only pointer to the rest.
          GET /api/job-alerts?token= resolves the email and returns EVERY
          alert on it, so the token genuinely delivers "manage them all".
          Token is guaranteed non-empty here — a missing one short-circuits
          to the fatal-error branch above. */}
      <p className="jl-foot">
        Pausing and cadence changes only affect this one alert. Any other
        alerts on your address keep running. You can manage them all from{' '}
        <Link href={`/job-alerts/manage?token=${encodeURIComponent(token ?? '')}`}>
          your alerts page
        </Link>.
      </p>
    </Letter>
  );
}

/** The letter while the page reads its link or the alert: the mail in its arch and one waiting line. */
function WaitLetter({ label }: { label: string }) {
  return (
    <Letter
      tone="blush"
      art={<BerryIconSvg size={72}>{mail}</BerryIconSvg>}
      heading={
        <p className="jl-wait" role="status">
          <Loader2 size={22} className="animate-spin jl-spin" aria-hidden="true" />
          {label}
        </p>
      }
    />
  );
}

function LoadingFallback() {
  return <WaitLetter label="Loading..." />;
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <UnsubscribeContent />
    </Suspense>
  );
}
