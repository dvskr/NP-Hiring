'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { MapPin, CheckCircle, Eye, Bookmark, ExternalLink, BadgeCheck, Zap, Mail } from 'lucide-react';
import { slugify, getJobFreshness } from '@/lib/utils';
import { Job } from '@/lib/types';
import useAppliedJobs from '@/lib/hooks/useAppliedJobs';
import useSavedJobs from '@/lib/hooks/useSavedJobs';
import { useViewedJobs } from '@/lib/hooks/useViewedJobs';
import Badge from '@/components/ui/Badge';
import MessageEmployerModal from '@/components/jobs/MessageEmployerModal';
import { brand } from '@/config/brand';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl;

// Direct-hire vs staffing-agency badge (teardown A6). The label comes from
// Company.recruitmentType — a HUMAN admin classification, never inferred — and
// callers whose query joins the company relation pass it through as
// `companyRecruitmentType`. Optional on purpose: surfaces that don't fetch it
// render no badge at all (unclassified and unknown both look like nothing —
// never a guess). Labels are shared with the /jobs facet and the company
// profile via lib/filters.ts so the three surfaces can't drift.
import { RECRUITMENT_TYPE_LABELS, type RecruitmentTypeValue } from '@/lib/filters';
import { normalizeDisplaySalary } from '@/lib/salary-display';
// Employer-authored employer and location strings often carry dashes as
// separators ("Remote - USA"). They stay raw in the row; every visible render
// point goes through displayText so the card never prints a dash
// (lib/display-text.ts). The title has its own reader, displayJobTitle: a
// feed's breadcrumb, its "Job in <state>" tail and its dashes are dropped
// from what the card prints, never from the stored row.
import { displayText } from '@/lib/display-text';
import { displayJobTitle } from '@/lib/display-job-title';
import { shortEmployerLabel } from '@/lib/employer-display';
// GA4 select_item is the only event that joins a list impression to the
// detail-page view, so without it no click-through rate can be computed for
// any listing surface on the board.
import { trackJobClick } from '@/lib/analytics';
import { buildTrackedJobItem } from '@/components/analytics/ViewTrackers';

type JobCardJob = Job & {
  companyRecruitmentType?: RecruitmentTypeValue | null;
};

interface JobCardProps {
  job: JobCardJob;
  viewMode?: 'grid' | 'list';
  /**
   * GA4 list attribution, supplied by whichever surface renders the list:
   * only it knows which list this is and where the card sits in it. Both
   * are needed together, because a select_item carrying one of them cannot
   * be joined back to the matching view_item_list. Omit them and the card
   * tracks nothing, which is the honest outcome: a guessed list name would
   * silently corrupt the click-through rate the event exists to measure.
   *
   * Every list that renders this card passes both, and each list surface
   * mounts a view_item_list under the same name (/jobs mounts its impression
   * in app/jobs/page.tsx, and in app/jobs/JobsPageClient.tsx for rows only
   * the client fetched). tests/regressions/ga-list-clicks.test.ts fails on
   * a list render that omits them and names the single-card renders, such
   * as the post-job preview, that must not pass them.
   *
   * listIndex is the card's absolute position across pages, so page 2
   * continues from page 1 instead of restarting at zero, and it must equal
   * the impression tracker's indexOffset plus the card's position on the
   * page. A surface that renders listIndex={skip + i} mounts its
   * JobListViewTracker with indexOffset={skip} (cardListOffset on /jobs),
   * so view_item_list and select_item report the same position for the
   * same card. ga-list-clicks.test.ts pins that the two offsets match.
   */
  listName?: string;
  listIndex?: number;
}

/** Neutral badge label for a classified company; null hides the badge. */
function recruitmentBadgeLabel(job: JobCardJob): string | null {
  const value = job.companyRecruitmentType;
  if (value !== 'direct_hire' && value !== 'staffing_agency') return null;
  return RECRUITMENT_TYPE_LABELS[value];
}

