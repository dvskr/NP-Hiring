import { getCachedListingRows } from '@/lib/pseo/listing-rows';
import { brand } from '@/config/brand';
import { keepHyphenatedWordsWhole } from '@/components/keep-codes';
import { ART_GROUND } from '@/lib/pseo/category-art-ground';
import { JOB_ALERT_LINK_REL, jobAlertHref } from '@/lib/job-alerts/alert-link';
import { displayJobTitle } from '@/lib/display-job-title';
import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import ImmersiveImage from '@/components/ImmersiveImage';
import { ArrowRight, Bell, BookOpen, ShieldCheck } from 'lucide-react';
import { landingBucketWhere } from '@/lib/pseo/landing-where';
import { notFound } from 'next/navigation';
import {
  LISTING_PAGE_SIZE,
  ListingPagination,
  isPageOutOfRange,
  listingCanonical,
  listingPagePath,
  pageOffset,
  parseListingPage,
  totalPagesFor,
} from '@/lib/pseo/listing-pagination';
import { COUNT_DISPLAY_FLOOR } from '@/lib/canonical-counts';
import { formatCount, pluralize } from '@/lib/display-text';
import { STAT_SOURCES } from '@/lib/stats-sources';
import JobCard from '@/components/JobCard';
import { Job } from '@/lib/types';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import CategoryFAQ from '@/components/CategoryFAQ';
import GuidePromo from '@/components/guides/GuidePromo';
import { JobListViewTracker } from '@/components/analytics/ViewTrackers';
import CategoryHero, { crumbsFromSchema } from '@/components/CategoryHero';
import CategoryLocationsExplore from '@/components/seo/CategoryLocationsExplore';
import {
  AnswerFirst,
  AtAGlance,
  ClayCard,
  ClayHead,
  ClayStyles,
  IconWell,
  LocationSpread,
  MarketSnapshot,
  PostedPay,
  clayDesc,
  clayEyebrow,
  clayLink,
  clayList,
  clayMeta,
  clayRow,
  employerSentence,
  postedPaySentence,
  type LocationSpreadPlace,
} from '@/components/seo/pseo';
import { buildHubPayAnswer } from '@/lib/pseo/answer-first';
import { HUB_ANSWERS, buildHubGlance } from '@/lib/pseo/hub-answers';
import { ALL_CATEGORY_SLUGS } from '@/lib/pseo/taxonomy-registry';
import { getListingFacts, type StateCount } from '@/lib/pseo/listing-facts';
import { landingJobCount } from '@/lib/pseo/landing-job-count';
import {
  buildListingsAuthoritySentence,
  buildLowInventoryIntro,
  buildRecencySentence,
  buildRelatedCategorySub,
  buildRoleSetup,
  formatK,
} from '@/lib/pseo/listing-narrative';
import {
  buildCategoryLandingDescription,
  buildCategoryLandingTitle,
  categoryLandingRobots,
  labelLongNoun,
  labelNoun,
  labelSentence,
} from '@/lib/pseo/category-metadata';
import { getLandingAxisGuide } from '@/lib/pseo/category-axis-guide';
import { MIN_JOBS_FOR_INDEX, shouldRenderCategoryLanding } from '@/lib/pseo/render-gate';
import { CODE_TO_STATE, STATE_CODES, stateToSlug } from '@/lib/pseo/setting-state-config';


/* ═══ Design Tokens: matched to employer page ═══ */
const clayCard: React.CSSProperties = {
  background: '#FFFFFF', borderRadius: '20px',
  border: '1px solid rgba(255,255,255,0.5)',
  boxShadow: '6px 6px 16px rgba(0,0,0,0.06), -3px -3px 10px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6), inset -1px -1px 1px rgba(0,0,0,0.02)',
};

/**
 * Band grounds for the data bands; adjacent bands never share one. The
 * leaf stage is the Berry leaf tint: the aqua it had (#E6FFFA) is not in
 * the palette.
 */
const LEAF_STAGE = 'linear-gradient(180deg, #FDFBF7 0%, var(--be-leaf-tint) 50%, #FDFBF7 100%)';
const PEACH_STAGE = 'linear-gradient(180deg, #FDFBF7 0%, #FFF3E8 50%, #FDFBF7 100%)';
/** The at-a-glance band sits between the listings and the cream snapshot band. */
const BLUSH_STAGE = 'linear-gradient(180deg, #FDFBF7 0%, #FDF2F8 50%, #FDFBF7 100%)';

/**
 * Answer-first copy (2026-12-03, lib/pseo/hub-answers.ts): the opening
 * under the hero and the question each band answers, with the sentence
 * that answers it printed first.
 */
const COPY = HUB_ANSWERS.remote;

/** The sentence that answers a band's question, centered under its heading. */
const directAnswerStyle: React.CSSProperties = { maxWidth: '760px', margin: '-4px auto 28px', textAlign: 'center', fontSize: '15.5px', fontWeight: 500, color: 'var(--be-ink)', lineHeight: 1.7 };

