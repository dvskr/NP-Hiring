import { brand } from '@/config/brand';
import { cache, Suspense } from 'react';
import { formatSalary, slugify } from '@/lib/utils';
import { normalizeDisplaySalary } from '@/lib/salary-display';
import StickyApplyBar from './StickyApplyBar';
import './sticky-apply-bar.css';
import { MapPin, Laptop, Video, Plane, Building2, BedDouble, DollarSign, type LucideIcon } from 'lucide-react';
import { Job, Company } from '@/lib/types';
import SaveJobButton from '@/components/SaveJobButton';
// Indexing audit GFJ-03, owner decision 2026-09: applying requires an
// account. ApplyButtonPlaceholder is the server-rendered stand-in: a GET
// form to /signup that returns here with the apply intent, never a link to
// the employer (the page is ISR and cannot know who is signed in).
import ApplyButton, { ApplyButtonPlaceholder } from '@/components/ApplyButton';
import { effectiveExperienceLabel } from '@/lib/experience-label';
import MessageEmployerButton from '@/components/jobs/MessageEmployerButton';
import JobStructuredData from '@/components/JobStructuredData';
import RelatedJobs from '@/components/RelatedJobs';
import { JobViewTracker } from '@/components/analytics/ViewTrackers';
import { resolveJobCityRecord } from '@/components/JobLocationContext';
import JobDetailView from '@/components/job-page/JobDetailView';
import { buildJobDetailPayload } from '@/lib/jobs/job-detail-data';
import { prisma } from '@/lib/prisma';
import { PUBLISHED_LISTING_WHERE } from '@/lib/pseo/listing-where';
import { DEAD_LINK_MISS_THRESHOLD, activeIndexableJobWhere } from '@/lib/active-job-filter';
import {
  jobPostingTitle,
  employmentTypeLabel,
  isEstimatedSalary,
  jobPostedAt,
  resolveEmploymentTypes,
  resolveRemoteApplicantStates,
  resolveWorkModeLabel,
} from './job-posting-facts';
import { buildJobBreadcrumbs } from './job-breadcrumbs';
import { getCachedCityJobCount, getCachedStateSalaryMedianK } from './place-cache';
import { LINK_SCOPE_TAKE, jobLinkTargetWhere, linkScopeIds, linkScopeValue } from './link-scope-cache';
import {
  buildJobMetaDescription,
  buildJobPageTitle,
  jobPageRobots,
  jobPageTitleMetadata,
  resolveTitleLocation,
} from './job-page-meta';
import type { EmployerFacts } from './employer-facts';
import {
  getCachedCompanyMatch,
  getCachedEmployerFacts,
  getCachedEmployerJobCount,
} from './employer-cache';
import { displayText } from '@/lib/display-text';
import { displayJobTitle } from '@/lib/display-job-title';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

// ISR: Cache job detail pages for 24 hours.
// An uncached job page ran about 25 DB queries before 2026-11-21 (related jobs,
// company, employer facts, breadcrumb verdicts, salary and city figures).
// Without caching, crawlers fetching thousands of pages at once exhaust the DB
// connection pool → "timeout exceeded when trying to connect" and error pages.
//
// 2026-11-17: an hour was too short once the board passed 6,000 jobs. AI and
// SEO crawlers (meta-externalagent, GPTBot, MJ12bot, PerplexityBot) revisit
// each page several times a day, so almost every hit found an expired page
// and re-rendered it (1,552 job-page hits in an hour: 931 STALE, 264 MISS,
// 255 HIT), and the pool timed out on 1,000+ requests an hour at peaks. A day
// re-renders each page about once a day instead. Freshness does not depend
// on the window: middleware.ts answers a closed job's URL with a 410 before
// this cache is read, and an employer or admin edit refreshes the page at
// once (lib/job-page-revalidation.ts).
//
// ISR fix F5: this revalidate is only REAL while the whole layout tree stays
// free of Dynamic APIs — a single headers()/cookies() read in app/layout.tsx
// opts the route into dynamic rendering and silently turns this constant into
// a no-op (middleware's crawler CDN cache deliberately excludes job-detail
// URLs because THIS is supposed to cover them — see middleware.ts, the
// "Edge-cache public pSEO listing pages" block, and the F5 comment in
// app/layout.tsx). Guarded by tests/regressions/shell-isr-static-layout.test.ts.
export const revalidate = 86400;

// P7 runtime fix D3: `revalidate` alone does NOT make a dynamic segment
// ISR — without a generateStaticParams export, Next renders the route
// fully dynamically on every request (runtime-verified: `private,
// no-cache, no-store`, no x-nextjs-cache, 0.5–5.6 s of DB work per hit),
// which is the exact Googlebot-burst → DB-pool-exhaustion scenario the
// middleware crawler-cache exclusion assumes ISR is preventing. Returning
// [] prerenders nothing at build time (no build-time DB fan-out over
// thousands of jobs) but flips the route to on-demand static generation:
// the first hit renders + caches, subsequent hits serve the cached page
// until `revalidate` expires. Guarded by
// tests/regressions/p7-runtime-isr-static-params.test.ts.
export function generateStaticParams(): Array<{ slug: string }> {
  return [];
}

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl;