// Helper to safely strip HTML (works on server and client)
function stripHtml(html: string | null | undefined): string {
  if (!html) return '';
  // Decode entities first
  const decoded = html
    .replace(/&nbsp;/g, ' ')
    .replace(/&#160;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&[a-zA-Z]+;/g, ' ');

  // Then strip tags
  return decoded.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// Helper to build a salary string when displaySalary is missing
function buildSalaryDisplay(job: Job): string | null {
  if (job.displaySalary) return normalizeDisplaySalary(job.displaySalary);
  const min = job.normalizedMinSalary;
  const max = job.normalizedMaxSalary;
  if (!min && !max) return job.salaryRange || null;
  const fmt = (n: number) => {
    if (n >= 1000) return `$${(n / 1000).toFixed(0)}K`;
    return `$${n.toLocaleString()}`;
  };
  const period = job.salaryPeriod === 'hourly' ? '/hr' : '/yr';
  if (min && max && min !== max) return `${fmt(min)} to ${fmt(max)}${period}`;
  if (min) return `${fmt(min)}${period}`;
  if (max) return `${fmt(max)}${period}`;
  return null;
}

// The apply label comes from lib/direct-apply.ts so the card and the detail
// page's ApplyButton describe the same route. An external job is never
// labelled "Direct Apply": its application continues on another site.
import { applyCtaLabel, cardApplyLabel, resolveApplyRoute } from '@/lib/direct-apply';
import { withApplyIntent } from '@/lib/apply-intent';
import { safeApplyHref } from '@/components/jobs/safe-external-href';
// Render-time experience-label override so residency/fellowship/
// training-program jobs always show "New grad welcome" — even when
// the inference regex previously mis-extracted "5 years" from
// "5 years of accredited training" in the description.
import { effectiveExperienceLabel, effectiveNewGradFriendly } from '@/lib/experience-label';

function JobCard({ job, viewMode = 'grid', listName, listIndex }: JobCardProps) {
  const { isApplied } = useAppliedJobs();
  const { isSaved, saveJob, removeJob } = useSavedJobs();
  const { isViewed, markAsViewed, isHydrated } = useViewedJobs();
  const router = useRouter();
  const [showMessageModal, setShowMessageModal] = useState(false);
  // Only employer-posted jobs can be messaged — aggregated rows have no
  // recipient in our system. Computed once per render.
  const canMessageEmployer = job.sourceType === 'employer';
  const saved = isSaved(job.id);
  const applied = isApplied(job.id);
  // Prefer the stored, immutable slug. Recomputing from title every render
  // means a future title edit would silently change the URL the card points
  // at — slugify is the legacy-row fallback only.
  const jobSlug = job.slug || slugify(job.title, job.id);
  const jobUrl = `/jobs/${jobSlug}`;
  const fullJobUrl = `${BASE_URL}/jobs/${jobSlug}`;
  // Compose a descriptive accessible name for the outer Link wrapper. The
  // visible <h3> carries the job title, but employer and location only live
  // in styled badge spans — screen readers and Google's accessibility-tree
  // parser miss them. The aria-label fills in city/state context so the
  // link's purpose is clear (audit 07 M-1).
  const displayTitle = displayJobTitle(job.title);
  const displayEmployer = displayText(job.employer);
  const cardLocation = displayText(job.isRemote
    ? 'Remote'
    : (job.city && job.state ? `${job.city}, ${job.state}` : (job.state || job.location || '')));
  const cardAriaLabel = `${displayTitle} at ${displayEmployer}${cardLocation ? `, ${cardLocation}` : ''}`;
  // S5 fix (2026-06-01): getJobFreshness computes against `new Date()`,
  // which differs by milliseconds-to-seconds between server SSR and the
  // hydration tick on the client — producing strings like "Posted today"
  // server-side and "Posted yesterday" client-side, which fires React
  // hydration error #418 (the most common error reported in production
  // logs). Mount-guard: emit empty server-side, swap to live label after
  // hydration. isHydrated is already wired via useViewedJobs() above.
  const freshness = isHydrated ? getJobFreshness(job) : '';
  const shareTitle = `${displayTitle} at ${displayEmployer}`;
  const shareDescription = `Check out this ${brand.niche.short} job: ${displayTitle} at ${displayEmployer}`;
  const viewed = isHydrated && isViewed(jobSlug);
  const easyApply = job.applyOnPlatform === true;
  // The card's Apply button. Only a safe http(s) or mailto: link counts as an
  // external apply path, the same test the job page uses. The visible label
  // is compact ("Easy Apply" or "Apply"); the full wording ("Apply on
  // employer site") is its accessible name and tooltip.
  const applyTarget = {
    applyLink: easyApply ? job.applyLink : safeApplyHref(job.applyLink),
    sourceType: job.sourceType,
    applyOnPlatform: easyApply,
  };
  const applyLabel = cardApplyLabel(applyTarget);
  const applyName = applyCtaLabel(applyTarget);
  const applyTitle = resolveApplyRoute(applyTarget) === 'employer-site' ? applyName : undefined;
  const applyIntentUrl = withApplyIntent(jobUrl) ?? jobUrl;
  // Every employer post — free or paid — is sold a "Featured badge" on the
  // listing card (Terms §7, /pricing + /faq feature lists, post-job page,
  // onboarding/confirmation emails). The visible badge was retired
  // 2026-05-16, which silently broke that promise for paying employers;
  // restored 2026-07-28 keyed on the same signal as the accent border:
  // sourceType='employer' covers all employer posts (their rows are created
  // with isFeatured:false while the DB flag is reserved for a future premium
  // tier), and job.isFeatured additionally honors admin-featured listings.
  const showFeaturedBadge = job.isFeatured || job.sourceType === 'employer';

  // Fires select_item for a card opened from a named list. Both halves of
  // the attribution must be present: see the listName/listIndex prop note.
  // Every route out of the card that lands on the job detail page calls
  // this, and they are mutually exclusive (the Apply handler stops
  // propagation), so a single click can never be counted twice.
  const trackListClick = () => {
    if (!listName || typeof listIndex !== 'number') return;
    trackJobClick(
      buildTrackedJobItem({
        id: job.id,
        title: job.title,
        employer: job.employer,
        jobType: job.jobType,
        stateCode: job.stateCode,
        sourceProvider: job.sourceProvider,
        normalizedMinSalary: job.normalizedMinSalary,
      }),
      listName,
      listIndex,
    );
  };

  // Card Apply (Easy Apply or external) → the job page with ?apply=1.
  // Applying requires an account (owner decision 2026-09), so the card never
  // opens the employer's site itself: the job page shows a signed-out
  // visitor the sign-up or log-in gate, and a signed-in one the Easy Apply
  // form or the "Continue to employer application" link. Stops the
  // surrounding card link from firing too.
  const handleApplyClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    markAsViewed(jobSlug);
    trackListClick();
    router.push(applyIntentUrl);
  };

  // Clean summary for display
  const cleanSummary = stripHtml(job.descriptionSummary);
  const salaryDisplay = buildSalaryDisplay(job);

  // Truncate long locations: take first part before semicolons, cap at 35 chars
  const shortLocation = (() => {
    if (!job.location) return 'Remote';
    const first = displayText(job.location).split(';')[0].split(',').slice(0, 2).join(',').trim();
    return first.length > 35 ? first.slice(0, 33) + '…' : first;
  })();

  // Mark job as viewed when card is clicked
  const handleCardClick = () => {
    markAsViewed(jobSlug);
    trackListClick();
  };

  const handleMessageClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowMessageModal(true);
  };

  const handleSaveClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (saved) {
      removeJob(job.id);
    } else {
      saveJob(job.id);
    }
  };

  const getJobAgeIndicator = () => {
    const now = new Date();
    // Use original posted date when available, fall back to createdAt
    const postedDate = new Date((job.originalPostedAt || job.createdAt) as unknown as string);
    const ageInMs = now.getTime() - postedDate.getTime();
    const ageInDays = ageInMs / (1000 * 60 * 60 * 24);

    // Skip indicator for jobs < 3 days (the existing "New" badge handles this)
    if (ageInDays < 3) {
      return null;
    } else if (ageInDays < 7) {
      return { text: 'Recent', color: 'var(--bg-tertiary)', textColor: 'var(--color-primary)' };
    }
    return null;
  };

  // S5: getJobAgeIndicator also reads the live clock — keep it behind the same
  // mount-guard as `freshness` so it never runs during SSR / first client render.
  const ageIndicator = isHydrated ? getJobAgeIndicator() : null;

  // Derive correct display mode from boolean fields (mode field can be stale/wrong)
  const displayMode = job.isRemote ? 'Remote' : job.isHybrid ? 'Hybrid' : (job.mode || 'In-Person');

  // List view - Himalayas-style flat rows
  if (viewMode === 'list') {
    // Build dot-separated metadata
    const metaParts: string[] = [];
    if (job.employer) metaParts.push(displayEmployer);
    if (displayMode) metaParts.push(displayMode);
    if (job.location) metaParts.push(displayText(job.location));
    if (salaryDisplay) metaParts.push(salaryDisplay.startsWith('$') ? salaryDisplay : `$${salaryDisplay}`);
    metaParts.push(freshness);

    return (
      <Link href={jobUrl} aria-label={cardAriaLabel} className="block touch-manipulation w-full" onClick={handleCardClick}>
        <div
          // jc-list-card is the hook for the mobile media query in globals.css
          // (jc-list-card responsive overrides) which collapses the row layout
          // to a vertical stack so title + company stay readable when the
          // right-column action buttons would otherwise eat all the row width.
          className="jc-card jc-list-card"
          style={{
            display: 'flex', alignItems: 'flex-start', gap: '16px',
            padding: '18px 22px',
            backgroundColor: '#F7FBF8',
            borderRadius: '20px',
            border: '1px solid rgba(255,255,255,0.5)',
            boxShadow: '8px 8px 20px rgba(0,0,0,0.07), -4px -4px 12px rgba(255,255,255,0.9), inset 2px 2px 4px rgba(255,255,255,0.6), inset -1px -1px 2px rgba(0,0,0,0.02)',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            // Viewed state is carried by the Eye icon, not by dimming: opacity
            // on the whole card pulled every line of text below WCAG AA.
            marginBottom: '12px',
          }}
        >
          {/* Company Logo / Avatar — next/image routes through Next's
              /_next/image proxy so retina screens get a 96/144px AVIF/WebP
              variant generated from the source, regardless of whether the
              employer uploaded a giant PNG or a small WebP. quality=90
              keeps logos crisp; raw <img> + CSS scale produced visible
              softness at 48px on 2x/3x displays. */}
          <div style={{ flexShrink: 0, position: 'relative' }}>
            {job.companyLogoUrl ? (
              <Image
                src={job.companyLogoUrl}
                alt={`${displayEmployer} logo`}
                width={48}
                height={48}
                quality={90}
                sizes="48px"
                loading="lazy"
                style={{
                  width: '48px', height: '48px', borderRadius: '50%',
                  objectFit: 'contain', border: '1px solid var(--border-color)',
                  background: 'var(--bg-tertiary)',
                }}
              />
            ) : (
              <div style={{
                width: '48px', height: '48px', borderRadius: '50%',
                background: `hsl(${(job.employer || '').charCodeAt(0) * 7 % 360}, 40%, 50%)`,
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '18px', fontWeight: 700,
              }}>
                {(job.employer || '?')[0].toUpperCase()}
              </div>
            )}
            {job.isVerifiedEmployer && (
              <div style={{
                position: 'absolute', bottom: '-2px', right: '-2px',
                background: '#fff', borderRadius: '50%', width: '16px', height: '16px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
              }}>
                <BadgeCheck size={16} fill="#1d9bf0" color="#ffffff" style={{ margin: 0, padding: 0 }} />
              </div>
            )}
          </div>

          {/* Middle: Title + Company + Badges. maxWidth: on a phone the
              card stacks (jc-list-card in globals.css) with items at the
              start, so this column took the width of its one-line title and
              ran past the card, cut mid-letter; capped, the title ends in an
              ellipsis inside the card. */}
          <div style={{ flex: 1, minWidth: 0, maxWidth: '100%' }}>
            {/* Title */}
            <h3 style={{
              fontSize: '18px', fontWeight: 700,
              fontFamily: 'var(--font-lora), Georgia, serif',
              color: 'var(--text-primary)',
              margin: '0 0 3px', lineHeight: 1.3,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {displayTitle}
            </h3>
            {/* Company · Location. Inline on one line so the row reads
                "Sol Mental Health · Washington, DC". Both halves truncate
                with ellipsis if they overflow the available width — the
                middle-dot separator only renders when we actually have a
                location to show. */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', margin: '0 0 8px', minWidth: 0 }}>
              <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: 1, minWidth: 0 }}>
                {displayEmployer}
              </p>
              {shortLocation && (
                <>
                  <span aria-hidden style={{ color: 'var(--text-tertiary, #8A9BA6)', fontSize: '14px', flexShrink: 0 }}>·</span>
                  <p style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: 1, minWidth: 0 }}>
                    <MapPin size={12} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                    {shortLocation}
                  </p>
                </>
              )}
            </div>

            {/* Salary + Type + Mode + Experience. Location moved up beside
                the company name (above), so it's no longer a chip here. */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
              {salaryDisplay && (
                <Badge variant="salary" size="sm">
                  {salaryDisplay.startsWith('$') ? salaryDisplay : `$${salaryDisplay}`}
                </Badge>
              )}
              {showFeaturedBadge && (
                <Badge variant="featured" size="sm">★ Featured</Badge>
              )}
              {job.jobType && <Badge variant="outline" size="sm">{job.jobType}</Badge>}
              {displayMode && <Badge variant="outline" size="sm">{displayMode}</Badge>}
              {recruitmentBadgeLabel(job) && (
                <Badge variant="outline" size="sm">{recruitmentBadgeLabel(job)}</Badge>
              )}
              {(() => {
                const label = effectiveExperienceLabel(job);
                if (!label) return null;
                return (
                  <Badge variant={effectiveNewGradFriendly(job) ? 'success' : 'outline'} size="sm">
                    {label}
                  </Badge>
                );
              })()}
            </div>

            {/* Status Badges — "New" badge intentionally removed (was visual
                noise at our scale; recency is already implied by the
                "Posted X ago" label). The Applied badge stays as a clear
                state signal for the candidate. */}
            {applied && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: 600, background: '#A7F3D0', color: '#065F46', border: '1px solid rgba(255,255,255,0.5)', boxShadow: '4px 4px 10px rgba(16,185,129,0.12), -2px -2px 6px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.7), inset -1px -1px 2px rgba(0,0,0,0.03)' }}>✓ Applied</span>
              </div>
            )}


          </div>

          {/* Right: Save + View Job */}
          <div className="jc-list-actions" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px', flexShrink: 0 }}>
            <div className="jc-list-action-row" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {viewed && !applied && <span title="Viewed" className="flex"><Eye size={18} color="var(--text-tertiary)" /></span>}
              <button
                onClick={handleSaveClick}
                style={{
                  padding: '8px 16px', borderRadius: '14px',
                  fontSize: '13px', fontWeight: 600,
                  color: saved ? '#9D174D' : '#374151',
                  backgroundColor: saved ? '#FBCFE8' : '#EDF2EE',
                  border: '1px solid rgba(255,255,255,0.5)',
                  boxShadow: '4px 4px 10px rgba(0,0,0,0.06), -2px -2px 6px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.7), inset -1px -1px 2px rgba(0,0,0,0.03)',
                  cursor: 'pointer', transition: 'all 0.2s',
                  whiteSpace: 'nowrap',
                }}
                className="jc-save-btn"
                aria-label={saved ? 'Saved' : 'Save'}
              >
                {saved ? 'Saved' : 'Save'}
              </button>
              <span
                style={{
                  padding: '8px 16px', borderRadius: '14px',
                  fontSize: '13px', fontWeight: 600,
                  color: '#374151',
                  backgroundColor: '#EDF2EE',
                  border: '1px solid rgba(255,255,255,0.5)',
                  boxShadow: '4px 4px 10px rgba(0,0,0,0.06), -2px -2px 6px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.7), inset -1px -1px 2px rgba(0,0,0,0.03)',
                  whiteSpace: 'nowrap',
                }}
              >
                View Job →
              </span>
              {easyApply ? (
                <button
                  type="button"
                  className="jc-easy-apply-btn"
                  onClick={handleApplyClick}
                  style={{
                    padding: '8px 16px', borderRadius: '14px',
                    fontSize: '13px', fontWeight: 700, color: '#fff',
                    background: 'linear-gradient(135deg, #F472B6, #BE185D)',
                    whiteSpace: 'nowrap',
                    border: '1px solid rgba(255,255,255,0.3)',
                    boxShadow: '4px 4px 10px rgba(190,24,93,0.25), -2px -2px 6px rgba(255,255,255,0.3), inset 2px 2px 4px rgba(255,255,255,0.25), inset -1px -1px 2px rgba(0,0,0,0.08)',
                    cursor: 'pointer', transition: 'all 0.2s ease',
                    display: 'inline-flex', alignItems: 'center', gap: '5px',
                  }}
                >
                  <Zap size={13} fill="currentColor" aria-hidden="true" />
                  Easy Apply
                </button>
              ) : applyLabel && (
                <button
                  type="button"
                  className="jc-apply-btn"
                  onClick={handleApplyClick}
                  aria-label={applyName}
                  title={applyTitle}
                  style={{
                    padding: '8px 16px', borderRadius: '14px',
                    fontSize: '13px', fontWeight: 600, color: '#fff',
                    backgroundColor: '#BE185D', whiteSpace: 'nowrap',
                    border: '1px solid rgba(255,255,255,0.3)',
                    boxShadow: '4px 4px 10px rgba(190,24,93,0.20), -2px -2px 6px rgba(255,255,255,0.2), inset 2px 2px 4px rgba(255,255,255,0.2), inset -1px -1px 2px rgba(0,0,0,0.06)',
                    cursor: 'pointer', transition: 'all 0.2s ease',
                  }}
                >
                  {applyLabel}
                </button>
              )}
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-tertiary)', margin: 0 }}>{freshness}</p>
          </div>
        </div>

        {canMessageEmployer && (
          <MessageEmployerModal
            isOpen={showMessageModal}
            jobId={job.id}
            jobTitle={displayTitle}
            employerName={displayEmployer}
            onClose={() => setShowMessageModal(false)}
          />
        )}

        <style>{`
          .jc-save-btn:hover {
            color: var(--color-primary) !important;
            transform: translateY(-1px);
            box-shadow: 6px 6px 14px rgba(0,0,0,0.08), -3px -3px 8px rgba(255,255,255,0.9), inset 2px 2px 5px rgba(255,255,255,0.7), inset -1px -1px 2px rgba(0,0,0,0.03) !important;
          }
          .jc-apply-btn:hover {
            background-color: #9D174D !important;
            transform: translateY(-2px);
            box-shadow: 6px 6px 16px rgba(190,24,93,0.30), -3px -3px 8px rgba(255,255,255,0.3), inset 2px 2px 4px rgba(255,255,255,0.25), inset -1px -1px 2px rgba(0,0,0,0.08) !important;
          }
          .jc-apply-btn:active {
            transform: translateY(1px);
            box-shadow: inset 3px 3px 6px rgba(0,0,0,0.15), inset -2px -2px 4px rgba(255,255,255,0.1) !important;
          }
        `}</style>
      </Link>
    );
  }

  // Grid view - default vertical card layout
  return (
    <Link href={jobUrl} aria-label={cardAriaLabel} className="block touch-manipulation h-full" onClick={handleCardClick}>
      <div
        className="jc-card"
        style={{
          backgroundColor: '#F7FBF8',
          borderRadius: '22px',
          // All employer-posted jobs get the teal accent border — used to
          // be gated on `isFeatured` but that field is now reserved for
          // a future $299 tier (all current employer posts are
          // isFeatured:false). sourceType='employer' is the correct
          // signal for "paid post by an actual employer" vs aggregated.
          border: job.sourceType === 'employer' ? '2px solid var(--color-primary)' : '1px solid rgba(255,255,255,0.5)',
          padding: '22px',
          display: 'flex', flexDirection: 'column', gap: '12px',
          width: '100%', height: '100%',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          // Viewed state is carried by the Eye icon, not by dimming (WCAG 1.4.3).
          position: 'relative',
          boxShadow: '8px 8px 20px rgba(0,0,0,0.07), -4px -4px 12px rgba(255,255,255,0.9), inset 2px 2px 4px rgba(255,255,255,0.6), inset -1px -1px 2px rgba(0,0,0,0.02)',
        }}
      >
        {/* Row 1: Avatar + Title + Actions */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
          {/* Company Avatar — see grid-view block above for rationale on
              using next/image; same logic applies to the list-view 44px
              variant. */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            {job.companyLogoUrl ? (
              <Image
                src={job.companyLogoUrl}
                alt={`${displayEmployer} logo`}
                width={44}
                height={44}
                quality={90}
                sizes="44px"
                loading="lazy"
                style={{
                  width: '44px', height: '44px', borderRadius: '50%',
                  objectFit: 'contain', border: '1px solid var(--border-color)',
                  background: 'var(--bg-secondary)',
                }}
              />
            ) : (
              <div style={{
                width: '44px', height: '44px', borderRadius: '50%',
                background: `hsl(${(job.employer || '').charCodeAt(0) * 7 % 360}, 40%, 50%)`,
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '17px', fontWeight: 700,
              }}>
                {(job.employer || '?')[0].toUpperCase()}
              </div>
            )}
            {job.isVerifiedEmployer && (
              <div style={{
                position: 'absolute', bottom: '-2px', right: '-2px',
                background: '#fff', borderRadius: '50%', width: '16px', height: '16px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
              }}>
                <BadgeCheck size={16} fill="#1d9bf0" color="#ffffff" style={{ margin: 0, padding: 0 }} />
              </div>
            )}
          </div>

          {/* Title + Company */}
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* paddingRight reserves space for the absolutely-positioned
                Save/Mail icon stack so the title doesn't run under it.
                Salary pill moved to the chip row below 2026-05-22, so this
                only needs to clear the icons (~30-60px) instead of ~110px. */}
            <h3 style={{
              fontSize: '18px', fontWeight: 700,
              fontFamily: 'var(--font-lora), Georgia, serif',
              color: 'var(--text-primary)',
              margin: '0 0 3px', lineHeight: 1.3,
              paddingRight: '70px',
              overflow: 'hidden', textOverflow: 'ellipsis',
              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const,
            }}>
              {displayTitle}
            </h3>
            {/* Company · Location — inline, full row width. Company
                capped at 2 words (when >20 chars) so it never reads as
                "Unified Healing ..." — that ellipsis pattern looked
                worse than a shorter clean name. Location is flex-shrink:
                0 so it never truncates mid-character. No paddingRight
                here: title's 2-line case puts this row below the icons,
                where there's no overlap. Rare 1-line-title cards may
                clip the rightmost ~30px under the bookmark icon but
                that's preferred over starving every row of 50px. */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
              <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)', margin: 0, whiteSpace: 'nowrap', flexShrink: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {/* Short names render in full; a long name is cut to its
                    first two words only when those stand as a name on
                    their own, never "University of" (CQ-16,
                    lib/employer-display.ts). A name that still does not fit
                    beside the location (a narrow card, at 390 or 1024
                    pixels) ends in an ellipsis instead of being cut
                    mid-letter ("Summit Family Heal"). */}
                {shortEmployerLabel(displayEmployer)}
              </p>
              {shortLocation && (
                <>
                  <span aria-hidden style={{ color: 'var(--text-tertiary, #8A9BA6)', fontSize: '14px', flexShrink: 0 }}>·</span>
                  <p style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', margin: 0, whiteSpace: 'nowrap', flexShrink: 0 }}>
                    <MapPin size={12} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                    {shortLocation}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Save + Message icons — top-right corner. Salary moved out of
              this stack and into the chip row below so it can never sit
              over the company/location row when the title wraps to one
              line (caused truncation on single-line-title cards). */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0, flexShrink: 0, position: 'absolute', top: '14px', right: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '2px', marginTop: '-8px', marginBottom: '-6px' }}>
              {viewed && !applied && <span title="Viewed" className="flex"><Eye size={18} color="var(--text-tertiary)" /></span>}
              <button
                onClick={handleSaveClick}
                className="jc-save-btn jc-icon-btn"
                style={{
                  // Tightened 2026-05-16 — vertical padding stays 13px to
                  // keep height at 44px (WCAG 2.5.8 touch target). Horizontal
                  // padding compressed to 6px so the icons sit close.
                  padding: '13px 6px', borderRadius: '50%',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  color: saved ? 'var(--color-primary)' : 'var(--text-tertiary)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                aria-label={saved ? 'Unsave job' : 'Save job'}
                title={saved ? 'Unsave job' : 'Save job'}
              >
                <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
              </button>
              {canMessageEmployer && (
                <button
                  onClick={handleMessageClick}
                  className="jc-message-btn jc-icon-btn"
                  style={{
                    padding: '13px 6px', borderRadius: '50%',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    color: 'var(--text-tertiary)',
                    background: 'none', border: 'none', cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                  aria-label={`Message ${displayEmployer}`}
                  title={`Message ${displayEmployer}`}
                >
                  <Mail size={18} strokeWidth={2} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Row 3: Salary + Type + Mode + Experience + Status Badges. Salary
            leads so it stays the most prominent chip even though it's no
            longer floating in the top-right corner. */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
          {salaryDisplay && (
            <Badge variant="salary" size="sm">
              {salaryDisplay.startsWith('$') ? salaryDisplay : `$${salaryDisplay}`}
            </Badge>
          )}
          {showFeaturedBadge && (
            <Badge variant="featured" size="sm">★ Featured</Badge>
          )}
          {job.jobType && <Badge variant="outline" size="sm">{job.jobType}</Badge>}
          {displayMode && <Badge variant="outline" size="sm">{displayMode}</Badge>}
          {recruitmentBadgeLabel(job) && (
            <Badge variant="outline" size="sm">{recruitmentBadgeLabel(job)}</Badge>
          )}
          {(() => {
            const label = effectiveExperienceLabel(job);
            if (!label) return null;
            return (
              <Badge variant={effectiveNewGradFriendly(job) ? 'success' : 'outline'} size="sm">
                {label}
              </Badge>
            );
          })()}
          {/* "New" badge intentionally removed — recency is already implied
              by the "Posted X ago" label and was visual noise at our scale. */}
          {applied && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: '4px',
              padding: '5px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: 600,
              background: '#A7F3D0', color: '#065F46', border: '1px solid rgba(255,255,255,0.5)',
              boxShadow: '4px 4px 10px rgba(16,185,129,0.12), -2px -2px 6px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.7), inset -1px -1px 2px rgba(0,0,0,0.03)',
            }}>✓ Applied</span>
          )}
        </div>



        {/* Row 6: Footer: Date + CTA Button. A label never breaks in two
            ("Posted / yesterday" and "View / Job" did in the two-column
            grid at 1024 pixels): each label keeps to one line, and when
            one row does not fit, the buttons wrap under the posted date,
            kept right. app/phone-layout.css (.jc-foot) sets the same rules
            on a phone. */}
        <div className="jc-foot" style={{
          display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', alignItems: 'center',
          marginTop: 'auto', paddingTop: '12px',
          borderTop: '1px solid rgba(0,0,0,0.05)',
        }}>
          <p style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-tertiary)', margin: 0, whiteSpace: 'nowrap' }}>
            {freshness}
          </p>
          <div className="jc-foot-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
            <span
              className="jc-cta"
              style={{
                fontSize: '13px', fontWeight: 700,
                color: '#374151',
                backgroundColor: '#EDF2EE',
                border: '1px solid rgba(255,255,255,0.5)',
                boxShadow: '4px 4px 10px rgba(0,0,0,0.06), -2px -2px 6px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.7), inset -1px -1px 2px rgba(0,0,0,0.03)',
                padding: '7px 16px', borderRadius: '14px',
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                whiteSpace: 'nowrap',
                transition: 'all 0.2s ease',
              }}
            >
              View Job <span className="jc-cta-arrow" style={{ transition: 'transform 0.2s ease' }}>→</span>
            </span>
            {easyApply ? (
              <button
                type="button"
                className="jc-easy-apply-btn"
                onClick={handleApplyClick}
                style={{
                  fontSize: '13px', fontWeight: 700, color: '#fff',
                  background: 'linear-gradient(135deg, #F472B6, #BE185D)',
                  padding: '7px 16px', borderRadius: '14px',
                  display: 'inline-flex', alignItems: 'center', gap: '5px',
                  whiteSpace: 'nowrap',
                  border: '1px solid rgba(255,255,255,0.3)',
                  boxShadow: '4px 4px 10px rgba(190,24,93,0.25), -2px -2px 6px rgba(255,255,255,0.3), inset 2px 2px 4px rgba(255,255,255,0.25), inset -1px -1px 2px rgba(0,0,0,0.08)',
                  cursor: 'pointer', transition: 'all 0.2s ease',
                }}
              >
                <Zap size={13} fill="currentColor" aria-hidden="true" />
                Easy Apply
              </button>
            ) : applyLabel && (
              <button
                type="button"
                className="jc-apply-btn"
                onClick={handleApplyClick}
                aria-label={applyName}
                title={applyTitle}
                style={{
                  fontSize: '13px', fontWeight: 700, color: '#fff',
                  backgroundColor: '#BE185D',
                  padding: '7px 16px', borderRadius: '14px',
                  display: 'inline-flex', alignItems: 'center', gap: '4px',
                  whiteSpace: 'nowrap',
                  border: '1px solid rgba(255,255,255,0.3)',
                  boxShadow: '4px 4px 10px rgba(190,24,93,0.20), -2px -2px 6px rgba(255,255,255,0.2), inset 2px 2px 4px rgba(255,255,255,0.2), inset -1px -1px 2px rgba(0,0,0,0.06)',
                  cursor: 'pointer', transition: 'all 0.2s ease',
                }}
              >
                {applyLabel}
              </button>
            )}
          </div>
        </div>

        {canMessageEmployer && (
          <MessageEmployerModal
            isOpen={showMessageModal}
            jobId={job.id}
            jobTitle={displayTitle}
            employerName={displayEmployer}
            onClose={() => setShowMessageModal(false)}
          />
        )}
      </div>

      <style>{`
        .jc-card:hover .jc-cta {
          gap: 8px !important;
          box-shadow: 6px 6px 14px rgba(0,0,0,0.08), -3px -3px 8px rgba(255,255,255,0.9), inset 2px 2px 5px rgba(255,255,255,0.7), inset -1px -1px 2px rgba(0,0,0,0.03) !important;
          transform: translateY(-1px);
        }
        .jc-card:hover .jc-cta-arrow {
          transform: translateX(3px);
        }
        .jc-share-btn:hover {
          color: var(--text-primary) !important;
          background: var(--bg-tertiary) !important;
          transform: translateY(-1px);
        }
        .jc-save-btn:hover {
          color: var(--color-primary) !important;
          transform: translateY(-1px);
          box-shadow: 6px 6px 14px rgba(0,0,0,0.08), -3px -3px 8px rgba(255,255,255,0.9), inset 2px 2px 5px rgba(255,255,255,0.7), inset -1px -1px 2px rgba(0,0,0,0.03) !important;
        }
        .jc-apply-btn:hover {
          background-color: #9D174D !important;
          transform: translateY(-2px);
          box-shadow: 6px 6px 16px rgba(190,24,93,0.30), -3px -3px 8px rgba(255,255,255,0.3), inset 2px 2px 4px rgba(255,255,255,0.25), inset -1px -1px 2px rgba(0,0,0,0.08) !important;
        }
        .jc-easy-apply-btn:hover {
          background: linear-gradient(135deg, #DB2777, #9D174D) !important;
          transform: translateY(-2px);
          box-shadow: 6px 6px 16px rgba(190,24,93,0.35), -3px -3px 8px rgba(255,255,255,0.3), inset 2px 2px 4px rgba(255,255,255,0.3), inset -1px -1px 2px rgba(0,0,0,0.08) !important;
        }
        .jc-easy-apply-btn:active {
          transform: translateY(1px);
          box-shadow: inset 3px 3px 6px rgba(0,0,0,0.15), inset -2px -2px 4px rgba(255,255,255,0.15) !important;
        }
        .jc-apply-btn:active {
          transform: translateY(1px);
          box-shadow: inset 3px 3px 6px rgba(0,0,0,0.15), inset -2px -2px 4px rgba(255,255,255,0.1) !important;
        }
      `}</style>
    </Link>
  );
}

// Memoize component to prevent unnecessary re-renders
export default React.memo(JobCard);
