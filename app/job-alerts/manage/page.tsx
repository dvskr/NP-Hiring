'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { brand } from '@/config/brand';
import { alertResultCopy } from '@/lib/job-alerts/alert-result-copy';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Bell, Plus, Trash2, Pause, Play, Clock, Calendar, X, Loader2, CheckCircle, AlertCircle, ArrowLeft, ArrowUpRight, Check, LogIn } from 'lucide-react';
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import { bell } from '@/components/berry/icons/core';
import { SALARY_FILTER_BUCKETS } from '@/config/niche/stats';
import { EXPERIENCE_FILTER_BUCKETS } from '@/lib/filters';
import { ALERT_KEYWORD_SUGGESTIONS } from '@/config/niche/alert-keywords';
import '../alerts.css';
import './manage.css';

/* ═══════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════ */
interface JobAlert {
  id: string;
  token: string;
  email: string;
  name: string | null;
  keyword: string | null;
  location: string | null;
  mode: string | null;
  jobType: string | null;
  minSalary: number | null;
  maxSalary: number | null;
  // Experience criteria (P6 #4). Optional because /api/job-alerts/by-email
  // predates them — alerts loaded through that path simply omit the fields
  // (undefined and null both read as "no constraint", which is accurate).
  newGradFriendly?: boolean | null;
  minYearsExperience?: number | null;
  frequency: string;
  isActive: boolean;
  lastSentAt: string | null;
  createdAt: string;
}

/* ═══════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════ */
const US_STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
  'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa',
  'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan',
  'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire',
  'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio',
  'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota',
  'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia',
  'Wisconsin', 'Wyoming'
];
const WORK_MODES = ['Remote', 'Hybrid', 'In-Person'];
const JOB_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Per Diem'];
/** The login page reads ?redirectTo= (components/auth/LoginContent.tsx) and returns here after sign in. */
const SIGN_IN_HREF = '/login?redirectTo=/job-alerts/manage';