interface JobPageProps {
  params: { slug: string };
}

/**
 * Why a closed job is closed. 'unlisted': the employer's feed no longer
 * lists it (DEAD_LINK_MISS_THRESHOLD consecutive misses), so "filled" would
 * overstate what we know.
 */
type ClosedReason = 'expired' | 'unlisted';

type JobResult =
  | { status: 'found'; job: Job }
  | { status: 'expired'; employer?: string; title?: string; reason: ClosedReason }
  | { status: 'gone' }
  | { status: 'quarantined' }
  | { status: 'twin'; path: string };

/**
 * Where a free copy of a confirmed employer's live paid post sends the
 * visitor (lib/paid-post-twins.ts): that post, while the listings show it
 * and it outlives this page's cache window (`revalidate`), so a cached
 * redirect never lands anyone on a 410. Null, and the copy renders as
 * itself, otherwise. middleware.ts answers the same URL with a real 307
 * first; this is the fallback for when that gate cannot run.
 */
async function paidTwinPath(twinId: string | null): Promise<string | null> {
  if (!twinId) return null;
  const twin = await prisma.job.findFirst({
    where: { ...activeIndexableJobWhere(), id: twinId },
    select: { id: true, slug: true, expiresAt: true },
  });
  if (!twin) return null;
  const outlivesCache = !twin.expiresAt || twin.expiresAt.getTime() > Date.now() + revalidate * 1000;
  return outlivesCache ? `/jobs/${twin.slug || twin.id}` : null;
}

const getJob = cache(async function getJob(id: string): Promise<JobResult> {
  try {
    // One query on the common path (2026-11-21): a live job is fetched once,
    // with its employer relation, through the site-wide profession quarantine
    // (P10 pseo-jobs #1: GLOBAL_EXCLUSIONS via PUBLISHED_LISTING_WHERE). Only
    // when that finds nothing does the narrow lookup below run to tell a
    // deleted row from a closed or quarantined one. Before, every render paid
    // for both reads, on a 2-connection pool that crawler bursts exhausted.
    const jobWithRelation = await prisma.job.findFirst({
      where: { id, ...PUBLISHED_LISTING_WHERE },
      include: {
        employerJobs: {
          // The description and name feed the synthesized About card when
          // the employer has no Company row (getCompanyInfo), so that
          // fallback needs no read of its own.
          select: {
            companyLogoUrl: true,
            companyWebsite: true,
            companyDescription: true,
            employerName: true,
            userId: true,
          },
        },
      },
    });

    // Expired-job contract (B31) — ONE behavior, implemented in two layers:
    //   1. middleware.ts (job-410 gate) is the AUTHORITATIVE response: it
    //      serves a real HTTP 410 for unpublished OR date-expired jobs when
    //      the Supabase env vars are configured. Server Components can't
    //      emit a 410 status from a page render, so the edge owns it.
    //   2. THIS page is the mirror fallback (env unconfigured, cache-miss
    //      races): it must classify jobs by the SAME predicate —
    //      unpublished OR date-expired — and render the noindexed
    //      "Position Filled" shell. Previously only !isPublished was
    //      checked here, so a published-but-date-expired job rendered as a
    //      fully live, indexable page whenever middleware couldn't run —
    //      the two layers disagreed depending on env config.
    // If you change this predicate, change the middleware gate in the same
    // commit (tests/regressions/seo-sitemaps-page-schema.test.ts and
    // seo-sitemaps-middleware.test.ts pin the two halves).
    //
    // Dead link (indexing audit CS-06): at DEAD_LINK_MISS_THRESHOLD
    // consecutive source misses the sitemaps already drop the job
    // (activeIndexableJobWhere) and middleware answers 410. This fallback
    // presents it as closed too: noindexed, no JobPosting, no apply button.
    const anyJob = jobWithRelation ?? await prisma.job.findUnique({
      where: { id },
      select: { id: true, isPublished: true, expiresAt: true, healthConsecutiveMissing: true, employer: true, title: true },
    });

    if (!anyJob) {
      // Job was deleted from DB entirely — return 410 Gone so Google stops recrawling
      return { status: 'gone' };
    }

    const dateExpired = !!anyJob.expiresAt && anyJob.expiresAt.getTime() < Date.now();
    const deadLink = anyJob.healthConsecutiveMissing >= DEAD_LINK_MISS_THRESHOLD;
    if (!anyJob.isPublished || dateExpired || deadLink) {
      const reason: ClosedReason = anyJob.isPublished && !dateExpired ? 'unlisted' : 'expired';
      return { status: 'expired', employer: anyJob.employer, title: anyJob.title, reason };
    }

    // A published, unexpired row the quarantine rejects is a non-NP listing
    // (e.g. professionClass other_clinical) that every browse surface already
    // hides; its slug-plus-UUID URL must not be the one place it still renders
    // as a live, indexable 200. Middleware answers such a row with a real 410
    // first (P10 not-found-status #1, the same GLOBAL_EXCLUSIONS via
    // lib/pseo/listing-gates-edge.ts); this branch is the fallback when that
    // gate cannot run. Its notFound() alone cannot set the status: this route
    // streams behind loading.tsx.
    if (!jobWithRelation) return { status: 'quarantined' };

    const twinPath = await paidTwinPath(jobWithRelation.shadowedByJobId);
    if (twinPath) return { status: 'twin', path: twinPath };

    // Views are counted by the visitor's browser (JobViewTracker posts to
    // /api/jobs/[id]/track-view), not here: this render runs once per ISR
    // window, mostly for crawlers, so a write here counted cache refreshes
    // and spent two pool connections on each one.

    // Attach employer logo to the job object for rendering
    const jobData = {
      ...jobWithRelation,
      companyLogoUrl: jobWithRelation.employerJobs?.companyLogoUrl || null,
      companyWebsite: jobWithRelation.employerJobs?.companyWebsite || null,
      employerUserId: jobWithRelation.employerJobs?.userId || null,
      employerJobProfile: jobWithRelation.employerJobs
        ? {
            companyLogoUrl: jobWithRelation.employerJobs.companyLogoUrl ?? null,
            companyWebsite: jobWithRelation.employerJobs.companyWebsite ?? null,
            companyDescription: jobWithRelation.employerJobs.companyDescription ?? null,
            employerName: jobWithRelation.employerJobs.employerName ?? null,
          }
        : null,
    };

    return { status: 'found', job: jobData as Job };
  } catch (error) {
    // S2 fix (2026-06-01): re-throw on DB errors so Next.js renders a
    // 500 page. The previous version converted every error to
    // `{ status: 'gone' }`, which made the detail route render a
    // "this position has been filled" page with `noindex,follow` on
    // any transient DB hiccup — silently deindexing live jobs.
    // notFound() / 5xx are the only safe replies on a fetch failure;
    // 200 + noindex is the worst possible outcome for SEO.
    console.error('Error fetching job:', error);
    throw error;
  }
});

