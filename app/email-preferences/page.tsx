'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle, XCircle, AlertCircle, ArrowUpRight, Loader2 } from 'lucide-react';
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import { mail, question } from '@/components/berry/icons/general';
import Letter from '../job-alerts/Letter';

interface PreferencesData {
  email: string;
  isSubscribed: boolean;
  newsletterOptIn: boolean;
  preferences: {
    profileNudge?: boolean;
    savedJobReminder?: boolean;
  };
}

function EmailPreferencesContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<PreferencesData | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const fetchPreferences = async () => {
      if (!token) {
        setError('No token was provided.');
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`/api/email/preferences?token=${token}`);
        const data = await response.json();

        if (!response.ok || !data.success) {
          setError(data.message || 'This link is invalid or has expired.');
          return;
        }

        setPreferences({
          email: data.email,
          isSubscribed: data.isSubscribed,
          newsletterOptIn: data.newsletterOptIn ?? false,
          preferences: data.preferences ?? {},
        });
      } catch {
        setError('We could not load your preferences.');
      } finally {
        setLoading(false);
      }
    };

    fetchPreferences();
  }, [token]);

  const handleToggleSubscription = async () => {
    if (!token || !preferences) return;

    setUpdating(true);
    setSuccessMessage(null);

    try {
      const endpoint = preferences.isSubscribed
        ? `/api/email/unsubscribe?token=${token}`
        : '/api/email/unsubscribe';

      const options = preferences.isSubscribed
        ? { method: 'GET' as const }
        : {
          method: 'POST' as const,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        };

      const response = await fetch(endpoint, options);
      const data = await response.json();

      if (data.success) {
        const newSubscribed = !preferences.isSubscribed;
        setPreferences({
          ...preferences,
          isSubscribed: newSubscribed,
          // Unsubscribing also clears newsletter (backend does this)
          newsletterOptIn: newSubscribed ? preferences.newsletterOptIn : false,
        });
        setSuccessMessage(
          newSubscribed
            ? 'You have been resubscribed to job alerts.'
            : 'You have been unsubscribed from all emails.'
        );
      } else {
        setError(data.message || 'We could not update your preferences.');
      }
    } catch {
      setError('We could not update your preferences.');
    } finally {
      setUpdating(false);
    }
  };

  const handleToggleNewsletter = async () => {
    if (!token || !preferences) return;

    setUpdating(true);
    setSuccessMessage(null);

    try {
      const response = await fetch('/api/email/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newsletterOptIn: !preferences.newsletterOptIn }),
      });
      const data = await response.json();

      if (data.success) {
        setPreferences({
          ...preferences,
          newsletterOptIn: !preferences.newsletterOptIn,
        });
        setSuccessMessage(
          !preferences.newsletterOptIn
            ? 'You are now subscribed to the newsletter.'
            : 'You have been unsubscribed from the newsletter.'
        );
      } else {
        setError(data.message || 'We could not update your preferences.');
      }
    } catch {
      setError('We could not update your preferences.');
    } finally {
      setUpdating(false);
    }
  };

  const handleTogglePreference = async (key: 'profileNudge' | 'savedJobReminder') => {
    if (!token || !preferences) return;

    setUpdating(true);
    setSuccessMessage(null);

    const newValue = !(preferences.preferences?.[key] ?? true);
    const updated = { ...preferences.preferences, [key]: newValue };

    try {
      const response = await fetch('/api/email/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, preferences: updated }),
      });
      const data = await response.json();

      if (data.success) {
        setPreferences({ ...preferences, preferences: updated });
        const label = key === 'profileNudge' ? 'profile nudge emails' : 'saved job reminders';
        setSuccessMessage(newValue ? `You will now receive ${label}.` : `You have been unsubscribed from ${label}.`);
      } else {
        setError(data.message || 'We could not update your preferences.');
      }
    } catch {
      setError('We could not update your preferences.');
    } finally {
      setUpdating(false);
    }
  };

  // Loading state
  if (loading) {
    return <WaitLetter />;
  }

  // Error state (invalid token)
  if (error && !preferences) {
    return (
      <Letter
        pulled
        tone="apricot"
        art={<BerryIconSvg size={72}>{question}</BerryIconSvg>}
        heading={<h1 className="jl-h1">Invalid Link</h1>}
      >
        <p className="jl-body">
          This link is invalid or has expired. Please check your email for the correct link.
        </p>
        <div className="jl-actions">
          <Link href="/#subscribe" className="ja-btn ja-btn--berry">
            Sign Up for Alerts
          </Link>
          <Link href="/" className="jl-text-link">
            Go to Homepage
          </Link>
        </div>
      </Letter>
    );
  }

  // Main content
  return (
    <Letter
      pulled
      tone="blush"
      art={<BerryIconSvg size={72}>{mail}</BerryIconSvg>}
      heading={
        <div>
          <h1 className="jl-h1">Email Preferences</h1>
          <p className="jl-sub">{preferences?.email}</p>
        </div>
      }
    >
      {/* Success Message */}
      {successMessage && (
        <div role="status" className="ja-notice ja-notice--ok">
          <CheckCircle size={20} className="ja-notice__icon" aria-hidden="true" />
          <p className="ja-notice__title">{successMessage}</p>
        </div>
      )}

      {/* Error Message */}
      {error && preferences && (
        <div role="alert" className="ja-notice ja-notice--error">
          <AlertCircle size={20} className="ja-notice__icon" aria-hidden="true" />
          <p className="ja-notice__title">{error}</p>
        </div>
      )}

      {/* Subscription Toggles */}
      <div className="jl-prefs">
        <PrefRow
          id="pref-job-alerts"
          name="Weekly Job Alerts"
          on={!!preferences?.isSubscribed}
          disabled={updating}
          onToggle={handleToggleSubscription}
        />
        <PrefRow
          id="pref-newsletter"
          name="Monthly Newsletter"
          on={!!preferences?.newsletterOptIn}
          disabled={updating}
          onToggle={handleToggleNewsletter}
        />
        <PrefRow
          id="pref-profile-nudge"
          name="Profile Completion Nudges"
          on={preferences?.preferences?.profileNudge ?? true}
          disabled={updating}
          onToggle={() => handleTogglePreference('profileNudge')}
        />
        <PrefRow
          id="pref-saved-reminders"
          name="Saved Job Reminders"
          on={preferences?.preferences?.savedJobReminder ?? true}
          disabled={updating}
          onToggle={() => handleTogglePreference('savedJobReminder')}
        />
      </div>

      {/* Unsubscribe All */}
      {(preferences?.isSubscribed || preferences?.newsletterOptIn) && (
        <div className="jl-actions">
          <button
            type="button"
            onClick={handleToggleSubscription}
            disabled={updating}
            className="ja-btn ja-btn--quiet jl-btn--danger"
          >
            Unsubscribe from All Emails
          </button>
        </div>
      )}

      {/* Footer Link */}
      <div className="jl-close">
        <Link href="/jobs" className="ja-row-link">
          Browse Jobs
          <span className="ja-arrow" aria-hidden="true">
            <ArrowUpRight size={16} />
          </span>
        </Link>
      </div>
    </Letter>
  );
}

