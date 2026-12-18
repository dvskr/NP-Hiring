import { brand } from '@/config/brand';
import { displayJobTitle } from '@/lib/display-job-title';
import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { parseFiltersFromParams, type RecruitmentFilterState } from '@/lib/filters';
import { loadBoardCount, loadBoardRows } from '@/lib/jobs-board-data';
import { loadJobDetailPayload } from '@/lib/jobs/job-detail-data';
import type { JobDetailPayload } from '@/lib/jobs/job-detail-types';
import { slugify } from '@/lib/utils';
import { STAT_SOURCES } from '@/lib/stats-sources';
import JobsPageClient from './JobsPageClient';
import { Job } from '@/lib/types';
import { JobsBoardListViewTracker } from '@/components/analytics/ViewTrackers';
import { cardSummary } from '@/lib/pseo/job-listing-omit';
import { loadIndexableLandingSlugs } from '@/lib/pseo/landing-verdicts';
import { parseListingPage } from '@/lib/pseo/listing-pagination';
import { TITLE_PAGE_PART_MAX } from '@/lib/pseo/category-metadata';
import { COUNT_DISPLAY_FLOOR } from '@/lib/canonical-counts';
import {
  buildHubCategoryFaqAnswer,
  selectHubCategoryGroups,
  type HubCategoryGroup,
} from '@/lib/pseo/hub-category-links';


// Nav-only params do not constitute a user filter — paginated, sorted, and
// split-pane selected (?job=) views of the unfiltered list should still be crawled.
const NAV_ONLY_PARAMS = new Set(['page', 'sort', 'job']);

// ISR: Revalidate every 60 seconds
export const revalidate = 60;

/**
 * Jobs per server-rendered page. JobsPageClient pages with the same size
 * (tests/regressions/ga-list-clicks.test.ts pins the pair), and the metadata
 * reads it too, so an out-of-range page 404s by the same arithmetic the
 * listing uses (TECH-09). The shared loader keeps page 1 at this size
 * (JOBS_BOARD_PAGE_SIZE in lib/jobs-board-data.ts;
 * tests/regressions/jobs-board-db-failure.test.ts pins the two).
 */
const limit = 50;

/**
 * The 1-based page from ?page: anything unparsable is page 1, anything above
 * MAX_LISTING_PAGE is MAX_LISTING_PAGE (the shared listing rule). Without the
 * cap, ?page=1000000000000000000 gave a skip past Prisma's 64-bit range, the
 * fetch threw, and the catch below rendered the empty fallback board at 200
 * instead of the TECH-09 404.
 */
function boardPage(raw: string | string[] | undefined): number {
  return parseListingPage(raw);
}

/** TECH-09: a page past the last one is a 404 (a 0-result search stays a 200, noindex). */
function isBoardPageOutOfRange(page: number, total: number): boolean {
  return page > 1 && page > Math.ceil(total / limit);
}

/**
 * The job count for the page metadata, or null when the database cannot
 * answer. A thrown count must not fail the page: on 2026-11-18 a pool timeout
 * here (digest 3466345125) went out to a crawler inside a 200 response, and
 * the edge stores page 1 of /jobs for every visitor (middleware.ts
 * JOBS_BOARD_EDGE_CACHE). Without a count the title and description drop the
 * number; the page body still fails on its own reads.
 *
 * It is the page body's own count (loadBoardCount shares one read between
 * the two), so the title and the list can never disagree and the metadata
 * adds no query.
 */
async function countJobsForMetadata(filters: RecruitmentFilterState): Promise<number | null> {
  try {
    return await loadBoardCount(filters);
  } catch (error) {
    console.error('[jobs] metadata job count unavailable:', error);
    return null;
  }
}

// ─── /jobs hub editorial + citable FAQ (P1 #17) ─────────────────────────────
// TRUTH RULE: every figure below derives from lib/stats-sources.ts or the
// live DB count passed in — never an invented statistic. The FAQPage schema
// serializes the SAME array the visible accordion renders.