interface JobLinkListParams {
  currentJobId: string;
  employer: string;
  city?: string | null;
  state?: string | null;
  mode?: string | null;
  newGradFriendly?: boolean;
  /** Size of the "Similar jobs" feed. */
  relatedLimit?: number;
  /** Size of each internal-link bucket. */
  bucketLimit?: number;
}

/**
 * The job page's two link surfaces from one set of reads (2026-11-21):
 *
 *   - `related`: the "Similar jobs" feed (audit 18 M-3), same employer, then
 *     same city, same state, same work mode, deduplicated in that order.
 *   - `buckets`: Phase 3 #20's three named internal-linking sections (more
 *     from this employer, more in this city, more new-grad jobs). SEO impact:
 *     named anchor links into category/employer/city pages compound the pSEO
 *     surface area.
 *
 * The two used to run as separate functions that each read the employer and
 * the city lists, with the same filter and order and only a different
 * `take`. Each bucket is now the first `bucketLimit` rows of the feed's
 * candidate list for that scope. Since 2026-12-01 each scope's newest ids
 * come from a daily cache shared by every job page in the scope
 * (./link-scope-cache.ts), so a render usually runs one query here: the
 * picked rows by id.
 */
async function getJobLinkLists({
  currentJobId,
  employer,
  city,
  state,
  mode,
  newGradFriendly,
  relatedLimit = 4,
  bucketLimit = 3,
}: JobLinkListParams) {
  const candidateLimit = Math.max(relatedLimit, bucketLimit);
  // Each scope's newest ids come from a cache shared by every job page in
  // that scope (./link-scope-cache.ts); it keeps one id more than the
  // largest list, for the job being rendered.
  const keep = Math.min(candidateLimit, LINK_SCOPE_TAKE - 1);
  const none: Promise<string[]> = Promise.resolve([]);
  const scopeIds = (scope: Parameters<typeof linkScopeIds>[0], value: string | null | undefined, when = true) =>
    value != null && value !== '' && when ? linkScopeIds(scope, linkScopeValue(scope, value)) : none;

  const [employerIds, cityIds, stateIds, modeIds, newGradIds] = await Promise.all([
    scopeIds('employer', employer),
    scopeIds('city', city),
    scopeIds('state', state),
    scopeIds('mode', mode),
    scopeIds('new-grad', 'new-grad', Boolean(newGradFriendly)),
  ]);

  // One read for the picked rows. It re-applies the link filter
  // (jobLinkTargetWhere: live by the middleware's 410 rule, still live when
  // this page's cached copy runs out, never a free copy of a live paid post),
  // so a job that closed since its scope's ids were cached drops out here.
  const wanted = [...new Set([...employerIds, ...cityIds, ...stateIds, ...modeIds, ...newGradIds])]
    .filter((id) => id !== currentJobId);
  const rows = wanted.length > 0
    ? await prisma.job.findMany({ where: jobLinkTargetWhere({ id: { in: wanted } }) })
    : [];
  const byId = new Map(rows.map((row) => [row.id, row]));
  const pick = (ids: string[], limit: number) =>
    ids.flatMap((id) => {
      const row = id === currentJobId ? undefined : byId.get(id);
      return row ? [row] : [];
    }).slice(0, limit);

  const sameEmployerJobs = pick(employerIds, keep);
  const sameCityJobs = pick(cityIds, keep);
  const sameStateJobs = pick(stateIds, Math.min(relatedLimit, keep));
  const sameModeJobs = pick(modeIds, Math.min(relatedLimit, keep));
  const newGradJobs = pick(newGradIds, Math.min(bucketLimit, keep));

  // Merge in priority order, deduplicating by id. Stops as soon as we
  // have `relatedLimit` items so we don't pay for sorting beyond the budget.
  const seen = new Set<string>([currentJobId]);
  const related: Job[] = [];
  for (const bucket of [
    sameEmployerJobs.slice(0, relatedLimit),
    sameCityJobs.slice(0, relatedLimit),
    sameStateJobs,
    sameModeJobs,
  ]) {
    for (const job of bucket) {
      if (related.length >= relatedLimit) break;
      if (seen.has(job.id)) continue;
      seen.add(job.id);
      related.push(job as Job);
    }
    if (related.length >= relatedLimit) break;
  }

  return {
    related,
    buckets: {
      moreFromEmployer: sameEmployerJobs.slice(0, bucketLimit) as Job[],
      moreInCity: sameCityJobs.slice(0, bucketLimit) as Job[],
      moreNewGrad: newGradJobs as Job[],
      cityName: city ?? null,
      stateName: state ?? null,
    },
  };
}