// Force dynamic rendering: not statically generated during build
// force-dynamic removed: it overrides revalidate and defeats ISR caching
export const revalidate = 900; // ISR: cache for 15 minutes (the listing rows window) to reduce DB load under crawl pressure

const SLUG = 'remote';
const LABEL = 'Remote';
/** Role noun for headings, e.g. "Remote NP". */
const NOUN = labelNoun(SLUG, LABEL);
/** Title form of the role noun: the full role name (labelLongNoun). */
const TITLE_NOUN = labelLongNoun(SLUG, LABEL);
/** Mid-sentence form of the label. */
const MID = labelSentence(LABEL);

/**
 * GA4 item_list_name for this page's listings. The view_item_list impression
 * and every card's select_item both read this one constant, because GA4
 * joins a click to its impression on the list name alone and two spellings
 * would report a click-through rate of zero. The value is the name the
 * impression has always sent, so earlier reports stay on the same row.
 * Cards report their absolute position (skip + i), so a card on a later
 * page continues the count from the page before it.
 */
const LIST_NAME = `${NOUN} Jobs`;

/** This page's bucket, composed onto the canonical predicate by every reader. */
const BUCKET = landingBucketWhere(SLUG);

/**
 * LAND-T3: the one facts load for this page. getListingFacts composes the
 * canonical predicate and is React cache()d on the scope key, so
 * generateMetadata and the page body share a single set of queries.
 */
function getFacts() {
  return getListingFacts(`category-landing:${SLUG}`, BUCKET);
}

async function getRemoteJobs(skip: number = 0, take: number = 10) {
  return getCachedListingRows('category-landing:remote', BUCKET, skip, take);
}

/** LAND-L6 related destinations; slugged cards carry a live canonical count. */
const EXPLORE_CARDS: ReadonlyArray<{ href: string; label: string; sub: string; icon: string }> = [
  { href: '/jobs/telehealth', label: 'Telehealth', sub: 'Virtual patient care', icon: '/images/categories/nav/telehealth.webp' },
  { href: '/jobs/travel', label: 'Travel', sub: 'Assignment work', icon: '/images/categories/nav/travel.webp' },
  { href: '/jobs/new-grad', label: 'New Grad', sub: 'Entry-level roles', icon: '/images/categories/nav/new-grad.webp' },
  { href: '/jobs/per-diem', label: 'Per Diem', sub: 'Shift by shift', icon: '/images/categories/nav/per-diem.webp' },
  { href: '/salary-guide', label: 'Salary Guide', sub: 'Posted pay by state', icon: '/images/categories/nav/salary.webp' },
  { href: '/jobs/locations', label: 'By Location', sub: 'States and cities', icon: '/images/categories/nav/location.webp' },
];

/** Taxonomy slug a card points at, or null for a non-category destination. */
function cardSlug(href: string): string | null {
  const slug = href.startsWith('/jobs/') ? href.slice(6) : '';
  return ALL_CATEGORY_SLUGS.includes(slug) ? slug : null;
}
/** Live canonical counts for the explore cards that point at a landing. */
async function getRelatedCounts(): Promise<Map<string, number>> {
  const slugs = EXPLORE_CARDS.flatMap((card) => { const slug = cardSlug(card.href); return slug ? [slug] : []; });
  const rows = await Promise.all(slugs.map(async (slug) => {
    try {
      return [slug, await landingJobCount(slug)] as const;
    } catch (error) {
      console.error(`[jobs/${SLUG}] sibling count failed for "${slug}":`, error);
      return [slug, null] as const;
    }
  }));
  return new Map(rows.flatMap(([slug, count]) => (count === null ? [] : [[slug, count] as [string, number]])));
}

/** Canonical full state name for a raw Job.state value, or null for a non-state. */
function canonicalStateName(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (STATE_CODES[value]) return value;
  return CODE_TO_STATE[value.toUpperCase()]
    ?? Object.keys(STATE_CODES).find((name) => name.toLowerCase() === value.toLowerCase())
    ?? null;
}

/** LAND-L2 places: the facts' states folded onto canonical names, each linked to its hub. */
function landingPlaces(states: readonly StateCount[]): LocationSpreadPlace[] {
  const counts = new Map<string, number>();
  for (const state of states) {
    const canonical = canonicalStateName(state.name);
    if (canonical) counts.set(canonical, (counts.get(canonical) ?? 0) + state.count);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({
      name,
      count,
      link: { href: `/jobs/state/${stateToSlug(name)}`, renders: count >= 1 },
    }));
}

