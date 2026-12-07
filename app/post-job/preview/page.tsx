'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { MapPin, Briefcase, Monitor, ExternalLink, ChevronLeft, ChevronRight, Loader2, Check } from 'lucide-react';
import { formatSalary } from '@/lib/utils';
import { sanitizeHtmlContent } from '@/lib/sanitize';
import { config } from '@/lib/config';
import { currentQuote } from '@/lib/next-post-quote';
import { useRerenderAtPromoEnd } from '@/lib/hooks/useRerenderAtPromoEnd';
import { trackFreePostLimitHit, trackPostJobAccountClick } from '@/lib/analytics';
import JobCard from '@/components/JobCard';
import type { Job } from '@/lib/types';
import { deriveExperienceLabel } from '@/lib/experience-label';

/**
 * Where a signed-out visitor goes to publish: a new employer account, or a
 * login for an existing one. Both come back here, where the draft on this
 * device is waiting.
 */
const SIGNUP_TO_PUBLISH_HREF = '/signup?role=employer&redirectTo=/post-job/preview';
const LOGIN_TO_PUBLISH_HREF = '/login?next=/post-job/preview';

interface JobFormData {
  title: string;
  companyName: string;
  companyWebsite?: string;
  companyDescription?: string;
  location: string;
  mode?: string;
  jobType?: string;
  description: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryPeriod?: string;
  applyUrl?: string;
  applyOnPlatform?: boolean;
  contactEmail: string;
  pricingTier: 'pro';
  benefits?: string[];
  setting?: string;
  population?: string;
  companyLogoUrl?: string;
  // Phase 1 experience picker — see app/post-job/page.tsx Step 2.
  minYearsExperience?: number;
  maxYearsExperience?: number | null;
  newGradFriendly?: boolean;
  experienceQualifier?: string;
  screeningQuestions?: { text: string; type: string; options?: string[]; required?: boolean; knockout?: boolean; knockoutAnswer?: string }[];
}

/**
 * Shape of GET /api/employer/free-quota-status (the path predates the ladder;
 * the payload is now a PricingQuote — see lib/pricing.ts). `mode` says WHY
 * the next post is free or paid and drives every label on this page:
 *   promo → free through config.promoEndsLabel
 *   pack  → a credit from the employer's 5-post pack
 *   intro → config.introPrice, the company's first paid post
 *   paid  → config.postingPrice
 * (The Employer plan's 'plan' mode is gone from the quote since phase 2 of
 * the 2027 re-price.) Every field except `eligible` is optional so an older
 * cached payload (or a transient failure) degrades to neutral copy instead
 * of crashing.
 */
interface QuotaStatus {
  eligible: boolean;
  reason?: string;
  mode?: 'promo' | 'pack' | 'intro' | 'paid';
  tier?: 'intro' | 'pro' | 'pack';
  willBeFree?: boolean;
  /** Dollars due now; 0 for promo / pack. */
  price?: number;
  priceCents?: number;
  durationDays?: number;
  paidDurationDays?: number;
  promoActive?: boolean;
  promoEndsLabel?: string;
  ladderStartsLabel?: string;
  /** The account's current 5-post packs: credits left, used and held, and the next expiry. */
  pack?: { remaining: number; used?: number; total: number; expiresAt: string | null };
  // Legacy fields — still emitted by the API, no longer rendered here.
  remaining?: number;
  limit?: number;
}

/* ═══ Clay Tokens ═══ */
const cardBase: React.CSSProperties = {
  background: '#FFFFFF',
  borderRadius: '20px',
  border: '1px solid rgba(0,0,0,0.06)',
  boxShadow: '6px 6px 16px rgba(0,0,0,0.06), -3px -3px 10px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6), inset -1px -1px 1px rgba(0,0,0,0.02)',
};

const clayBtn: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: '8px',
  padding: '14px 28px', borderRadius: '14px',
  fontSize: '14px', fontWeight: 600,
  border: '1px solid rgba(255,255,255,0.5)',
  boxShadow: '4px 4px 10px rgba(0,0,0,0.06), -2px -2px 6px rgba(255,255,255,0.7), inset 1px 1px 2px rgba(255,255,255,0.6)',
  cursor: 'pointer', transition: 'all 0.2s ease',
};