/** The EmployerJob columns getJob already read, passed in so no query repeats them. */
interface EmployerJobProfile {
  companyLogoUrl: string | null;
  companyWebsite: string | null;
  companyDescription: string | null;
  employerName: string | null;
}

/**
 * Fetch company information for employer section.
 *
 * H8 fix: this used to issue up to 5 sequential DB round-trips per
 * cache-miss render. Since 2026-11-23 the Company match and the fallback
 * job count come from a daily per-employer cache (./employer-cache.ts), and
 * the EmployerJob columns come from getJob's own read, so a render usually
 * makes no query here at all.
 */
async function getCompanyInfo(
  companyId: string | null,
  employerName: string,
  jobId: string | undefined,
  employerJobRow: EmployerJobProfile | null,
) {
  const normalizedName = employerName.toLowerCase().trim();
  const company = await getCachedCompanyMatch(companyId, employerName);
  if (company) {
    if (!company.logoUrl && employerJobRow?.companyLogoUrl) {
      return { ...company, logoUrl: employerJobRow.companyLogoUrl } as Company;
    }
    return company as Company;
  }

  // No Company record — synthesize one from the EmployerJob fields.
  if (employerJobRow && (employerJobRow.companyLogoUrl || employerJobRow.companyDescription)) {
    const jobCount = await getCachedEmployerJobCount(employerName);
    return {
      id: 'employer-' + (jobId ?? 'unknown'),
      name: employerJobRow.employerName || employerName,
      description: employerJobRow.companyDescription,
      website: employerJobRow.companyWebsite,
      logoUrl: employerJobRow.companyLogoUrl,
      jobCount,
      isVerified: false,
      normalizedName,
    } as Company;
  }

  return null;
}

/**
 * Employer facts for the About card (CQ-11). A failure omits the card's
 * facts rather than failing the page.
 */
async function getEmployerFactsSafe(
  job: Job,
  company: Awaited<ReturnType<typeof getCompanyInfo>>,
): Promise<EmployerFacts | null> {
  try {
    return await getCachedEmployerFacts(job, company);
  } catch (error) {
    console.error('[job-page] employer facts failed; the About card omits them', error);
    return null;
  }
}