/** A data band in this page's own chrome: stage ground, eyebrow, Lora H2, clay cards. */
function Band({ id, eyebrow, title, background, children }: {
  id: string; eyebrow: string; title: string; background: string; children: React.ReactNode;
}) {
  return (
    <div style={{ background }}>
      <section aria-labelledby={id} style={{ maxWidth: '1140px', margin: '0 auto', padding: '48px 24px 32px' }}>
        {/* The band head sits on the page ground: the eyebrow is berry (the
            orange was about 3.1:1 on the cream) and the title plum ink, like
            the page's other band heads. ClayHead keeps its orange and slate
            for the clay pages that share it. The title is a block, so its
            lines balance, and a hyphenated word never breaks at its hyphen. */}
        <p style={{ ...clayEyebrow, textAlign: 'center', color: 'var(--be-berry)' }}>{eyebrow}</p>
        <ClayHead title={<span style={{ color: 'var(--be-ink)', display: 'block', textWrap: 'balance' }}>{keepHyphenatedWordsWhole(title)}</span>} id={id} />
        {children}
      </section>
    </div>
  );
}

/**
 * Generate metadata for SEO. Title, description and robots come from
 * lib/pseo/category-metadata.ts, the same builders the shared landing
 * template uses, so counts appear only at the display floor and the index
 * gate here is the one the sitemap reads.
 */
export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const [facts, params] = await Promise.all([getFacts(), searchParams]);
  const page = parseListingPage(params.page);
  // TECH-09: a page past the last one is a 404, never an empty 200.
  // TECH-06: 0 canonical jobs is a 404, never an empty "0 positions" 200.
  if (isPageOutOfRange(page, facts.total) || !shouldRenderCategoryLanding(facts.total)) notFound();
  const totalJobs = facts.total;
  const title = buildCategoryLandingTitle({ role: TITLE_NOUN, totalJobs });
  const description = buildCategoryLandingDescription({
    role: NOUN,
    totalJobs,
    employerCount: facts.distinctEmployers,
    stateCount: landingPlaces(facts.states).length,
    medianK: facts.benchmark ? Math.round(facts.benchmark.median / 1000) : null,
  });
  const ogSubtitle = totalJobs >= COUNT_DISPLAY_FLOOR
    ? formatCount(totalJobs, 'open position')
    : 'Role overview, certification requirements and state links';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      images: [{
        url: `/api/og?type=page&title=${encodeURIComponent(`${NOUN} Jobs`)}&subtitle=${encodeURIComponent(ogSubtitle)}`,
        width: 1200,
        height: 630,
        alt: `${NOUN} Jobs`,
      }],
    },
    // TECH-08: every page is its own canonical; page 2 and later are noindex, follow.
    alternates: {
      canonical: listingCanonical('/jobs/remote', page),
    },
    // Indexing audit fixSoon 1 / PLAN C.2: index page 1 only, at the listing
    // floor (5 or more distinct postings from 3 or more employers), the same
    // verdict the cron stores for the sitemap. Every other view stays follow
    // and keeps its canonical.
    robots: categoryLandingRobots(facts, page),
  };
}

interface PageProps {
  searchParams: Promise<{ page?: string }>;
}

/**
 * Remote jobs page
 */
