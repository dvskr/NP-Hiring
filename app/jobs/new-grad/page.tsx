import { getCachedListingRows } from '@/lib/pseo/listing-rows';
import { twinAwareLandingRobots } from '@/lib/pseo/landing-verdicts';
import { brand } from '@/config/brand';
import { keepHyphenatedWordsWhole } from '@/components/keep-codes';
import { ART_GROUND } from '@/lib/pseo/category-art-ground';
import { displayJobTitle } from '@/lib/display-job-title';
import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import ImmersiveImage from '@/components/ImmersiveImage';
import { BookOpen, GraduationCap, Bell, ArrowRight, ShieldCheck } from 'lucide-react';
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
import GuidePromo from '@/components/guides/GuidePromo';
import { JobListViewTracker } from '@/components/analytics/ViewTrackers';
import CategoryHero, { crumbsFromSchema } from '@/components/CategoryHero';
import CategoryLocationsExplore from '@/components/seo/CategoryLocationsExplore';
import { ALL_CATEGORY_SLUGS } from '@/lib/pseo/taxonomy-registry';
import { CODE_TO_STATE, STATE_CODES, stateToSlug } from '@/lib/pseo/setting-state-config';
import { getListingFacts, type ListingFacts, type StateCount } from '@/lib/pseo/listing-facts';
import { landingJobCount } from '@/lib/pseo/landing-job-count';
import { MIN_JOBS_FOR_INDEX, shouldRenderCategoryLanding } from '@/lib/pseo/render-gate';
import { getLandingAxisGuide } from '@/lib/pseo/category-axis-guide';
import {
  buildCategoryLandingDescription,
  buildCategoryLandingTitle,
  labelLongNoun,
  labelNoun,
  labelSentence,
} from '@/lib/pseo/category-metadata';
import {
  NATIONAL_MEDIAN_SENTENCE,
  buildListingsAuthoritySentence,
  buildLiveRolesBadge,
  buildLowInventoryIntro,
  buildNewGradSentence,
  buildPostedPaySentence,
  buildRecencySentence,
  buildRelatedCategorySub,
  buildRoleSetup,
  formatK,
} from '@/lib/pseo/listing-narrative';
import {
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

/* Design Tokens */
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

export const revalidate = 900; // Revalidate every 15 minutes, the listing rows window

const SLUG = 'new-grad';
const LABEL = 'New Grad';
/** Role noun for band heads, e.g. "New Grad NP". */
const NOUN = labelNoun(SLUG, LABEL);
/** Title form of the role noun: the full role name (labelLongNoun). */
const TITLE_NOUN = labelLongNoun(SLUG, LABEL);
/** Mid-sentence label, e.g. "new grad". */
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
const LIST_NAME = 'New Grad Jobs';

const NEW_GRAD_FILTER = landingBucketWhere(SLUG);

/**
 * The one facts load per request (LAND-T3): getListingFacts composes the
 * canonical predicate and is React cache()d on the scope key, so
 * generateMetadata and the page body share a single set of queries.
 */
function getFacts(): Promise<ListingFacts> {
  return getListingFacts(`category-landing:${SLUG}`, NEW_GRAD_FILTER);
}

async function getNewGradJobs(skip: number = 0, take: number = 10) {
  return getCachedListingRows('category-landing:new-grad', NEW_GRAD_FILTER, skip, take);
}

/** LAND-L6 destinations: this page's own explore cards, unchanged. */
interface ExploreCard { href: string; label: string; sub: string; icon: string }

const EXPLORE_CARDS: readonly ExploreCard[] = [
  { href: '/jobs/remote', label: 'Remote', sub: 'Work from home', icon: '/images/categories/nav/remote.webp' },
  { href: '/jobs/telehealth', label: 'Telehealth', sub: 'Virtual care', icon: '/images/categories/nav/telehealth.webp' },
  { href: '/jobs/inpatient', label: 'Inpatient', sub: 'Hospital roles', icon: '/images/categories/nav/inpatient.webp' },
  { href: '/jobs/outpatient', label: 'Outpatient', sub: 'Clinic-based', icon: '/images/categories/nav/outpatient.webp' },
  { href: '/salary-guide', label: 'Salary Guide', sub: '2026 pay data', icon: '/images/categories/nav/salary.webp' },
  { href: '/jobs/locations', label: 'By Location', sub: 'States and cities', icon: '/images/categories/nav/location.webp' },
];

/** Taxonomy slug behind an explore card, or null for a non-category link. */
function exploreSlug(href: string): string | null {
  const slug = href.startsWith('/jobs/') ? href.slice('/jobs/'.length) : null;
  return slug && ALL_CATEGORY_SLUGS.includes(slug) ? slug : null;
}

/**
 * LAND-L6 live counts for the explore cards that point at a category
 * landing, in one Promise.all. A failed count logs and leaves the card
 * without a figure, so no card ever states a number the query did not
 * return.
 */
async function getExploreCounts(): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  await Promise.all(EXPLORE_CARDS.map(async (card) => {
    const slug = exploreSlug(card.href);
    if (!slug) return;
    try {
      counts.set(slug, await landingJobCount(slug));
    } catch (error) {
      console.error(`[${SLUG}] explore count failed for "${slug}":`, error);
    }
  }));
  return counts;
}