export async function generateMetadata({ params }: JobPageProps) {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;


  // Extract UUID from end of slug (format: title-words-UUID)
  // UUID format: 8-4-4-4-12 characters (36 chars total with dashes)
  const uuidMatch = slug.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i);
  const id = uuidMatch ? uuidMatch[1] : null;

  if (!id) {
    // Malformed slug with no UUID — this is a 404 (wrong/guessed URL),
    // not a 410 (deleted job). Use generic page-not-found metadata.
    return {
      title: 'Page Not Found',
      description: `The page you are trying to access does not exist. Browse current ${brand.niche.short} jobs on ${brand.name}.`,
      robots: { index: false, follow: true },
    };
  }

  const result = await getJob(id);

  // S1 fix: job completely deleted from DB → real 404 via notFound() in
  // the page body. Metadata here only matters if Next.js skips the body
  // render (it doesn't, but defensive). The old 'X-Status: 410' meta tag
  // was misleading — it claimed 410 while the actual response was 200.
  if (result.status === 'gone' || result.status === 'quarantined') {
    return {
      title: 'Page Not Found',
      // Live-review fix #1 (copy honesty): the row is deleted, so its
      // profession is unknowable — do not brand it "This NP position".
      description: `This position is no longer available. Browse current ${brand.niche.short} job openings on ${brand.name}.`,
      robots: { index: false, follow: true },
    };
  }

  // The page body redirects to the paid post; nothing here is ever shown.
  if (result.status === 'twin') {
    return { robots: { index: false, follow: true } };
  }

  // GSC Fix: Expired jobs → noindex page with rich content instead of bare 404.
  // Previously used notFound() which inflated the 2,682 "Not found (404)" count in GSC.
  // A 200 + noindex + rich content (links to similar jobs) tells Google to de-index
  // the URL without wasting crawl budget re-crawling 404s.
  if (result.status === 'expired') {
    const expiredTitle = displayJobTitle(result.title ?? '') || `${brand.niche.short} Position`;
    const expiredEmployer = displayText(result.employer) || 'Employer';
    const unlisted = result.reason === 'unlisted';
    return {
      title: `${expiredTitle}: ${unlisted ? 'Position Closed' : 'Position Filled'}`,
      description: unlisted
        ? `This ${expiredTitle} position at ${expiredEmployer} is no longer listed. Browse similar ${brand.niche.short} jobs on ${brand.name}.`
        : `This ${expiredTitle} position at ${expiredEmployer} is no longer available. Browse similar ${brand.niche.short} jobs on ${brand.name}.`,
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  const job = result.job;
  const displayTitle = displayJobTitle(job.title);
  const displayEmployer = displayText(job.employer);
  const postedAt = jobPostedAt(job);
  const workModeLabel = resolveWorkModeLabel(job);
  const titleLocation = resolveTitleLocation(job);
  const roleTitle = jobPostingTitle(job.title, job);
  // H-03: the types the chip shows and employmentType emits.
  const jobTypeLabel = employmentTypeLabel(resolveEmploymentTypes(job));

  // M-09: the description is assembled from the job's own facts in whole
  // sentences (role, employer, place, type, stated pay, posted date, one
  // summary sentence), never a raw cut of the posting's opening paragraph.
  const description = buildJobMetaDescription({
    roleTitle,
    employer: job.employer,
    // A verified remote job's place ("Remote, OR") is in the lead sentence's
    // states, so it is not repeated as a town.
    location: workModeLabel === 'Remote' ? '' : titleLocation,
    workMode: workModeLabel,
    remoteStates: workModeLabel === 'Remote' ? resolveRemoteApplicantStates(job) : [],
    jobType: jobTypeLabel,
    // CQ-02: an estimated or conflicting figure is not quoted, the same rule
    // that keeps it out of JobPosting.baseSalary.
    payLabel: isEstimatedSalary(job)
      ? null
      : normalizeDisplaySalary(formatSalary(job.minSalary, job.maxSalary, job.salaryPeriod)) || null,
    postedAt,
    applyOnPlatform: job.applyOnPlatform,
    summary: job.descriptionSummary,
  });

  // Format salary for OG image - DON'T include if $0k or empty
  const formatOGSalary = (): string | null => {
    // Get salary values, defaulting to 0 if null/undefined
    const min = Number(job.normalizedMinSalary) || Number(job.minSalary) || 0;
    const max = Number(job.normalizedMaxSalary) || Number(job.maxSalary) || 0;

    // Must have REAL non-zero values (at least 1000 to be valid)
    if (min >= 1000 && max >= 1000) {
      return `$${Math.round(min / 1000)}k to $${Math.round(max / 1000)}k`;
    }
    if (min >= 1000) return `$${Math.round(min / 1000)}k+`;
    if (max >= 1000) return `Up to $${Math.round(max / 1000)}k`;

    return null; // Return null, NOT empty string
  };

  // Check if job is new (less than 7 days old), from the same posted date
  // the page and datePosted show (GFJ-16).
  const isNew = (Date.now() - postedAt.getTime()) < 7 * 24 * 60 * 60 * 1000;

  // Build dynamic OG image URL
  const ogImageUrl = new URL('/api/og', BASE_URL);
  ogImageUrl.searchParams.set('title', displayTitle);
  ogImageUrl.searchParams.set('company', displayEmployer);

  // ONLY add salary if formatOGSalary returns a valid value
  const salary = formatOGSalary();
  if (salary && salary.length > 0 && !salary.includes('$0k')) {
    ogImageUrl.searchParams.set('salary', salary);
  }

  // OG location: "Remote" only for a verified fully remote job (GFJ-01),
  // never for a job whose location is merely unknown (CS-03).
  if (titleLocation) ogImageUrl.searchParams.set('location', titleLocation);

  // The same type label the page's chip shows (H-03).
  if (jobTypeLabel) ogImageUrl.searchParams.set('jobType', jobTypeLabel);
  if (isNew) ogImageUrl.searchParams.set('isNew', 'true');
  // Phase 1 #19 — surface experience label in social previews so the
  // "New grad welcome" / "5+ yrs" chip is visible at share time. Read
  // by the OG route's optional `experience` param.
  // Use the effective label so social shares of residency / fellowship
  // jobs show "New grad welcome" instead of the mis-extracted "5+ yrs".
  const ogExperienceLabel = effectiveExperienceLabel(job);
  if (ogExperienceLabel) ogImageUrl.searchParams.set('experience', ogExperienceLabel);

  // Canonical comes from the row's stored slug, NOT the request param.
  //   - The page resolves a job by extracting the trailing UUID from the
  //     incoming slug, so /jobs/anything-${uuid} all hit the same job.
  //   - Without anchoring the canonical on the stored value, every variant
  //     URL (typos, old title-derived prefixes from before a title edit,
  //     truncated copies in shares) would emit a different canonical and
  //     splinter the indexed forms.
  //   - Falling back to slugify(title, id) covers legacy rows ingested
  //     before the slug column was being written; the backfill script at
  //     scripts/backfill-job-slugs.ts converts those over time.
  const canonicalSlug = job.slug || slugify(job.title, job.id);
  const canonicalUrl = `${brand.baseUrl}/jobs/${canonicalSlug}`;

  // M-04: "{Role} at {Employer} ({Place})". The employer and the place are
  // always kept, so one employer's postings of the same role in different
  // towns (or, remote, in different states: "Remote, OR") never share a
  // title. The brand suffix gives way first, then trailing role units, cut
  // only between whole units that still name the job, never mid-word. The
  // place reads "Remote" only for a verified remote job.
  const titleWithLocation = buildJobPageTitle({ roleTitle, employer: job.employer, location: titleLocation });
  const robots = jobPageRobots(job);

  return {
    title: jobPageTitleMetadata(titleWithLocation),
    description,
    openGraph: {
      title: titleWithLocation,
      description,
      type: 'article',
      url: canonicalUrl,
      siteName: brand.name,
      images: [
        {
          url: ogImageUrl.toString(),
          width: 1200,
          height: 630,
          alt: `${displayTitle} at ${displayEmployer}`,
          type: 'image/png',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: titleWithLocation,
      description,
      images: [ogImageUrl.toString()],
    },
    alternates: {
      canonical: canonicalUrl,
    },
    // GFJ-04: a synthesized stub description is not a complete posting. The
    // page stays reachable for anyone who follows a link, but it is kept out
    // of the index (jobPageRobots) and emits no JobPosting until the adapter
    // stores the employer's full description (isJobPostingEligible reads the
    // same rule, so index-urls never submits it either).
    ...(robots && { robots }),
  };
}

/**
 * The noindexed shell for a closed job (expired, unpublished or no longer
 * listed at its source). A deleted job is a real 404 instead (notFound()).
 * The internal links keep a visitor on the board.
 */
function renderRemovedPage({ badge, badgeGradient, heading, subtext, title, employer }: { badge: string; badgeGradient: string; heading: string; subtext: string; title?: string; employer?: string }) {
  const clayCard: React.CSSProperties = {
    background: '#FFFFFF', borderRadius: '20px',
    border: '1px solid rgba(255,255,255,0.5)',
    boxShadow: '6px 6px 16px rgba(0,0,0,0.06), -3px -3px 10px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6), inset -1px -1px 1px rgba(0,0,0,0.02)',
  };

  // Dead-asset purge (2026-07): explore-card art moved off the retired
  // Supabase bucket onto lucide icons (local-asset pattern, b371b37).
  // Label only, no description line under it (owner call, 2026-10-12).
  const actionCards: { href: string; label: string; icon: LucideIcon }[] = [
    { href: '/jobs', label: 'Browse All Jobs', icon: MapPin },
    { href: '/jobs/remote', label: 'Remote Jobs', icon: Laptop },
    { href: '/jobs/telehealth', label: 'Telehealth Jobs', icon: Video },
    { href: '/jobs/travel', label: 'Travel Jobs', icon: Plane },
    { href: '/jobs/outpatient', label: 'Outpatient Jobs', icon: Building2 },
    { href: '/jobs/inpatient', label: 'Inpatient Jobs', icon: BedDouble },
  ];

  return (
    <div style={{ backgroundColor: 'var(--be-cream)', minHeight: '100vh' }}>
      {/* Inline hover styles */}
      <style dangerouslySetInnerHTML={{ __html: `
        .gone-card { transition: transform 0.25s ease, box-shadow 0.25s ease; cursor: pointer; }
        .gone-card:hover { transform: translateY(-4px) !important; box-shadow: 8px 8px 24px rgba(0,0,0,0.1), -4px -4px 12px rgba(255,255,255,0.9), inset 1px 1px 2px rgba(255,255,255,0.6) !important; }
        .gone-card:active { transform: translateY(-1px) !important; }
        .gone-cta { transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .gone-cta:hover { transform: translateY(-2px) !important; box-shadow: 0 8px 20px rgba(190,24,93,0.3) !important; }
      `}} />

      <div style={{ maxWidth: '700px', margin: '0 auto', padding: '60px 20px 80px' }}>

        {/* Hero Clay Card */}
        <div style={{ ...clayCard, padding: '40px 32px', textAlign: 'center', marginBottom: '24px' }}>
          {/* Badge */}
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            padding: '6px 18px', borderRadius: '20px', fontSize: '13px', fontWeight: 700, letterSpacing: '0.03em',
            background: badgeGradient, color: '#fff',
          }}>
            {badge}
          </span>

          {/* Heading */}
          <h1 className="font-lora" style={{ fontSize: '28px', fontWeight: 800, color: '#1A2E35', margin: '20px 0 12px', lineHeight: 1.3 }}>
            {heading}
          </h1>

          {/* Job details if expired */}
          {title && employer && (
            <p style={{ fontSize: '16px', color: '#5A4A42', marginBottom: '8px' }}>
              <strong>{title}</strong> at <strong>{employer}</strong>
            </p>
          )}

          <p style={{ fontSize: '15px', color: '#7A6A62', marginBottom: '0', lineHeight: 1.6 }}>
            {subtext}
          </p>
        </div>

        {/* Action Cards — 3×2 Grid */}
        <div style={{ ...clayCard, padding: '24px', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '13px', fontWeight: 700, color: '#7A6A62', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '16px' }}>
            Explore Open Positions
          </h2>
          <div className="gone-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
            {actionCards.map((card) => (
              <a key={card.href} href={card.href}
                className="gone-card"
                style={{
                  ...clayCard, display: 'flex', flexDirection: 'column', alignItems: 'center',
                  padding: '20px 12px', textAlign: 'center', textDecoration: 'none',
                }}>
                <span style={{
                  width: '40px', height: '40px', borderRadius: '12px', marginBottom: '10px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'rgba(190,24,93,0.08)', color: '#BE185D',
                }}>
                  <card.icon size={22} />
                </span>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#1A2E35' }}>{card.label}</div>
              </a>
            ))}
          </div>
        </div>

        {/* Salary Guide CTA */}
        <div style={{ ...clayCard, padding: '28px 32px', textAlign: 'center' }}>
          <Link href="/salary-guide"
            className="gone-cta"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              padding: '12px 28px', borderRadius: '14px', fontSize: '15px', fontWeight: 700,
              color: '#fff', textDecoration: 'none',
              background: 'linear-gradient(135deg, #BE185D, #9D174D)',
              boxShadow: '4px 4px 12px rgba(190,24,93,0.2), -2px -2px 6px rgba(255,255,255,0.3), inset 1px 1px 2px rgba(255,255,255,0.2)',
            }}>
            <DollarSign size={18} aria-hidden="true" />2026 {brand.niche.short} Salary Guide →</Link>
        </div>

      </div>
    </div>
  );
}

