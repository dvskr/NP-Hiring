import { brand } from '@/config/brand';
import { LICENSE_GUIDE_SLUG_REGEX } from '@/config/niche/content-map';
import { Metadata } from 'next';
import Link from 'next/link';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { BerryCta, Go, HeroArch, type HeroArt } from '@/app/resources/read-kit';
import { READ_CSS } from '@/app/resources/read-kit-css';
import { HUB_CSS } from '@/app/resources/hub-css';
// P2 tools band — paths come from the registry that renders /tools, so this
// page can never advertise a tool route the app would 404 on.
import { TOOLS, type ToolIconKey } from '@/app/tools/tools-registry';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import GuidePromo from '@/components/guides/GuidePromo';
import VideoJsonLd from '@/components/VideoJsonLd';
import ResourceDownloadGate from '@/components/ResourceDownloadGate';
import { SALARY_GUIDE_EDITION_YEAR } from '@/app/api/salary-guide/pdf-availability';
import LicensureChecker from '@/components/LicensureChecker';
import StateImage from '@/components/StateImage';
import { getPostCount, getPublishedPosts, type BlogPost } from '@/lib/blog';
import { getLicenseGuideState } from '@/lib/blog-license-guides';
import { truncateOnWord } from '@/lib/display-text';
import { getGatedStateBenchmarks } from '@/lib/salary-analytics';
import { STATE_PRACTICE_AUTHORITY } from '@/lib/state-practice-authority';
import { WHAT_IS_A_NURSE_PRACTITIONER, WHAT_IS_A_NURSE_PRACTITIONER_PATH } from '@/app/resources/what-is-a-nurse-practitioner/content';
import { NP_VS_PA, NP_VS_PA_PATH } from '@/app/resources/np-vs-pa/content';
import { NP_VS_DOCTOR, NP_VS_DOCTOR_PATH } from '@/app/resources/np-vs-doctor/content';
import { NP_VS_RN, NP_VS_RN_PATH } from '@/app/resources/np-vs-rn/content';
import { DNP_VS_NP, DNP_VS_NP_PATH } from '@/app/resources/dnp-vs-np/content';
import { NP_LICENSE_BY_STATE, NP_LICENSE_BY_STATE_PATH } from '@/app/resources/np-license-by-state/content';
import { NP_CERTIFICATION_RENEWAL, NP_CERTIFICATION_RENEWAL_PATH } from '@/app/resources/np-certification-renewal/content';
import { NP_JOB_BOARDS, NP_JOB_BOARDS_PATH } from '@/app/resources/nurse-practitioner-job-boards/content';

export const revalidate = 86400;

// Audit F12: fallback derives from config/brand.ts (single source of truth)
// instead of the donor board's PMHNP-branded asset, which 404s on this board.
const SALARY_GUIDE_URL = process.env.SALARY_GUIDE_URL || brand.assets.salaryGuidePdf;

// P0 OG sweep: metadata card renders via the board's own /api/og edge route.
const RESOURCES_OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${brand.niche.short} Career Resources`)}&type=page`;

// Audit F12: metadata describes the ACTUAL inventory — 3 in-depth guides
// (FPA, private practice, 1099 vs W2), the interactive salary tool, and the
// licensure checker. The previous article-count and state-guide-series
// claims described content this board did not have at the time — a
// claim-vs-reality mismatch that answer engines penalize. Post counts stay
// out of the metadata; the hero prints the live count instead.
export const metadata: Metadata = {
  title: `${brand.niche.short} Career Resources: Salary Tool & Licensure Checker`,
  description: `Free ${brand.niche.short} career resources: an interactive salary calculator, a state licensure checker, and guides to Full Practice Authority, private practice startup, and 1099 vs W2 pay.`,
  keywords: [
    `${brand.niche.short.toLowerCase()} resources`, `${brand.niche.descriptor} career`, `${brand.niche.short.toLowerCase()} salary guide`,
    `${brand.niche.short.toLowerCase()} licensure checker`, `${brand.niche.short.toLowerCase()} full practice authority`,
    `${brand.niche.short.toLowerCase()} private practice`, `${brand.niche.short.toLowerCase()} 1099 vs w2`,
    `${brand.niche.short.toLowerCase()} job search`,
  ],
  openGraph: {
    title: `${brand.niche.short} Career Resources: Salary Tool & Licensure Checker`,
    description: `Free career resources for ${brand.niche.descriptor}s: salary calculator, state licensure checker, and in-depth practice guides.`,
    // P0 OG sweep: edge-generated card via /api/og — the previous Supabase
    // page-screenshot 400'd on every share (pattern: app/for-employers/page.tsx).
    images: [{ url: RESOURCES_OG_IMAGE, width: 1200, height: 630, alt: `${brand.niche.short} career resources and guides` }],
  },
  twitter: { card: 'summary_large_image', images: [RESOURCES_OG_IMAGE] },
  alternates: { canonical: `${brand.baseUrl}/resources` },
};

/* ─── Berry Editorial hub (2026-12-08): a library front page. The hero's
   figures beside a scene; the lead guide large with two guides under it and
   a ruled index of the rest beside them; the checker on leaf tint; the state
   guides on apricot; each blog category on its own ground; the tools as a
   ruled index. Static CSS only, in three blocks: READ_CSS (the long-read
   kit), the paper card rules in the plain <style> block below (kept
   declaration for declaration beside lib/design/sticker-css.ts; the class
   names keep the "stk" prefix they were born with) and HUB_CSS. ─── */

/* The hero's watercolour: a consultation in a bright room, in a blush arch. */
const HERO_ART: HeroArt = {
  kind: 'scene',
  src: '/images/berry/scenes/aesthetics.webp',
  alt: 'Watercolour of a clinician in a light coat talking with a patient who holds a hand mirror, in a bright room with orchids and jars on the shelves',
};

/* Each tool's own drawing in the Berry family, by route. A tool added to the
   registry later falls back to the drawing for its registry icon key, so the
   band never waits on a new drawing. */
