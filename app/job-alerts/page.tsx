'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Bell, MapPin, Briefcase, CheckCircle, AlertCircle, ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, Loader2 } from 'lucide-react';
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import { bell } from '@/components/berry/icons/core';
import { calendar, clock, inbox, lightning, mail, target } from '@/components/berry/icons/general';
import { brand } from '@/config/brand';
import { JOB_ALERT_LINK_REL, jobAlertHref } from '@/lib/job-alerts/alert-link';
import { alertResultCopy } from '@/lib/job-alerts/alert-result-copy';
import { SALARY_FILTER_BUCKETS } from '@/config/niche/stats';
import { EXPERIENCE_FILTER_BUCKETS } from '@/lib/filters';
import { ALERT_KEYWORD_SUGGESTIONS, ALERT_KEYWORD_PLACEHOLDER } from '@/config/niche/alert-keywords';
import './alerts.css';
import './alerts-hero.css';


/**
 * P2 #3 — query params this page accepts as prefill, so any surface that
 * already knows the searcher's intent (pSEO category-city pages, category
 * hubs, the /jobs filter bar) can hand it straight to the alert form.
 *
 *   ?location=  US state name or "Remote"   → JobAlert.location
 *   ?mode=      Remote | Hybrid | In-Person → JobAlert.mode
 *   ?jobType=   Full-Time | ... | Per Diem  → JobAlert.jobType
 *   ?keyword= / ?specialty= / ?q=           → JobAlert.keyword
 *   ?minSalary= / ?salaryMin= (annual USD)  → JobAlert.minSalary
 *
 * `specialty` and `q` are aliases so a category page (which thinks in
 * specialties) and the jobs search bar (which uses `q`) can both link here
 * without translating. `salaryMin` mirrors the /jobs filter param name.
 */
const KEYWORD_PARAM_ALIASES = ['keyword', 'specialty', 'q'] as const;
const MIN_SALARY_PARAM_ALIASES = ['minSalary', 'salaryMin'] as const;

/** Minimal shape so both URLSearchParams and Next's ReadonlyURLSearchParams fit. */
interface ParamReader {
  get(name: string): string | null;
}

function readParam(params: ParamReader, aliases: readonly string[]): string {
  for (const alias of aliases) {
    const value = params.get(alias);
    if (value) return value;
  }
  return '';
}

/** Only accept a prefilled salary that matches an offered bucket. */
function readMinSalaryParam(params: ParamReader): string {
  const raw = readParam(params, MIN_SALARY_PARAM_ALIASES);
  if (!raw) return '';
  return SALARY_FILTER_BUCKETS.some((b) => String(b.value) === raw) ? raw : '';
}

// US States array for dropdown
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

// Work mode options
const WORK_MODES = ['Remote', 'Hybrid', 'In-Person'];

// Job type options
const JOB_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Per Diem'];

/* ═══════════════════════════════════════════
   BERRY EDITORIAL (2026-12-08)
   The look lives in ./alerts.css, which the alert and email pages share,
   and the hero's in ./alerts-hero.css.
   ═══════════════════════════════════════════ */

// P0 #5: evergreen cadence/price claims only — the previous
// numeric figures were fabricated inventory counts
// (config/niche/copy.ts RULE: no hardcoded counts).
const HERO_FACTS = [
  { value: 'Daily', label: 'Job Updates' },
  { value: 'Free', label: 'For Job Seekers' },
] as const;

/** The reasons beside the form, each led by its own drawing on a palette mat. */
const WHY_ALERTS = [
  { drawing: lightning, mat: 'ja-why__mat ja-why__mat--apricot', title: 'Be First to Apply', desc: 'Get notified as soon as new jobs are posted' },
  { drawing: target, mat: 'ja-why__mat ja-why__mat--leaf', title: 'Personalized Matches', desc: 'Only receive jobs that match your criteria' },
  { drawing: clock, mat: 'ja-why__mat', title: 'Save Time', desc: 'No need to check the site daily' },
] as const;

