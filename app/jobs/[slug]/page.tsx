import { brand } from '@/config/brand';
import { cache, Suspense } from 'react';
import Image from 'next/image';
import { formatSalary, slugify, getJobFreshness, getExpiryStatus, expandInlineBullets, splitAtSectionMarkers } from '@/lib/utils';
import { looksLikeHtml } from '@/lib/jd-blocks';
import { sanitizeHtmlContent } from '@/lib/sanitize';
import { normalizeDisplaySalary } from '@/lib/salary-display';
import StickyApplyBar from './StickyApplyBar';
import './sticky-apply-bar.css';
import './job-detail-layout.css';
import { MapPin, Briefcase, Monitor, BadgeCheck, Laptop, Video, Plane, Building2, BedDouble, DollarSign, type LucideIcon } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import { Job, Company } from '@/lib/types';
import SaveJobButton from '@/components/SaveJobButton';
// Indexing audit GFJ-03, owner decision 2026-09: applying requires an
// account. ApplyButtonPlaceholder is the server-rendered stand-in: a GET
// form to /signup that returns here with the apply intent, never a link to
// the employer (the page is ISR and cannot know who is signed in).
import ApplyButton, { ApplyButtonPlaceholder } from '@/components/ApplyButton';
import { effectiveExperienceLabel, effectiveNewGradFriendly } from '@/lib/experience-label';
import ReportJobButton from '@/components/ReportJobButton';
import MessageEmployerButton from '@/components/jobs/MessageEmployerButton';

import ShareButtons from '@/components/ShareButtons';
import AnimatedContainer from '@/components/ui/AnimatedContainer';
import JobStructuredData from '@/components/JobStructuredData';
import Breadcrumbs from '@/components/Breadcrumbs';
import RelatedJobs from '@/components/RelatedJobs';
import AboutEmployer from '@/components/AboutEmployer';
import { JobViewTracker } from '@/components/analytics/ViewTrackers';
import SalaryComparisonWidget from '@/components/SalaryComparisonWidget';
import RelatedBlogPosts, { getRelevantBlogSlugs } from '@/components/RelatedBlogPosts';
import InternalLinks from '@/components/InternalLinks';
import { selectJobHubLinks } from '@/lib/pseo/job-hub-links';
import { loadIndexableLandingSlugsDaily } from '@/lib/pseo/landing-verdicts';
// P5 A5: per-job location context (COL index, COL-adjusted pay, practice
// environment) — renders only when (city, state) matches the city dataset.
import JobLocationContext, {
  buildJobLocationContext,
  resolveJobCityRecord,
} from '@/components/JobLocationContext';
// Live-review fix #1: render-time profession fallback for rows the
// backfill has not stamped yet — deterministic rules, no network.
import { classifyProfession, type ProfessionClass } from '@/lib/profession-classifier';
import { ApplicationTipsCard } from '@/components/jobs/SidebarVisualCards';
import GuidePromo from '@/components/guides/GuidePromo';
import { guideForJob } from '@/lib/guides/job-guide';
import { prisma } from '@/lib/prisma';
import { PUBLISHED_LISTING_WHERE } from '@/lib/pseo/listing-where';
import { DEAD_LINK_MISS_THRESHOLD, activeIndexableJobWhere } from '@/lib/active-job-filter';
// Indexing audit 2026-09: one module decides what the markup AND the page
// may claim (verified remote, places, role title, posted date), one builds
// the gated breadcrumb trail, one the <title> and description, one the
// employer facts card.
import {
  jobPostingTitle,
  employmentTypeLabel,
  isEstimatedSalary,
  isVerifiedFullyRemote,
  jobPostedAt,
  resolveEmploymentTypes,
  resolveRemoteApplicantStates,
  resolveWorkModeLabel,
} from './job-posting-facts';
import { buildJobBreadcrumbs } from './job-breadcrumbs';
import { getCachedCityJobCount, getCachedIndexableSalarySpecialties, getCachedStateSalaryMedianK } from './place-cache';
import { LINK_SCOPE_TAKE, jobLinkTargetWhere, linkScopeIds, linkScopeValue } from './link-scope-cache';
import {
  buildJobMetaDescription,
  buildJobPageTitle,
  jobPageRobots,
  jobPageTitleMetadata,
  resolveHeroLocation,
  resolveTitleLocation,
} from './job-page-meta';
import type { EmployerFacts } from './employer-facts';
import {
  getCachedCompanyMatch,
  getCachedEmployerFacts,
  getCachedEmployerJobCount,
} from './employer-cache';
import { getPostBySlug } from '@/lib/blog';
// Employer-authored employer / location strings often carry dashes as
// separators. They stay raw in the row and in every DB query; only the
// visible render points go through displayText (lib/display-text.ts). The
// title is printed by displayJobTitle (lib/display-job-title.ts), which also
// drops a feed's breadcrumb and its "Job in <state>" tail; logic below keeps
// reading the raw job.title.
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