const TOOL_DRAWINGS: Record<string, BerryIconName> = {
  '/tools/1099-vs-w2-calculator': 'tax-forms',
  '/tools/cost-of-living-comparison': 'cost-of-living',
  '/tools/licensure-checker': 'license',
  '/tools/salary-benchmark': 'salary-benchmark',
  '/tools/specialty-finder': 'specialty-finder',
  '/tools/private-practice-revenue-calculator': 'practice-revenue',
  '/tools/cost-per-hire-calculator': 'cost-per-hire',
  '/tools/offer-analyzer': 'offer-analyzer',
  '/tools/salary-converter': 'salary-converter',
  '/tools/total-comp-comparator': 'total-comp',
  '/tools/wrvu-calculator': 'wrvu',
  '/tools/em-coding-calculator': 'em-coding',
  '/tools/prescriptive-authority-checker': 'prescriptive-authority',
  '/tools/clinical-hours-tracker': 'clinical-hours',
  '/tools/travel-stipend-calculator': 'travel-stipend',
  '/tools/loan-repayment-calculator': 'loan-repayment',
  '/tools/tail-coverage-calculator': 'tail-coverage',
  '/tools/job-description-generator': 'job-description',
  '/tools/pay-transparency-checker': 'pay-transparency',
  '/tools/cost-of-vacancy-calculator': 'vacancy-cost',
  '/tools/clinic-profitability-calculator': 'clinic-profit',
  '/tools/incident-to-roi-calculator': 'incident-to',
  '/tools/credentialing-timeline-planner': 'credentialing-timeline',
  '/tools/interview-scorecard-builder': 'interview-scorecard',
};

const TOOL_KEY_DRAWINGS: Record<ToolIconKey, BerryIconName> = {
  calculator: 'calculator',
  scale: 'scale',
  clipboard: 'checklist',
  chart: 'chart',
  compass: 'target',
  building: 'building',
  briefcase: 'briefcase',
  shield: 'shield',
  clock: 'clock',
  sparkles: 'sparkle',
  layers: 'document',
  check: 'checklist',
  graduation: 'graduation',
  activity: 'heart-pulse',
  fileText: 'document',
  arrows: 'scale',
  dollar: 'money',
};

function toolDrawing(path: string, key: ToolIconKey): BerryIconName {
  return TOOL_DRAWINGS[path] ?? TOOL_KEY_DRAWINGS[key];
}

/* ─── Category config ─── */
interface CategoryStyle { label: string; icon: BerryIconName }
const CATEGORY_CONFIG: Record<string, CategoryStyle> = {
  career_opportunities: { label: 'Career', icon: 'trend-up' },
  salary_negotiation: { label: 'Salary', icon: 'money' },
  job_seeker_attraction: { label: 'Job Search', icon: 'search' },
  career_myths: { label: 'Education', icon: 'graduation' },
  community_lifestyle: { label: 'Lifestyle', icon: 'people' },
  employer_facing: { label: 'Employers', icon: 'briefcase' },
  product_lead_gen: { label: 'Product', icon: 'rocket' },
  industry_awareness: { label: 'Industry', icon: 'globe' },
};

/* Each blog category's shelf takes the next ground in turn. */
const SHELF_GROUNDS = ['is-blush', 'is-leaf', 'is-apricot', 'is-white'] as const;

/* ─── P4 education wedge ───
   The two decision guides that sit UPSTREAM of the job search: how to
   evaluate an NP program, and how clinical placement / precepting works.
   Neither names a school, a program, an hour count, or a fee — the repo
   holds no program dataset, and inventing one is the highest-harm
   fabrication available on this board (people pick an education from it).

   Rendered from the posts this page ALREADY reads (the /blog listing,
   below), never from a hardcoded /blog/<slug> href: a slug is listed
   exactly when /blog/<slug> renders it, so a card can never link a 404,
   and a guide an editor takes down (an unpublished blog_posts row) or
   renames drops its card instead. Missing post → the band simply does
   not render.

   A guide the band shows is not repeated as a card in its category group
   in the article grid (it still counts toward that group): both are filed
   under Career, and repeating them spent two of that group's six cards on
   posts linked a few bands up. */
const EDUCATION_WEDGE_SLUGS = ['how-to-evaluate-np-programs', 'np-preceptor-guide'] as const;

/* The drawing on each wedge card: a school for the program guide, a
   stethoscope for clinical placement. A guide added later draws a cap. */
const WEDGE_DRAWINGS: Record<string, BerryIconName> = {
  'how-to-evaluate-np-programs': 'school',
  'np-preceptor-guide': 'stethoscope',
};

/**
 * Posts read for the grids below: one page of the merged listing /blog
 * renders, as large as the merge itself (lib/blog.ts reads at most 1000
 * blog_posts rows before adding the posts served from code), so the grids
 * see every listed post until the blog outgrows that cap. The hero count
 * reads getPostCount() and is exact either way.
 */
const RESOURCES_POST_SCAN_LIMIT = 1000;

/** Cards per category group in the article grid; "View all" links the rest. */
const ARTICLE_CARDS_PER_GROUP = 6;

/**
 * Teaser budgets in characters, ellipsis included. The band's cards sit two
 * to a row; an article teaser prints on a shelf's lead card or on one of its
 * rows.
 */
const WEDGE_TEASER_MAX = 140;
const ARTICLE_TEASER_MAX = 120;

/**
 * A post description cut down to a card teaser. The cut lands at the end of
 * a word (truncateOnWord): slicing at a fixed length ended most cards inside
 * one ("certificatio…", "before yo…") or on a dangling comma.
 */
function cardTeaser(description: string, max: number): string {
  return truncateOnWord(description, max, '…');
}

/**
 * True for a post in the licensure series. The series is known by its slug,
 * as on every other surface (the guide links on /tools/licensure-checker and
 * the state pages, the sitemap, /blog/<slug> itself), not by the category
 * its row is filed under: an editor who refiles a guide row in /admin/blog
 * would otherwise take that state's tile, and its guide link in the checker
 * below, off this page while the standalone checker kept both.
 */
function isLicenseGuide(post: Pick<BlogPost, 'slug'>): boolean {
  return LICENSE_GUIDE_SLUG_REGEX.test(post.slug);
}

/** One licensure-guide tile: the jurisdiction and the guide it links. */
interface StateGuideTile {
  name: string;
  slug: string;
}