function JobAlertsContent() {
  const searchParams = useSearchParams();

  // Pre-fill from URL params
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [mode, setMode] = useState(searchParams.get('mode') || '');
  const [jobType, setJobType] = useState(searchParams.get('jobType') || '');
  const [keyword, setKeyword] = useState(() => readParam(searchParams, KEYWORD_PARAM_ALIASES));
  const [minSalary, setMinSalary] = useState(() => readMinSalaryParam(searchParams));
  // Experience criteria (P6 #4) — write side for JobAlert.newGradFriendly /
  // minYearsExperience, which the digest cron has matched on since Phase 5
  // but no form could set. Same two-question split as the /jobs Experience
  // facet: "open to new grads" is an EMPLOYER signal; "your experience" is
  // CANDIDATE-side (pick your years, get the roles you qualify for).
  const [newGradOnly, setNewGradOnly] = useState(false);
  const [minYears, setMinYears] = useState('');
  const [frequency, setFrequency] = useState('daily');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | ''; text: string }>({ type: '', text: '' });
  const [emailError, setEmailError] = useState('');

  // Pre-fill email for logged-in users
  useEffect(() => {
    fetch('/api/auth/me').then(r => r.ok ? r.json() : null).then(data => {
      if (data?.email && !email) setEmail(data.email);
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Watch for searchParams changes (e.g., from quick links)
  useEffect(() => {
    setLocation(searchParams.get('location') || '');
    setMode(searchParams.get('mode') || '');
    setJobType(searchParams.get('jobType') || '');
    setKeyword(readParam(searchParams, KEYWORD_PARAM_ALIASES));
    setMinSalary(readMinSalaryParam(searchParams));
  }, [searchParams]);

  // Email validation
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Form submit handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // In-flight guard. `disabled={isSubmitting}` only lands after React
    // re-renders, so two clicks in the same task (a fast double click) would
    // both reach fetch. A ref flips synchronously and blocks the second one.
    if (submitInFlightRef.current) return;
    setEmailError('');
    setMessage({ type: '', text: '' });

    // Validate email
    if (!email.trim()) {
      setEmailError('Email address is required');
      return;
    }
    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }

    submitInFlightRef.current = true;
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/job-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          keyword: keyword.trim() || undefined,
          location: location || undefined,
          mode: mode || undefined,
          jobType: jobType || undefined,
          // Sent as a number — the API rejects non-numeric minSalary.
          minSalary: minSalary ? Number(minSalary) : undefined,
          // Experience criteria — omitted entirely (not false/0) when unset,
          // so the stored NULLs keep their "no constraint" semantics.
          newGradFriendly: newGradOnly || undefined,
          minYearsExperience: minYears ? Number(minYears) : undefined,
          frequency,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        // What happened, to the address's owner; anyone else is told to check the inbox.
        const copy = alertResultCopy(data, frequency);
        setMessage({ type: 'success', text: `${copy.title} ${copy.body}` });
        // Reset form
        setEmail('');
        setKeyword('');
        setLocation('');
        setMode('');
        setJobType('');
        setMinSalary('');
        setNewGradOnly(false);
        setMinYears('');
        setFrequency('daily');
      } else {
        setMessage({ type: 'error', text: data.error || 'Something went wrong. Please try again.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  // A prefilled location that isn't one of the built-in options (a city, a
  // "City, ST" pair) still needs to be selectable — see the optgroup below.
  const isCustomLocation =
    location !== '' && location !== 'Remote' && !US_STATES.includes(location);

  // Build criteria summary for display
  const buildCriteriaSummary = (): string => {
    const parts: string[] = [];
    if (keyword.trim()) parts.push(`"${keyword.trim()}"`);
    if (mode) parts.push(mode);
    if (jobType) parts.push(jobType);
    if (location) parts.push(`in ${location}`);
    if (newGradOnly) parts.push('open to new grads');
    if (minYears) parts.push(`fits ${minYears}+ yrs experience`);
    const salaryBucket = SALARY_FILTER_BUCKETS.find((b) => String(b.value) === minSalary);
    if (salaryBucket) parts.push(salaryBucket.label);
    return parts.length > 0 ? parts.join(' · ') : `All ${brand.niche.short} jobs`;
  };

  return (
    <section className="ja-band ja-band--blush" aria-labelledby="ja-form-heading">
      <div className="ja-wrap ja-form-band">
        <h2 id="ja-form-heading" className="ja-h2 ja-form-band__head">Create Your Job <em>Alert</em></h2>

        {/* ─── Form Card ─── */}
        <div className="ja-card ja-form-card">
          {/* Success */}
          {message.type === 'success' && (
            <div className="ja-notice ja-notice--ok" role="status">
              <CheckCircle size={20} className="ja-notice__icon" aria-hidden="true" />
              <div>
                <p className="ja-notice__title">{message.text}</p>
                <p className="ja-notice__body">
                  You can <Link href="/job-alerts/manage" className="ja-link">manage your alerts</Link> anytime.
                </p>
              </div>
            </div>
          )}

          {/* Error */}
          {message.type === 'error' && (
            <div className="ja-notice ja-notice--error" role="alert">
              <AlertCircle size={20} className="ja-notice__icon" aria-hidden="true" />
              <p className="ja-notice__title">{message.text}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="ja-form">
            {/* Email */}
            <div className="ja-field ja-field--wide">
              <label htmlFor="alert-email" className="ja-label">
                Email Address <span className="ja-label__req">*</span>
              </label>
              <input
                id="alert-email"
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (emailError) setEmailError(''); }}
                placeholder="you@example.com"
                aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? 'alert-email-error' : undefined}
                className="ja-input be-input"
              />
              {emailError && (
                <p id="alert-email-error" role="alert" className="ja-field__error">
                  <AlertCircle size={16} aria-hidden="true" />
                  {emailError}
                </p>
              )}
            </div>

            {/* Specialty / keyword — matched by the digest cron as a
                literal case-insensitive substring of the job title or
                employer name (lib/job-alerts-service.ts), so the
                suggestions have to be strings that actually occur in
                titles. They come from config/niche/alert-keywords.ts,
                NOT from
                SPECIALTY_PRESETS: that list is a structured profile
                vocabulary whose entries carry a parenthetical credential
                ("Family Practice (FNP)") that no job title contains
                verbatim — picking one produced an alert that matched
                nothing on every run and never sent. Free text is still
                accepted; the datalist only suggests. */}
            <div className="ja-field ja-field--wide">
              <label htmlFor="alert-keyword" className="ja-label">
                Specialty or keyword <span className="ja-label__opt">(optional)</span>
              </label>
              <input
                id="alert-keyword"
                type="text"
                list="alert-specialty-options"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                maxLength={100}
                placeholder={ALERT_KEYWORD_PLACEHOLDER}
                className="ja-input be-input"
              />
              <datalist id="alert-specialty-options">
                {ALERT_KEYWORD_SUGGESTIONS.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            </div>

            {/* Location */}
            <div className="ja-field">
              <label htmlFor="alert-location" className="ja-label">
                Location <span className="ja-label__opt">(optional)</span>
              </label>
              <select
                id="alert-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="ja-input ja-select be-input"
              >
                <option value="">Any Location</option>
                {/* City-level pages link here with `?location=Sacramento, CA`,
                    which the alert matcher supports (it falls back to a
                    city/location contains-match) but this state dropdown
                    can't express. Without its own option the controlled
                    select rendered blank and the visitor silently lost the
                    location they arrived with. */}
                {isCustomLocation && (
                  <optgroup label="From the page you came from">
                    <option value={location}>{location}</option>
                  </optgroup>
                )}
                <optgroup label="Work Arrangement">
                  <option value="Remote">Remote Only</option>
                </optgroup>
                <optgroup label="US States">
                  {US_STATES.map((state) => (
                    <option key={state} value={state}>{state}</option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Work Mode */}
            <div className="ja-field">
              <label htmlFor="alert-mode" className="ja-label">
                Work Mode <span className="ja-label__opt">(optional)</span>
              </label>
              <select
                id="alert-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="ja-input ja-select be-input"
              >
                <option value="">Any Work Mode</option>
                {WORK_MODES.map((workMode) => (
                  <option key={workMode} value={workMode}>{workMode}</option>
                ))}
              </select>
            </div>

            {/* Job Type */}
            <div className="ja-field">
              <label htmlFor="alert-job-type" className="ja-label">
                Job Type <span className="ja-label__opt">(optional)</span>
              </label>
              <select
                id="alert-job-type"
                value={jobType}
                onChange={(e) => setJobType(e.target.value)}
                className="ja-input ja-select be-input"
              >
                <option value="">Any Job Type</option>
                {JOB_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            {/* Experience (P6 #4) — two DISTINCT questions, mirroring
                the /jobs Experience facet exactly (same semantics, same
                matcher: the digest cron reuses the /jobs new-grad
                keyword set and the candidate-qualifies ≤N rule, nulls
                included). "Open to new grads" is an EMPLOYER signal;
                "Your experience" is CANDIDATE-side. */}
            <div className="ja-field ja-field--check">
              <label htmlFor="alert-new-grad" className="ja-check">
                <input
                  id="alert-new-grad"
                  type="checkbox"
                  checked={newGradOnly}
                  onChange={(e) => setNewGradOnly(e.target.checked)}
                  className="ja-check__input"
                />
                <span className="ja-check__box" aria-hidden="true">
                  <Check size={18} strokeWidth={3.2} />
                </span>
                <span>
                  Only jobs open to new grads <span className="ja-label__opt">(optional)</span>
                </span>
              </label>
            </div>

            <div className="ja-field">
              <label htmlFor="alert-min-years" className="ja-label">
                Your experience <span className="ja-label__opt">(optional)</span>
              </label>
              <select
                id="alert-min-years"
                value={minYears}
                onChange={(e) => setMinYears(e.target.value)}
                className="ja-input ja-select be-input"
              >
                <option value="">Any experience level</option>
                {EXPERIENCE_FILTER_BUCKETS.map((years) => (
                  <option key={years} value={String(years)}>I have {years}+ years</option>
                ))}
              </select>
            </div>

            {/* Minimum salary: the buckets are shared with the /jobs
                salary filter (config/niche/stats.ts), and so is the
                rule. The digest (lib/job-alerts-service.ts) calls
                salaryClause from lib/filters.ts: a job whose low or
                high figure reaches the minimum, never a job that posts
                no pay. So the email and its "View All Matching Jobs"
                link (/jobs?salaryMin=) list the same jobs (register
                2.18). The field carries no explanatory note (owner
                call, 2026-10-12). */}
            <div className="ja-field">
              <label htmlFor="alert-min-salary" className="ja-label">
                Minimum Salary <span className="ja-label__opt">(optional)</span>
              </label>
              <select
                id="alert-min-salary"
                value={minSalary}
                onChange={(e) => setMinSalary(e.target.value)}
                className="ja-input ja-select be-input"
              >
                <option value="">Any Salary</option>
                {SALARY_FILTER_BUCKETS.map((bucket) => (
                  <option key={bucket.value} value={String(bucket.value)}>{bucket.label}</option>
                ))}
              </select>
            </div>

            {/* Frequency */}
            <div className="ja-field ja-field--wide">
              <span id="alert-frequency-label" className="ja-label">
                How often would you like to receive alerts?
              </span>
              <div role="group" aria-labelledby="alert-frequency-label" className="alerts-digest ja-digest">
                {['daily', 'weekly'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFrequency(f)}
                    aria-pressed={frequency === f}
                    className="ja-digest__opt"
                  >
                    <span className="ja-digest__tick" aria-hidden="true">
                      <Check size={14} strokeWidth={3.2} />
                    </span>
                    {f === 'daily' ? 'Daily Digest' : 'Weekly Digest'}
                  </button>
                ))}
              </div>
            </div>

            {/* Preview */}
            <div className="ja-field--wide ja-preview">
              <BerryIconSvg size={48}>{inbox}</BerryIconSvg>
              <div>
                <p className="ja-preview__label">You&apos;ll receive alerts for</p>
                <p className="ja-preview__text">{buildCriteriaSummary()}</p>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="ja-field--wide ja-btn ja-btn--berry ja-submit"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                  Creating Alert...
                </>
              ) : (
                <>
                  <Bell size={18} aria-hidden="true" />
                  Create Job Alert
                </>
              )}
            </button>
          </form>
        </div>

        {/* ─── Sidebar ─── */}
        <div className="alerts-aside ja-aside">

          {/* Benefits */}
          <div>
            <h3 className="ja-h3">Why Set Up Alerts?</h3>
            <ul className="ja-why__list">
              {WHY_ALERTS.map((item) => (
                <li key={item.title} className="ja-why__row">
                  <span className={item.mat}>
                    <BerryIconSvg size={48}>{item.drawing}</BerryIconSvg>
                  </span>
                  <div>
                    <p className="ja-why__title">{item.title}</p>
                    <p className="ja-why__desc">{item.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Quick Links: preset alert filters. The heading carries no
              ranking word (owner rule, 2026-12-08 pass). */}
          <div>
            <h3 className="ja-h3">Alert Filters</h3>
            <div className="ja-filters__pills">
              {[
                { label: 'Remote', icon: <MapPin size={15} aria-hidden="true" />, href: jobAlertHref({ mode: 'Remote' }) },
                { label: 'Full-Time', icon: <Briefcase size={15} aria-hidden="true" />, href: jobAlertHref({ jobType: 'Full-Time' }) },
                { label: 'California', href: jobAlertHref({ location: 'California' }) },
                { label: 'Texas', href: jobAlertHref({ location: 'Texas' }) },
                { label: 'New York', href: jobAlertHref({ location: 'New York' }) },
              ].map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  rel={JOB_ALERT_LINK_REL}
                  className="ja-pill"
                >
                  {link.icon}{link.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Manage link */}
          <p className="ja-aside__manage">
            Already have alerts?{' '}
            <Link href="/job-alerts/manage" className="ja-row-link">
              Manage them here
              <span className="ja-arrow" aria-hidden="true"><ArrowUpRight size={16} /></span>
            </Link>
          </p>
        </div>

        {/* Browse link */}
        <p className="ja-browse">
          <Link href="/jobs" className="ja-back">
            <span className="ja-arrow" aria-hidden="true"><ArrowLeft size={16} /></span>
            Browse all jobs instead
          </Link>
        </p>
      </div>
    </section>
  );
}

/**
 * The page's own hero (Berry Editorial, 2026-12-08), in place of the shared
 * category hero: words left, a wall of palette shapes right. It sits outside
 * the form's Suspense boundary, so the server's HTML carries the headline;
 * only the form waits for the address to be read.
 */
function AlertsHero() {
  return (
    <section className="ja-hero" aria-labelledby="ja-hero-heading">
      <div className="ja-wrap ja-hero__split">
        <div className="ja-hero__copy">
          <nav aria-label="Breadcrumb" className="ja-crumbs">
            <ol>
              <li>
                <Link href="/">Home</Link>
                <ChevronRight size={15} aria-hidden="true" />
              </li>
              <li>
                <span aria-current="page">Job Alerts</span>
              </li>
            </ol>
          </nav>
          <h1 id="ja-hero-heading" className="ja-h1">
            Never Miss a <em>Dream</em> Job{' '}
            <span className="ja-h1__sub">Personalized alerts</span>
          </h1>
          <p className="ja-hero__deck">
            Get personalized {brand.niche.short} job alerts delivered straight to your inbox. Be the first to apply to jobs that match your exact criteria.
          </p>
          <div className="ja-hero__foot">
            <ul className="ja-facts">
              {HERO_FACTS.map((fact) => (
                <li key={fact.label}>
                  <strong>{fact.value}</strong>{' '}
                  <span>{fact.label}</span>
                </li>
              ))}
            </ul>
            <Link href="/job-alerts/manage" className="ja-btn ja-btn--quiet">
              Manage Alerts
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
        {/* Decoration: the bell rings once as the page opens (cards-bell,
            alerts.css). A phone leaves the wall out. */}
        <div className="ja-wall" aria-hidden="true" data-phone-hide="">
          <span className="ja-wall__arch">
            <span className="ja-wall__bell">
              <BerryIconSvg size={120}>{bell}</BerryIconSvg>
            </span>
          </span>
          <span className="ja-wall__round">
            <BerryIconSvg size={72}>{mail}</BerryIconSvg>
          </span>
          <span className="ja-wall__dot" />
          <span className="ja-wall__petal">
            <BerryIconSvg size={64}>{calendar}</BerryIconSvg>
          </span>
        </div>
      </div>
    </section>
  );
}

/** The form band as still blocks, while the page reads its address. */
function LoadingFallback() {
  return (
    <section className="ja-band ja-band--blush" aria-hidden="true">
      <div className="ja-wrap ja-form-band">
        <div className="ja-skel ja-skel--head ja-form-band__head" />
        <div className="ja-card ja-form-card ja-skel-card">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="ja-skel-field">
              <div className="ja-skel ja-skel--label" />
              <div className="ja-skel ja-skel--input" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function JobAlertsPage() {
  return (
    <div className="ja-page">
      <AlertsHero />
      <Suspense fallback={<LoadingFallback />}>
        <JobAlertsContent />
      </Suspense>
    </div>
  );
}