/**
 * Get relevant blog posts for this job
 */
async function getRelevantBlogPosts(job: Job) {
  const slugs = getRelevantBlogSlugs({
    isRemote: isVerifiedFullyRemote(job),
    isTelehealth: job.mode?.toLowerCase().includes('telehealth') ||
      job.title.toLowerCase().includes('telehealth') ||
      job.description.toLowerCase().includes('telehealth'),
    isNewGrad: job.title.toLowerCase().includes('new grad') ||
      job.description.toLowerCase().includes('new grad'),
    state: job.state,
    jobType: job.jobType,
    categoryTags: job.categoryTags,
  });

  const results = await Promise.allSettled(slugs.map(slug => getPostBySlug(slug)));
  const posts = results
    .filter((r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof getPostBySlug>>> => r.status === 'fulfilled' && r.value !== null)
    .map(r => ({
      slug: r.value!.slug,
      title: r.value!.title,
      description: r.value!.meta_description || '',
      category: r.value!.category,
    }));
  return posts;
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
  // Visible-text forms of the employer-authored strings. Every DB query,
  // JSON-LD block and analytics call below keeps reading the raw job.* values.
  const displayTitle = displayJobTitle(job.title);
  const displayEmployer = displayText(job.employer);
  // GFJ-01: the stored location string, except that "Remote" is shown only
  // for a verified remote job (else the resolved place, as in the title).
  const heroLocation = resolveHeroLocation(job);

  // B34: single canonical URL for every surface on this page. Must match
  // generateMetadata's alternates.canonical and JobStructuredData's `url`
  // exactly (both derive from `job.slug || slugify(job.title, job.id)` on
  // brand.baseUrl). Previously ShareButtons re-slugified the title (drifts
  // from the stored slug after title edits / punctuation) and
  // BreadcrumbSchema fell back to the bare id — three different URL forms
  // for the same job splinter shares and schema signals across variants.
  const canonicalJobUrl = `${brand.baseUrl}/jobs/${job.slug || slugify(job.title, job.id)}`;
  // The same URL as a site path: where the sign-up-first apply link returns.
  const canonicalJobPath = new URL(canonicalJobUrl).pathname;

  // H9 fix: previously `getRelevantBlogPosts` was awaited AFTER this
  // Promise.all, adding 50-100ms of pure serial latency to every cache
  // miss render of the hottest page on the site. Pulled into the same
  // fan-out so all six independent reads start at the same tick.
  // NOTE: do NOT call getCurrentUser() (or any cookies()/headers() reader) here.
  // This page declares `revalidate = 86400` specifically so crawlers fetching
  // thousands of detail URLs hit the ISR cache instead of exhausting the DB
  // connection pool. Reading cookies is a Dynamic API that silently opts the
  // whole route out of ISR — making every request a full uncached render.
  // Per-user personalization (auth state, own-job detection) is resolved
  // client-side inside ApplyButton / MessageEmployerButton via /api/auth/me.
  // P5 A5: (city, state) dataset match for the location-context module. Pure
  // in-memory lookup — no DB, no Dynamic API, so ISR is unaffected. When it
  // misses (most small towns), the count below short-circuits to 0 and the
  // module renders nothing.
  const locationCityRecord = resolveJobCityRecord(job.city, job.stateCode, job.state);

  // The company lookup starts first because the employer facts need its
  // Company row; everything else fans out beside it.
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
    relevantBlogPosts,
    locationCityJobCount,
    landingVerdicts,
    indexableSalarySpecialties,
  ] = await Promise.all([
    getJobLinkLists({
      currentJobId: job.id,
      employer: job.employer,
      city: job.city,
      state: job.state,
      mode: job.mode,
      newGradFriendly: job.newGradFriendly,
      relatedLimit: 5, // Increased from 4 to 5 for more related content
      bucketLimit: 3,
    }),
    companyInfoPromise,
    companyInfoPromise.then((company) => getEmployerFactsSafe(job, company)),
    // H-02 / L-04 / GFJ-14: the one trail, each crumb gated on its target
    // page's own index verdict.
    buildJobBreadcrumbs(job, `${displayTitle} at ${displayEmployer}`),
    // Place-scoped figures are shared by every job in the same state or city,
    // so they come from a daily cache (./place-cache.ts) instead of being
    // re-read on each job's render.
    getCachedStateSalaryMedianK(job.state, job.stateCode),
    getRelevantBlogPosts(job),
    // P5 A5: live inventory behind the module's /jobs/city link, counted on
    // the predicate app/jobs/city/[slug]/page.tsx gates its render on (the
    // canonical predicate over insensitive city + state OR stateCode), so this
    // gate counts exactly what that page's MIN_JOBS render gate counts.
    locationCityRecord && job.city
      ? getCachedCityJobCount(job.city, locationCityRecord.state, locationCityRecord.stateCode)
      : Promise.resolve(0),
    // B2: the specialty and part-time hub links, each only while its target
    // indexes. The landing verdicts are the footer's daily read, so this adds
    // no query to a render that already loads them.
    loadIndexableLandingSlugsDaily('job-page'),
    getCachedIndexableSalarySpecialties(),
  ]);
  const relatedJobs = linkLists.related;
  const internalLinkBuckets = linkLists.buckets;
  const employerUserId = (job as unknown as Record<string, unknown>).employerUserId as string | null | undefined;

  // Live-review fix #1 (profession conditioning): stored column when the
  // backfill/ingest has stamped it, else the deterministic render-time
  // classifier. Conditions the NP practice-authority advice below — a
  // podiatrist/PA/physician listing must not carry NP scope-of-practice
  // copy, and CNM/CRNA/CNS listings are labeled by their real profession.
  const storedProfessionClass =
    ((job as unknown as { professionClass?: ProfessionClass | null }).professionClass) ?? null;
  const effectiveProfessionClass: ProfessionClass | null =
    storedProfessionClass ?? classifyProfession(job.title, job.description).professionClass;

  // P5 A5: null when the city has no dataset match — the module (and its
  // AnimatedContainer wrapper) is skipped entirely, never padded.
  const locationContext = buildJobLocationContext(
    {
      city: job.city,
      state: job.state,
      stateCode: job.stateCode,
      normalizedMinSalary: job.normalizedMinSalary,
      normalizedMaxSalary: job.normalizedMaxSalary,
      salaryIsEstimated: job.salaryIsEstimated,
      professionClass: effectiveProfessionClass,
    },
    locationCityJobCount,
  );

  // normalizeDisplaySalary is idempotent on formatSalary's " to " output; it
  // is the render-point guard that keeps any dashed range off the hero badge.
  const salary = normalizeDisplaySalary(formatSalary(job.minSalary, job.maxSalary, job.salaryPeriod)) ?? '';
  // GFJ-16: the visible posted date and JobPosting.datePosted read the same
  // field (the employer's original date, else the row's creation).
  const freshness = getJobFreshness(jobPostedAt(job));
  const expiryStatus = getExpiryStatus(job.expiresAt);
  // "Last updated" is when the posting's content last changed
  // (Job.contentChangedAt), never a write timestamp moved by view counts,
  // link checks or renewals, which is what updatedAt tracks.
  const contentChangedAt = job.contentChangedAt ?? null;

  // GFJ-01: one verified work mode for the chip, the tips and the links, the
  // same predicate the JobPosting markup reads.
  const workModeLabel = resolveWorkModeLabel(job);
  const isVerifiedRemote = workModeLabel === 'Remote';
  const remoteStates = isVerifiedRemote ? resolveRemoteApplicantStates(job) : [];
  // The career guide for this reader (lib/guides/job-guide.ts), on the same
  // verified signals the page shows: "Remote" only when verified, so only a
  // telehealth mode is passed as a mode.
  const guidePick = guideForJob({
    newGradFriendly: effectiveNewGradFriendly(job),
    isRemote: isVerifiedRemote,
    mode: job.mode?.toLowerCase().includes('telehealth') ? job.mode : null,
    jobType: job.jobType,
    title: job.title,
  });
  // H-03: the chip names every type the posting offers ("Full-Time or
  // Part-Time"), the same types JobPosting.employmentType emits. The tips
  // and the internal links read the primary one of those, never the raw
  // column (a stored Contract on a W-2 posting is not shown anywhere).
  const employmentTypes = resolveEmploymentTypes(job);
  const jobTypeLabel = employmentTypeLabel(employmentTypes);
  const primaryJobType = employmentTypes[0] ?? null;
  // The travel link only for a job with the travel tag, which /jobs/travel
  // lists (register 2.26).
  const isTravelJob = job.categoryTags?.includes('travel') === true;
  const jobHubLinks = selectJobHubLinks({
    categoryTags: job.categoryTags,
    jobType: primaryJobType,
    indexableLandings: landingVerdicts,
    indexableSalarySpecialties,
  });

  // Determine if job is telehealth/remote for internal linking
  const isTelehealth = job.mode?.toLowerCase().includes('telehealth') ||
    job.title.toLowerCase().includes('telehealth') ||
    job.description.toLowerCase().includes('telehealth');

  // GFJ-08: hiringOrganization logo and sameAs come from the employer's own
  // posting first, else the matched Company row. Only the markup reads the
  // merged values; the hero avatar keeps the employer-uploaded logo, which
  // is the one host next/image is configured for.
  const schemaJob = {
    ...job,
    companyWebsite: job.companyWebsite || companyInfo?.website || null,
    companyLogoUrl: job.companyLogoUrl || companyInfo?.logoUrl || null,
  };
  const otherJobsCount = employerFacts ? Math.max(0, employerFacts.openRoles - 1) : 0;
  const companyPath = employerFacts?.companyPath ?? null;

  return (
    <>
      <JobStructuredData
        job={schemaJob}
      />
      <JobViewTracker job={{ id: job.id, title: job.title, employer: job.employer, jobType: job.jobType || undefined, stateCode: job.stateCode || undefined, sourceProvider: job.sourceProvider || undefined, normalizedMinSalary: job.normalizedMinSalary }} />
      <div style={{ backgroundColor: 'var(--be-cream)', minHeight: '100vh', paddingTop: '1px', paddingBottom: '40px' }}>
      <div className="job-detail-shell max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-24 lg:pb-8">
        {/* Breadcrumbs */}
        <Breadcrumbs items={breadcrumbItems} />
        <div className="job-detail-grid lg:grid lg:grid-cols-[1fr_340px] lg:gap-8">
          {/* Main Content */}
          <div className="job-detail-main min-w-0">
            {/* Header Section.
                Audit 18 C-1 (CWV): AnimatedContainer is 'use client', so
                wrapping the LCP card in it gated paint behind hydration —
                even with delay={0}, the fade-in-up animation can't run
                until React hydrates the boundary, leaving the h1 + hero
                content invisible (opacity:0) on cold loads. Replaced
                with a plain <div> so the LCP element renders
                immediately. AnimatedContainer is still used for
                below-the-fold cards (where the hydration gap is
                imperceptible). */}
            <div className="job-detail-hero-card">
              <div className="rounded-2xl overflow-hidden mb-5 lg:mb-6" style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(0,0,0,0.06)', borderRadius: '20px', boxShadow: '6px 6px 12px rgba(0,0,0,0.06), -2px -2px 8px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6)', position: 'relative', padding: '24px 24px 28px', }}>
                {/* Report Button - Top Right */}
                <div style={{ position: 'absolute', top: '16px', right: '16px' }}>
                  <ReportJobButton jobId={job.id} jobTitle={displayTitle} />
                </div>

                {/* Title */}
                <h1 style={{ fontSize: 'clamp(24px, 4vw, 36px)', fontWeight: 800, fontFamily: 'var(--font-lora), Georgia, serif', color: 'var(--text-primary)', marginBottom: '16px', lineHeight: 1.2, paddingRight: '40px' }}>{displayTitle}</h1>

                {/* Company Info Row: Avatar + Name + Location.
                    Avatar always renders (logo if available, else a
                    deterministic-color letter fallback), with the
                    verified bluecheck overlaid on its bottom-right
                    corner. Mirrors the JobCard avatar treatment so the
                    bluecheck attaches to the company "identity puck"
                    rather than floating next to the text. */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    {job.companyLogoUrl ? (
                      // Reserving 52x52 prevents the row from shifting when the image
                      // resolves -- this is above-the-fold so any CLS counts.
                      // Routed through Next's /_next/image proxy so the
                      // browser receives a retina-sized AVIF/WebP variant
                      // (vs. the raw source). `unoptimized` was previously
                      // set here, which delivered the full-size upload and
                      // produced visible softness at 52px on 2x/3x screens.
                      <Image
                        src={job.companyLogoUrl}
                        alt={`${displayEmployer} logo`}
                        width={52}
                        height={52}
                        quality={90}
                        sizes="52px"
                        style={{
                          width: '52px', height: '52px', borderRadius: '50%',
                          objectFit: 'contain', border: '1px solid rgba(0,0,0,0.06)',
                          background: '#FFFFFF',
                          boxShadow: '2px 2px 6px rgba(0,0,0,0.05)',
                        }}
                      />
                    ) : (
                      // Letter-initial fallback. Same deterministic-hue scheme
                      // as JobCard so the same employer gets the same avatar
                      // color across card + detail page.
                      <div
                        aria-hidden
                        style={{
                          width: '52px', height: '52px', borderRadius: '50%',
                          background: `hsl(${(job.employer || '').charCodeAt(0) * 7 % 360}, 40%, 50%)`,
                          color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '22px', fontWeight: 700,
                        }}
                      >
                        {(job.employer || '?')[0].toUpperCase()}
                      </div>
                    )}
                    {job.isVerifiedEmployer && (
                      // White-disc background under the bluecheck so it
                      // reads cleanly on any avatar color. Same treatment
                      // as the JobCard avatar bluecheck.
                      // role="img" makes aria-label permitted (axe
                      // aria-prohibited-attr: a generic div may not carry
                      // one); the decorative svg inside is hidden.
                      <div
                        role="img"
                        aria-label="Verified employer"
                        style={{
                          position: 'absolute', bottom: '-2px', right: '-2px',
                          background: '#fff', borderRadius: '50%',
                          width: '20px', height: '20px',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                        }}
                      >
                        <BadgeCheck size={18} fill="#1d9bf0" color="#ffffff" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  {/* Two stacked rows beside the avatar:
                        Row 1 — employer name
                        Row 2 — location (map pin + text)
                      Mirrors the LinkedIn / Indeed identity puck style:
                      avatar on the left, two-line text to the right. */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                    {companyPath ? (
                      // Linked only when the company profile exists (a real
                      // Company row with a live job); it answers 410 at zero.
                      <Link href={companyPath} className="text-lg sm:text-xl font-semibold hover:text-pink-600 transition-colors" style={{ color: 'var(--text-secondary)' }}>
                        {displayEmployer}
                      </Link>
                    ) : (
                      <span className="text-lg sm:text-xl font-semibold" style={{ color: 'var(--text-secondary)' }}>{displayEmployer}</span>
                    )}
                    {heroLocation && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '14px', color: 'var(--text-secondary)' }}>
                        <MapPin size={14} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                        {heroLocation}
                      </span>
                    )}
                  </div>
                </div>

                {/* Badges Row — claymorphic chips matching the JobCard
                    so the detail page reads as the same family. Uses
                    the shared Badge component (variants: featured /
                    success / outline) for visual consistency. */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '16px' }}>
                  {salary && (
                    <Badge variant="salary" size="md">{salary}</Badge>
                  )}
                  {jobTypeLabel && (
                    <Badge variant="outline" size="md">
                      <Briefcase size={12} /> {jobTypeLabel}
                    </Badge>
                  )}
                  {/* GFJ-01: "Remote" only when the job is verified fully
                      remote, so the chip and the JobPosting markup agree. */}
                  {workModeLabel && (
                    <Badge variant="outline" size="md">
                      <Monitor size={12} /> {workModeLabel}
                    </Badge>
                  )}
                  {(() => {
                    const expLabel = effectiveExperienceLabel(job);
                    if (!expLabel) return null;
                    return (
                      <Badge variant={effectiveNewGradFriendly(job) ? 'success' : 'outline'} size="md">
                        {expLabel}
                      </Badge>
                    );
                  })()}
                  <span className="job-detail-posted text-sm" style={{ color: 'var(--text-tertiary)' }}>{freshness}</span>
                </div>
              </div>
            </div>

            {/* Description Section */}
            <AnimatedContainer animation="fade-in-up" delay={200}>
              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '20px', border: '1px solid rgba(0,0,0,0.06)', boxShadow: '6px 6px 12px rgba(0,0,0,0.06), -2px -2px 8px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6)', padding: '24px 28px', marginBottom: '20px', overflow: 'hidden' }}>
                <h2 style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: 'var(--text-primary)', marginBottom: '16px' }}>About this role</h2>

                <div className="prose prose-gray max-w-none">
                  {/* Check if description contains HTML tags (from Quill editor) */}
                  {looksLikeHtml(job.description) ? (
                    <div
                      className="job-description-html"
                      style={{ color: 'var(--text-secondary)' }}
                      dangerouslySetInnerHTML={{ __html: sanitizeHtmlContent(job.description) }}
                    />
                  ) : (
                    // Plain text fallback for external/aggregated jobs.
                    // Render-time fix-ups for legacy aggregator data:
                    //   1. expandInlineBullets reflows " - X - Y" into bullets
                    //   2. splitAtSectionMarkers breaks long blobs at section
                    //      headers ("Our history", "E-Verify", etc.)
                    //   3. Empty bullets ("•" alone) get filtered out
                    //   4. Blank lines immediately before a bullet get
                    //      removed so siblings list items render flush
                    (() => {
                      const lines = splitAtSectionMarkers(expandInlineBullets(job.description))
                        // Legacy rows can carry 3+ consecutive newlines that
                        // render as stacked h-4 gaps. Collapse to a single
                        // blank line before splitting.
                        .replace(/\n{3,}/g, '\n\n')
                        .split('\n')
                        // Drop empty-bullet lines so they don't render as
                        // standalone "•" with no content (the Pharia/TMS JD
                        // showed these at the end of every section).
                        .filter((line) => !/^•\s*$/.test(line.trim()));
                      // Drop blank lines that sit directly before a bullet —
                      // when source has <li><p>...</p></li>, my </p> rule
                      // injects \n\n inside the <li>, which renders as an
                      // h-4 gap between siblings (LifeStance bullets had
                      // ~24px gaps).
                      const cleaned: string[] = [];
                      for (let i = 0; i < lines.length; i += 1) {
                        const line = lines[i];
                        const prev = cleaned[cleaned.length - 1];
                        const next = lines[i + 1];
                        // Drop blank line immediately before a bullet (closes
                        // h-4 gap that <p>-inside-<li> sources create).
                        if (!line.trim() && next && next.trim().startsWith('•')) continue;
                        // Clamp consecutive blank lines to a single break —
                        // sources like fantastic-jobs-db leave 4+ \n runs in
                        // descriptions, which render as stacked h-4 spacers
                        // (Dominican University JD had 7 such pairs).
                        if (!line.trim() && prev !== undefined && !prev.trim()) continue;
                        cleaned.push(line);
                      }
                      // Group consecutive bullet lines into a single <ul> so
                      // the browser's native list-marker handles vertical
                      // alignment (the previous manual "<span>•</span>" with
                      // mt-1 sat the dot at the line-height midpoint, not
                      // baseline-aligned with the text — LifeStance JDs made
                      // the misalignment obvious).
                      type Block =
                        | { kind: 'bullets'; items: string[] }
                        | { kind: 'header'; text: string }
                        | { kind: 'para'; text: string };
                      const blocks: Block[] = [];
                      let pendingBullets: string[] = [];
                      const flushBullets = (): void => {
                        if (pendingBullets.length === 0) return;
                        blocks.push({ kind: 'bullets', items: pendingBullets });
                        pendingBullets = [];
                      };
                      // Spacing between blocks is handled by Tailwind margins
                      // (mb-3 on <p>, mt-6 on <h3>, my-2 on <ul>) which collapse
                      // with adjacent siblings — no explicit h-4 spacers needed.
                      // The old approach stacked h-4 + mb-3 + h-4 = ~40px between
                      // every short paragraph (LifeStance "Belonging:" block).
                      for (let i = 0; i < cleaned.length; i += 1) {
                        const trimmed = cleaned[i].trim();
                        if (!trimmed) {
                          flushBullets();
                          continue;
                        }
                        if (trimmed.startsWith('•')) {
                          const content = trimmed.slice(1).trim();
                          if (content) pendingBullets.push(content);
                          continue;
                        }
                        flushBullets();
                        const isHeader = trimmed === trimmed.toUpperCase() && trimmed.length < 50 && trimmed.length > 2;
                        const endsWithColon = trimmed.endsWith(':') && trimmed.length < 60;
                        if (isHeader || endsWithColon) blocks.push({ kind: 'header', text: trimmed });
                        else blocks.push({ kind: 'para', text: trimmed });
                      }
                      flushBullets();
                      return blocks.map((block, index) => {
                        if (block.kind === 'bullets') {
                          return (
                            <ul key={index} className="list-disc pl-6 my-2 space-y-1" style={{ color: 'var(--text-primary)' }}>
                              {block.items.map((item, i) => (
                                <li key={i} className="leading-relaxed pl-1" style={{ color: 'var(--text-primary)' }}>
                                  <span style={{ color: 'var(--text-secondary)' }}>{item}</span>
                                </li>
                              ))}
                            </ul>
                          );
                        }
                        if (block.kind === 'header') {
                          return (
                            <h3 key={index} className="text-lg font-bold mt-6 mb-2" style={{ color: 'var(--text-primary)' }}>
                              {block.text}
                            </h3>
                          );
                        }
                        return (
                          <p key={index} className="leading-relaxed mb-3" style={{ color: 'var(--text-secondary)' }}>
                            {block.text}
                          </p>
                        );
                      });
                    })()
                  )}
                </div>
              </div>
            </AnimatedContainer>

            {/* Salary Comparison Widget (A21) */}
            {stateMedianSalaryK > 0 && job.state && (
              <AnimatedContainer animation="fade-in-up" delay={220}>
                <SalaryComparisonWidget
                  stateName={job.state}
                  stateMedianSalaryK={stateMedianSalaryK}
                  jobMinSalary={job.normalizedMinSalary}
                  jobMaxSalary={job.normalizedMaxSalary}
                />
              </AnimatedContainer>
            )}

            {/* P5 A5: location / cost-of-living context. Lives in the MAIN
                column, so it renders at every breakpoint — do not move it
                behind a `hidden lg:` wrapper (P2 #2 established that most
                job-detail traffic is mobile). */}
            {locationContext && (
              <AnimatedContainer animation="fade-in-up" delay={240}>
                <JobLocationContext model={locationContext} />
              </AnimatedContainer>
            )}

            <GuidePromo {...guidePick} style={{ marginTop: '24px' }} />

            {/* Footer Info. The posted date sits with the facts in the title card. */}
            <div className="text-sm px-1 mt-6 empty:hidden" style={{ color: 'var(--text-tertiary)' }}>
              {contentChangedAt && (
                <p className="mt-1">
                  Last updated: {new Date(contentChangedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}
                </p>
              )}
              {/* Adzuna's API terms ask for each listing to carry the word
                  "Adzuna" linked to its site; other sources stay plain text. */}
              {job.sourceType === 'external' && job.sourceProvider && (
                job.sourceProvider === 'adzuna' ? (
                  <p className="mt-1">
                    Posted via{' '}
                    <a href="https://www.adzuna.com" target="_blank" rel="nofollow noopener noreferrer" className="underline">
                      Adzuna
                    </a>
                  </p>
                ) : (
                  <p className="mt-1">Posted via {job.sourceProvider}</p>
                )
              )}
            </div>

              {/* Action row - desktop only. It is the last child of the main
                  column in the DOM; job-detail-layout.css draws it right under
                  the title card and keeps Apply in view while reading. Phones
                  and tablets use the StickyApplyBar at the end of the page. */}
              <div className="job-detail-actions hidden lg:block" style={{ backgroundColor: '#FFFFFF', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.6)', boxShadow: '8px 8px 20px rgba(0,0,0,0.08), -4px -4px 12px rgba(255,255,255,0.9), inset 2px 2px 4px rgba(255,255,255,0.6), inset -1px -1px 2px rgba(0,0,0,0.02)', padding: '24px' }}>
                {/* Expiry Notice - Desktop */}
                {!expiryStatus.isExpired && expiryStatus.text && (
                  <div className={`flex items-center gap-2 mb-4 pb-3 ${expiryStatus.isUrgent ? 'text-orange-500' : ''}`} style={{ borderBottom: '1px solid var(--border-color)', color: expiryStatus.isUrgent ? undefined : 'var(--text-tertiary)' }}>
                    <svg className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-sm font-medium">
                      {expiryStatus.text}{expiryStatus.isUrgent && '. Apply soon.'}
                    </p>
                  </div>
                )}

                <div className="job-detail-actions-bar">
                  {/* ApplyButton reads useSearchParams() (the ?apply=1 intent);
                      unwrapped, that read bails this ISR page out to client
                      rendering and the SSR HTML loses its H1 and JobPosting.
                      The boundary confines it to the button. */}
                  <Suspense fallback={<ApplyButtonPlaceholder jobPath={canonicalJobPath} applyLink={job.applyLink} applyOnPlatform={job.applyOnPlatform} sourceType={job.sourceType} />}>
                    <ApplyButton jobId={job.id} applyLink={job.applyLink} jobTitle={job.title} applyOnPlatform={job.applyOnPlatform} sourceType={job.sourceType} />
                  </Suspense>
                  <div style={{ display: 'grid', gridTemplateColumns: job.sourceType === 'employer' ? '1fr 1fr' : '1fr', gap: '8px' }}>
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

                {/* Share Section - Desktop */}
                <div className="job-detail-share pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.3)' }}>
                  <p className="text-xs font-semibold mb-3" style={{ color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Share this job</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ShareButtons
                      url={canonicalJobUrl}
                      title={displayTitle}
                      company={displayEmployer}
                    />
                  </div>
                </div>
              </div>
          </div>

          {/* Sidebar - Desktop / Below content on mobile */}
          <AnimatedContainer animation="slide-in-right" delay={300}>
            <div className="job-detail-rail mt-6 lg:mt-0" style={{ position: 'relative', zIndex: 1 }}>

              {/* Mobile-only share section. Lives FIRST in the sidebar column
                  so the mobile reading order stays description → share →
                  employer context → resources → internal links. On lg+ this is
                  hidden and the share block inside the sticky apply card is
                  used instead — same links, but only one of the two is ever
                  rendered at a given breakpoint, so there is no duplicate DOM. */}
              <div className="lg:hidden rounded-2xl p-5 mb-4" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                <p className="text-sm mb-3" style={{ color: 'var(--text-tertiary)' }}>Share this job:</p>
                <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
                  <ShareButtons
                    url={canonicalJobUrl}
                    title={displayTitle}
                    company={displayEmployer}
                  />
                </div>
              </div>

              {/* About Employer — separate card.
                  P2 #2: the employer-context / resources / internal-link cards
                  below used to carry `hidden lg:block`, so on mobile (the
                  majority of job-detail traffic) the employer context and every
                  internal link simply never rendered. They are now part of the
                  normal flow at every breakpoint — the column stacks under the
                  description below `lg` because the parent grid is `lg:grid`. */}
              {/* CQ-11: real employer facts (open roles, states, posted pay,
                  the profile link) instead of boilerplate; the card renders
                  nothing when there are none, and `empty:hidden` drops its
                  spacing with it. */}
              <div className="mt-4 empty:hidden">
                <AboutEmployer
                  employerName={job.employer}
                  company={companyInfo}
                  otherJobsCount={otherJobsCount}
                  companyWebsite={job.companyWebsite ?? undefined}
                  facts={employerFacts}
                />
              </div>

              {/* CQ-11: tips drawn from this posting's facts only. The
                  site-wide "Career Pulse" stats card was removed: it was
                  identical on every job page. */}
              <div className="mt-4 empty:hidden">
                <ApplicationTipsCard
                  workMode={workModeLabel}
                  isTelehealth={job.mode?.toLowerCase().includes('telehealth')}
                  jobType={primaryJobType}
                  newGradFriendly={effectiveNewGradFriendly(job)}
                  minYearsExperience={job.minYearsExperience}
                  remoteStates={remoteStates}
                />
              </div>

              {/* Career Resources — separate card */}
              {relevantBlogPosts.length > 0 && (
                <div className="mt-4">
                  <RelatedBlogPosts
                    posts={relevantBlogPosts}
                    title="Career Resources"
                    context="job"
                  />
                </div>
              )}

              {/* Explore More — separate card */}
              <div className="mt-4">
                <InternalLinks
                  state={job.state}
                  stateCode={job.stateCode}
                  city={job.city}
                  isRemote={isVerifiedRemote}
                  isTelehealth={isTelehealth}
                  jobType={primaryJobType}
                  isTravel={isTravelJob}
                  mode={workModeLabel}
                  hubLinks={jobHubLinks}
                />
              </div>
            </div>
          </AnimatedContainer>
        </div>

        {/* Related Jobs Section */}
        {relatedJobs.length > 0 && (
          <RelatedJobs
            jobs={relatedJobs}
            currentJobId={job.id}
            title={`Similar ${brand.niche.short} Jobs`}
          />
        )}

        {/* Phase 3 #20 — three named internal-linking sections. Each
            renders only when it has content, so we never show empty
            "More from X" boxes. */}
        {internalLinkBuckets.moreFromEmployer.length > 0 && (
          <RelatedJobs
            jobs={internalLinkBuckets.moreFromEmployer}
            currentJobId={job.id}
            title={`More from ${displayEmployer}`}
          />
        )}
        {internalLinkBuckets.moreInCity.length > 0 && internalLinkBuckets.cityName && (
          <RelatedJobs
            jobs={internalLinkBuckets.moreInCity}
            currentJobId={job.id}
            title={`More ${brand.niche.short} jobs in ${displayText(internalLinkBuckets.cityName)}`}
          />
        )}
        {internalLinkBuckets.moreNewGrad.length > 0 && (
          <RelatedJobs
            jobs={internalLinkBuckets.moreNewGrad}
            currentJobId={job.id}
            title={`More new-grad-friendly ${brand.niche.short} jobs`}
          />
        )}


      </div>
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