const clayPill: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: '4px',
  padding: '5px 12px', borderRadius: '10px',
  fontSize: '12px', fontWeight: 500,
  boxShadow: 'inset 1px 1px 3px rgba(0,0,0,0.04), inset -1px -1px 2px rgba(255,255,255,0.4)',
};

export default function PreviewPage() {
  const router = useRouter();
  const [formData, setFormData] = useState<JobFormData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedQuotaStatus, setFetchedQuotaStatus] = useState<QuotaStatus | null>(null);
  // F3: server-checked paid-posting availability (ENABLE_PAID_POSTING flag +
  // stripeConfigured). null = unknown (fail open — the checkout API still
  // 503s with a stable code if a paid attempt slips through).
  const [paidPostingAvailable, setPaidPostingAvailable] = useState<boolean | null>(null);
  // The quote as it stands on this render: a 'promo' answer fetched before
  // config.promoEndsAt reads as no answer once it has passed (see
  // lib/next-post-quote.ts). A preview left open over that instant is
  // rendered again by the hook, so the page never keeps promising a free post.
  useRerenderAtPromoEnd();
  const quotaStatus = currentQuote(fetchedQuotaStatus);

  useEffect(() => {
    const stored = localStorage.getItem('jobFormData');
    if (!stored) { router.push('/post-job'); return; }
    try {
      const data = JSON.parse(stored) as JobFormData;
      try {
        const storedQuestions = localStorage.getItem('jobScreeningQuestions');
        if (storedQuestions) data.screeningQuestions = JSON.parse(storedQuestions);
      } catch { /* ignore */ }
      setFormData(data);
    } catch (error) {
      console.error('Error parsing form data:', error);
      router.push('/post-job');
      return;
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/employer/free-quota-status');
        // A signed-out visitor is answered 401 { eligible: false, reason:
        // 'unauthenticated' }. That answer is kept: it is how this page knows
        // to offer an account instead of a post-free call that could only
        // fail. Every other non-OK answer leaves the quote null.
        if (!res.ok && res.status !== 401) return;
        const data = (await res.json()) as QuotaStatus;
        if (!cancelled) setFetchedQuotaStatus(data);
      } catch {
        /* leave the quote null — falls back to neutral copy */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/create-checkout/availability');
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setPaidPostingAvailable(data?.available === true);
      } catch {
        /* leave null — fail open, checkout API is the hard gate */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleBack = () => { router.push('/post-job'); };

  const handleContinue = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // Always try the no-charge path first — post-free resolves the mode
      // server-side (promo → pack → intro/paid) and answers requiresPayment
      // when a Stripe checkout is actually needed.
      if (!formData) return;
      const response = await fetch('/api/jobs/post-free', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.title,
          employer: formData.companyName,
          location: formData.location,
          mode: formData.mode,
          jobType: formData.jobType,
          description: formData.description,
          applyLink: formData.applyOnPlatform ? null : formData.applyUrl,
          applyOnPlatform: formData.applyOnPlatform || false,
          contactEmail: formData.contactEmail,
          minSalary: formData.salaryMin,
          maxSalary: formData.salaryMax,
          salaryPeriod: formData.salaryPeriod || 'annual',
          companyWebsite: formData.companyWebsite,
          pricing: 'pro',
          benefits: formData.benefits,
          setting: formData.setting,
          population: formData.population,
          companyLogoUrl: formData.companyLogoUrl,
          minYearsExperience: formData.minYearsExperience ?? null,
          maxYearsExperience: formData.maxYearsExperience ?? null,
          newGradFriendly: formData.newGradFriendly ?? false,
          experienceQualifier: formData.experienceQualifier?.trim() || null,
          screeningQuestions: formData.screeningQuestions || [],
        }),
      });
      const result = await response.json();
      if (result.success) {
        localStorage.removeItem('jobFormData');
        localStorage.removeItem('jobScreeningQuestions');
        // Wipe the server-side draft so it doesn't show up in the
        // employer dashboard's "Continue an unfinished post" list
        // after the job is published. Best-effort.
        try {
          await fetch('/api/job-draft', { method: 'DELETE' });
        } catch {
          // Non-fatal — the dashboard list is a UX nicety, not data
          // integrity; a stale draft can be cleared from the dashboard.
        }
        // post-free reports which no-charge path it took so /success can say
        // "free during our launch period" vs "posted with your 5-post pack".
        // `?free=true` remains the fallback the success page still honours
        // for older callers.
        const postedMode = result.mode === 'pack' || result.mode === 'promo' ? result.mode : null;
        router.push(postedMode ? `/success?mode=${postedMode}` : '/success?free=true');
      } else if (result.requiresPayment) {
        // Next post is a paid rung — fire the P7 funnel event with the quote
        // post-free returned, then redirect to checkout
        const domain = (formData.contactEmail || '').split('@')[1] || 'unknown';
        trackFreePostLimitHit(domain, {
          mode: result.mode ?? quotaStatus?.mode,
          tier: result.tier ?? quotaStatus?.tier,
          price: result.price ?? quotaStatus?.price,
        });
        // F3: don't route into a checkout that cannot complete. When paid
        // posting is off (flag or Stripe unconfigured) the checkout page's
        // Pay button would only ever 503 — surface the state here instead.
        if (paidPostingAvailable === false) {
          setError(
            'Your next post requires payment, and paid posting is not open yet. ' +
            'Your job details are saved. Contact support and we will notify you when checkout is available.'
          );
        } else {
          router.push('/post-job/checkout');
        }
      } else {
        setError(result.error || 'Failed to post job');
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (loading || !formData) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '80px 0' }}>
        <div style={{
          width: '36px', height: '36px', borderRadius: '50%',
          border: '3px solid #E5E7EB', borderTopColor: '#BE185D',
          animation: 'spin 0.8s linear infinite',
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const salary = formatSalary(formData.salaryMin, formData.salaryMax, formData.salaryPeriod);
  // isFeatured mirrors what post-free/create-checkout actually write for
  // standard-tier rows (false — the DB flag is reserved for a future premium
  // tier). The visible "Featured" badge every employer post is sold
  // (Terms §7, /pricing, /faq) is keyed on sourceType='employer' inside
  // <JobCard> (restored 2026-07-28), so the card preview below shows it
  // exactly as candidates will see it. Ranking above aggregator content
  // comes from the EmployerJob relation (see lib/utils/job-sort.ts).
  const isFeatured = false;

  // Build a Job-shaped object from form data so we can render the REAL <JobCard>
  // for the listing-card preview. This guarantees pixel parity with what the
  // candidate will see — no hand-rolled re-implementation that drifts.
  // ID is a placeholder (`preview`) since the job doesn't exist yet; the card's
  // save/applied/viewed hooks read from localStorage by ID and will simply
  // return false. The wrapping <div pointerEvents:none> below blocks navigation
  // on the inner <Link>.
  const previewJob: Job = {
    id: 'preview',
    title: formData.title || 'Untitled Job',
    slug: 'preview',
    employer: formData.companyName || 'Your Company',
    location: formData.location || 'Remote',
    jobType: formData.jobType || null,
    mode: formData.mode || null,
    experienceLevel: null,
    minYearsExperience: formData.minYearsExperience ?? null,
    maxYearsExperience: formData.maxYearsExperience ?? null,
    newGradFriendly: formData.newGradFriendly ?? false,
    experienceQualifier: formData.experienceQualifier?.trim() || null,
    experienceLabel: deriveExperienceLabel({
      minYearsExperience: formData.minYearsExperience ?? null,
      maxYearsExperience: formData.maxYearsExperience ?? null,
      newGradFriendly: formData.newGradFriendly ?? false,
    }),
    description: formData.description || '',
    descriptionSummary: null,
    salaryRange: null,
    minSalary: formData.salaryMin ?? null,
    maxSalary: formData.salaryMax ?? null,
    salaryPeriod: formData.salaryPeriod || null,
    city: null,
    state: null,
    stateCode: null,
    country: 'US',
    isRemote: formData.mode === 'Remote',
    isHybrid: formData.mode === 'Hybrid',
    normalizedMinSalary: formData.salaryMin ?? null,
    normalizedMaxSalary: formData.salaryMax ?? null,
    salaryIsEstimated: false,
    salaryConfidence: null,
    displaySalary: salary,
    applyLink: formData.applyOnPlatform ? null : (formData.applyUrl || null),
    applyOnPlatform: !!formData.applyOnPlatform,
    isFeatured,
    isPublished: true,
    // The check is added once we confirm the company, not on posting or
    // payment, so the preview does not promise it.
    isVerifiedEmployer: false,
    sourceType: 'employer',
    sourceProvider: null,
    sourceSite: null,
    externalId: null,
    originalPostedAt: new Date(),
    viewCount: 0,
    applyClickCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    expiresAt: null,
    companyId: null,
    companyLogoUrl: formData.companyLogoUrl || null,
  };

  // Signed out: the draft is on this device, but publishing needs an employer
  // account, so the page offers one before the post-free call that would
  // only answer 401.
  const needsLogin = quotaStatus?.eligible === false && quotaStatus.reason === 'unauthenticated';
  const willBeFree = quotaStatus?.eligible === true && quotaStatus.willBeFree === true;
  // Mode is only trusted from an eligible answer that still holds (a promo
  // answer only while the promo runs, see currentQuote above); anything else
  // renders the neutral "Live for N days" headline (no price guessed, no
  // promo claimed).
  const postingMode = quotaStatus?.eligible === true ? quotaStatus.mode : undefined;
  const listingDays = quotaStatus?.durationDays ?? config.durationDays;
  // The credits this post leaves, when the quote carries the pack.
  const pack = postingMode === 'pack' ? quotaStatus?.pack : undefined;
  const packPostsLeftAfter = pack ? Math.max(0, pack.remaining - 1) : null;
  const packageHeadline = postingMode === 'promo'
    ? `Free through ${config.promoEndsLabel}, live for ${listingDays} days`
    : postingMode === 'pack'
      ? `From your ${config.packPosts}-post pack, live for ${listingDays} days`
      : postingMode === 'intro'
        ? `$${config.introPrice} today, the intro price for your first post`
        : postingMode === 'paid'
          ? `$${config.postingPrice}, live for ${listingDays} days`
          : `Live for ${listingDays} days`;
  const packageDetails = `Featured badge · Top placement · ${config.limits.candidateUnlocksPerPosting} candidate unlocks · ${config.limits.inmailsPerPosting} InMails · Applicant analytics`;

  // ─── Price disclosure (content audit P2 #16) ────────────────────────────
  // The quota API is the authority on whether THIS post is free; until it
  // answers, `willBePaid` stays false and the neutral copy below shows no
  // price rather than guessing one. Nobody should discover the charge for
  // the first time on the Stripe page — the primary button label carries it.
  // The amount comes from the quote (intro vs pro rung); config.postingPrice
  // is only the fallback for a payload that predates the ladder.
  const quotaKnown = quotaStatus?.eligible === true;
  const willBePaid = quotaKnown && quotaStatus?.willBeFree === false;
  const paidPrice = willBePaid && typeof quotaStatus?.price === 'number' && quotaStatus.price > 0
    ? quotaStatus.price
    : config.postingPrice;
  const priceLabel = willBeFree
    ? 'Free'
    : willBePaid
      ? `$${paidPrice}`
      : null;
  // No "$0" lead on the no-charge captions (house copy rule: never print $0).
  // The price label beside them already reads "Free", so the caption only
  // has to say why.
  const priceCaption = postingMode === 'promo'
    ? `Every post is free during our launch period through ${config.promoEndsLabel}. No credit card required.`
    : postingMode === 'pack'
      ? 'Included in your post pack.'
      : willBePaid
        ? postingMode === 'intro'
          ? `One-time charge · secure Stripe checkout · every post after this one is $${config.postingPrice}`
          : 'One-time charge · secure Stripe checkout'
        : null;
  const primaryCtaLabel = willBePaid
    ? `Continue to Payment: $${paidPrice}`
    : 'Looks Good, Post Job';

  return (
    <div className="preview-page" style={{ background: 'var(--be-cream)', minHeight: '100vh', paddingLeft: '16px', paddingRight: '16px' }}>
      <div style={{ maxWidth: '780px', margin: '0 auto' }}>

        {/* Header */}
        <div style={{ marginBottom: '20px', textAlign: 'center' }}>
          <h1 style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', margin: 0 }}>
            Preview Your Job Post
          </h1>
        </div>

        {/* Up-front account prompt for a signed-out visitor, surfaced BEFORE
            the publish button so a doomed post-free call never happens. */}
        {needsLogin && (
          <div style={{ ...cardBase, padding: '16px 20px', marginBottom: '16px', background: '#FFFBEB', border: '1px solid #FDE68A' }}>
            <p style={{ fontSize: '14px', fontWeight: 700, color: '#92400E', margin: '0 0 4px' }}>
              Create your employer account to publish this post.
            </p>
            <p style={{ fontSize: '13px', color: '#92400E', margin: '0 0 12px', lineHeight: 1.5 }}>
              Your draft is saved on this device. Once your account is ready you come straight back here to publish it.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              <Link href={SIGNUP_TO_PUBLISH_HREF} onClick={() => trackPostJobAccountClick('signup')} style={{
                ...clayBtn, padding: '10px 20px', fontSize: '13px', textDecoration: 'none',
                background: 'linear-gradient(145deg, #BE185D, #9D174D)', color: '#fff',
                boxShadow: '4px 4px 10px rgba(190,24,93,0.2), inset 1px 1px 2px rgba(255,255,255,0.15)',
              }}>
                Create employer account
              </Link>
              <Link href={LOGIN_TO_PUBLISH_HREF} onClick={() => trackPostJobAccountClick('login')} style={{
                ...clayBtn, padding: '10px 20px', fontSize: '13px', textDecoration: 'none',
                background: '#FFFFFF', color: '#92400E', border: '1px solid #FDE68A',
              }}>
                I have an account: log in
              </Link>
            </div>
          </div>
        )}

        {/* Section 1: Card Preview — uses the REAL <JobCard> component so this
            is pixel-identical to what candidates see in jobs listings.
            pointerEvents:none disables the card's <Link>/buttons in preview. */}
        <div className="preview-section" style={{ ...cardBase, padding: '24px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 700, color: '#1A2E35', margin: 0 }}>How it appears in listings</h2>
            <span style={{ ...clayPill, background: '#F5F6F8', color: '#B0BEC5', fontSize: '10px', fontWeight: 700, letterSpacing: '0.5px' }}>PREVIEW</span>
          </div>

          <div className="preview-frame" style={{
            padding: '20px', borderRadius: '16px',
            background: 'var(--be-cream)',
            border: '2px dashed rgba(0,0,0,0.08)',
            overflow: 'hidden',
          }}>
            <div style={{ pointerEvents: 'none' }}>
              <JobCard job={previewJob} viewMode="grid" />
            </div>
          </div>
        </div>

        {/* Section 2: Job detail page — mirrors `app/jobs/[slug]/page.tsx` main column.
            Keep this in visual sync when the detail page changes. The chrome is
            identical (typography, logo size, badge styles, salary color, "About
            this role" card) so what employers see here is what candidates will see. */}
        <div className="preview-section" style={{ ...cardBase, padding: '24px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 700, color: '#1A2E35', margin: 0 }}>Job detail page</h2>
            <span style={{ ...clayPill, background: '#F5F6F8', color: '#B0BEC5', fontSize: '10px', fontWeight: 700, letterSpacing: '0.5px' }}>PREVIEW</span>
          </div>

          {/* Faux-window framed exactly like the live page background */}
          <div className="preview-frame" style={{
            borderRadius: '16px',
            backgroundColor: 'var(--be-cream)', // matches live page (and navbar)
            border: '2px dashed rgba(0,0,0,0.08)',
            padding: '20px',
            overflow: 'hidden',
          }}>
            {/* ─── Header card ─── */}
            <div style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid rgba(0,0,0,0.06)',
              borderRadius: '20px',
              boxShadow: '6px 6px 12px rgba(0,0,0,0.06), -2px -2px 8px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6)',
              padding: '24px 24px 28px',
              marginBottom: '20px',
              position: 'relative',
            }}>
              {/* Title */}
              <h1 style={{
                fontSize: 'clamp(24px, 4vw, 36px)',
                fontWeight: 800,
                fontFamily: 'var(--font-lora), Georgia, serif',
                color: '#1A2E35',
                marginBottom: '16px',
                marginTop: 0,
                lineHeight: 1.2,
                paddingRight: '40px',
              }}>{formData.title}</h1>

              {/* Company Info Row: Logo + Name + Location */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px', flexWrap: 'wrap' }}>
                {formData.companyLogoUrl && (
                  <img
                    src={formData.companyLogoUrl}
                    alt={`${formData.companyName} logo`}
                    style={{
                      width: '52px', height: '52px',
                      borderRadius: '14px',
                      objectFit: 'contain',
                      border: '1px solid rgba(0,0,0,0.06)',
                      flexShrink: 0,
                      boxShadow: '2px 2px 6px rgba(0,0,0,0.05)',
                    }}
                  />
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '20px', fontWeight: 600, color: '#5A6B73' }}>{formData.companyName}</span>
                  <span style={{ color: '#B0BEC5', fontSize: '18px', lineHeight: 1 }}>·</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '14px', color: '#5A6B73' }}>
                    <MapPin size={14} style={{ color: '#BE185D', flexShrink: 0 }} />
                    {formData.location}
                  </span>
                </div>
              </div>

              {/* Badges Row. No "Featured" pill here on purpose: this mock
                  mirrors app/jobs/[slug]/page.tsx, which renders no Featured
                  pill on the detail header. The Featured badge employers are
                  sold appears on the listing card — see the real <JobCard>
                  preview above (badge restored 2026-07-28). */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '16px' }}>
                {/* No Verified Employer pill: the check comes from confirming
                    the company at /admin/verify-employers, never from posting. */}
                {formData.jobType && (
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: '4px',
                    padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 600,
                    backgroundColor: '#F3F4F6', color: '#374151',
                    border: '1px solid rgba(0,0,0,0.08)',
                  }}>
                    <Briefcase size={12} /> {formData.jobType}
                  </span>
                )}
                {formData.mode && (
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: '4px',
                    padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 600,
                    backgroundColor: '#F3F4F6', color: '#374151',
                    border: '1px solid rgba(0,0,0,0.08)',
                  }}>
                    <Monitor size={12} /> {formData.mode}
                  </span>
                )}
              </div>

              {/* Salary */}
              {salary && (
                <p style={{
                  fontSize: 'clamp(20px, 4vw, 30px)',
                  fontWeight: 800,
                  color: '#1d4ed8',
                  margin: 0,
                }}>{salary}</p>
              )}
            </div>

            {/* ─── Description card ─── */}
            <div style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid rgba(0,0,0,0.06)',
              boxShadow: '6px 6px 12px rgba(0,0,0,0.06), -2px -2px 8px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6)',
              padding: '24px 28px',
              marginBottom: '20px',
              overflow: 'hidden',
            }}>
              <h2 style={{
                fontSize: '22px',
                fontWeight: 700,
                fontFamily: 'var(--font-lora), Georgia, serif',
                color: '#1A2E35',
                marginBottom: '16px',
                marginTop: 0,
              }}>About this role</h2>

              <div className="prose prose-gray max-w-none">
                <div
                  className="job-description-html"
                  style={{ color: '#4A5568', wordBreak: 'break-word', overflowWrap: 'anywhere', overflow: 'hidden' }}
                  dangerouslySetInnerHTML={{ __html: sanitizeHtmlContent(formData.description) }}
                />
              </div>

              {formData.benefits && formData.benefits.length > 0 && (
                <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
                  <h3 style={{ fontSize: '17px', fontWeight: 700, color: '#1A2E35', margin: '0 0 10px' }}>Benefits & Perks</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {formData.benefits.map((b) => (
                      <span key={b} style={{ ...clayPill, background: '#D1FAE5', color: '#059669', fontSize: '12px' }}>✓ {b}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ─── Apply card (mimics sidebar on detail page) ─── */}
            <div style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '24px',
              border: '1px solid rgba(255,255,255,0.6)',
              boxShadow: '8px 8px 20px rgba(0,0,0,0.08), -4px -4px 12px rgba(255,255,255,0.9), inset 2px 2px 4px rgba(255,255,255,0.6), inset -1px -1px 2px rgba(0,0,0,0.02)',
              padding: '24px',
            }}>
              {formData.applyOnPlatform ? (
                <div style={{
                  ...clayBtn,
                  width: '100%', justifyContent: 'center',
                  background: 'linear-gradient(145deg, #BE185D, #9D174D)', color: '#fff',
                  boxShadow: '4px 4px 10px rgba(190,24,93,0.2), inset 1px 1px 2px rgba(255,255,255,0.15)',
                }}>Apply Now</div>
              ) : (
                <a href={formData.applyUrl} target="_blank" rel="noopener noreferrer" style={{
                  ...clayBtn,
                  width: '100%', justifyContent: 'center',
                  background: 'linear-gradient(145deg, #BE185D, #9D174D)', color: '#fff',
                  boxShadow: '4px 4px 10px rgba(190,24,93,0.2), inset 1px 1px 2px rgba(255,255,255,0.15)',
                  textDecoration: 'none',
                }}>
                  Apply Now <ExternalLink size={16} />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Section 3: Features Summary + price. The price is disclosed HERE,
            on the step before checkout — employers used to reach the Stripe
            page without ever having seen a number on this board (P2 #16). */}
        <div style={{ ...cardBase, padding: '20px', marginBottom: '24px', background: '#FDF2F8', border: '1px solid #FBCFE8' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '40px', height: '40px', borderRadius: '12px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'linear-gradient(145deg, #BE185D, #9D174D)',
              boxShadow: '3px 3px 8px rgba(190,24,93,0.2)',
              flexShrink: 0,
            }}>
              <Check size={18} color="#fff" />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <p style={{ fontSize: '15px', fontWeight: 700, color: '#1A2E35', margin: 0 }}>{packageHeadline}</p>
              <p style={{ fontSize: '12px', color: '#6B7F8A', margin: '2px 0 0' }}>{packageDetails}</p>
              {pack && packPostsLeftAfter !== null && (
                <p style={{ fontSize: '11px', color: '#BE185D', margin: '4px 0 0', fontWeight: 600 }}>
                  {packPostsLeftAfter} of {pack.total} pack posts left after this one
                </p>
              )}
            </div>
            {priceLabel && (
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <p style={{ fontSize: '22px', fontWeight: 800, color: '#9D174D', margin: 0, lineHeight: 1.1 }}>
                  {priceLabel}
                </p>
                <p style={{ fontSize: '11px', color: '#6B7F8A', margin: '2px 0 0' }}>
                  {willBeFree ? 'today' : 'one-time'}
                </p>
              </div>
            )}
          </div>
          {priceCaption && (
            <p style={{ fontSize: '11.5px', color: '#6B7F8A', margin: '10px 0 0', lineHeight: 1.5 }}>
              {priceCaption}
              {willBePaid && (
                <>
                  {' · '}All sales are final (<Link href="/terms" style={{ color: '#BE185D', textDecoration: 'underline' }}>Terms §8</Link>).
                </>
              )}
            </p>
          )}
        </div>

        {/* F3: upfront warning — this employer's next post requires payment
            but paid posting isn't open yet, so publishing today is impossible.
            Shown BEFORE they click, matching the /post-job pre-form gate. */}
        {paidPostingAvailable === false && quotaStatus?.eligible === true && quotaStatus.willBeFree === false && (
          <div style={{ ...cardBase, padding: '14px 18px', marginBottom: '16px', background: '#FFFBEB', border: '1px solid #FDE68A' }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#92400E', margin: 0 }}>
              Your next post requires payment. Paid posting is coming soon
              but is not open yet, so this job cannot be published today. Your
              draft stays saved.
            </p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{ ...cardBase, padding: '14px 18px', marginBottom: '16px', background: '#FEF2F2', border: '1px solid #FECACA' }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#DC2626', margin: 0 }}>{error}</p>
          </div>
        )}

        {/* Action Buttons. position: sticky never engaged here: app/globals.css
            gives body overflow-x: hidden, which makes body a scroll container
            that never scrolls, so the bar stayed at the end of the page and
            sat below the fold on phones. Below md the bar is fixed just above
            the BottomNav instead; from md up it stays in normal flow at the
            end of the preview (the footer is visible there and must not be
            covered). */}
        <div className="preview-action-bar" style={{
          ...cardBase, padding: '16px 20px',
          display: 'flex', flexDirection: 'row', gap: '12px',
        }}>
          <button onClick={handleBack} disabled={isLoading} className="preview-btn" style={{
            ...clayBtn, flex: 1, justifyContent: 'center',
            background: '#F5F6F8', color: '#6B7F8A',
          }}>
            <ChevronLeft size={16} /> Back to Edit
          </button>
          {/* A signed-out visitor cannot publish yet: post-free needs an
              employer account. Send them to create one instead (most are new
              employers; the prompt above also offers login), and say so on
              the button rather than offering a publish that would fail. */}
          {needsLogin ? (
            <Link href={SIGNUP_TO_PUBLISH_HREF} onClick={() => trackPostJobAccountClick('signup')} className="preview-btn-primary" style={{
              ...clayBtn, flex: 1, justifyContent: 'center', textDecoration: 'none',
              background: 'linear-gradient(145deg, #BE185D, #9D174D)', color: '#fff',
              boxShadow: '4px 4px 12px rgba(190,24,93,0.25), inset 1px 1px 2px rgba(255,255,255,0.15)',
            }}>
              Create account to publish <ChevronRight size={16} />
            </Link>
          ) : (
            <button onClick={handleContinue} disabled={isLoading} className="preview-btn-primary" style={{
              ...clayBtn, flex: 1, justifyContent: 'center',
              background: 'linear-gradient(145deg, #BE185D, #9D174D)', color: '#fff',
              boxShadow: '4px 4px 12px rgba(190,24,93,0.25), inset 1px 1px 2px rgba(255,255,255,0.15)',
              opacity: isLoading ? 0.6 : 1,
            }}>
              {isLoading ? (
                <><Loader2 size={16} className="animate-spin" /> Processing...</>
              ) : (
                <>{primaryCtaLabel} <ChevronRight size={16} /></>
              )}
            </button>
          )}
        </div>
      </div>

      <style>{`
        .preview-page { padding-bottom: 80px; }
        @media (max-width: 767.98px) {
          /* BottomNav is fixed at 64px plus the safe area below md. */
          .preview-action-bar {
            position: fixed;
            left: 16px;
            right: 16px;
            bottom: calc(76px + env(safe-area-inset-bottom));
            z-index: 40;
          }
          /* Clearance so the last preview card scrolls clear of the fixed bar
             (bar with wrapped button labels plus its gap). MainContent's
             pb-20 already clears the BottomNav itself. */
          .preview-page { padding-bottom: 140px; }
        }
        /* A phone: the frames around the job give it back their padding, and
           the bar's button labels stay on one line. */
        @media (max-width: 760px) {
          .preview-section { padding: 16px 8px !important; }
          .preview-frame { padding: 4px !important; }
          .preview-action-bar { bottom: calc(var(--bottom-nav-h, 82px) + 8px); padding: 10px 12px !important; gap: 8px !important; flex-wrap: wrap; }
          .preview-btn, .preview-btn-primary { flex: 1 1 auto !important; padding: 12px 10px !important; gap: 4px !important; font-size: 13px !important; white-space: nowrap; }
          .preview-action-bar svg:not(.animate-spin) { display: none; }
        }
        .preview-btn:hover { transform: translateY(-1px); }
        .preview-btn-primary:hover { transform: translateY(-1px); box-shadow: 6px 6px 16px rgba(190,24,93,0.3), inset 1px 1px 2px rgba(255,255,255,0.15) !important; }
      `}</style>
    </div>
  );
}