export default async function RemoteJobsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const page = parseListingPage(params.page);
  const limit = LISTING_PAGE_SIZE;
  const skip = pageOffset(page, limit);

  const [facts, relatedCounts] = await Promise.all([getFacts(), getRelatedCounts()]);
  // TECH-09: a page past the last one is a 404.
  if (isPageOutOfRange(page, facts.total, limit) || !shouldRenderCategoryLanding(facts.total)) notFound();
  const totalPages = totalPagesFor(facts.total, limit);
  const jobs = facts.total > 0 ? await getRemoteJobs(skip, limit) : [];

  // Data bands, each rendered only when its own builder returns something.
  const places = landingPlaces(facts.states);
  const states: StateCount[] = places.map(({ name, count }) => ({ name, count }));
  const snapshotRenders =
    employerSentence({ kind: 'scoped', label: MID, scope: 'nationwide' }, facts) !== null
    || buildRoleSetup({ slug: SLUG, facts }).rendered
    || buildRecencySentence(facts.recency) !== null;
  const practiceSentence = buildListingsAuthoritySentence({ slug: SLUG, states, total: facts.total });
  const locationCards = [places.length > 0, practiceSentence !== null].filter(Boolean).length;
  const payRenders = postedPaySentence({ kind: 'category', slug: SLUG }, facts) !== null;
  const axisGuide = getLandingAxisGuide(SLUG);
  const isLowInventory = facts.total < MIN_JOBS_FOR_INDEX;
  // LAND-L7: the siblings that clear the index floor, with their live counts.
  const lowInventoryLinks = EXPLORE_CARDS.flatMap((card) => {
    const slug = cardSlug(card.href);
    const count = slug ? relatedCounts.get(slug) : undefined;
    return count !== undefined && count >= MIN_JOBS_FOR_INDEX ? [{ ...card, count }] : [];
  });
  const lowInventoryIntro = buildLowInventoryIntro({ label: MID, total: facts.total });
  const aanp = STAT_SOURCES.fullPracticeStates;
  const glanceRows = buildHubGlance({ slug: SLUG, facts });
  const payAnswer = buildHubPayAnswer({ noun: `${MID} ${brand.niche.short}`, series: COPY.paySeries, benchmark: facts.benchmark });

  // One array drives the BreadcrumbList JSON-LD and the hero's linked trail.
  const breadcrumbTrail = [
    { name: "Home", url: brand.baseUrl },
    { name: "Jobs", url: `${brand.baseUrl}/jobs` },
    { name: "Remote", url: `${brand.baseUrl}/jobs/remote` },
  ];

  return (
    <div style={{ backgroundColor: '#FDFBF7' }}>
      <ClayStyles />
      {/* Breadcrumb Schema */}
      <BreadcrumbSchema items={breadcrumbTrail} />
      {/* ItemList Schema: enables job carousels in Google search */}
      {jobs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            // Job titles are employer-supplied, so the serialized JSON-LD goes
            // through the repo's \u003c escape chain: an unescaped </script>
            // in a title would otherwise break out of the block.
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'ItemList',
              name: `${NOUN} Jobs`,
              numberOfItems: facts.total,
              itemListElement: jobs.slice(0, 10).map((job: Job, idx: number) => ({
                '@type': 'ListItem',
                position: idx + 1,
                name: displayJobTitle(job.title),
                url: `${brand.baseUrl}/jobs/${job.slug || job.id}`,
              })),
            }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e'),
          }}
        />
      )}
      <JobListViewTracker jobs={jobs.map((j: Job) => ({ id: j.id, title: j.title, employer: j.employer }))} listName={LIST_NAME} indexOffset={skip} />
      {/* ═══ HERO ═══ */}
      <CategoryHero
        bgColor="#fbf5ec"
        heroImage="/images/categories/heroes/remote.webp"
        heroAlt={`${brand.niche.short} working remotely from home via telehealth`}
        badgeText={`${facts.total} live ${pluralize(facts.total, 'role')} · updated today`}
        breadcrumbs={crumbsFromSchema(breadcrumbTrail)}
        headlineLine1="Remote"
        headlineLine2={`${brand.niche.long} Jobs`}
        headlineSub="from anywhere."
        stats={[
          { value: `${facts.total}`, label: pluralize(facts.total, 'position') },
          ...(facts.distinctEmployers > 0
            ? [{ value: `${facts.distinctEmployers}`, label: pluralize(facts.distinctEmployers, 'employer') }]
            : []),
          // The gated median only (T0-3): below the publishing gate the stat is omitted.
          ...(facts.benchmark ? [{ value: formatK(facts.benchmark.median), label: 'median posted pay' }] : []),
        ]}
        description="Telehealth and remote positions you can hold from a home office, with the licensure states named in each listing."
        ctaLabel="Browse All Remote Jobs"
        ctaHref="#listings"
        secondaryCtaLabel="Set Alert"
        secondaryCtaHref={jobAlertHref({ mode: 'Remote' })}
      />

      {/* ANSWER FIRST: the direct answer to the page's query, directly under
          the hero, with the copy's review date and the newest listing's date. */}
      <AnswerFirst answer={COPY.answer} facts={facts} reviewedLabel="Page copy reviewed" />

      {/* ═══ JOB LISTINGS ═══ */}
      <div id="listings" style={{ maxWidth: '1440px', margin: '0 auto', padding: '32px 24px', scrollMarginTop: '80px' }}>
          <div className="grid lg:grid-cols-4 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-3">
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-lora" style={{ fontSize: '20px', fontWeight: 700, color: 'var(--be-ink)' }}>
                  Remote Positions&nbsp;({facts.total})
                </h2>
                <Link
                  href="/jobs"
                  className="list-view-all text-sm font-medium hover:opacity-80 transition-opacity"
                  style={{ color: 'var(--color-primary)' }}
                >
                  View All Jobs →
                </Link>
              </div>

              {jobs.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
                  {jobs.map((job: Job, i: number) => (
                    <JobCard key={job.id} job={job} listName={LIST_NAME} listIndex={skip + i} />
                  ))}
                </div>
              )}

              {/* LAND-L7 low inventory: the counted intro, then the related
                  categories that clear the index floor with their live counts. */}
              {isLowInventory && (
                <div style={{ ...clayCard, padding: '32px 28px', marginTop: facts.total > 0 ? '24px' : 0 }}>
                  <p style={{ ...clayDesc, fontSize: '15px', margin: 0 }}>
                    {lowInventoryLinks.length > 0
                      ? lowInventoryIntro
                      : lowInventoryIntro.split(' These related categories')[0]}
                  </p>
                  {lowInventoryLinks.length > 0 ? (
                    <ul className="pseo-clay-list" style={clayList}>
                      {lowInventoryLinks.map((card, i) => (
                        <li key={card.href} style={clayRow(i === lowInventoryLinks.length - 1)}>
                          <Link href={card.href} style={clayLink}>{card.label}</Link>
                          <span style={clayMeta}>{buildRelatedCategorySub(card.count)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={{ margin: '16px 0 0', fontSize: '14px' }}>
                      <Link href="/jobs" style={clayLink}>Browse all {brand.niche.short} jobs</Link>
                    </p>
                  )}
                </div>
              )}

              {/* Browse All CTA */}
              {page < totalPages && (
                <div style={{ textAlign: 'center', marginTop: '32px' }}>
                  <Link href={listingPagePath('/jobs/remote', page + 1)} className="remote-cta-primary" style={{
                    padding: '14px 32px', borderRadius: '14px', fontWeight: 700, fontSize: '14px',
                    background: '#BE185D', color: '#fff', textDecoration: 'none',
                    display: 'inline-flex', alignItems: 'center', gap: '8px',
                    boxShadow: '4px 4px 12px rgba(190,24,93,0.2)',
                  }}>
                    More Remote Jobs <ArrowRight size={16} />
                  </Link>
                </div>
              )}
              <ListingPagination basePath="/jobs/remote" page={page} totalPages={totalPages} label="remote NP jobs" />
            </div>

            {/* Sidebar: the page's ONE alert CTA (T0-5). Alert cadence:
                /api/cron/send-alerts runs in the daily group
                (config/cron-schedule.ts), so "daily" is true here. */}
            <div className="lg:col-span-1">
              <div className="remote-bento-card" style={{ ...clayCard, padding: '0', overflow: 'hidden', background: 'linear-gradient(145deg, #FDF2F8, #FCE7F3)', border: '2px solid rgba(190,24,93,0.15)' }}>
                <div style={{ padding: '24px' }}>
                  <Bell size={28} style={{ color: '#BE185D', marginBottom: '12px' }} />
                  <h3 className="font-lora" style={{ fontSize: '18px', fontWeight: 700, color: '#831843', margin: '0 0 8px' }}>
                    Remote Alerts
                  </h3>
                  <p style={{ fontSize: '13px', color: '#BE185D', marginBottom: '16px', lineHeight: 1.6, fontWeight: 500 }}>
                    New {MID} roles delivered to your inbox daily.
                  </p>
                  <Link href={jobAlertHref({ mode: 'Remote' })} rel={JOB_ALERT_LINK_REL} className="remote-cta-primary" style={{
                    display: 'block', width: '100%', textAlign: 'center',
                    padding: '10px 20px', borderRadius: '10px', fontWeight: 700, fontSize: '13px',
                    background: '#BE185D', color: '#fff', textDecoration: 'none',
                    boxShadow: '3px 3px 8px rgba(190,24,93,0.15)',
                  }}>
                    Create Alert
                  </Link>
                </div>
              </div>
            </div>
          </div>
      </div>

      {/* AT A GLANCE: how listings qualify, the data rows that pass their own
          gates, licensure and the labelled national median; every row names
          its source and the sources line follows. */}
      <AtAGlance id={`glance-${SLUG}`} title={`${NOUN} jobs at a glance`} rows={glanceRows} background={BLUSH_STAGE} />

      {/* LAND-L1 MARKET SNAPSHOT: who is hiring (the former sidebar employer
          list, now with the sentence and company links), how the roles are
          set up, and how current the listings are. */}
      {snapshotRenders && (
        <Band id={`snapshot-${SLUG}`} eyebrow="Market Snapshot" title={`What current ${NOUN} listings show`} background="#FDFBF7">
          <MarketSnapshot slug={SLUG} label={MID} scope="nationwide" facts={facts} />
        </Band>
      )}

      {/* LAND-L2 WHERE THE LISTINGS ARE + LAND-L3 PRACTICE ENVIRONMENT. */}
      {locationCards > 0 && (
        <Band id={`locations-${SLUG}`} eyebrow="Locations" title={`Where ${NOUN} listings are`} background={LEAF_STAGE}>
          <div className={locationCards > 1 ? 'pseo-clay-grid pseo-clay-cols-2' : 'pseo-clay-grid'}>
            {/* index 0: the pink chip fill. Index 1 (the default) is the
                aqua #E6FFFA, which is not in the Berry palette. */}
            <LocationSpread variant={{ kind: 'landing' }} places={places} title="States with current listings" index={0} />
            {practiceSentence && (
              <ClayCard chip="Practice authority" index={2} icon={ShieldCheck} title="Practice environment of current listings" desc={practiceSentence}>
                <ul className="pseo-clay-list" style={clayList}>
                  <li style={clayRow(false)}>
                    <span>Classification</span>
                    <a href={aanp.sourceUrl} target="_blank" rel="noopener noreferrer" style={clayLink}>{aanp.source}</a>
                  </li>
                  <li style={clayRow(true)}>
                    <Link href="/resources/fpa-guide" style={clayLink}>Full practice authority guide</Link>
                  </li>
                </ul>
              </ClayCard>
            )}
          </div>
        </Band>
      )}


      {/* ═══ BENTO GRID: Why Choose Remote ═══ */}
      <div style={{ background: 'linear-gradient(180deg, #FDF2F8 0%, #FDF2F8 50%, #FDF2F8 100%)' }}>
        <section style={{ maxWidth: '1200px', margin: '0 auto', padding: '48px 20px 40px' }}>
          <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--be-berry)', textTransform: 'uppercase', letterSpacing: '0.15em', textAlign: 'center', marginBottom: '8px' }}>
            Why Go Remote
          </p>
          <h2 className="font-lora" style={{ fontSize: 'clamp(26px, 3.5vw, 38px)', fontWeight: 700, color: 'var(--be-ink)', textAlign: 'center', marginBottom: '20px', textWrap: 'balance' }}>
            {keepHyphenatedWordsWhole(COPY.overview.question)}
          </h2>
          <p style={{ ...directAnswerStyle, marginBottom: '40px' }}>{COPY.overview.answer}</p>

          <div className="remote-bento-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '14px' }}>
            {/* ROW 1: Work From Anywhere (8) + Multi-State (4) */}
            <div className="remote-bento-hero-1 remote-bento-card" style={{ ...clayCard, gridColumn: 'span 8', padding: '0', overflow: 'hidden', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              <div style={{ padding: '32px 28px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#1A2E35', margin: '0 0 8px' }}>Location Independence</h3>
                <p style={{ fontSize: '14px', color: '#5A4A42', margin: 0, lineHeight: 1.6 }}>
                  Practice from home, a private office, or anywhere with secure internet. No commute is required.
                </p>
              </div>
              <ImmersiveImage src="/images/categories/bento/remote-office.webp" alt={`Remote ${brand.niche.short} home office setup`} minHeight={240} />
            </div>

            <div className="remote-bento-hero-2 remote-bento-card" style={{ ...clayCard, gridColumn: 'span 4', padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <ImmersiveImage src="/images/categories/bento/multistate-map.webp" alt="Multi-state licensure map" minHeight={200} />
              <div style={{ padding: '24px 22px', flex: 1 }}>
                <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#1A2E35', margin: '0 0 6px' }}>Multi-State Licensure</h3>
                <p style={{ fontSize: '12.5px', color: '#7A6A62', margin: 0, lineHeight: 1.5 }}>
                  Care for patients in more than one state. Some employers sponsor and pay for additional state licenses, and the listing usually says so.
                </p>
              </div>
            </div>

            {/* ROW 2: 4 compact cards (3 cols each) */}
            <div className="remote-bento-card" style={{ ...clayCard, gridColumn: 'span 3', padding: '24px 18px', textAlign: 'center' }}>
              <Image src="/images/categories/icons/telehealth-flex.webp" alt="" width={48} height={48} style={{ width: '48px', height: '48px', objectFit: 'contain', margin: '0 auto 14px', display: 'block' }} quality={90} />
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1A2E35', margin: '0 0 6px' }}>Flexible Hours</h3>
              <p style={{ fontSize: '12px', color: '#7A6A62', margin: 0, lineHeight: 1.55 }}>Listings state the hours they cover: mornings, evenings, or weekends.</p>
            </div>
            <div className="remote-bento-card" style={{ ...clayCard, gridColumn: 'span 3', padding: '24px 18px', textAlign: 'center' }}>
              <Image src="/images/categories/icons/telehealth.webp" alt="" width={48} height={48} style={{ width: '48px', height: '48px', objectFit: 'contain', margin: '0 auto 14px', display: 'block' }} quality={90} />
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1A2E35', margin: '0 0 6px' }}>Virtual Care Work</h3>
              <p style={{ fontSize: '12px', color: '#7A6A62', margin: 0, lineHeight: 1.55 }}>Video visits, utilization review, and case management all appear in this pool.</p>
            </div>
            <div className="remote-bento-card" style={{ ...clayCard, gridColumn: 'span 3', padding: '24px 18px', textAlign: 'center' }}>
              <Image src="/images/categories/icons/shield-lock.webp" alt="" width={48} height={48} style={{ width: '48px', height: '48px', objectFit: 'contain', margin: '0 auto 14px', display: 'block' }} quality={90} />
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1A2E35', margin: '0 0 6px' }}>HIPAA Compliant</h3>
              <p style={{ fontSize: '12px', color: '#7A6A62', margin: 0, lineHeight: 1.55 }}>Employers supply the encrypted platform and the EHR access a remote role needs.</p>
            </div>
            <div className="remote-bento-card" style={{ ...clayCard, gridColumn: 'span 3', padding: '24px 18px', textAlign: 'center' }}>
              <Image src="/images/categories/icons/grad-cap.webp" alt="" width={48} height={48} style={{ width: '48px', height: '48px', objectFit: 'contain', margin: '0 auto 14px', display: 'block' }} quality={90} />
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1A2E35', margin: '0 0 6px' }}>New Grad Friendly</h3>
              <p style={{ fontSize: '12px', color: '#7A6A62', margin: 0, lineHeight: 1.55 }}>Some listings describe supervision, onboarding, and mentorship for a first role.</p>
            </div>
          </div>
        </section>
      </div>

      {/* LAND-L4 POSTED PAY: the pay question, answered first by the gated
          median when it publishes and by the cited national median labelled
          as all NPs (BLS publishes no remote series). The posted-pay card,
          which replaced the page's salary card and its hand-typed band,
          renders only when a listing states a salary. */}
      <Band id={`pay-${SLUG}`} eyebrow="Compensation" title={COPY.payQuestion} background="#FDFBF7">
        <p style={directAnswerStyle}>{payAnswer}</p>
        {payRenders && (
          <div className="pseo-clay-split" style={{ gap: '14px', alignItems: 'stretch' }}>
            <PostedPay variant={{ kind: 'category', slug: SLUG }} facts={facts} />
            <div className="pseo-clay-card" style={{ ...clayCard, padding: 0, overflow: 'hidden', display: 'grid' }}>
              <ImmersiveImage src="/images/categories/bento/remote-salary-growth.webp" alt={`Remote ${brand.niche.short} pay illustration`} minHeight={240} />
            </div>
          </div>
        )}
      </Band>

      {/* LAND-L5 HOW TO USE THIS PAGE: the paragraph for this taxonomy axis. */}
      {axisGuide && (
        <Band id={`guide-${SLUG}`} eyebrow="Using This Page" title="How to use this page" background={PEACH_STAGE}>
          <div
            className="pseo-clay-card pseo-guide-card"
            style={{ ...clayCard, padding: '28px', display: 'flex', gap: '20px', alignItems: 'flex-start', maxWidth: '860px', margin: '0 auto' }}
          >
            <IconWell icon={BookOpen} />
            <p style={{ ...clayDesc, fontSize: '15px', lineHeight: 1.75 }}>{axisGuide}</p>
          </div>
        </Band>
      )}

      {/* ═══ GETTING STARTED ═══ The middle of the band is the Berry leaf
          tint; it was an aqua, off the palette. */}
      <div style={{ background: 'linear-gradient(180deg, #FDF2F8 0%, var(--be-leaf-tint) 50%, #FDF2F8 100%)' }}>
        <section style={{ maxWidth: '1200px', margin: '0 auto', padding: '56px 20px' }}>
          <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--be-berry)', textTransform: 'uppercase', letterSpacing: '0.15em', textAlign: 'center', marginBottom: '8px' }}>
            Before You Apply
          </p>
          <h2 className="font-lora" style={{ fontSize: 'clamp(24px, 3.2vw, 34px)', fontWeight: 700, color: 'var(--be-ink)', textAlign: 'center', marginBottom: '20px', textWrap: 'balance' }}>
            {keepHyphenatedWordsWhole(COPY.howTo.question)}
          </h2>
          <p style={{ ...directAnswerStyle, marginBottom: '12px' }}>{COPY.howTo.answer}</p>
          {/* The site's own licensure tools: APRN licenses are issued state
              by state, which the checker lays out side by side. */}
          <p style={{ textAlign: 'center', fontSize: '13.5px', margin: '0 auto 36px' }}>
            <Link href="/tools/licensure-checker" style={clayLink}>Compare state licensure</Link>
            {' · '}
            <Link href="/scope-of-practice" style={clayLink}>Scope of practice by state</Link>
          </p>
          {/* Four cards set four, two or one to a row (pseo-clay-steps in the
              clay stylesheet): the auto-fit grid set three at 768 and left the
              fourth alone on a row. The step numbers are berry (6.3:1 on white):
              the pale blush they had (#FCE7F3) was all but invisible on the white
              card. */}
          <div className="pseo-clay-grid pseo-clay-steps">
            {[
              { step: '01', title: 'Platform Setup', text: 'Employers name the video and EHR platform in the listing, and most provide onboarding for it.' },
              { step: '02', title: 'Licensure', text: 'Plan for an active license in every state where your patients are located, and confirm the requirement with each board.' },
              { step: '03', title: 'Equipment', text: 'A reliable broadband connection, a quality webcam, a noise cancelling headset, and a private workspace.' },
              { step: '04', title: 'Workspace', text: 'A quiet, well-lit room with a neutral background and a door you can close while you see patients.' },
            ].map(r => (
              <div key={r.step} className="remote-bento-card" style={{ ...clayCard, padding: '28px 24px' }}>
                <span style={{ fontSize: '28px', fontWeight: 800, color: 'var(--be-berry)', display: 'block', marginBottom: '12px' }}>{r.step}</span>
                <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#1A2E35', marginBottom: '8px' }}>{r.title}</h3>
                <p style={{ fontSize: '13px', color: '#5A4A42', lineHeight: 1.6, margin: 0 }}>{r.text}</p>
              </div>
            ))}
          </div>
          <GuidePromo
            slug="telehealth-playbook"
            heading="New to telehealth practice?"
            pitch="Licensing across state lines, DEA registration, the telehealth prescribing rules for 2027 and how to judge a platform job."
            style={{ maxWidth: '900px', margin: '40px auto 0' }}
          />
        </section>
      </div>

      {/* ═══ EXPLORE MORE (LAND-L6): the same cards, now with live counts ═══ */}
      <div style={{ background: 'linear-gradient(180deg, #FFF8F0 0%, #FFF3E8 50%, #FFF8F0 100%)' }}>
        <section style={{ maxWidth: '1200px', margin: '0 auto', padding: '56px 20px' }}>
          <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--be-berry)', textTransform: 'uppercase', letterSpacing: '0.15em', textAlign: 'center', marginBottom: '8px' }}>
            Keep Exploring
          </p>
          <h2 className="font-lora" style={{ fontSize: 'clamp(24px, 3.2vw, 34px)', fontWeight: 700, color: 'var(--be-ink)', textAlign: 'center', marginBottom: '40px', textWrap: 'balance' }}>
            More Ways to Find Your Next Role
          </h2>
          <div className="remote-explore-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
            {EXPLORE_CARDS.map(c => {
              const slug = cardSlug(c.href);
              const count = slug ? relatedCounts.get(slug) : undefined;
              // TECH-06: a landing at 0 jobs answers 404, so its card is not linked.
              if (count === 0) return null;
              return (
                <Link key={c.href} href={c.href} className="remote-bento-card" style={{ ...clayCard, padding: '24px 20px', textDecoration: 'none', display: 'block', textAlign: 'center' }}>
                  {/* The well is painted the icon's sampled ground, so the picture's own ground never
                      shows as a square on the white card. */}
                  <IconWell icon={{ src: c.icon, bg: ART_GROUND[c.icon] ?? '#FFFFFF' }} size="lg" style={{ display: 'flex', margin: '0 auto 12px' }} />
                  <span style={{ fontSize: '15px', fontWeight: 700, color: '#1A2E35', display: 'block', marginBottom: '4px' }}>{c.label}</span>
                  <span style={{ fontSize: '12px', color: '#7A6A62', display: 'block' }}>{c.sub}</span>
                  {count !== undefined && count >= 1 && (
                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#BE185D', display: 'block', marginTop: '6px' }}>
                      {buildRelatedCategorySub(count)}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      </div>


      {/* By Location: pseoStats-gated internal links */}
      <CategoryLocationsExplore categorySlug="remote" categoryLabel="Remote" />

      {/* FAQ + FAQPage schema from the identical array; the pay answer
          receives the gated median only (T14). */}
      <CategoryFAQ
        category="remote"
        totalJobs={facts.total}
        avgSalary={facts.benchmark ? facts.benchmark.median : undefined}
      />

      {/* ═══ Responsive + Hover CSS ═══ */}
      <style>{`
        .remote-cta-primary { transition: transform 0.25s ease, box-shadow 0.25s ease, filter 0.25s ease; }
        .remote-cta-primary:hover { transform: translateY(-3px); box-shadow: 0 10px 32px rgba(190,24,93,0.35) !important; filter: brightness(1.05); }
        .remote-cta-secondary { transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease; }
        .remote-cta-secondary:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(0,0,0,0.08) !important; border-color: rgba(190,24,93,0.3) !important; }
        .remote-bento-card { transition: transform 0.3s ease, box-shadow 0.3s ease; }
        .remote-bento-card:hover { transform: translateY(-4px); box-shadow: 8px 8px 24px rgba(0,0,0,0.1), -4px -4px 12px rgba(255,255,255,0.9), inset 1px 1px 2px rgba(255,255,255,0.6) !important; }
        .remote-stat-pill { transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .remote-stat-pill:hover { transform: translateY(-2px) scale(1.02); box-shadow: 6px 6px 20px rgba(0,0,0,0.1), -3px -3px 10px rgba(255,255,255,0.9) !important; }
        @media (max-width: 768px) {
          .remote-hero { background-size: contain !important; }
          .remote-hero-grid { grid-template-columns: 1fr !important; }
          .remote-stats-grid { grid-template-columns: repeat(2, 1fr) !important; }
          .remote-bento-grid { grid-template-columns: 1fr !important; }
          .remote-bento-hero-1, .remote-bento-hero-2, .remote-bento-hero-3, .remote-bento-cta { grid-column: span 1 !important; }
          .remote-bento-hero-1, .remote-bento-hero-3 { grid-template-columns: 1fr !important; }
          .remote-bento-grid > div { grid-column: span 1 !important; }
          .remote-explore-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (min-width: 769px) and (max-width: 1024px) {
          .remote-bento-grid { grid-template-columns: repeat(6, 1fr) !important; }
          .remote-bento-hero-1, .remote-bento-hero-3 { grid-column: span 6 !important; }
          .remote-bento-hero-2, .remote-bento-cta { grid-column: span 6 !important; }
          .remote-bento-grid > div:not(.remote-bento-hero-1):not(.remote-bento-hero-2):not(.remote-bento-hero-3):not(.remote-bento-cta) { grid-column: span 3 !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .remote-cta-primary, .remote-cta-secondary, .remote-bento-card, .remote-stat-pill { transition: none; }
          .remote-cta-primary:hover, .remote-cta-secondary:hover, .remote-bento-card:hover, .remote-stat-pill:hover { transform: none; }
        }
      `}</style>
    </div>
  );
}