interface HubFaq { question: string; answer: string; }

function buildJobsHubFaqs(totalJobs: number, categoryGroups: readonly HubCategoryGroup[]): HubFaq[] {
  const median = `${STAT_SOURCES.npMedianWageBls.formatted} (${STAT_SOURCES.npMedianWageBls.source})`;
  return [
    {
      question: `How many ${brand.niche.descriptor} jobs are listed right now?`,
      answer: `There are currently ${totalJobs.toLocaleString()} ${brand.niche.descriptor} and APRN jobs listed, spanning states, specialties, and work settings. Listings are updated daily. New roles are added and expired postings are removed.`,
    },
    {
      // House style: median, never average (the answer cites the BLS median).
      question: `What is the median ${brand.niche.descriptor} salary?`,
      answer: `The median annual wage for ${brand.niche.long}s is ${median}. Actual pay varies with specialty, practice setting, experience, and state. Many listings include posted salary ranges, and the salary guide breaks pay down state by state.`,
    },
    {
      question: `How fast is demand for ${brand.niche.descriptor}s growing?`,
      answer: `The BLS projects ${STAT_SOURCES.blsGrowth2035.formatted} employment growth for ${brand.niche.descriptor}s from 2025 to 2035 (${STAT_SOURCES.blsGrowth2035.source}), which places the role among the fastest-growing occupations in the United States.`,
    },
    {
      question: `Where can ${brand.niche.descriptor}s practice independently?`,
      // Tier-level copy only: what AANP's Full Practice classification means
      // and that states inside a tier differ. The old answer ("without
      // physician oversight"; "The remaining states require a collaborative
      // or supervisory agreement") read the tier as a per-state rule, which
      // the verified rows in lib/state-practice-authority.ts contradict for
      // the Full Practice transition states and for the routes out of an
      // agreement in several Reduced and Restricted states.
      answer: `It depends on each state's rules, not only on its classification. The ${STAT_SOURCES.fullPracticeStates.source} classifies ${STAT_SOURCES.fullPracticeStates.formatted} as Full Practice, where state law lets ${brand.niche.descriptor}s evaluate patients, diagnose, order and interpret diagnostic tests, and initiate and manage treatments, including prescribing medications and controlled substances, under the exclusive licensure authority of the state board of nursing. Several of those states first require a transition period of collaborative or supervised practice, and several Reduced and Restricted Practice states offer a route out of their agreement after a set amount of experience. The Full Practice Authority guide summarizes each state's requirement, and browsing jobs by state shows local practice environments.`,
    },
    {
      question: `Which specialties and job types can I browse?`,
      // M-07: names only the categories whose landing is indexable now, the
      // same set the editorial block links, so the answer never promises a
      // page that answers noindex or 404.
      answer: buildHubCategoryFaqAnswer(categoryGroups),
    },
    {
      question: `Can I get new ${brand.niche.descriptor} jobs by email?`,
      answer: `Yes. Free job alerts deliver new ${brand.niche.descriptor} roles that match your preferences to your inbox. Alerts can be changed or unsubscribed at any time.`,
    },
  ];
}

interface JobsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

/**
 * Generate dynamic metadata based on active filters
 */