/* ═══════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════ */
function buildCriteriaSummary(alert: JobAlert): string {
  const parts: string[] = [];
  if (alert.keyword) parts.push(`"${alert.keyword}"`);
  if (alert.mode) parts.push(alert.mode);
  if (alert.jobType) parts.push(alert.jobType);
  if (alert.location) parts.push(`in ${alert.location}`);
  if (alert.newGradFriendly === true) parts.push('open to new grads');
  if (typeof alert.minYearsExperience === 'number') parts.push(`fits ${alert.minYearsExperience}+ yrs experience`);
  if (alert.minSalary || alert.maxSalary) {
    if (alert.minSalary && alert.maxSalary) {
      parts.push(`$${(alert.minSalary / 1000).toFixed(0)}k to $${(alert.maxSalary / 1000).toFixed(0)}k`);
    } else if (alert.minSalary) {
      parts.push(`$${(alert.minSalary / 1000).toFixed(0)}k+`);
    } else if (alert.maxSalary) {
      parts.push(`up to $${(alert.maxSalary / 1000).toFixed(0)}k`);
    }
  }
  return parts.length > 0 ? parts.join(' · ') : `All ${brand.niche.short} jobs`;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

/* ═══════════════════════════════════════════
   MAIN CONTENT
   ═══════════════════════════════════════════ */
function ManageAlertsContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const emailParam = searchParams.get('email');

  const [alerts, setAlerts] = useState<JobAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // No link token, no address and no session: the page asks the reader to
  // sign in, in a card of its own, rather than showing an empty list.
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string>('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Create form state
  const [showCreate, setShowCreate] = useState(false);
  const [newKeyword, setNewKeyword] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newMode, setNewMode] = useState('');
  const [newJobType, setNewJobType] = useState('');
  const [newMinSalary, setNewMinSalary] = useState('');
  // Experience criteria (P6 #4) — write side for the two JobAlert columns the
  // digest cron already matches on. Same split as the /jobs Experience facet.
  const [newNewGradOnly, setNewNewGradOnly] = useState(false);
  const [newMinYears, setNewMinYears] = useState('');
  const [newFrequency, setNewFrequency] = useState('daily');
  const [creating, setCreating] = useState(false);
  const [createMsg, setCreateMsg] = useState<{ type: 'success' | 'error' | ''; text: string }>({ type: '', text: '' });

  /**
   * Single source of truth for loading the list — used on mount AND after a
   * successful create. The create endpoint only returns `{ id, token }`, so
   * pushing its response straight into the list rendered a row with no
   * criteria, no createdAt ("Invalid Date") and isActive undefined (badge
   * read "Paused" for an alert that was in fact active). Re-reading the list
   * keeps what's on screen equal to what's in the database.
   */
  const loadAlerts = useCallback(async (options?: { silent?: boolean }) => {
    try {
      if (!options?.silent) setLoading(true);
      setError(null);
      setNeedsSignIn(false);

      let response;
      let resolvedEmail = emailParam || '';

      if (token) {
        response = await fetch(`/api/job-alerts?token=${encodeURIComponent(token)}`);
      } else if (emailParam) {
        response = await fetch(`/api/job-alerts/by-email?email=${encodeURIComponent(emailParam)}`);
        resolvedEmail = emailParam;
      } else {
        // Auto-detect from logged-in user
        try {
          const meRes = await fetch('/api/auth/me');
          if (meRes.ok) {
            const meData = await meRes.json();
            if (meData?.email) {
              resolvedEmail = meData.email;
              response = await fetch(`/api/job-alerts/by-email?email=${encodeURIComponent(meData.email)}`);
            }
          }
        } catch {
          // Not logged in
        }
        if (!response) {
          setNeedsSignIn(true);
          setLoading(false);
          return;
        }
      }

      setUserEmail(resolvedEmail);
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to load alerts.');
      }

      if (data.alert) {
        setAlerts([data.alert]);
        if (data.alert.email) setUserEmail(data.alert.email);
      } else if (data.alerts) {
        setAlerts(data.alerts);
        if (data.alerts.length > 0 && data.alerts[0].email) setUserEmail(data.alerts[0].email);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }, [token, emailParam]);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts]);

  const handleToggleActive = async (alert: JobAlert) => {
    setActionLoading(alert.id);
    try {
      const response = await fetch(`/api/job-alerts/${alert.token}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !alert.isActive }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'The request failed.');
      setAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, isActive: !a.isActive } : a));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update the alert.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleChangeFrequency = async (alert: JobAlert, newFreq: string) => {
    setActionLoading(alert.id);
    try {
      const response = await fetch(`/api/job-alerts/${alert.token}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ frequency: newFreq }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'The request failed.');
      setAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, frequency: newFreq } : a));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update the alert.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (alert: JobAlert) => {
    setActionLoading(alert.id);
    try {
      const response = await fetch(`/api/job-alerts?token=${encodeURIComponent(alert.token)}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'The request failed.');
      setAlerts(prev => prev.filter(a => a.id !== alert.id));
      setDeleteConfirm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete the alert.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail) return;
    setCreating(true);
    setCreateMsg({ type: '', text: '' });

    try {
      const response = await fetch('/api/job-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          keyword: newKeyword.trim() || undefined,
          location: newLocation || undefined,
          mode: newMode || undefined,
          jobType: newJobType || undefined,
          minSalary: newMinSalary ? Number(newMinSalary) : undefined,
          // Omitted entirely (not false/0) when unset so the stored NULLs
          // keep their "no constraint" semantics.
          newGradFriendly: newNewGradOnly || undefined,
          minYearsExperience: newMinYears ? Number(newMinYears) : undefined,
          frequency: newFrequency,
        }),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        // The manage page is signed in, so this is the owner's answer: created, turned back on or already there.
        setCreateMsg({ type: 'success', text: alertResultCopy(data, newFrequency).title });
        // Re-read the list from the API: the create response carries only
        // { success, isNew }, never the alert or its token.
        await loadAlerts({ silent: true });
        // Reset form
        setNewKeyword('');
        setNewLocation('');
        setNewMode('');
        setNewJobType('');
        setNewMinSalary('');
        setNewNewGradOnly(false);
        setNewMinYears('');
        setNewFrequency('daily');
        setShowCreate(false);
        setTimeout(() => setCreateMsg({ type: '', text: '' }), 3000);
      } else {
        setCreateMsg({ type: 'error', text: data.error || 'Failed to create alert.' });
      }
    } catch {
      setCreateMsg({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setCreating(false);
    }
  };

  const activeCount = alerts.filter(a => a.isActive).length;

  return (
    <div className="ja-band ja-band--blush">
      <div className="ja-wrap">
        <div className="jm-col">
          {/* ═══ The count, and the button that opens the form. Signed out
              there is nothing to count, and a new alert needs the address
              signing in gives, so the sign in card stands alone. ═══ */}
          {!needsSignIn && (
            <div className="jm-bar">
              <p className="jm-bar__count">
                {activeCount} active alert{activeCount !== 1 ? 's' : ''}
                {userEmail && <span> · {userEmail}</span>}
              </p>
              <button
                type="button"
                onClick={() => setShowCreate(!showCreate)}
                aria-expanded={showCreate}
                className={showCreate ? 'clay-create-btn ja-btn ja-btn--quiet' : 'clay-create-btn ja-btn ja-btn--berry'}
              >
                {showCreate ? <X size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
                {showCreate ? 'Cancel' : 'New Alert'}
              </button>
            </div>
          )}

          {/* ═══ Create Form (collapsible) ═══ */}
          {showCreate && (
            <div className="ja-card jm-create">
              <h3 className="ja-h3">Create New Alert</h3>
              {/* Honest limitation: the update endpoint only accepts frequency
                  and active/paused, so criteria are set at creation time. Say so
                  rather than shipping an Edit button that silently no-ops. */}
              <p className="jm-create__note">
                To change an alert&apos;s criteria, create a new alert and delete the old one.
              </p>

              {/* form-cols is the phone layout's hook: one field to a row. */}
              <form onSubmit={handleCreate} className="ja-form form-cols">
                {/* Specialty / keyword — full width. The digest cron matches
                    this as a literal case-insensitive substring of the job
                    title or employer name, so the suggestions must be strings
                    that occur in titles (config/niche/alert-keywords.ts). They are
                    deliberately NOT SPECIALTY_PRESETS — see that file for why
                    the parenthetical-credential presets produced permanently
                    empty alerts. */}
                <div className="ja-field ja-field--wide">
                  <label htmlFor="new-alert-keyword" className="ja-label">
                    Specialty or keyword
                  </label>
                  <input
                    id="new-alert-keyword"
                    type="text"
                    list="new-alert-specialty-options"
                    value={newKeyword}
                    onChange={e => setNewKeyword(e.target.value)}
                    maxLength={100}
                    placeholder={`Any ${brand.niche.short} role`}
                    className="ja-input be-input"
                  />
                  <datalist id="new-alert-specialty-options">
                    {ALERT_KEYWORD_SUGGESTIONS.map(suggestion => (
                      <option key={suggestion} value={suggestion} />
                    ))}
                  </datalist>
                </div>

                {/* Location */}
                <div className="ja-field">
                  <label htmlFor="new-alert-location" className="ja-label">
                    Location
                  </label>
                  <select id="new-alert-location" value={newLocation} onChange={e => setNewLocation(e.target.value)} className="ja-input ja-select be-input">
                    <option value="">Any Location</option>
                    <optgroup label="Work Arrangement">
                      <option value="Remote">Remote Only</option>
                    </optgroup>
                    <optgroup label="US States">
                      {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                    </optgroup>
                  </select>
                </div>

                {/* Work Mode */}
                <div className="ja-field">
                  <label htmlFor="new-alert-mode" className="ja-label">
                    Work Mode
                  </label>
                  <select id="new-alert-mode" value={newMode} onChange={e => setNewMode(e.target.value)} className="ja-input ja-select be-input">
                    <option value="">Any Mode</option>
                    {WORK_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>

                {/* Job Type */}
                <div className="ja-field">
                  <label htmlFor="new-alert-job-type" className="ja-label">
                    Job Type
                  </label>
                  <select id="new-alert-job-type" value={newJobType} onChange={e => setNewJobType(e.target.value)} className="ja-input ja-select be-input">
                    <option value="">Any Type</option>
                    {JOB_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                {/* Minimum salary: the buckets are shared with the /jobs
                    salary filter (config/niche/stats.ts), and so is the rule.
                    The digest (lib/job-alerts-service.ts) calls salaryClause
                    from lib/filters.ts, so the email and the /jobs?salaryMin=
                    link it carries list the same jobs (register 2.18). The
                    field carries no explanatory note (owner call,
                    2026-10-12). */}
                <div className="ja-field">
                  <label htmlFor="new-alert-min-salary" className="ja-label">
                    Minimum Salary
                  </label>
                  <select
                    id="new-alert-min-salary"
                    value={newMinSalary}
                    onChange={e => setNewMinSalary(e.target.value)}
                    className="ja-input ja-select be-input"
                  >
                    <option value="">Any Salary</option>
                    {SALARY_FILTER_BUCKETS.map(bucket => (
                      <option key={bucket.value} value={String(bucket.value)}>{bucket.label}</option>
                    ))}
                  </select>
                </div>

                {/* Experience (P6 #4) — mirrors the /jobs Experience facet's
                    two questions; the digest cron reuses the /jobs new-grad
                    keyword set and the candidate-qualifies ≤N rule. */}
                <div className="ja-field">
                  <label htmlFor="new-alert-min-years" className="ja-label">
                    Your experience
                  </label>
                  <select
                    id="new-alert-min-years"
                    value={newMinYears}
                    onChange={e => setNewMinYears(e.target.value)}
                    className="ja-input ja-select be-input"
                  >
                    <option value="">Any experience level</option>
                    {EXPERIENCE_FILTER_BUCKETS.map(years => (
                      <option key={years} value={String(years)}>I have {years}+ years</option>
                    ))}
                  </select>
                </div>

                <div className="ja-field">
                  <span className="ja-label">
                    New grads
                  </span>
                  <label htmlFor="new-alert-new-grad" className="ja-check">
                    <input
                      id="new-alert-new-grad"
                      type="checkbox"
                      checked={newNewGradOnly}
                      onChange={e => setNewNewGradOnly(e.target.checked)}
                      className="ja-check__input"
                    />
                    <span className="ja-check__box" aria-hidden="true">
                      <Check size={18} strokeWidth={3.2} />
                    </span>
                    <span>Only jobs open to new grads</span>
                  </label>
                </div>

                {/* Frequency */}
                <div className="ja-field ja-field--wide">
                  <span id="new-alert-frequency-label" className="ja-label">
                    Frequency
                  </span>
                  <div role="group" aria-labelledby="new-alert-frequency-label" className="alerts-digest ja-digest">
                    {['daily', 'weekly'].map(f => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setNewFrequency(f)}
                        aria-pressed={newFrequency === f}
                        className="ja-digest__opt"
                      >
                        <span className="ja-digest__tick" aria-hidden="true">
                          <Check size={14} strokeWidth={3.2} />
                        </span>
                        {f === 'daily' ? 'Daily' : 'Weekly'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={creating}
                  className="clay-create-btn ja-field--wide ja-btn ja-btn--berry ja-submit"
                >
                  {creating ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Creating...</> : <><Bell size={18} aria-hidden="true" /> Create Alert</>}
                </button>
              </form>
            </div>
          )}

          {/* ═══ Messages: a soft tint, never an edge stripe ═══ */}
          {createMsg.type === 'success' && (
            <div className="ja-notice ja-notice--ok" role="status">
              <CheckCircle size={20} className="ja-notice__icon" aria-hidden="true" />
              <p className="ja-notice__title">{createMsg.text}</p>
            </div>
          )}
          {createMsg.type === 'error' && (
            <div className="ja-notice ja-notice--error" role="alert">
              <AlertCircle size={20} className="ja-notice__icon" aria-hidden="true" />
              <p className="ja-notice__title">{createMsg.text}</p>
            </div>
          )}
          {error && (
            <div className="ja-notice ja-notice--error" role="alert">
              <AlertCircle size={20} className="ja-notice__icon" aria-hidden="true" />
              <p className="ja-notice__title">{error}</p>
            </div>
          )}

          {/* ═══ Loading: still blocks, no shimmer ═══ */}
          {loading && <SkeletonList />}

          {/* ═══ Signed out: the empty state's white card, the bell on a
              blush disc as the alert cards carry it, the page's own sentence
              as the card's heading (no new words), and the way in, which
              returns here ═══ */}
          {!loading && needsSignIn && (
            <section className="ja-card jm-empty" aria-labelledby="jm-signin-title">
              <span className="jm-signin__mat" aria-hidden="true">
                <BerryIconSvg size={56}>{bell}</BerryIconSvg>
              </span>
              <h2 id="jm-signin-title" className="jm-signin__title">Please sign in to manage your alerts.</h2>
              <Link href={SIGN_IN_HREF} className="ja-btn ja-btn--berry">
                <LogIn size={18} aria-hidden="true" /> Sign in
              </Link>
            </section>
          )}

          {/* ═══ Empty State ═══ */}
          {!loading && alerts.length === 0 && !error && !needsSignIn && (
            <div className="ja-card jm-empty">
              {/* The clay bell is placed as it is (owner rule: clay stays) and
                  served raw until its srcSet ladder is wired (PENDING_WIRING
                  in scripts/regen-image-ladders.mjs). */}
              {/* eslint-disable-next-line @next/next/no-img-element -- the raw clay file, see above */}
              <img src="/illustrations/spot-alerts-empty.png" alt="" width={120} height={120} className="jm-empty__art" />
              <h2 className="jm-empty__title">No alerts yet</h2>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="clay-create-btn ja-btn ja-btn--berry"
              >
                <Plus size={18} aria-hidden="true" /> Create First Alert
              </button>
            </div>
          )}

          {/* ═══ Alerts List ═══ */}
          {!loading && alerts.length > 0 && (
            <ul className="jm-list">
              {alerts.map(alert => {
                const isWithdrawn = !alert.isActive;
                return (
                  <li
                    key={alert.id}
                    className="alert-card ja-card jm-card"
                    data-paused={isWithdrawn ? '' : undefined}
                  >
                    <span className="jm-card__mat" aria-hidden="true" data-phone-hide="">
                      <BerryIconSvg size={48}>{bell}</BerryIconSvg>
                    </span>
                    <div className="jm-card__body">
                      {/* Top: Name + Status */}
                      <div className="jm-card__top">
                        <div className="jm-card__what">
                          {alert.name && (
                            <h3 className="jm-card__name">{alert.name}</h3>
                          )}
                          <p className="jm-card__criteria">
                            {buildCriteriaSummary(alert)}
                          </p>
                        </div>
                        <span className={alert.isActive ? 'jm-status jm-status--on' : 'jm-status jm-status--off'}>
                          {alert.isActive ? '● Active' : '⏸ Paused'}
                        </span>
                      </div>

                      {/* Meta */}
                      <div className="jm-meta">
                        <span className="jm-meta__tag">
                          <Clock size={15} aria-hidden="true" />
                          {alert.frequency === 'daily' ? 'Daily' : 'Weekly'}
                        </span>
                        <span className="jm-meta__tag">
                          <Calendar size={15} aria-hidden="true" />
                          Created {formatDate(alert.createdAt)}
                        </span>
                        {alert.lastSentAt && (
                          <span className="jm-meta__tag jm-meta__tag--sent">
                            ✓ Last sent {formatDate(alert.lastSentAt)}
                          </span>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="jm-actions">
                        {/* Frequency toggle: the chosen cadence is berry and says so (aria-pressed). */}
                        <div className="jm-freq">
                          {['daily', 'weekly'].map(f => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => handleChangeFrequency(alert, f)}
                              disabled={actionLoading === alert.id}
                              aria-pressed={alert.frequency === f}
                              className="jm-freq__opt"
                            >
                              {f === 'daily' ? 'Daily' : 'Weekly'}
                            </button>
                          ))}
                        </div>

                        {/* Pause / Delete */}
                        <div className="jm-actions__end">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(alert)}
                            disabled={actionLoading === alert.id}
                            className="jm-act"
                          >
                            {actionLoading === alert.id ? (
                              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                            ) : alert.isActive ? (
                              <><Pause size={16} aria-hidden="true" /> Pause</>
                            ) : (
                              <><Play size={16} aria-hidden="true" /> Resume</>
                            )}
                          </button>

                          {deleteConfirm === alert.id ? (
                            <div className="jm-confirm">
                              <button
                                type="button"
                                onClick={() => handleDelete(alert)}
                                disabled={actionLoading === alert.id}
                                className="jm-act jm-act--yes"
                              >
                                {actionLoading === alert.id ? '...' : 'Yes'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirm(null)}
                                className="jm-act"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirm(alert.id)}
                              className="jm-act jm-act--delete"
                            >
                              <Trash2 size={16} aria-hidden="true" /> Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* ═══ Footer ═══ */}
          <div className="jm-foot">
            <Link href="/dashboard" className="ja-back">
              <span className="ja-arrow" aria-hidden="true"><ArrowLeft size={16} /></span>
              Dashboard
            </Link>
            <Link href="/jobs" className="ja-row-link">
              Browse Jobs
              <span className="ja-arrow" aria-hidden="true"><ArrowUpRight size={16} /></span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   THE TITLE BAND
   ═══════════════════════════════════════════ */
/**
 * The title band sits outside the Suspense boundary, so the server's HTML
 * carries the H1 while the list waits for the address to be read. The count
 * and the New Alert button live with the list, in ManageAlertsContent. The
 * bell stands in a small true arch (4:5, so 50 x 4 / 5 = 40%) and swings
 * once as the page opens (Motion Library cards-bell); a phone leaves it out.
 */
function ManageHeader() {
  return (
    <section className="jm-head" aria-labelledby="jm-heading">
      <div className="ja-wrap">
        <div className="jm-col jm-head__row">
          <h1 id="jm-heading" className="ja-h1 jm-h1">Manage Job <em>Alerts</em></h1>
          <span className="jm-head__arch" aria-hidden="true" data-phone-hide="">
            <span className="jm-head__bell">
              <BerryIconSvg size={72}>{bell}</BerryIconSvg>
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}

/** Two still cards in place of the list while it loads. */
function SkeletonList() {
  return (
    <div className="jm-list" aria-hidden="true">
      {[1, 2].map(i => (
        <div key={i} className="ja-card jm-skel-card">
          <span className="ja-skel jm-skel--title" />
          <span className="ja-skel jm-skel--line" />
          <span className="ja-skel jm-skel--chips" />
        </div>
      ))}
    </div>
  );
}

function LoadingFallback() {
  return (
    <div className="ja-band ja-band--blush">
      <div className="ja-wrap">
        <div className="jm-col">
          <SkeletonList />
        </div>
      </div>
    </div>
  );
}

export default function ManageAlertsPage() {
  return (
    <div className="ja-page jm-page">
      <ManageHeader />
      <Suspense fallback={<LoadingFallback />}>
        <ManageAlertsContent />
      </Suspense>
    </div>
  );
}