export default async function JobPage({ params }: JobPageProps) {
  const resolvedParams = await params;

  // Extract UUID from end of slug (format: title-words-UUID)
  // UUID format: 8-4-4-4-12 characters (36 chars total with dashes)
  const uuidMatch = resolvedParams.slug.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i);
  const id = uuidMatch ? uuidMatch[1] : null;

  if (!id) {
    // Malformed slug with no UUID — this is a wrong/guessed URL, not a deleted job.
    // Render proper 404 instead of the misleading "Position No Longer Available" template.
    notFound();
  }

  const result = await getJob(id);

  // S1 fix (2026-06-01): job completely deleted from DB → return
  // proper HTTP 404 via notFound(). The previous renderGonePage()
  // returned 200 OK with a "no longer available" body; Google saw
  // that as a soft-404, which is the worst possible state for
  // indexation (the page is treated as valid but de-prioritized,
  // burning crawl budget on dead URLs). notFound() returns 404 and
  // Next.js renders our app/not-found.tsx template.
  // A quarantined non-NP row answers the same 404: it is not a listing on
  // this board, and a noindexed Position Filled shell would misstate why.
  if (result.status === 'quarantined') {
    notFound();
  }
  if (result.status === 'gone') {
    notFound();
  }

  // A free copy of a live paid post (see paidTwinPath). Temporary on
  // purpose: the mark lifts when the paid post ends.
  if (result.status === 'twin') {
    redirect(result.path);
  }

  // Job exists but expired/unpublished → render rich expired page
  // (not notFound() — see generateMetadata for rationale)
  if (result.status === 'expired') {
    const expiredTitle = displayJobTitle(result.title ?? '') || `${brand.niche.short} Position`;
    const expiredEmployer = displayText(result.employer) || 'an employer';

    // CS-06: a job the employer's feed stopped listing is closed, not
    // necessarily filled; the copy says only what we know.
    if (result.reason === 'unlisted') {
      return renderRemovedPage({
        badge: 'Position Closed',
        badgeGradient: 'linear-gradient(135deg, #6b7280, #4b5563)',
        heading: 'This Position Is No Longer Listed',
        subtext: 'The original posting has been taken down.',
        title: expiredTitle,
        employer: expiredEmployer,
      });
    }

    return renderRemovedPage({
      badge: 'Position Filled',
      badgeGradient: 'linear-gradient(135deg, #f59e0b, #d97706)',
      heading: 'This Position Has Been Filled',
      subtext: 'This job has been filled or the listing has expired.',
      title: expiredTitle,
      employer: expiredEmployer,
    });
  }

  const job = result.job;
  const displayTitle = displayJobTitle(job.title);
  const displayEmployer = displayText(job.employer);

  const canonicalJobUrl = `${brand.baseUrl}/jobs/${job.slug || slugify(job.title, job.id)}`;
  const canonicalJobPath = new URL(canonicalJobUrl).pathname;

  const locationCityRecord = resolveJobCityRecord(job.city, job.stateCode, job.state);

  const companyInfoPromise = getCompanyInfo(
    job.companyId,
    job.employer,
    job.id,
    (job as Job & { employerJobProfile?: EmployerJobProfile | null }).employerJobProfile ?? null,
  );
  const [
    linkLists,
    companyInfo,
    employerFacts,
    breadcrumbItems,
    stateMedianSalaryK,
    locationCityJobCount,
  ] = await Promise.all([
    getJobLinkLists({
      currentJobId: job.id,
      employer: job.employer,
      city: job.city,
      state: job.state,
      mode: job.mode,
      newGradFriendly: job.newGradFriendly,
      relatedLimit: 6,
      bucketLimit: 3,
    }),
    companyInfoPromise,
    companyInfoPromise.then((company) => getEmployerFactsSafe(job, company)),
    buildJobBreadcrumbs(job, `${displayTitle} at ${displayEmployer}`),
    getCachedStateSalaryMedianK(job.state, job.stateCode),
    locationCityRecord && job.city
      ? getCachedCityJobCount(job.city, locationCityRecord.state, locationCityRecord.stateCode)
      : Promise.resolve(0),
  ]);
  const relatedJobs = linkLists.related;
  const employerUserId = (job as unknown as Record<string, unknown>).employerUserId as string | null | undefined;

  const detailPayload = buildJobDetailPayload({
    job,
    stateMedianSalaryK,
    locationCityJobCount,
    companyInfo,
    employerFacts,
  });

  // GFJ-08: hiringOrganization logo and sameAs come from the employer's own
  // posting first, else the matched Company row.
  const schemaJob = {
    ...job,
    companyWebsite: job.companyWebsite || companyInfo?.website || null,
    companyLogoUrl: job.companyLogoUrl || companyInfo?.logoUrl || null,
  };

  return (
    <>
      <JobStructuredData job={schemaJob} />
      <JobViewTracker
        job={{
          id: job.id,
          title: job.title,
          employer: job.employer,
          jobType: job.jobType || undefined,
          stateCode: job.stateCode || undefined,
          sourceProvider: job.sourceProvider || undefined,
          normalizedMinSalary: job.normalizedMinSalary,
        }}
      />
      <div className="jd-page pb-24 lg:pb-8">
        <div className="jd-page-inner">
          <JobDetailView
            detail={detailPayload}
            mode="page"
            breadcrumbs={breadcrumbItems}
          />
        </div>

        {/* Single clean Similar Jobs section on matching Berry Editorial cream ground */}
        {relatedJobs.length > 0 && (
          <div className="jd-similar-section">
            <RelatedJobs
              jobs={relatedJobs}
              currentJobId={job.id}
              title={`Similar ${brand.niche.short} Jobs`}
            />
          </div>
        )}
      </div>

      {/* Sticky Apply Button - Mobile Only */}
      <StickyApplyBar>
        <div className="px-4 py-2 pb-safe">
          <div className="job-apply-bar-row">
            <Suspense fallback={<ApplyButtonPlaceholder jobPath={canonicalJobPath} applyLink={job.applyLink} applyOnPlatform={job.applyOnPlatform} sourceType={job.sourceType} />}>
              <ApplyButton jobId={job.id} applyLink={job.applyLink} jobTitle={job.title} applyOnPlatform={job.applyOnPlatform} sourceType={job.sourceType} />
            </Suspense>
            <div className={job.sourceType === 'employer' ? 'apply-bar-pair' : undefined} style={{ display: 'grid', gridTemplateColumns: job.sourceType === 'employer' ? '1fr 1fr' : '1fr', gap: '8px' }}>
              <SaveJobButton
                jobId={job.id}
                jobTitle={job.title}
                employer={job.employer}
                jobType={job.jobType}
                stateCode={job.stateCode}
                sourceProvider={job.sourceProvider}
              />
              {job.sourceType === 'employer' && (
                <MessageEmployerButton jobId={job.id} jobTitle={displayTitle} employerName={displayEmployer} employerUserId={employerUserId} />
              )}
            </div>
          </div>
        </div>
      </StickyApplyBar>
    </>
  );
}