export async function generateMetadata({ searchParams }: JobsPageProps): Promise<Metadata> {
  const params = await searchParams;
  const urlParams = new URLSearchParams();

  // Convert searchParams to URLSearchParams
  Object.entries(params).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach(v => urlParams.append(key, v));
    } else if (value) {
      urlParams.set(key, value);
    }
  });

  const filters = parseFiltersFromParams(urlParams);

  // Total job count, or null when the database cannot answer.
  const totalJobs = await countJobsForMetadata(filters);
  const jobCountDisplay = totalJobs === null
    ? null
    : totalJobs > 1000
      ? `${(Math.floor(totalJobs / 100) * 100).toLocaleString()}+`
      : totalJobs.toLocaleString();
  // "638 " in front of a noun phrase, or nothing when the count is unknown.
  const countLead = jobCountDisplay === null ? '' : `${jobCountDisplay} `;

  // Build dynamic title and description based on filters.
  //
  // The default title leads with the full role name, the phrasing most
  // searches for this page use ("nurse practitioner jobs near me"); the
  // layout's " | NP Hiring" suffix carries the abbreviation, and the
  // description names it too ("np jobs near me" is the other common search).
  // The count joins at the display floor while the title fits the SERP
  // budget. No niche token pair is built, so P7 runtime fix D6 ("Browse 851
  // NP & NP Jobs Near Me") cannot recur.
  const baseTitle = `${brand.niche.long} Jobs Near Me`;
  const countedTitle = jobCountDisplay === null || totalJobs === null || totalJobs < COUNT_DISPLAY_FLOOR
    ? null
    : `${baseTitle}: ${jobCountDisplay} Openings`;
  let title = countedTitle !== null && countedTitle.length <= TITLE_PAGE_PART_MAX ? countedTitle : baseTitle;
  // SEO Fix #7: the default description stays within the SERP cap.
  // Top five refresh (2026-12-16): it answers the near me searches the page
  // is shown for ("np jobs near me", "fnp jobs near me", "part time nurse
  // practitioner jobs near me") with the roles a reader filters by. The title
  // above already leads with the largest of them, so it is unchanged.
  let description = `Search ${countLead}${brand.niche.descriptor} (${brand.niche.short}) jobs near you: FNP, part time, remote, telehealth and per diem roles by state and specialty. Updated daily.`;

  // Customize based on active filters
  const titleParts: string[] = [];

  if (filters.workMode.includes('remote')) {
    titleParts.push('Remote');
  }
  if (filters.location) {
    titleParts.push(`in ${filters.location}`);
  }
  if (filters.jobType.length > 0) {
    titleParts.push(filters.jobType[0]);
  }

  if (titleParts.length > 0) {
    title = `${countLead}${titleParts.join(' ')} ${brand.niche.short} Jobs`;
    description = `Find ${countLead}${titleParts.join(' ').toLowerCase()} ${brand.niche.adjective} nurse practitioner positions. ${description}`;
  }

  // Distinguish user filters from nav params (?page, ?sort).
  //  - User filters → noindex,follow + canonical to /jobs (rolls signal into root)
  //  - page>=2     → noindex,follow + self-canonical (lets Googlebot crawl deep
  //                  pages to discover job-detail URLs without competing with /jobs)
  //  - sort variant → canonical to /jobs (sort is a UI affordance, not a new page)
  //  - totalJobs===0 → noindex,follow regardless of filters; an empty body at
  //                  HTTP 200 is a soft 404 in Google's classifier.
  //  - Page 1, no filters, totalJobs > 0 → index normally with canonical to /jobs
  const userFilterKeys = Object.keys(params).filter((k) => !NAV_ONLY_PARAMS.has(k));
  const hasUserFilters = userFilterKeys.length > 0;
  const pageNum = boardPage(params.page);
  // TECH-09: /jobs?page=999 used to answer 200 with an empty list and the
  // title "Browse 638 NP Jobs Near Me (Page 999)".
  // Without a count the range is unknown here; the page body still 404s a
  // page past the last one from its own count.
  if (totalJobs !== null && isBoardPageOutOfRange(pageNum, totalJobs)) notFound();
  const isPaginated = pageNum > 1;
  const isEmpty = totalJobs === 0;
  const shouldNoindex = hasUserFilters || isPaginated || isEmpty;

  if (isPaginated && !hasUserFilters) {
    title = `${title} (Page ${pageNum})`;
  }

  // Self-canonical for paginated views; otherwise root /jobs.
  const canonical = isPaginated && !hasUserFilters
    ? `${brand.baseUrl}/jobs?page=${pageNum}`
    : `${brand.baseUrl}/jobs`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      // P0 OG sweep: the previous Supabase page-screenshot 400'd on every
      // social share of /jobs and every filtered jobs URL. The board's own
      // /api/og edge renderer carries the live filter-aware title instead
      // (same pattern as app/for-employers/page.tsx).
      images: [{ url: `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${countLead}${brand.niche.short} Jobs`)}&type=page`, width: 1200, height: 630, alt: `${brand.niche.short} Job Board: Browse ${brand.niche.adjective} nurse practitioner jobs` }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`${brand.baseUrl}/api/og?title=${encodeURIComponent(`${countLead}${brand.niche.short} Jobs`)}&type=page`],
    },
    alternates: {
      canonical,
    },
    ...(shouldNoindex && {
      robots: {
        index: false,
        follow: true,
      },
    }),
  };
}

/**
 * Server Component: Fetches filtered jobs based on URL params
 */
export default async function JobsPage({ searchParams }: JobsPageProps) {
  const params = await searchParams;

  // Convert to URLSearchParams for filter parsing
  const urlParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach(v => urlParams.append(key, v));
    } else if (value) {
      urlParams.set(key, value);
    }
  });

  // Parse filters from URL (same logic as API)
  const filters = parseFiltersFromParams(urlParams);

  // Get page and sort from params
  const page = boardPage(params.page);
  const sort = (params.sort as string) || 'best';
  const skip = (page - 1) * limit;

  // Fetch inside try/catch, but construct JSX AFTER it — React renders JSX
  // lazily, so component errors would never be caught here anyway
  // (react-hooks/error-boundaries).
  let jobs: Job[] = [];
  let total = 0;
  try {
    // The list and the count come from the loader GET /api/jobs reads too
    // (lib/jobs-board-data.ts), so the server render and the browser's
    // refetch share one read and one sort order, built in the loader.
    // The loader's select holds no full description (L-06): every prop
    // JobsPageClient gets lands in the RSC payload, and the card reads at
    // most a short summary, cut to 200 characters below.
    const [rows, jobCount] = await Promise.all([
      loadBoardRows(filters, sort, page, limit),
      loadBoardCount(filters),
    ]);

    // The shared rows carry dates as ISO strings (they may come from the
    // cache); the cards get Date objects, as they did from the database.
    // salaryRange is the API's field: the server-rendered card never had it.
    jobs = rows.map(j => ({
      ...j,
      descriptionSummary: cardSummary(j.descriptionSummary),
      createdAt: new Date(j.createdAt),
      originalPostedAt: j.originalPostedAt ? new Date(j.originalPostedAt) : null,
      salaryRange: undefined,
    })) as unknown as Job[];
    total = jobCount;
  } catch (error) {
    console.error('Error fetching jobs on server:', error);
    // Rethrown, never an empty board: the empty board answered 200, the edge
    // stores a 200 for every visitor (middleware.ts JOBS_BOARD_EDGE_CACHE),
    // and the browser does not refetch on load, so everyone would have seen
    // "no jobs". Thrown, the render answers 500, which the edge never stores,
    // so visitors keep the last good copy while the database recovers.
    throw error;
  }

  // TECH-09: a page past the last one is a 404 (outside the try above, so
  // the not-found signal is never swallowed as a fetch error).
  if (isBoardPageOutOfRange(page, total)) notFound();

  // Pre-load the open split-pane job detail on SSR (honoring ?job= if present, else first row)
  const requestedJobParam = Array.isArray(params.job) ? params.job[0] : params.job;
  const firstJob = jobs[0];
  const initialSelectedSlug =
    requestedJobParam?.trim() ||
    (firstJob ? firstJob.slug || slugify(firstJob.title, firstJob.id) : null);
  let initialSelectedDetail: JobDetailPayload | null = null;
  if (initialSelectedSlug) {
    try {
      initialSelectedDetail = await loadJobDetailPayload(initialSelectedSlug);
    } catch {
      initialSelectedDetail = null;
    }
  }

  // Hub editorial + FAQ render only on the canonical unfiltered first page —
  // filtered and paginated views are noindexed and stay listing-only.
  const userFilterKeys = Object.keys(params).filter((k) => !NAV_ONLY_PARAMS.has(k));
  const showHubEditorial = userFilterKeys.length === 0 && page === 1 && total > 0;
  // M-07: the category links come from the landing index verdicts (the rule
  // the primary sitemap submits landings on), never a fixed list, so the hub
  // links every indexable landing and none that answers noindex or 404. An
  // unreadable verdict links none.
  const hubCategoryGroups = showHubEditorial
    ? selectHubCategoryGroups((await loadIndexableLandingSlugs('jobs-hub')) ?? new Set<string>())
    : [];
  const hubFaqs = showHubEditorial ? buildJobsHubFaqs(total, hubCategoryGroups) : [];
  const hubFaqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: hubFaqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };

  // Build ItemList schema for job carousel rich results
  const jobListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${brand.niche.long} & APRN Jobs`,
    numberOfItems: total,
    itemListElement: jobs.slice(0, 10).map((job, i) => {
      const j = job as { id: string; slug?: string | null; title: string };
      const slug = j.slug || slugify(j.title, j.id);
      return {
        '@type': 'ListItem',
        position: i + 1,
        name: displayJobTitle(job.title),
        url: `${brand.baseUrl}/jobs/${slug}`,
      };
    }),
  };

  return (
    <>
      {/* view_item_list for the board's highest-traffic listing surface.
          Mounted here rather than in JobsPageClient so it behaves exactly
          like the category hubs: one impression per server render, which is
          once per URL. Client-side filter changes inside JobsPageClient do
          not re-render this server component, so they produce no second
          impression, and a filter change that alters the URL does.

          stateCode, never state. Job.state holds "California" and
          Job.stateCode holds "CA" in separate columns, and item_category3 is
          one item-scoped dimension: sending the long name from this surface
          alone would split every Californian listing across two values that
          no report reconciles. A row with no recorded code omits the
          dimension here exactly as it does on the detail page.

          indexOffset={skip}: the same row offset JobsPageClient adds to each
          card's listIndex ((page - 1) * 50), so the impression and the click
          for one card report the same absolute position. trackJobListView
          reports only the first 20 of the page's 50 rows, a deliberate
          payload cap, so clicks on rows 21 to 50 have no impression to join. */}
      <JobsBoardListViewTracker
        jobs={jobs.map((j: Job) => ({
          id: j.id,
          title: j.title,
          employer: j.employer,
          jobType: j.jobType,
          stateCode: j.stateCode,
          normalizedMinSalary: j.normalizedMinSalary,
        }))}
        indexOffset={skip}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jobListSchema).replace(/</g, '\\u003c').replace(/>/g, '\\u003e') }}
      />
      {/* Breadcrumb renders INSIDE JobsPageClient, in the right-hand main
          column above the H1 — that puts it at the top-right corner of
          the FILTERS panel (not above it, where the fixed sidebar would
          paint over it). Same JSON-LD BreadcrumbList serializes inline
          regardless of where the component lives, so SEO is unchanged. */}
      <JobsPageClient
        initialJobs={jobs}
        initialTotal={total}
        initialPage={page}
        initialTotalPages={Math.ceil(total / limit)}
        initialSelectedDetail={initialSelectedDetail}
      />
      {showHubEditorial && (
        <div style={{ backgroundColor: 'var(--be-cream, #FFF8F2)' }}>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(hubFaqSchema).replace(/</g, '\\u003c').replace(/>/g, '\\u003e') }}
          />

          {/* Editorial block — internal-linking mesh into the category hubs */}
          <section aria-labelledby="jobs-hub-editorial" style={{ maxWidth: '1000px', margin: '0 auto', padding: '48px 20px 8px' }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#C2410C', textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: '8px', textAlign: 'center' }}>
              About This Board
            </p>
            <h2 id="jobs-hub-editorial" className="font-lora" style={{ fontSize: 'clamp(24px, 3.2vw, 32px)', fontWeight: 700, color: '#1A2E35', marginBottom: '18px', textAlign: 'center' }}>
              Explore {brand.niche.descriptor} jobs by specialty, setting, and state
            </h2>
            <p style={{ fontSize: '15px', color: '#5A4A42', lineHeight: 1.75, margin: '0 0 14px' }}>
              {brand.legal.brandDisplayName} lists {brand.niche.descriptor} and APRN roles by specialty, work
              setting, job type and location.
              {hubCategoryGroups.length > 0 && ' Each category below has its own page of current openings.'}
            </p>
            {/* M-07: every indexable category landing, grouped by axis, built
                from the landing index verdicts (lib/pseo/hub-category-links.ts).
                Rank audit 2026-12-04 B8: each link reads the landing's
                searched phrase ("Part-time nurse practitioner jobs"), so the
                columns are wide enough for it on one line. */}
            {hubCategoryGroups.length > 0 && (
              <nav
                aria-label="Job categories"
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))', gap: '18px 28px', margin: '4px 0 22px' }}
              >
                {hubCategoryGroups.map((group) => (
                  <div key={group.axis}>
                    <h3 style={{ fontSize: '13px', fontWeight: 700, color: '#1A2E35', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 10px' }}>
                      {group.title}
                    </h3>
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {group.links.map((link) => (
                        <li key={link.slug}>
                          <Link
                            href={link.href}
                            style={{ display: 'inline-block', padding: '6px 12px', borderRadius: '999px', background: '#FFFFFF', border: '1px solid rgba(190,24,93,0.2)', color: '#BE185D', fontSize: '14px', fontWeight: 600, textDecoration: 'none' }}
                          >
                            {link.anchor}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </nav>
            )}
            <p style={{ fontSize: '15px', color: '#5A4A42', lineHeight: 1.75, margin: '0 0 14px' }}>
              Salary transparency matters here: listings surface posted pay ranges wherever the employer provides
              them, and the <Link href="/salary-guide" style={{ color: '#BE185D', fontWeight: 600 }}>salary guide</Link> tracks
              state-by-state figures. Nationally, the median annual wage for {brand.niche.descriptor}s is{' '}
              {STAT_SOURCES.npMedianWageBls.formatted} ({STAT_SOURCES.npMedianWageBls.source}).
            </p>
            <p style={{ fontSize: '15px', color: '#5A4A42', lineHeight: 1.75, margin: 0 }}>
              Where you practice shapes how you practice: {STAT_SOURCES.fullPracticeStates.formatted} grant Full
              Practice Authority ({STAT_SOURCES.fullPracticeStates.source}). Browse{' '}
              <Link href="/jobs/locations" style={{ color: '#BE185D', fontWeight: 600 }}>jobs by location</Link> to see
              local inventory, or set a free <Link href="/job-alerts" style={{ color: '#BE185D', fontWeight: 600 }}>job alert</Link>{' '}
              to get new roles by email.
            </p>
          </section>

          {/* Citable FAQ — same array feeds the FAQPage schema above */}
          <section aria-labelledby="jobs-hub-faq" style={{ maxWidth: '1000px', margin: '0 auto', padding: '40px 20px 64px' }}>
            <h2 id="jobs-hub-faq" className="font-lora" style={{ fontSize: 'clamp(22px, 3vw, 28px)', fontWeight: 700, color: '#1A2E35', marginBottom: '20px', textAlign: 'center' }}>
              Frequently asked questions about {brand.niche.long} jobs
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {hubFaqs.map((faq, index) => (
                <details
                  key={index}
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '16px',
                    border: '1px solid rgba(0,0,0,0.05)',
                    boxShadow: '4px 4px 12px rgba(0,0,0,0.04), -2px -2px 8px rgba(255,255,255,0.8)',
                    padding: '18px 22px',
                  }}
                >
                  <summary style={{ fontSize: '15px', fontWeight: 600, color: '#1A2E35', cursor: 'pointer', lineHeight: 1.4 }}>
                    {faq.question}
                  </summary>
                  <p style={{ fontSize: '14px', color: '#5A4A42', lineHeight: 1.7, margin: '12px 0 0' }}>
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