/** Facts states folded onto canonical full names; unknown values dropped. */
function canonicalStates(states: readonly StateCount[]): StateCount[] {
  const counts = new Map<string, number>();
  for (const row of states) {
    const raw = row.name.trim();
    const name = STATE_CODES[raw] ? raw : CODE_TO_STATE[raw.toUpperCase()] ?? null;
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + row.count);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * LAND-L2 places. New grad is state eligible, so each state links to its
 * own /jobs/new-grad/{state} spoke, which renders for any state with a job.
 */
function landingPlaces(states: readonly StateCount[]): LocationSpreadPlace[] {
  return states.map((state) => ({
    name: state.name,
    count: state.count,
    link: { href: `/jobs/${SLUG}/${stateToSlug(state.name)}`, renders: state.count >= 1 },
  }));
}

interface BandProps {
  id: string;
  eyebrow: string;
  title: string;
  background: string;
  children: React.ReactNode;
}

/** A data band in the page's own chrome: stage ground, eyebrow, Lora H2, clay cards. */
function Band({ id, eyebrow, title, background, children }: BandProps) {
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

/** LAND-L3: the AANP classification of the listings' states, cited and linked. */
function PracticeEnvironmentCard({ sentence }: { sentence: string }) {
  const aanp = STAT_SOURCES.fullPracticeStates;
  return (
    <ClayCard chip="Practice authority" index={2} icon={ShieldCheck} title="Practice environment of current listings" desc={sentence}>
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
  );
}

interface LowInventoryBlockProps {
  total: number;
  counts: Map<string, number>;
}

/**
 * LAND-L7 (0 to 2 listings): the counted intro, then the explore
 * categories that clear the index floor with their live counts. The
 * sidebar alert card beside it is the page's one alert CTA.
 */
function LowInventoryBlock({ total, counts }: LowInventoryBlockProps) {
  const intro = buildLowInventoryIntro({ label: MID, total });
  const open = EXPLORE_CARDS.flatMap((card) => {
    const slug = exploreSlug(card.href);
    const count = slug ? counts.get(slug) : undefined;
    return count !== undefined && count >= MIN_JOBS_FOR_INDEX ? [{ ...card, count }] : [];
  });
  // The builder's trailer introduces the list; with no category at the
  // floor there is nothing to introduce, so only the count sentence prints.
  const lead = open.length > 0 ? intro : intro.split(' These related categories')[0];
  return (
    <div style={{ ...clayCard, padding: '32px 28px', marginTop: total > 0 ? '24px' : 0 }}>
      <p style={{ ...clayDesc, fontSize: '15px', margin: 0 }}>{lead}</p>
      {open.length > 0 ? (
        <ul className="pseo-clay-list" style={clayList}>
          {open.map((card, i) => (
            <li key={card.href} style={clayRow(i === open.length - 1)}>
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
  );
}

/**
 * FAQ entries. One array feeds the visible cards and the FAQPage JSON-LD,
 * so an answer can never be in the schema without being on the page. The
 * openness answer counts the postings that say so; the pay answer is the
 * gated LAND-L4 sentence, or the cited national median below the gate.
 */
function buildNewGradFaqs(facts: ListingFacts) {
  const openness = buildNewGradSentence(facts.newGradFriendly);
  const payAnswer = buildPostedPaySentence({ slug: SLUG, facts }) ?? NATIONAL_MEDIAN_SENTENCE;
  return [
    {
      question: `Can new grads get ${brand.niche.short} jobs?`,
      answer: openness
        ? `${openness} Read each listing for the supervision and onboarding it describes before you apply.`
        : 'Listings state whether the employer accepts newly certified applicants. Read the experience each posting asks for, and set an alert so new listings reach you.',
    },
    { question: 'What should new grads expect?', answer: 'Onboarding is set by the employer. Read what each listing says about clinical supervision, mentorship, caseload and any residency or fellowship structure, since these differ widely between employers.' },
    { question: `What do new grad ${brand.niche.short}s earn?`, answer: payAnswer },
    { question: 'Do I need experience to apply?', answer: 'Clinical rotation hours count as experience. Highlight your RN background, rotation settings, and any relevant certifications.' },
  ];
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const [facts, params] = await Promise.all([getFacts(), searchParams]);
  const page = parseListingPage(params.page);
  // TECH-09: a page past the last one is a 404, never an empty 200.
  // TECH-06: 0 canonical jobs is a 404, never an empty "0 positions" 200.
  if (isPageOutOfRange(page, facts.total) || !shouldRenderCategoryLanding(facts.total)) notFound();
  const totalJobs = facts.total;
  const title = buildCategoryLandingTitle({ role: TITLE_NOUN, totalJobs, tagline: 'Entry-Level Positions' });
  const description = buildCategoryLandingDescription({
    role: NOUN,
    totalJobs,
    employerCount: facts.distinctEmployers,
    stateCount: canonicalStates(facts.states).length,
    medianK: facts.benchmark ? Math.round(facts.benchmark.median / 1000) : null,
  });
  // The OG subtitle carries the live count only at the display floor and
  // never a freshness claim.
  const ogSubtitle = totalJobs >= COUNT_DISPLAY_FLOOR
    ? formatCount(totalJobs, 'open position')
    : `Entry-level ${brand.niche.descriptor} positions`;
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
    alternates: {
      canonical: listingCanonical('/jobs/new-grad', page),
    },
    // Indexing audit fixSoon 1 / PLAN C.2: index page 1 only, at the listing
    // floor (5 or more distinct postings from 3 or more employers), the same
    // verdict the cron stores for the sitemap. Every other view stays follow
    // and keeps its canonical.
    robots: await twinAwareLandingRobots(SLUG, facts, page),
  };
}

interface PageProps {
    searchParams: Promise<{ page?: string }>;
}

/**
 * New grad jobs page
 */
export default async function NewGradJobsPage({ searchParams }: PageProps) {
    const params = await searchParams;
    const page = parseListingPage(params.page);
    const limit = LISTING_PAGE_SIZE;
    const skip = pageOffset(page, limit);

    const [facts, exploreCounts] = await Promise.all([getFacts(), getExploreCounts()]);
    // TECH-09: a page past the last one is a 404.
    if (isPageOutOfRange(page, facts.total, limit) || !shouldRenderCategoryLanding(facts.total)) notFound();
    const totalPages = totalPagesFor(facts.total, limit);
    const jobs = facts.total > 0 ? await getNewGradJobs(skip, limit) : [];

    const newGradFaqs = buildNewGradFaqs(facts);
    const states = canonicalStates(facts.states);
    const places = landingPlaces(states);
    const practiceSentence = buildListingsAuthoritySentence({ slug: SLUG, states, total: facts.total });
    const snapshotRenders =
        employerSentence({ kind: 'scoped', label: MID, scope: 'nationwide' }, facts) !== null
        || buildRoleSetup({ slug: SLUG, facts }).rendered
        || buildRecencySentence(facts.recency) !== null;
    const locationCards = [places.length > 0, practiceSentence !== null].filter(Boolean).length;
    const payRenders = postedPaySentence({ kind: 'category', slug: SLUG }, facts) !== null;
    const axisGuide = getLandingAxisGuide(SLUG);
    const isLowInventory = facts.total < MIN_JOBS_FOR_INDEX;

    // One trail drives the BreadcrumbList JSON-LD and the hero's linked crumbs
    // (P10 pseo-jobs #2), so the two can never disagree on labels or URLs.
    const breadcrumbTrail = [
        { name: 'Home', url: brand.baseUrl },
        { name: 'Jobs', url: `${brand.baseUrl}/jobs` },
        { name: 'New Grad', url: `${brand.baseUrl}/jobs/new-grad` },
    ];

    return (
        <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-primary)' }}>
      <ClayStyles />
      <BreadcrumbSchema items={breadcrumbTrail} />
      {jobs.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'ItemList', name: `New Grad ${brand.niche.short} Jobs`, numberOfItems: facts.total, itemListElement: jobs.slice(0, 10).map((job: Job, idx: number) => ({ '@type': 'ListItem', position: idx + 1, name: displayJobTitle(job.title), url: `${brand.baseUrl}/jobs/${job.slug || job.id}` })) }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e') }} />
      )}
      <JobListViewTracker jobs={jobs.map((j: Job) => ({ id: j.id, title: j.title, employer: j.employer }))} listName={LIST_NAME} indexOffset={skip} />
      {/* HERO */}
      <CategoryHero
        // bgColor paints only the swatch circle behind the headline: the blush
        // rose of the community health, state and metro heroes, not the cool
        // ground of the art (no blue as a main colour).
        bgColor="#E8AFAB"
        heroImage="/images/categories/heroes/new-grad.webp"
        heroAlt={`New grad ${brand.niche.short} career launch`}
        badgeText={facts.total > 0 ? buildLiveRolesBadge(facts.total) : `${brand.niche.long} Careers`}
        breadcrumbs={crumbsFromSchema(breadcrumbTrail)}
        headlineLine1="New Grad"
        headlineLine2={`${brand.niche.long} Jobs`}
        headlineSub="to launch your career."
        stats={[
          { value: `${facts.total}`, label: pluralize(facts.total, 'position') },
          ...(facts.distinctEmployers > 0 ? [{ value: `${facts.distinctEmployers}`, label: pluralize(facts.distinctEmployers, 'employer') }] : []),
          // The gated median only: below the publishing gate the stat is omitted.
          ...(facts.benchmark ? [{ value: formatK(facts.benchmark.median), label: 'median posted pay' }] : []),
        ]}
        description={`Entry-level positions for newly certified ${brand.niche.descriptor}s.`}
        ctaLabel="Browse New Grad Jobs"
        ctaHref="#listings"
        secondaryCtaLabel="Set Alert"
        secondaryCtaHref="/job-alerts"
      />

      {/* JOB LISTINGS */}
      <div id="listings" style={{ maxWidth: '1440px', margin: '0 auto', padding: '32px 24px', scrollMarginTop: '80px' }}>
        <div className="grid lg:grid-cols-4 gap-8">
          <div className="lg:col-span-3">
            <h2 className="font-lora mb-6" style={{ fontSize: '20px', fontWeight: 700, color: 'var(--be-ink)' }}>New Grad Positions&nbsp;({facts.total})</h2>
            {jobs.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
                {jobs.map((job: Job, i: number) => (<JobCard key={job.id} job={job} listName={LIST_NAME} listIndex={skip + i} />))}
              </div>
            )}
            {isLowInventory && (<LowInventoryBlock total={facts.total} counts={exploreCounts} />)}
            {page < totalPages && (
              <div style={{ textAlign: 'center', marginTop: '32px' }}>
                <Link href={listingPagePath('/jobs/new-grad', page + 1)} className="cat-cta-primary" style={{ padding: '14px 32px', borderRadius: '14px', fontWeight: 700, fontSize: '14px', background: '#BE185D', color: '#fff', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '8px', boxShadow: '4px 4px 12px rgba(190,24,93,0.2)' }}>More New Grad Jobs <ArrowRight size={16} /></Link>
              </div>
            )}
            <ListingPagination basePath="/jobs/new-grad" page={page} totalPages={totalPages} label="new grad NP jobs" />
          </div>
          <div className="lg:col-span-1">
            {/* The page's one alert CTA. Alert cadence: /api/cron/send-alerts
                runs in the daily group (config/cron-schedule.ts). */}
            <div style={{ ...clayCard, padding: '24px', background: 'linear-gradient(145deg, #FDF2F8, #FCE7F3)', border: '2px solid rgba(190,24,93,0.15)' }}>
              <Bell size={28} style={{ color: '#BE185D', marginBottom: '12px' }} />
              <h3 className="font-lora" style={{ fontSize: '18px', fontWeight: 700, color: '#831843', margin: '0 0 8px' }}>New Grad Alerts</h3>
              <p style={{ fontSize: '13px', color: '#BE185D', marginBottom: '16px' }}>New entry-level roles delivered daily.</p>
              <Link href="/job-alerts" className="cat-cta-primary" style={{ display: 'block', textAlign: 'center', padding: '10px 20px', borderRadius: '10px', fontWeight: 700, fontSize: '13px', background: '#BE185D', color: '#fff', textDecoration: 'none' }}>Create Alert</Link>
            </div>
          </div>
        </div>
      </div>

      {/* LAND-L1 MARKET SNAPSHOT: who is hiring (the former sidebar employer
          list, now with the sentence and company links), how the roles are
          set up, and how current the listings are. */}
      {snapshotRenders && (
        <Band id="snapshot-new-grad" eyebrow="Market Snapshot" title={`What current ${NOUN} listings show`} background="#FDFBF7">
          <MarketSnapshot slug={SLUG} label={MID} scope="nationwide" facts={facts} />
        </Band>
      )}

      {/* LAND-L2 WHERE THE LISTINGS ARE + LAND-L3 PRACTICE ENVIRONMENT. */}
      {locationCards > 0 && (
        <Band id="locations-new-grad" eyebrow="Locations" title={`Where ${NOUN} listings are`} background={LEAF_STAGE}>
          <div className={locationCards > 1 ? 'pseo-clay-grid pseo-clay-cols-2' : 'pseo-clay-grid'}>
            {/* index 0: the pink chip fill. Index 1 (the default) is the
                aqua #E6FFFA, which is not in the Berry palette. */}
            <LocationSpread variant={{ kind: 'landing' }} places={places} title="States with current listings" index={0} />
            {practiceSentence && <PracticeEnvironmentCard sentence={practiceSentence} />}
          </div>
        </Band>
      )}

      {/* BENTO */}
      <div style={{ background: 'linear-gradient(180deg, #FDF2F8 0%, #FDF2F8 50%, #FDF2F8 100%)' }}>
        <section style={{ maxWidth: '1200px', margin: '0 auto', padding: '48px 20px 40px' }}>
          <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--be-berry)', textTransform: 'uppercase', letterSpacing: '0.15em', textAlign: 'center', marginBottom: '8px' }}>Why Choose a New Grad Role</p>
          <h2 className="font-lora" style={{ fontSize: 'clamp(26px, 3.5vw, 38px)', fontWeight: 700, color: 'var(--be-ink)', textAlign: 'center', marginBottom: '48px', textWrap: 'balance' }}>Built for New Graduates</h2>
          <div className="cat-bento-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '14px' }}>
            {/* ROW 1 */}
            <div className="cat-bento-hero-1" style={{ ...clayCard, gridColumn: 'span 8', padding: '0', overflow: 'hidden', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                <div style={{ padding: '32px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <h3 className="font-lora" style={{ fontSize: '20px', fontWeight: 700, color: '#1A2E35', margin: '0 0 10px' }}>Mentorship Programs</h3>
                  <p style={{ fontSize: '13px', color: '#5A4A42', lineHeight: 1.65, margin: 0 }}>Structured clinical supervision with experienced {brand.niche.adjective} providers. Graduate from supervised practice to independent caseload management.</p>
                </div>
                <ImmersiveImage src="/images/categories/bento/entry-level-mentorship.webp" alt={`${brand.niche.short} mentorship`} minHeight={240} />
            </div>
            <div className="cat-bento-hero-2" style={{ ...clayCard, gridColumn: 'span 4', padding: '28px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(145deg, #FEF3C7, #FDE68A)', textAlign: 'center' }}>
              <GraduationCap size={36} style={{ color: '#D97706', marginBottom: '14px' }} />
              <div style={{ fontSize: '36px', fontWeight: 800, color: '#1A2E35', lineHeight: 1 }}>{facts.total}</div>
              <div style={{ fontSize: '13px', color: '#92400E', fontWeight: 600, marginTop: '6px' }}>Entry-Level {pluralize(facts.total, 'Opening')}</div>
            </div>

            {/* ROW 2: Icon Cards */}
            <div className="cat-bento-card" style={{ ...clayCard, gridColumn: 'span 3', padding: '24px 18px', textAlign: 'center' }}>
              <Image src="/images/categories/icons/new-grad-diploma.webp" alt="" width={48} height={48} style={{ width: '48px', height: '48px', objectFit: 'contain', margin: '0 auto 14px', display: 'block' }} quality={90} />
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1A2E35', margin: '0 0 6px' }}>Newly Certified</h3>
              <p style={{ fontSize: '12px', color: '#7A6A62', margin: 0, lineHeight: 1.55 }}>Listings that name the experience they expect of a new graduate.</p>
            </div>
            <div className="cat-bento-card" style={{ ...clayCard, gridColumn: 'span 3', padding: '24px 18px', textAlign: 'center' }}>
              <Image src="/images/categories/icons/new-grad-bulb.webp" alt="" width={48} height={48} style={{ width: '48px', height: '48px', objectFit: 'contain', margin: '0 auto 14px', display: 'block' }} quality={90} />
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1A2E35', margin: '0 0 6px' }}>Mentorship</h3>
              <p style={{ fontSize: '12px', color: '#7A6A62', margin: 0, lineHeight: 1.55 }}>Structured mentorship with experienced providers.</p>
            </div>
            <div className="cat-bento-card" style={{ ...clayCard, gridColumn: 'span 3', padding: '24px 18px', textAlign: 'center' }}>
              <Image src="/images/categories/icons/new-grad-stairs.webp" alt="" width={48} height={48} style={{ width: '48px', height: '48px', objectFit: 'contain', margin: '0 auto 14px', display: 'block' }} quality={90} />
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1A2E35', margin: '0 0 6px' }}>Career Growth</h3>
              <p style={{ fontSize: '12px', color: '#7A6A62', margin: 0, lineHeight: 1.55 }}>Clear advancement paths from entry to senior roles.</p>
            </div>
            <div className="cat-bento-card" style={{ ...clayCard, gridColumn: 'span 3', padding: '24px 18px', textAlign: 'center' }}>
              <Image src="/images/categories/icons/new-grad-cert.webp" alt="" width={48} height={48} style={{ width: '48px', height: '48px', objectFit: 'contain', margin: '0 auto 14px', display: 'block' }} quality={90} />
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1A2E35', margin: '0 0 6px' }}>Get Certified</h3>
              <p style={{ fontSize: '12px', color: '#7A6A62', margin: 0, lineHeight: 1.55 }}>Support for specialty certifications and CE credits.</p>
            </div>
          </div>
        </section>
      </div>

      {/* LAND-L4 POSTED PAY: the gated median, or the counted below-gate
          sentence with the BLS cite. Replaces the salary bento cell. */}
      {payRenders && (
        <Band id="pay-new-grad" eyebrow="Compensation" title={`${NOUN} posted pay`} background="#FDFBF7">
          <div className="pseo-clay-split" style={{ gap: '14px', alignItems: 'stretch' }}>
            <PostedPay variant={{ kind: 'category', slug: SLUG }} facts={facts} />
            <div className="pseo-clay-card" style={{ ...clayCard, padding: 0, overflow: 'hidden', display: 'grid' }}>
              <ImmersiveImage src="/images/categories/bento/new-grad-salary.webp" alt={`New grad ${brand.niche.short} pay`} minHeight={240} />
            </div>
          </div>
        </Band>
      )}

      {/* LAND-L5 HOW TO USE THIS PAGE: one paragraph per taxonomy axis. */}
      {axisGuide && (
        <Band id="guide-new-grad" eyebrow="Using This Page" title="How to use this page" background={PEACH_STAGE}>
          <div className="pseo-clay-card pseo-guide-card" style={{ ...clayCard, padding: '28px', display: 'flex', gap: '20px', alignItems: 'flex-start', maxWidth: '860px', margin: '0 auto' }}>
            <IconWell icon={BookOpen} />
            <p style={{ ...clayDesc, fontSize: '15px', lineHeight: 1.75 }}>{axisGuide}</p>
          </div>
        </Band>
      )}

      {/* BEFORE YOU APPLY */}
      <div style={{ background: 'linear-gradient(180deg, #FDFBF7 0%, #FFF8F0 50%, #FDFBF7 100%)' }}>
        <section style={{ maxWidth: '1200px', margin: '0 auto', padding: '56px 20px' }}>
          <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--be-berry)', textTransform: 'uppercase', letterSpacing: '0.15em', textAlign: 'center', marginBottom: '8px' }}>Before You Apply</p>
          <h2 className="font-lora" style={{ fontSize: 'clamp(24px, 3.2vw, 34px)', fontWeight: 700, color: 'var(--be-ink)', textAlign: 'center', marginBottom: '40px', textWrap: 'balance' }}>What You Need to Know</h2>
          {/* Four cards set four, two or one to a row (pseo-clay-steps in the
              clay stylesheet): the auto-fit grid set three at 768 and left the
              fourth alone on a row. The step numbers are berry (6.3:1 on white):
              the pale blush they had (#FCE7F3) was all but invisible on the white
              card. */}
          <div className="pseo-clay-grid pseo-clay-steps">
            <div className="cat-bento-card" style={{ ...clayCard, padding: '28px 24px' }}>
              <span style={{ fontSize: '28px', fontWeight: 800, color: 'var(--be-berry)', display: 'block', marginBottom: '12px' }}>01</span>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#1A2E35', marginBottom: '8px' }}>National Certification</h3>
              <p style={{ fontSize: '13px', color: '#5A4A42', lineHeight: 1.6, margin: 0 }}>Pass your national {brand.niche.short} certification exam before applying.</p>
            </div>
            <div className="cat-bento-card" style={{ ...clayCard, padding: '28px 24px' }}>
              <span style={{ fontSize: '28px', fontWeight: 800, color: 'var(--be-berry)', display: 'block', marginBottom: '12px' }}>02</span>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#1A2E35', marginBottom: '8px' }}>State Licensure</h3>
              <p style={{ fontSize: '13px', color: '#5A4A42', lineHeight: 1.6, margin: 0 }}>Obtain APRN licensure and prescriptive authority.</p>
            </div>
            <div className="cat-bento-card" style={{ ...clayCard, padding: '28px 24px' }}>
              <span style={{ fontSize: '28px', fontWeight: 800, color: 'var(--be-berry)', display: 'block', marginBottom: '12px' }}>03</span>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#1A2E35', marginBottom: '8px' }}>Clinical Hours</h3>
              <p style={{ fontSize: '13px', color: '#5A4A42', lineHeight: 1.6, margin: 0 }}>Document your rotation hours and specialty experience.</p>
            </div>
            <div className="cat-bento-card" style={{ ...clayCard, padding: '28px 24px' }}>
              <span style={{ fontSize: '28px', fontWeight: 800, color: 'var(--be-berry)', display: 'block', marginBottom: '12px' }}>04</span>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#1A2E35', marginBottom: '8px' }}>References</h3>
              <p style={{ fontSize: '13px', color: '#5A4A42', lineHeight: 1.6, margin: 0 }}>Secure references from clinical preceptors and advisors.</p>
            </div>
          </div>
          <GuidePromo
            slug="first-year-playbook"
            heading={`Starting your first ${brand.niche.short} job?`}
            pitch="Your board exam, first-job green and red flags, collaborative agreements and a year-one checklist."
            style={{ maxWidth: '900px', margin: '40px auto 0' }}
          />
        </section>
      </div>

      {/* EXPLORE MORE (LAND-L6): the page's own cards, each category card
          carrying its live canonical count. */}
      <div style={{ background: 'linear-gradient(180deg, #FDF2F8 0%, #FDF2F8 50%, #FDF2F8 100%)' }}>
        <section style={{ maxWidth: '1200px', margin: '0 auto', padding: '56px 20px' }}>
          <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--be-berry)', textTransform: 'uppercase', letterSpacing: '0.15em', textAlign: 'center', marginBottom: '8px' }}>Keep Exploring</p>
          <h2 className="font-lora" style={{ fontSize: 'clamp(24px, 3.2vw, 34px)', fontWeight: 700, color: 'var(--be-ink)', textAlign: 'center', marginBottom: '40px', textWrap: 'balance' }}>More Ways to Find Your Next Role</h2>
          <div className="cat-explore-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
            {EXPLORE_CARDS.map(c => {
              const slug = exploreSlug(c.href);
              const count = slug ? exploreCounts.get(slug) : undefined;
              // TECH-06: a landing at 0 jobs answers 404, so its card is not linked.
              if (count === 0) return null;
              return (
                <Link key={c.href} href={c.href} className="cat-bento-card" style={{ ...clayCard, padding: '24px 20px', textDecoration: 'none', display: 'block', textAlign: 'center' }}>
                  {/* The well is painted the icon's sampled ground, so the picture's own ground never
                      shows as a square on the white card. */}
                  <IconWell icon={{ src: c.icon, bg: ART_GROUND[c.icon] ?? '#FFFFFF' }} size="lg" style={{ display: 'flex', margin: '0 auto 12px' }} />
                  <span style={{ fontSize: '15px', fontWeight: 700, color: '#1A2E35', display: 'block', marginBottom: '4px' }}>{c.label}</span>
                  <span style={{ fontSize: '12px', color: '#7A6A62', display: 'block' }}>{c.sub}</span>
                  {count !== undefined && count >= 1 && (<span style={{ ...clayMeta, display: 'block', marginTop: '8px' }}>{buildRelatedCategorySub(count)}</span>)}
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* By Location: pseoStats-gated internal links */}
      <CategoryLocationsExplore categorySlug="new-grad" categoryLabel="New Grad" />

      {/* FAQ */}
      <div style={{ background: 'linear-gradient(180deg, #FDFBF7 0%, #FFF8F0 50%, #FDFBF7 100%)' }}>
        <section style={{ maxWidth: '1200px', margin: '0 auto', padding: '56px 20px' }}>
          <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--be-berry)', textTransform: 'uppercase', letterSpacing: '0.15em', textAlign: 'center', marginBottom: '8px' }}>FAQ</p>
          <h2 className="font-lora" style={{ fontSize: 'clamp(24px, 3.2vw, 34px)', fontWeight: 700, color: 'var(--be-ink)', textAlign: 'center', marginBottom: '40px', textWrap: 'balance' }}>New Grad {brand.niche.short} Questions</h2>
          {/* Questions in the Berry plum ink and answers in its muted plum, as
              on the state hub's FAQ; they were slate and a neutral grey. */}
          <div style={{ display: 'grid', gap: '16px' }}>
            {newGradFaqs.map((faq, idx) => (
              <details key={idx} open data-phone-fold="" className="cat-bento-card cat-faq-card" style={{ ...clayCard, padding: '28px' }}>
                <summary className="cat-faq-q">
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--be-ink)', margin: '0 0 10px' }}>{keepHyphenatedWordsWhole(faq.question)}</h3>
                </summary>
                <p className="faq-answer" style={{ fontSize: '14px', color: 'var(--be-muted)', lineHeight: 1.7, margin: 0 }}>{faq.answer}</p>
              </details>
            ))}
          </div>
          {newGradFaqs.length >= 2 && (
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: newGradFaqs.map(f => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })) }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e') }} />
          )}
        </section>
      </div>

      <style>{`
        .cat-cta-primary { transition: transform 0.25s ease, box-shadow 0.25s ease, filter 0.25s ease; }
        .cat-cta-primary:hover { transform: translateY(-3px); box-shadow: 0 10px 32px rgba(190,24,93,0.35) !important; filter: brightness(1.05); }
        .cat-bento-card { transition: transform 0.3s ease, box-shadow 0.3s ease; }
        .cat-bento-card:hover { transform: translateY(-4px); box-shadow: 8px 8px 24px rgba(0,0,0,0.1), -4px -4px 12px rgba(255,255,255,0.9), inset 1px 1px 2px rgba(255,255,255,0.6) !important; }
        .cat-stat-pill { transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .cat-stat-pill:hover { transform: translateY(-2px) scale(1.02); box-shadow: 6px 6px 20px rgba(0,0,0,0.1), -3px -3px 10px rgba(255,255,255,0.9) !important; }
        @media (max-width: 768px) {
          .cat-hero-grid { grid-template-columns: 1fr !important; }
          .cat-bento-grid { grid-template-columns: 1fr !important; }
          .cat-bento-hero-1, .cat-bento-hero-2, .cat-bento-hero-3, .cat-bento-cta { grid-column: span 1 !important; }
          .cat-bento-hero-1, .cat-bento-hero-3 { grid-template-columns: 1fr !important; }
          .cat-bento-grid > div { grid-column: span 1 !important; }
          .cat-explore-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (min-width: 769px) and (max-width: 1024px) {
          .cat-bento-grid { grid-template-columns: repeat(6, 1fr) !important; }
          .cat-bento-hero-1, .cat-bento-hero-3 { grid-column: span 6 !important; }
          .cat-bento-hero-2, .cat-bento-cta { grid-column: span 6 !important; }
          .cat-bento-grid > div:not(.cat-bento-hero-1):not(.cat-bento-hero-2):not(.cat-bento-hero-3):not(.cat-bento-cta) { grid-column: span 3 !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .cat-cta-primary, .cat-bento-card, .cat-stat-pill { transition: none; }
          .cat-cta-primary:hover, .cat-bento-card:hover, .cat-stat-pill:hover { transform: none; }
        }
      `}</style>
    </div>
  );
}