/**
 * One tile per jurisdiction, A to Z, from the license-guide posts. The name
 * comes from the guide registry (lib/blog-license-guides.ts), which is the
 * name LicensureChecker matches a guide by: title casing the slug printed
 * "District Of Columbia" and left DC's checker result without its guide
 * link. A slug outside the registry keeps the title-cased name. A trailing
 * "-2" marks a duplicate row for the same state; the first one listed wins.
 */
function stateGuideTiles(posts: readonly Pick<BlogPost, 'slug'>[]): StateGuideTile[] {
  const byName = new Map<string, StateGuideTile>();
  for (const { slug } of posts) {
    const match = slug.match(LICENSE_GUIDE_SLUG_REGEX);
    if (!match) continue;
    const stateSlug = match[1].replace(/-\d+$/, '');
    const name = getLicenseGuideState(stateSlug)?.name
      ?? stateSlug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    if (!byName.has(name)) byName.set(name, { name, slug });
  }
  return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/* ─── Featured guides data ─── */
interface FeaturedGuide {
  href: string;
  title: string;
  desc: string;
  icon: BerryIconName;
  badge: string;
}

const featuredGuides: FeaturedGuide[] = [
  {
    href: '/salary-guide',
    title: 'Salary Calculator & Guide',
    // What /salary-guide actually renders: its calculator's four selectors,
    // the cited BLS national median, and the gated state medians from live
    // postings. No edition year (the data refreshes daily, so a typed year
    // only goes stale) and no completeness claim (states below the
    // publishing gate print no figure).
    desc: 'Interactive calculator by state, experience, setting, and specialty, with the BLS national median and state medians from live postings.',
    icon: 'calculator',
    badge: 'Interactive Tool',
  },
  {
    href: '/resources/fpa-guide',
    title: 'Full Practice Authority Guide',
    // CQ-13: the guide explains the concept; the state by state rules live
    // on /scope-of-practice.
    desc: 'What full practice authority means and how the three AANP classifications differ. Your own state\'s rule is in the scope of practice explorer.',
    icon: 'practice-authority',
    badge: 'Practice Rules',
  },
  {
    href: '/resources/private-practice-guide',
    title: 'Private Practice Startup',
    desc: 'LLC formation, credentialing, EHR, malpractice insurance, and income projections.',
    icon: 'startup-checklist',
    badge: 'Step-by-Step',
  },
  {
    href: WHAT_IS_A_NURSE_PRACTITIONER_PATH,
    title: `What Is a ${brand.niche.long}?`,
    desc: 'What NPs do, the path from RN to APRN license, the boards that certify NPs, the population foci, DNP vs NP, and BLS pay and outlook.',
    icon: 'practitioner',
    badge: 'NP Basics',
  },
  {
    href: NP_VS_PA_PATH,
    title: `${brand.niche.short} vs PA`,
    desc: 'Nurse practitioner and physician assistant education, clinical hours, certification, practice authority and pay, side by side.',
    icon: 'np-vs-pa',
    badge: 'Comparison',
  },
  {
    href: NP_JOB_BOARDS_PATH,
    title: `${brand.niche.long} Job Boards Compared`,
    desc: 'Where nurse practitioners look for jobs: NP-only, association and general boards, each claim dated to the day its own page was read.',
    icon: 'briefcase',
    badge: 'Comparison',
  },
  {
    href: NP_VS_DOCTOR_PATH,
    title: `${brand.niche.short} vs Doctor`,
    desc: 'Nurse practitioner and physician training, licensure, practice authority, pay and outlook, with BLS figures.',
    icon: 'np-vs-doctor',
    badge: 'Comparison',
  },
  // The answer pages of 2026-12-07. The fourth, NP license by state, is
  // linked under the licensure checker, where a reader checking a state is.
  {
    href: NP_VS_RN_PATH,
    title: `${brand.niche.short} vs RN`,
    desc: 'Nurse practitioner and registered nurse licenses, education, duties and pay, with both BLS medians for every state and DC.',
    icon: 'np-vs-rn',
    badge: 'Comparison',
  },
  {
    href: DNP_VS_NP_PATH,
    title: `DNP vs ${brand.niche.short}`,
    desc: 'The DNP degree and the NP role: how MSN and DNP compare for certification and licensure, and what BLS reports about pay.',
    icon: 'dnp-vs-np',
    badge: 'Education',
  },
  {
    href: NP_CERTIFICATION_RENEWAL_PATH,
    title: `${brand.niche.short} Certification Renewal`,
    desc: 'ANCC, AANPCB and NCC renewal rules side by side: the cycle, continuing education, pharmacology and practice hours.',
    icon: 'cert-renewal',
    badge: 'Certification',
  },
];

export default async function ResourcesPage() {
  const [blogPosts, postCount, stateSpotlightCount, benchmarkRows] = await Promise.all([
    // Backlog 2.2: the listing and count /blog renders (lib/blog.ts), not a
    // direct blog_posts read, which showed nothing while the table was
    // empty. Published rows merge with the posts served from code
    // (content/blog and the license-guide series), newest first, one entry
    // per slug, so this page lists what /blog lists whether or not the table
    // has rows: a taken down post stays hidden, and a license-guide row
    // synced before the series review carries the reviewed copy.
    getPublishedPosts(1, RESOURCES_POST_SCAN_LIMIT),
    // The two counts behind the hero's "Articles" figure (articleCount).
    getPostCount(),
    getPostCount('state_spotlight'),
    // P9 #2c/#2d: gated per-state medians for the embedded licensure
    // checker — replaces the old `_avg` mean-of-min/max over every
    // published row (psychiatrist/PA pay and estimated rows included).
    getGatedStateBenchmarks(),
  ]);

  const stateSalaries = benchmarkRows
    .map(s => ({
      state: s.scope,
      medianSalary: s.median,
      p25: s.p25,
      p75: s.p75,
      // The engine's n: employers behind the median, each counted once.
      employers: s.employers,
    }))
    .sort((a, b) => b.medianSalary - a.medianSalary);

  // Split the licensure series from the articles. State Spotlight posts and
  // every license-guide slug (isLicenseGuide) go to the state grid, which
  // keeps the license-guide slugs (stateGuideTiles); the rest are articles.
  const stateGuides = blogPosts.filter(p => p.category === 'state_spotlight' || isLicenseGuide(p));
  const articles = blogPosts.filter(p => p.category !== 'state_spotlight' && !isLicenseGuide(p));

  // P4 education wedge — resolved against the listing above, so a card can
  // only appear for a post /blog lists (and /blog/<slug> renders).
  const educationWedge = EDUCATION_WEDGE_SLUGS
    .map(slug => blogPosts.find(p => p.slug === slug))
    .filter((p): p is (typeof blogPosts)[number] => Boolean(p));
  // The guides the band shows; the article grid leaves them out of its cards.
  const wedgeSlugs = new Set(educationWedge.map(p => p.slug));

  // Group articles by category
  const grouped: Record<string, typeof articles> = {};
  articles.forEach(a => {
    if (!grouped[a.category]) grouped[a.category] = [];
    grouped[a.category].push(a);
  });

  const sortedStates = stateGuideTiles(stateGuides);

  // Hero "Articles": the posts the article grid below groups, which is every
  // post /blog counts outside State Spotlight. /blog's own total includes
  // the license guides, and the State Guides sticker beside this one counts
  // those already, so printing that total here counted every guide twice
  // (on 2026-10-01, with blog_posts empty: 70 Articles beside 51 State
  // Guides, for 19 articles).
  // Counted through getPostCount rather than from the listing, so the
  // figure stays exact past RESOURCES_POST_SCAN_LIMIT. A license guide
  // whose row is filed outside State Spotlight is a State Guide on this
  // page (isLicenseGuide) but sits in the other count, so it comes off
  // here. The floor at zero covers the counts being separate reads.
  const guidesFiledElsewhere = blogPosts.filter(p => p.category !== 'state_spotlight' && isLicenseGuide(p)).length;
  const articleCount = Math.max(0, postCount - stateSpotlightCount - guidesFiledElsewhere);

  return (
    <>
      <VideoJsonLd pathname="/resources" />
      <BreadcrumbSchema items={[
        { name: 'Home', url: brand.baseUrl },
        { name: 'Resources', url: `${brand.baseUrl}/resources` },
      ]} />

      {/* CollectionPage Schema. Audit 14 M-4: previously had no `hasPart`,
          so Google couldn't resolve the hub-and-spoke relationship between
          this page and the three core resource guides. numberOfItems also
          referenced blogPosts.length (the post grid below the resource
          tiles), which was semantically wrong — the CollectionPage is the
          guide hub, not a blog index. Now lists the actual featured guide
          URLs. No numberOfItems: schema.org defines it on ItemList, not on
          CollectionPage, and the site audit of 2026-11-29 reported it as a
          validation error; hasPart carries the list. The name carries no
          year: it used to end with the clock's year, which would have
          relabelled the same hub "2027" on January 1 with nothing on the
          page changed (the page's own title and H1 name no year either). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${brand.niche.short} Resources & Career Guides`,
        description: `Free career resources for ${brand.niche.descriptor}s.`,
        url: `${brand.baseUrl}/resources`,
        publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
        hasPart: [
          { '@type': 'Article', name: `What Full Practice Authority Means for ${brand.niche.short}s`, url: `${brand.baseUrl}/resources/fpa-guide` },
          { '@type': 'Article', name: `1099 vs W2 for ${brand.niche.short}s: Compensation Comparison`, url: `${brand.baseUrl}/resources/1099-vs-w2` },
          { '@type': 'Article', name: `How to Start an ${brand.niche.short} Private Practice`, url: `${brand.baseUrl}/resources/private-practice-guide` },
          { '@type': 'Article', name: WHAT_IS_A_NURSE_PRACTITIONER.title, url: `${brand.baseUrl}${WHAT_IS_A_NURSE_PRACTITIONER_PATH}` },
          { '@type': 'Article', name: NP_VS_PA.title, url: `${brand.baseUrl}${NP_VS_PA_PATH}` },
          { '@type': 'Article', name: NP_VS_DOCTOR.title, url: `${brand.baseUrl}${NP_VS_DOCTOR_PATH}` },
          { '@type': 'Article', name: NP_VS_RN.title, url: `${brand.baseUrl}${NP_VS_RN_PATH}` },
          { '@type': 'Article', name: DNP_VS_NP.title, url: `${brand.baseUrl}${DNP_VS_NP_PATH}` },
          { '@type': 'Article', name: NP_LICENSE_BY_STATE.title, url: `${brand.baseUrl}${NP_LICENSE_BY_STATE_PATH}` },
          { '@type': 'Article', name: NP_CERTIFICATION_RENEWAL.title, url: `${brand.baseUrl}${NP_CERTIFICATION_RENEWAL_PATH}` },
          { '@type': 'Article', name: NP_JOB_BOARDS.title, url: `${brand.baseUrl}${NP_JOB_BOARDS_PATH}` },
        ],
      }) }} />

      {/* ─── Styles, first so the page paints in its own look: the long-read
          kit, the paper card rules (kept declaration for declaration beside
          lib/design/sticker-css.ts; tests/regressions/sticker-kit.test.ts
          compares the two) and the hub's own sheet. ─── */}
      <style>{READ_CSS}</style>
      <style>{`
        /* Paper card system (Berry Editorial): the shared rules match the kit
           in lib/design/sticker-css.ts declaration for declaration */
        .stk-grid { display: grid; gap: 24px; }
        .stk-card {
          display: flex;
          flex-direction: column;
          height: 100%;
          box-sizing: border-box;
          background: #fff;
          border: 1px solid var(--be-hairline);
          border-radius: var(--be-radius-card);
          box-shadow: var(--be-shadow-card);
          padding: 24px;
          text-decoration: none;
          color: inherit;
          text-align: left;
          transition: transform 0.22s ease, box-shadow 0.22s ease;
        }
        a.stk-card { cursor: pointer; }
        a.stk-card:hover { transform: translateY(-4px); box-shadow: 0 24px 46px rgba(58,22,38,0.13); }
        a.stk-card:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }
        .stk-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
        }
        .stk-chip {
          display: inline-block;
          align-self: flex-start;
          padding: 4px 12px;
          border-radius: 999px;
          border: 1px solid rgba(58,22,38,0.06);
          font-size: 13px;
          font-weight: 700;
          line-height: 1.4;
          letter-spacing: 0;
          text-transform: none;
          color: var(--be-ink);
        }
        .stk-icon {
          flex: none;
          width: 36px;
          height: 36px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          background: var(--be-blush);
          color: var(--be-berry);
        }
        .stk-icon-lg { width: 60px; height: 60px; background: var(--be-leaf-tint); color: var(--be-leaf); }
        .stk-title {
          font-weight: 400;
          font-size: 21px;
          line-height: 1.22;
          letter-spacing: -0.01em;
          color: var(--be-ink);
          margin: 0 0 8px;
          text-wrap: balance;
        }
        .stk-desc {
          font-size: 15px;
          color: var(--be-muted);
          line-height: 1.55;
          margin: 0 0 16px;
        }
        .stk-bar {
          margin-top: auto;
          display: flex;
          justify-content: flex-start;
        }
        .stk-action {
          font-size: 15px;
          font-weight: 700;
          color: var(--be-berry);
          white-space: nowrap;
        }
        .stk-wide {
          flex-direction: row;
          align-items: center;
          gap: 24px;
          height: auto;
        }
        .stk-body { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .stk-grid-2 > .stk-card:last-child:nth-child(odd) { grid-column: 1 / -1; }
        .stk-body .stk-chip { margin-bottom: 12px; }
        .stk-more {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-height: 52px;
          box-sizing: border-box;
          padding: 0 28px;
          border: 0;
          border-radius: 999px;
          font-size: 16px;
          font-weight: 700;
          color: #fff;
          background: var(--be-berry);
          box-shadow: var(--be-shadow-button);
          text-decoration: none;
          transition: transform 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
        }
        .stk-more:hover { transform: translateY(-2px); background: var(--be-berry-hover); color: #fff; }
        .stk-more:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--be-keycap); }
        .stk-more:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }
        @media (prefers-reduced-motion: reduce) {
          a.stk-card:hover, .stk-more:hover, .stk-more:active { transform: none; }
          a.stk-card, .stk-more { transition: none; }
        }
        @media (max-width: 560px) {
          .stk-wide { flex-direction: column; align-items: flex-start; }
          .stk-wide .stk-icon-lg { display: none; }
        }
        /* Stages: each band keeps its own ground, cream, paper, blush, leaf tint or apricot */
        .stk-stage { position: relative; padding: 72px 20px; }
        .stk-stage-grid { background-color: var(--be-cream); }
        .stk-stage-mint { background-color: var(--be-leaf-tint); }
        .stk-stage-peach { background-color: var(--be-apricot); }
        .stk-stage-blush { background-color: var(--be-blush); }
        /* White paper sits beside cream grounds, so a hairline marks where it starts. */
        .stk-stage-cream { background-color: var(--be-paper); border-top: 1px solid var(--be-hairline); }
        .stk-stage-mint .stk-eyebrow { color: var(--be-leaf); }

        /* Headings: a small Onest eyebrow, Young Serif in plum, a muted lede */
        .stk-head { text-align: center; margin: 0 auto 40px; max-width: 680px; }
        .stk-eyebrow {
          font-size: 15px;
          font-weight: 700;
          letter-spacing: 0;
          text-transform: none;
          color: var(--be-berry);
          margin: 0 0 10px;
        }
        .stk-h1 {
          font-weight: 400;
          font-size: clamp(2.4rem, 5.4vw, 4.2rem);
          line-height: 1.02;
          letter-spacing: -0.02em;
          text-transform: none;
          color: var(--be-ink);
          margin: 0;
          text-wrap: balance;
        }
        .stk-h2 {
          font-weight: 400;
          font-size: clamp(30px, 3.4vw, 46px);
          line-height: 1.08;
          letter-spacing: -0.015em;
          text-transform: none;
          color: var(--be-ink);
          margin: 0;
          text-wrap: balance;
        }
        .stk-lede { font-size: 17px; color: var(--be-muted); line-height: 1.6; max-width: 600px; margin: 14px auto 0; }

        /* Stat pills in the hero: a tinted soft pill (fill inline) */
        .stk-stat {
          display: inline-flex;
          align-items: baseline;
          gap: 8px;
          padding: 12px 22px;
          border-radius: 999px;
          border: 1px solid rgba(58,22,38,0.06);
        }
        .stk-stat-value { font-size: 26px; font-weight: 400; color: var(--be-ink); line-height: 1; }
        .stk-stat-label { font-size: 14px; font-weight: 600; letter-spacing: 0; text-transform: none; color: var(--be-ink-2); }

        /* Large frame around an embedded tool: radius 32, the frame shadow */
        .stk-frame { background: #fff; border: 1px solid var(--be-hairline); border-radius: var(--be-radius-frame); box-shadow: 0 26px 52px rgba(58,22,38,0.08); overflow: hidden; }
        /* The embedded checker ships its own rounded, shadowed shell: the frame carries the look, so the shell sits flat inside it */
        .stk-frame > * { border-radius: 0 !important; box-shadow: none !important; border: 0 !important; margin: 0 !important; }

        /* State guide tiles: the picture on a round white mat, the name, the action word */
        .stk-state { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 8px 16px; border-radius: 28px; text-decoration: none; transition: transform 0.2s ease, background-color 0.2s ease; }
        .stk-state-img {
          position: relative;
          display: block;
          width: min(100%, 146px);
          aspect-ratio: 1;
          overflow: hidden;
          border-radius: 50%;
          background: #fff;
          box-shadow: 0 0 0 7px #fff, 0 12px 26px rgba(58,22,38,0.14);
          margin: 7px auto 14px;
        }
        .stk-state-name { font-size: 19px; font-weight: 400; color: var(--be-ink); text-align: center; line-height: 1.25; }
        .stk-state:hover { transform: translateY(-4px); background-color: rgba(255,255,255,0.55); }
        .stk-state:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 4px; }

        /* Article category header */
        .stk-cat-head { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
        .stk-cat-title { font-size: 26px; font-weight: 400; color: var(--be-ink); text-transform: none; letter-spacing: -0.01em; margin: 0; }
        .stk-cat-count {
          font-size: 13px;
          font-weight: 700;
          color: var(--be-ink);
          background: var(--be-apricot);
          border-radius: 999px;
          padding: 3px 11px;
        }

        /* Inline text link: berry and bold, no underline */
        .stk-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 16px;
          font-weight: 700;
          letter-spacing: 0;
          text-transform: none;
          color: var(--be-berry);
        }
        .stk-link:hover { color: var(--be-berry-hover); }
        .stk-link:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }

        /* Closing call to action: one plum card with the berry button */
        .stk-cta {
          text-align: center;
          background: var(--be-ink);
          border-radius: var(--be-radius-frame);
          box-shadow: 0 26px 52px rgba(58,22,38,0.16);
          padding: 52px 32px;
          color: var(--be-on-plum);
        }
        .stk-icon-on-berry { margin: 0 auto 18px; background: var(--be-blush); color: var(--be-berry); }
        .stk-cta-title {
          font-size: clamp(28px, 3vw, 40px);
          font-weight: 400;
          text-transform: none;
          letter-spacing: -0.015em;
          line-height: 1.1;
          margin: 0 0 10px;
          color: var(--be-on-plum);
          text-wrap: balance;
        }
        .stk-cta-lede { font-size: 16px; color: var(--be-on-plum-muted); margin: 0 0 28px; }
        .stk-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-height: 52px;
          box-sizing: border-box;
          padding: 0 28px;
          border: 0;
          border-radius: 999px;
          font-size: 16px;
          font-weight: 700;
          letter-spacing: 0;
          text-transform: none;
          color: #fff;
          background: var(--be-berry);
          box-shadow: var(--be-shadow-button);
          text-decoration: none;
          transition: transform 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
        }
        .stk-btn:hover { transform: translateY(-2px); background: var(--be-berry-hover); color: #fff; }
        .stk-btn:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--be-keycap); }
        .stk-btn:focus-visible { outline: 3px solid #F6C9DA; outline-offset: 3px; }
        .stk-btn-ghost { background: transparent; color: var(--be-on-plum); border: 1px solid rgba(255,248,242,0.45); box-shadow: none; }
        .stk-btn-ghost:hover { background: rgba(255,248,242,0.12); color: var(--be-on-plum); }
        .stk-btn-ghost:active { box-shadow: none; }
        @media (prefers-reduced-motion: reduce) {
          .stk-state:hover, .stk-btn:hover, .stk-btn:active { transform: none; }
          .stk-state, .stk-btn { transition: none; }
        }
        @media (max-width: 768px) {
          .stk-stage { padding: 60px 16px; }
          .stk-cta { padding: 36px 20px; }
        }
        /* A phone (760 pixels and narrower): the 50 state guides are compact
           paper tiles, words only, where a picture each made them about seven
           screens long. Their grid (two to a row here) is in hub-css.ts. */
        @media (max-width: 760px) {
          .stk-state-img { display: none; }
          .stk-state {
            align-items: flex-start;
            gap: 2px;
            padding: 12px 14px;
            background: #fff;
            border: 1px solid var(--be-hairline);
            border-radius: 18px;
            box-shadow: 0 8px 20px rgba(58,22,38,0.06);
          }
          .stk-state:hover { background-color: #fff; }
          .stk-state-name { text-align: left; font-size: 17px; }
        }
      `}</style>
      <style>{HUB_CSS}</style>

      <div className="rl-page">
        {/* ═══════════════════════════════════════════════════════════════
            SECTION 1: HERO (cream): the H1 and the figures beside a
            consultation scene in a blush arch
            ═══════════════════════════════════════════════════════════════ */}
        <section className="rl-hero">
          <div className="rl-hero-in">
            <div className="rl-hero-words">
              {/* No eyebrow above the page's H1 (owner rule, Berry Editorial). */}
              <h1 className="rl-h1">
                {brand.niche.short} Resources & <em>Guides</em>
              </h1>

              {/* Hero figures: the count figures render only when the content
                  actually exists (audit F12: no advertised inventory the page
                  cannot deliver). "Articles" and "State Guides" count separate
                  posts (articleCount above), so no post is counted twice. */}
              <ul className="rh-figs">
                {[
                  ...(articleCount > 0 ? [{ value: `${articleCount}`, label: 'Articles' }] : []),
                  ...(sortedStates.length > 0 ? [{ value: `${sortedStates.length}`, label: 'State Guides' }] : []),
                  { value: '3', label: 'Deep Guides' },
                  { value: 'Free', label: 'Always' },
                ].map((s) => (
                  <li key={s.label} className="stk-stat">
                    <span className="stk-stat-value font-heading">{s.value}</span>
                    <span className="stk-stat-label">{s.label}</span>
                  </li>
                ))}
              </ul>
            </div>
            <HeroArch art={HERO_ART} tone="blush" />
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            SECTION 2: THE FRONT PAGE (white): the lead guide large, two
            guides under it, a ruled index of the rest beside them, then
            the guides store beside the two guides to read before applying
            ═══════════════════════════════════════════════════════════════ */}
        <div className="rl-band rl-g-white">
          <div className="rl-in rh-front">
            <div className="rh-front-main">
              {featuredGuides.slice(0, 1).map((g) => (
                <Link key={g.href} href={g.href} className="rh-lead">
                  <span className="rh-top">
                    <span className="stk-chip">{g.badge}</span>
                    <span className="rh-plate"><BerryIcon name={g.icon} size={72} /></span>
                  </span>
                  <h2 className="rh-lead-t font-heading">{g.title}</h2>
                  <p className="stk-desc">{g.desc}</p>
                  <span className="rh-act" aria-hidden="true">Read guide <Go /></span>
                </Link>
              ))}

              <div className="rh-bars">
                {/* 1099 vs W2: a blush panel under the lead */}
                <Link href="/resources/1099-vs-w2" className="rh-bar is-blush">
                  <span className="rh-top">
                    <span className="stk-chip">Compensation</span>
                    <BerryIcon name="tax-forms" size={64} />
                  </span>
                  <h2 className="rh-bar-t font-heading">1099 vs W2 for {brand.niche.short}s: Complete Comparison</h2>
                  <p className="stk-desc">
                    Independent contractor vs employee: tax strategies, income comparison, and which model leaves you more after taxes and benefits.
                  </p>
                  <span className="rh-act" aria-hidden="true">Read guide <Go /></span>
                </Link>

                {/* Scope-of-practice hub: a leaf panel (P5 sop-hub:
                    interactive 51-jurisdiction practice-authority explorer). */}
                <Link href="/scope-of-practice" className="rh-bar is-leaf">
                  <span className="rh-top">
                    <span className="stk-chip">Interactive</span>
                    <BerryIcon name="map" size={64} />
                  </span>
                  <h2 className="rh-bar-t font-heading">Scope of Practice by State: All 50 States + DC</h2>
                  <p className="stk-desc">
                    Sortable, filterable practice-authority explorer with board of nursing links, licensure guides, salary data, and open jobs for every state.
                  </p>
                  <span className="rh-act" aria-hidden="true">Explore <Go /></span>
                </Link>
              </div>
            </div>

            {/* The other guides as a ruled index: drawing, kind, title, line. */}
            <ul className="rh-index">
              {featuredGuides.slice(1).map((g) => (
                <li key={g.href}>
                  <Link href={g.href} className="rh-entry">
                    <BerryIcon name={g.icon} size={56} />
                    <div>
                      <span className="rh-kicker">{g.badge}</span>
                      <h2 className="rh-entry-t font-heading">{g.title}</h2>
                      <p className="stk-desc">{g.desc}</p>
                    </div>
                    <Go />
                  </Link>
                </li>
              ))}
            </ul>

            <div className="rh-front-foot">
              {/* The guides store: all six PDF guides (the kit variant: this page renders through the card kit). */}
              <GuidePromo
                slug="complete-library"
                variant="sticker"
                heading={`Go deeper with the ${brand.niche.short} Career Guides`}
                pitch="All six guides: pay data, your first year, interviews, negotiation, telehealth and launching a practice."
              />

              {/* ─── P4: Before you apply, the education wedge ───
                  Gated on the /blog listing (see EDUCATION_WEDGE_SLUGS above):
                  the panel disappears entirely rather than linking a post that
                  /blog/<slug> would not render. */}
              {educationWedge.length > 0 && (
                <div className="rh-before">
                  <p className="stk-eyebrow">
                    Before you apply
                  </p>
                  <ul className="rh-before-list">
                    {educationWedge.map((post) => (
                      <li key={post.slug}>
                        <Link href={`/blog/${post.slug}`} className="rh-before-card">
                          <span className="rh-top">
                            <span className="stk-chip">Education</span>
                            <BerryIcon name={WEDGE_DRAWINGS[post.slug] ?? 'graduation'} size={56} />
                          </span>
                          <h2 className="rh-before-t font-heading">{post.title}</h2>
                          {post.meta_description && (
                            <p className="stk-desc">
                              {cardTeaser(post.meta_description, WEDGE_TEASER_MAX)}
                            </p>
                          )}
                          <span className="rh-act" aria-hidden="true">Read guide <Go /></span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════
            SECTION 3A: LICENSURE CHECKER TOOL (leaf tint)
            ═══════════════════════════════════════════════════════════════ */}
        <section className="rl-band rl-g-leaf stk-stage-mint rh-check">
          <div className="rl-in">
            <div className="rh-check-head">
              <div className="rl-head">
                <p className="stk-eyebrow">
                  Interactive Tool
                </p>
                <h2 className="rl-h2">
                  {brand.niche.short} Licensure <em>Checker</em>
                </h2>
              </div>
              <span className="rh-check-ico"><BerryIcon name="license" size={64} /></span>
            </div>

            {/* ─── Licensure Checker Tool, in one large rounded frame ─── */}
            <div className="stk-frame">
              <LicensureChecker
                stateGuides={sortedStates}
                stateSalaries={stateSalaries}
                practiceAuthority={STATE_PRACTICE_AUTHORITY}
              />
            </div>

            {/* The answer page of 2026-12-07: every state's board of nursing,
                practice tier, compact status and license guide in one table. */}
            <p className="rh-after">
              <Link href={NP_LICENSE_BY_STATE_PATH} className="rl-go-link">
                {brand.niche.short} license requirements for every state in one table <Go />
              </Link>
            </p>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            SECTION 3B: BROWSE ALL STATE GUIDES (apricot)
            Audit F12: rendered only when state guides are listed — a "50-State
            Coverage" header over an empty grid advertises missing content.
            The series renders from code (lib/blog-license-guides.ts), so the
            grid is full whether or not blog_posts holds the rows.
            ═══════════════════════════════════════════════════════════════ */}
        {sortedStates.length > 0 && (
        <section className="rl-band rl-g-apricot rh-states">
          <div className="rl-in">
            <div className="rl-head">
              <p className="stk-eyebrow">
                50-State Coverage
              </p>
              <h2 className="rl-h2">
                Browse All Licensure Guides
              </h2>
            </div>

            <div className="res-state-grid">
              {sortedStates.map(s => {
                const slug = s.name.toLowerCase().replace(/\s+/g, '-');
                return (
                  <Link key={s.name} href={`/blog/${s.slug}`} className="stk-state">
                    <span className="stk-state-img">
                      {/* SEO Fix H15: StateImage falls back if per-state webp is missing. */}
                      <StateImage
                        slug={slug}
                        alt={`${s.name} ${brand.niche.short} licensure guide`}
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
                      />
                    </span>
                    <span className="stk-state-name font-heading">{s.name}</span>
                    <span className="stk-action">Read guide →</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {/* ═══════════════════════════════════════════════════════════════
            SECTION 4: BLOG ARTICLES BY CATEGORY (cream), each category a
            shelf on its own ground: the newest post as a white lead card,
            the rest as ruled rows, every other shelf mirrored
            Audit F12: rendered only when /blog lists articles, so an empty
            blog (a fork at launch) shows no empty band. The eyebrow names
            where the posts live rather than claiming expertise: the byline
            names no reviewer (components/EditorialByline.tsx).
            ═══════════════════════════════════════════════════════════════ */}
        {articles.length > 0 && (
        <div className="rl-band rl-g-cream">
          <div className="rl-in">
            <div className="rl-head">
              <p className="stk-eyebrow">
                From the Blog
              </p>
              <h2 className="rl-h2">
                Career Guides & Insights
              </h2>
            </div>

            <div className="rh-shelves">
              {Object.entries(grouped).map(([category, posts], gi) => {
                const cfg: CategoryStyle = CATEGORY_CONFIG[category] ?? { label: category, icon: 'star' };
                // The group counts every post filed under it; its cards are the
                // newest ones the "Before you apply" band has not already shown.
                const cards = posts.filter(p => !wedgeSlugs.has(p.slug)).slice(0, ARTICLE_CARDS_PER_GROUP);
                const ground = SHELF_GROUNDS[gi % SHELF_GROUNDS.length];
                return (
                  <div key={category} className={gi % 2 === 1 ? `rh-shelf ${ground} is-flip` : `rh-shelf ${ground}`}>
                    {/* Category header */}
                    <div className="stk-cat-head">
                      <BerryIcon name={cfg.icon} size={56} />
                      <h3 className="stk-cat-title font-heading">{cfg.label}</h3>
                      <span className="stk-cat-count">{posts.length}</span>
                    </div>
                    {/* The newest post as the lead card, the rest as rows */}
                    <div className="rh-shelf-body">
                      {cards.slice(0, 1).map((post) => (
                        <Link key={post.slug} href={`/blog/${post.slug}`} className="rh-shelf-lead">
                          <span className="stk-chip">{cfg.label}</span>
                          <h4 className="rh-post-t font-heading">{post.title}</h4>
                          {post.meta_description && (
                            <p className="stk-desc">
                              {cardTeaser(post.meta_description, ARTICLE_TEASER_MAX)}
                            </p>
                          )}
                          <span className="rh-act" aria-hidden="true">Read <Go /></span>
                        </Link>
                      ))}
                      {cards.length > 1 && (
                        <ul className="rh-rows">
                          {cards.slice(1).map((post) => (
                            <li key={post.slug}>
                              <Link href={`/blog/${post.slug}`} className="rh-srow">
                                <div>
                                  <h4 className="rh-srow-t font-heading">{post.title}</h4>
                                  {post.meta_description && (
                                    <p className="stk-desc">
                                      {cardTeaser(post.meta_description, ARTICLE_TEASER_MAX)}
                                    </p>
                                  )}
                                </div>
                                <Go />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {/* "View all <label> articles" opens /blog filtered to the
                        category (the URL /blog's own filter pills use), not the
                        unfiltered index the label would misdescribe. Shown
                        whenever the group holds posts its cards do not. */}
                    {posts.length > cards.length && (
                      <p className="rh-all">
                        <Link href={`/blog?category=${encodeURIComponent(category)}`} className="rl-go-link">
                          View all {cfg.label} articles <Go />
                        </Link>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════
            SECTION 5: TOOLS & DOWNLOADS (blush): the tools as a ruled index
            in two columns, then the calculator beside the PDF download
            ═══════════════════════════════════════════════════════════════ */}
        <section className="rl-band rl-g-blush rh-tools">
          <div className="rl-in">
            <div className="rh-tools-head">
              <div className="rl-head">
                <p className="stk-eyebrow">
                  Free Tools
                </p>
                <h2 className="rl-h2">
                  Tools & Downloads
                </h2>
              </div>
              <Link href="/tools" className="rl-btn">
                Browse all free tools →
              </Link>
            </div>

            {/* P2 #4/#5/#6/#17 — the four interactive tools each have their own
                route under /tools. Rows render from the TOOLS registry so this
                band can never link a tool path that does not exist. */}
            <ul className="rh-tools-list">
              {TOOLS.map((t) => (
                <li key={t.path}>
                  <Link href={t.path} className="rh-tool">
                    <BerryIcon name={toolDrawing(t.path, t.icon)} size={56} />
                    <div>
                      <span className="rh-tool-badge">{t.badge}</span>
                      <h3 className="rh-tool-t font-heading">{t.title}</h3>
                      <p className="rh-tool-d">{t.blurb}</p>
                    </div>
                    <Go />
                  </Link>
                </li>
              ))}
            </ul>

            <div className="rh-duo">
              {/* Salary Calculator: a white panel */}
              <Link href="/salary-guide" className="rh-calc">
                <span className="rh-top">
                  <span className="stk-chip">Interactive</span>
                  <BerryIcon name="calculator" size={64} />
                </span>
                <h3 className="rh-panel-t font-heading">Salary Calculator</h3>
                <p className="stk-desc">
                  Get a personalized salary estimate based on your state, experience, setting, and specialty.
                </p>
                <span className="rh-act" aria-hidden="true">Use calculator <Go /></span>
              </Link>

              {/* PDF Download: not a link (it hosts the download form), so no hover lift.
                  The copy above, the email gate under it. */}
              <div className="rh-download">
                <span className="stk-chip">Free download</span>
                <h3 className="rh-panel-t font-heading">Free Salary Guide PDF</h3>
                {/* Edition year comes from the artifact on disk, never from the
                    clock: `currentYear` would advertise a 2027 guide on 1 Jan
                    while the funnel still delivers np-salary-guide-2026.pdf.
                    Contents mirror the PDF's own cover lede — it prints no
                    state-by-state table by design (that data lives on
                    /salary-guide and updates daily). */}
                <p className="stk-desc">
                  Download the {SALARY_GUIDE_EDITION_YEAR} salary guide: national wage benchmarks, pay by experience,
                  setting, and specialty, plus what to check before you negotiate.
                </p>
                <div className="rh-gate">
                  <ResourceDownloadGate resourceUrl={SALARY_GUIDE_URL} resourceTitle="Salary Guide PDF" />
                </div>
              </div>
            </div>

            {/* P6 completeness hole #5 (nav-mesh): the /compare cluster had no
                human-navigable inbound links anywhere on the site (orphan rule
                documented in app/sitemap.ts). The footer carries the sitewide
                link; this is the in-content mention on the resources hub. Href
                matches COMPARE_HUB_PATH in lib/compare-data.ts — pinned by
                tests/regressions/p6-nav-mesh-compare-inbound.test.ts. */}
            <p className="rh-compare">
              <Link href="/compare" className="rl-go-link">
                See how {brand.name} compares to other {brand.niche.short} job boards <Go />
              </Link>
            </p>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            SECTION 6: CTA, the page's one berry band
            ═══════════════════════════════════════════════════════════════ */}
        <BerryCta
          heading={<>Ready to Find Your Next {brand.niche.short} Role?</>}
          primary={{ text: 'Browse Jobs', href: '/jobs' }}
          secondary={{ text: 'Set Up Job Alerts', href: '/job-alerts' }}
        />
      </div>
    </>
  );
}