interface PrefRowProps {
  id: string;
  name: string;
  on: boolean;
  disabled: boolean;
  onToggle: () => void;
}

/**
 * One kind of email: its name, a mark for on or off, and exactly one pill,
 * berry to subscribe and quiet to unsubscribe. The row keeps bg-gray-50 as
 * the journeys' hook (tests/e2e/journeys/messaging-alerts.spec.ts finds each
 * row by it and reads its one button); letter.css paints it cream. The pill
 * is described by the row's name, so a screen reader says which email it
 * changes.
 */
function PrefRow({ id, name, on, disabled, onToggle }: PrefRowProps) {
  return (
    <div className="bg-gray-50 jl-pref">
      <p id={id} className="jl-pref__name">{name}</p>
      <div className="jl-pref__end">
        {on ? (
          <CheckCircle className="jl-pref__mark jl-pref__mark--on" size={18} aria-hidden="true" />
        ) : (
          <XCircle className="jl-pref__mark" size={18} aria-hidden="true" />
        )}
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          aria-describedby={id}
          className={on ? 'ja-btn ja-btn--quiet' : 'ja-btn ja-btn--berry'}
        >
          {on ? 'Unsubscribe' : 'Subscribe'}
        </button>
      </div>
    </div>
  );
}

/** The letter while the page reads its link: the mail in its arch and one waiting line. */
function WaitLetter() {
  return (
    <Letter
      pulled
      tone="blush"
      art={<BerryIconSvg size={72}>{mail}</BerryIconSvg>}
      heading={
        <p className="jl-wait" role="status">
          <Loader2 size={22} className="animate-spin jl-spin" aria-hidden="true" />
          Loading your preferences...
        </p>
      }
    />
  );
}

function LoadingFallback() {
  return <WaitLetter />;
}

export default function EmailPreferencesPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <EmailPreferencesContent />
    </Suspense>
  );
}
