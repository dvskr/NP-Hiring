import { brand } from '@/config/brand';
import { LICENSE_GUIDE_SLUG_REGEX } from '@/config/niche/content-map';
import { Metadata } from 'next';
import Link from 'next/link';
import {
  Activity, ArrowLeftRight, ArrowRight, BarChart3, Briefcase, Building2, Calculator,
  CheckCircle2, ClipboardCheck, Clock, Compass, DollarSign, FileText,
  Globe, GraduationCap, Layers, MapPin, Rocket, Scale, Search, ShieldCheck, Sparkles, Star,
  TrendingUp, Users, type LucideIcon,
} from 'lucide-react';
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

/* ─── Sticker card system (owner direction 2026-09-10; same anatomy as the
   homepage free-tools band and blog tape): white face, 2px berry border,
   hard 5px offset shadow, clay chip, Lora title, the action word pinned to
   the foot. Chip fills are the homepage constants. Static CSS lives in
   the page <style> block below (no interpolations). ─── */
const STICKER_CHIP_FILLS = ['#D5F5F1', '#FBCFE8', '#FDE3C8', '#B9EBD6'];

/* Same icon per registry key as the /tools hub (app/tools/page.tsx ICONS). */
const TOOL_ICONS: Record<ToolIconKey, LucideIcon> = {
  calculator: Calculator,
  scale: Scale,
  clipboard: ClipboardCheck,
  chart: BarChart3,
  compass: Compass,
  building: Building2,
  briefcase: Briefcase,
  shield: ShieldCheck,
  clock: Clock,
  sparkles: Sparkles,
  layers: Layers,
  check: CheckCircle2,
  graduation: GraduationCap,
  activity: Activity,
  fileText: FileText,
  arrows: ArrowLeftRight,
  dollar: DollarSign,
};

function StickerFooter({ action }: { action: string }) {
  return (
    <span className="stk-bar" aria-hidden="true">
      <span className="stk-action">{action} →</span>
    </span>
  );
}

/* ─── Category config ─── */
const CATEGORY_CONFIG: Record<string, { label: string; color: string; bg: string; icon: LucideIcon }> = {
  career_opportunities: { label: 'Career', color: '#6366F1', bg: '#EEF2FF', icon: TrendingUp },
  salary_negotiation: { label: 'Salary', color: '#BE185D', bg: '#FDF2F8', icon: DollarSign },
  job_seeker_attraction: { label: 'Job Search', color: '#3B82F6', bg: '#EFF6FF', icon: Search },
  career_myths: { label: 'Education', color: '#A855F7', bg: '#FAF5FF', icon: GraduationCap },
  community_lifestyle: { label: 'Lifestyle', color: '#F59E0B', bg: '#FFFBEB', icon: Users },
  employer_facing: { label: 'Employers', color: '#EF4444', bg: '#FEF2F2', icon: Briefcase },
  product_lead_gen: { label: 'Product', color: '#BE185D', bg: '#FDF2F8', icon: Rocket },
  industry_awareness: { label: 'Industry', color: '#8B5CF6', bg: '#F5F3FF', icon: Globe },
};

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
 * Teaser budgets in characters, ellipsis included. The band's cards are half
 * the content width, the article cards a third.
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
const featuredGuides = [
  {
    href: '/salary-guide',
    title: 'Salary Calculator & Guide',
    // What /salary-guide actually renders: its calculator's four selectors,
    // the cited BLS national median, and the gated state medians from live
    // postings. No edition year (the data refreshes daily, so a typed year
    // only goes stale) and no completeness claim (states below the
    // publishing gate print no figure).
    desc: 'Interactive calculator by state, experience, setting, and specialty, with the BLS national median and state medians from live postings.',
    icon: Calculator,
    badge: 'Interactive Tool',
    badgeColor: '#BE185D',
  },
  {
    href: '/resources/fpa-guide',
    title: 'Full Practice Authority Guide',
    // CQ-13: the guide explains the concept; the state by state rules live
    // on /scope-of-practice.
    desc: 'What full practice authority means and how the three AANP classifications differ. Your own state\'s rule is in the scope of practice explorer.',
    icon: ShieldCheck,
    badge: 'Practice Rules',
    badgeColor: '#6366F1',
  },
  {
    href: '/resources/private-practice-guide',
    title: 'Private Practice Startup',
    desc: 'LLC formation, credentialing, EHR, malpractice insurance, and income projections.',
    icon: Building2,
    badge: 'Step-by-Step',
    badgeColor: '#F59E0B',
  },
  {
    href: WHAT_IS_A_NURSE_PRACTITIONER_PATH,
    title: `What Is a ${brand.niche.long}?`,
    desc: 'What NPs do, the path from RN to APRN license, the boards that certify NPs, the population foci, DNP vs NP, and BLS pay and outlook.',
    icon: GraduationCap,
    badge: 'NP Basics',
    badgeColor: '#0D9488',
  },
  {
    href: NP_VS_PA_PATH,
    title: `${brand.niche.short} vs PA`,
    desc: 'Nurse practitioner and physician assistant education, clinical hours, certification, practice authority and pay, side by side.',
    icon: Scale,
    badge: 'Comparison',
    badgeColor: '#3B82F6',
  },
  {
    href: NP_VS_DOCTOR_PATH,
    title: `${brand.niche.short} vs Doctor`,
    desc: 'Nurse practitioner and physician training, licensure, practice authority, pay and outlook, with BLS figures.',
    icon: Scale,
    badge: 'Comparison',
    badgeColor: '#3B82F6',
  },
  // The answer pages of 2026-12-07. The fourth, NP license by state, is
  // linked under the licensure checker, where a reader checking a state is.
  {
    href: NP_VS_RN_PATH,
    title: `${brand.niche.short} vs RN`,
    desc: 'Nurse practitioner and registered nurse licenses, education, duties and pay, with both BLS medians for every state and DC.',
    icon: Scale,
    badge: 'Comparison',
    badgeColor: '#3B82F6',
  },
  {
    href: DNP_VS_NP_PATH,
    title: `DNP vs ${brand.niche.short}`,
    desc: 'The DNP degree and the NP role: how MSN and DNP compare for certification and licensure, and what BLS reports about pay.',
    icon: GraduationCap,
    badge: 'Education',
    badgeColor: '#0D9488',
  },
  {
    href: NP_CERTIFICATION_RENEWAL_PATH,
    title: `${brand.niche.short} Certification Renewal`,
    desc: 'ANCC, AANPCB and NCC renewal rules side by side: the cycle, continuing education, pharmacology and practice hours.',
    icon: ClipboardCheck,
    badge: 'Certification',
    badgeColor: '#6366F1',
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

  const currentYear = new Date().getFullYear();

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
          validation error; hasPart carries the list. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${brand.niche.short} Resources & Career Guides ${currentYear}`,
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
        ],
      }) }} />

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 1: HERO (warm cream bg)
          ═══════════════════════════════════════════════════════════════ */}
      <div className="stk-stage stk-stage-grid">
        <section style={{ maxWidth: '1100px', margin: '0 auto', padding: '48px 20px 80px', textAlign: 'center' }}>
          <p className="stk-eyebrow">
            Free Career Resources
          </p>
          <h1 className="stk-h1 font-heading">
            {brand.niche.short} Resources & Guides
          </h1>

          {/* Stat stickers: count stickers render only when the content actually
              exists (audit F12: no advertised inventory the page cannot deliver).
              "Articles" and "State Guides" count separate posts (articleCount
              above), so no post is counted twice. */}
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '16px', marginTop: '32px', marginBottom: '56px' }}>
            {[
              ...(articleCount > 0 ? [{ value: `${articleCount}`, label: 'Articles' }] : []),
              ...(sortedStates.length > 0 ? [{ value: `${sortedStates.length}`, label: 'State Guides' }] : []),
              { value: '3', label: 'Deep Guides' },
              { value: 'Free', label: 'Always' },
            ].map((s, i) => (
              <div key={s.label} className="stk-stat" style={{ background: STICKER_CHIP_FILLS[i % STICKER_CHIP_FILLS.length] }}>
                <span className="stk-stat-value font-heading">{s.value}</span>
                <span className="stk-stat-label">{s.label}</span>
              </div>
            ))}
          </div>

          {/* ─── Section 2: Featured Guides Bento ─── */}
          <div style={{ textAlign: 'left' }}>
            <div className="res-feat-grid stk-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '24px' }}>
              {featuredGuides.map((g, i) => (
                <Link key={g.href} href={g.href} className="stk-card">
                  <span className="stk-top">
                    <span className="stk-chip" style={{ background: STICKER_CHIP_FILLS[i % STICKER_CHIP_FILLS.length] }}>{g.badge}</span>
                    <span className="stk-icon" aria-hidden="true"><g.icon size={18} strokeWidth={2.25} /></span>
                  </span>
                  <h2 className="stk-title font-heading">{g.title}</h2>
                  <p className="stk-desc">{g.desc}</p>
                  <StickerFooter action="Read guide" />
                </Link>
              ))}
            </div>

            {/* 1099 vs W2: full-width sticker banner */}
            <Link href="/resources/1099-vs-w2" className="stk-card stk-wide">
              <span className="stk-body">
                <span className="stk-chip" style={{ background: STICKER_CHIP_FILLS[2] }}>Compensation</span>
                <h2 className="stk-title font-heading">1099 vs W2 for {brand.niche.short}s: Complete Comparison</h2>
                <p className="stk-desc">
                  Independent contractor vs employee: tax strategies, income comparison, and which model maximizes your earnings.
                </p>
                <StickerFooter action="Read guide" />
              </span>
              <span className="stk-icon stk-icon-lg" aria-hidden="true"><DollarSign size={26} strokeWidth={2.25} /></span>
            </Link>

            {/* Scope-of-practice hub: full-width sticker banner (P5 sop-hub:
                interactive 51-jurisdiction practice-authority explorer). */}
            <Link href="/scope-of-practice" className="stk-card stk-wide" style={{ marginTop: '24px' }}>
              <span className="stk-body">
                <span className="stk-chip" style={{ background: STICKER_CHIP_FILLS[3] }}>Interactive</span>
                <h2 className="stk-title font-heading">Scope of Practice by State: All 50 States + DC</h2>
                <p className="stk-desc">
                  Sortable, filterable practice-authority explorer with board of nursing links, licensure guides, salary data, and open jobs for every state.
                </p>
                <StickerFooter action="Explore" />
              </span>
              <span className="stk-icon stk-icon-lg" aria-hidden="true"><MapPin size={26} strokeWidth={2.25} /></span>
            </Link>

            {/* The guides store: all six PDF guides (sticker variant: this is a sticker page). */}
            <GuidePromo
              slug="complete-library"
              variant="sticker"
              heading={`Go deeper with the ${brand.niche.short} Career Guides`}
              pitch="All six guides: pay data, your first year, interviews, negotiation, telehealth and launching a practice."
              style={{ marginTop: '24px' }}
            />

            {/* ─── P4: Before you apply — the education wedge ───
                Gated on the /blog listing (see EDUCATION_WEDGE_SLUGS above):
                the band disappears entirely rather than linking a post that
                /blog/<slug> would not render. */}
            {educationWedge.length > 0 && (
              <div style={{ marginTop: '28px' }}>
                <p style={{ fontSize: '11px', fontWeight: 800, color: '#BE185D', textTransform: 'uppercase', letterSpacing: '0.2em', margin: '0 0 12px' }}>
                  Before you apply
                </p>
                <div className="res-tools-grid stk-grid stk-grid-2" style={{ gridTemplateColumns: `repeat(${educationWedge.length}, 1fr)` }}>
                  {educationWedge.map((post, i) => (
                    <Link key={post.slug} href={`/blog/${post.slug}`} className="stk-card">
                      <span className="stk-top">
                        <span className="stk-chip" style={{ background: STICKER_CHIP_FILLS[(i + 1) % STICKER_CHIP_FILLS.length] }}>Education</span>
                        <span className="stk-icon" aria-hidden="true"><GraduationCap size={18} strokeWidth={2.25} /></span>
                      </span>
                      <h2 className="stk-title font-heading">{post.title}</h2>
                      {post.meta_description && (
                        <p className="stk-desc">
                          {cardTeaser(post.meta_description, WEDGE_TEASER_MAX)}
                        </p>
                      )}
                      <StickerFooter action="Read guide" />
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 3A: LICENSURE CHECKER TOOL (cool slate bg)
          ═══════════════════════════════════════════════════════════════ */}
      <section className="stk-stage stk-stage-mint">
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <div className="stk-head">
            <p className="stk-eyebrow">
              Interactive Tool
            </p>
            <h2 className="stk-h2 font-heading">
              {brand.niche.short} Licensure Checker
            </h2>
          </div>

          {/* ─── Licensure Checker Tool, framed as one large sticker ─── */}
          <div className="stk-frame" style={{ maxWidth: '1000px', margin: '0 auto' }}>
            <LicensureChecker
              stateGuides={sortedStates}
              stateSalaries={stateSalaries}
              practiceAuthority={STATE_PRACTICE_AUTHORITY}
            />
          </div>

          {/* The answer page of 2026-12-07: every state's board of nursing,
              practice tier, compact status and license guide in one table. */}
          <p style={{ textAlign: 'center', marginTop: '36px', marginBottom: 0 }}>
            <Link href={NP_LICENSE_BY_STATE_PATH} className="stk-link">
              {brand.niche.short} license requirements for every state in one table <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </p>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 3B: BROWSE ALL STATE GUIDES (warm peach bg)
          Audit F12: rendered only when state guides are listed — a "50-State
          Coverage" header over an empty grid advertises missing content.
          The series renders from code (lib/blog-license-guides.ts), so the
          grid is full whether or not blog_posts holds the rows.
          ═══════════════════════════════════════════════════════════════ */}
      {sortedStates.length > 0 && (
      <section className="stk-stage stk-stage-peach">
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <div className="stk-head">
            <p className="stk-eyebrow">
              50-State Coverage
            </p>
            <h2 className="stk-h2 font-heading">
              Browse All Licensure Guides
            </h2>
          </div>

          <div className="res-state-grid" style={{
            display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '24px',
          }}>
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
          SECTION 4: BLOG ARTICLES BY CATEGORY (cream bg)
          Audit F12: rendered only when /blog lists articles, so an empty
          blog (a fork at launch) shows no empty band. The eyebrow names
          where the posts live rather than claiming expertise: the byline
          names no reviewer (components/EditorialByline.tsx).
          ═══════════════════════════════════════════════════════════════ */}
      {articles.length > 0 && (
      <div className="stk-stage stk-stage-grid">
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <div className="stk-head">
            <p className="stk-eyebrow">
              From the Blog
            </p>
            <h2 className="stk-h2 font-heading">
              Career Guides & Insights
            </h2>
          </div>

          {Object.entries(grouped).map(([category, posts]) => {
            const cfg = CATEGORY_CONFIG[category] || { label: category, color: '#64748B', bg: '#F1F5F9', icon: Star };
            // The group counts every post filed under it; its cards are the
            // newest ones the "Before you apply" band has not already shown.
            const cards = posts.filter(p => !wedgeSlugs.has(p.slug)).slice(0, ARTICLE_CARDS_PER_GROUP);
            return (
              <div key={category} style={{ marginBottom: '56px' }}>
                {/* Category header */}
                <div className="stk-cat-head">
                  <span className="stk-icon" aria-hidden="true"><cfg.icon size={18} strokeWidth={2.25} /></span>
                  <h3 className="stk-cat-title font-heading">{cfg.label}</h3>
                  <span className="stk-cat-count">{posts.length}</span>
                </div>
                {/* Post grid */}
                <div className="res-article-grid stk-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                  {cards.map((post, i) => (
                    <Link key={post.slug} href={`/blog/${post.slug}`} className="stk-card">
                      <span className="stk-top">
                        <span className="stk-chip" style={{ background: STICKER_CHIP_FILLS[i % STICKER_CHIP_FILLS.length] }}>{cfg.label}</span>
                      </span>
                      <h4 className="stk-title font-heading">{post.title}</h4>
                      {post.meta_description && (
                        <p className="stk-desc">
                          {cardTeaser(post.meta_description, ARTICLE_TEASER_MAX)}
                        </p>
                      )}
                      <StickerFooter action="Read" />
                    </Link>
                  ))}
                </div>
                {/* "View all <label> articles" opens /blog filtered to the
                    category (the URL /blog's own filter pills use), not the
                    unfiltered index the label would misdescribe. Shown
                    whenever the group holds posts its cards do not. */}
                {posts.length > cards.length && (
                  <div style={{ textAlign: 'center', marginTop: '28px' }}>
                    <Link href={`/blog?category=${encodeURIComponent(category)}`} className="stk-link">
                      View all {cfg.label} articles <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 5: TOOLS & DOWNLOADS (slate bg)
          ═══════════════════════════════════════════════════════════════ */}
      <section className="stk-stage stk-stage-blush">
        <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
          <div className="stk-head">
            <p className="stk-eyebrow">
              Free Tools
            </p>
            <h2 className="stk-h2 font-heading">
              Tools & Downloads
            </h2>
          </div>

          {/* P2 #4/#5/#6/#17 — the four interactive tools each have their own
              route under /tools. Cards render from the TOOLS registry so this
              band can never link a tool path that does not exist. */}
          <div className="res-tools-grid stk-grid stk-grid-2" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: '24px' }}>
            {TOOLS.map((t, i) => {
              const ToolIcon = TOOL_ICONS[t.icon];
              return (
                <Link key={t.path} href={t.path} className="stk-card">
                  <span className="stk-top">
                    <span className="stk-chip" style={{ background: STICKER_CHIP_FILLS[i % STICKER_CHIP_FILLS.length] }}>{t.badge}</span>
                    <span className="stk-icon" aria-hidden="true"><ToolIcon size={18} strokeWidth={2.25} /></span>
                  </span>
                  <h3 className="stk-title font-heading">{t.title}</h3>
                  <p className="stk-desc">{t.blurb}</p>
                  <StickerFooter action="Open tool" />
                </Link>
              );
            })}
          </div>

          <p style={{ textAlign: 'center', margin: '8px 0 32px' }}>
            <Link href="/tools" className="stk-more">
              Browse all free tools →
            </Link>
          </p>

          <div className="stk-grid" style={{ gridTemplateColumns: '1fr' }}>
            {/* Salary Calculator: full-width sticker banner */}
            <Link href="/salary-guide" className="stk-card stk-wide">
              <span className="stk-body">
                <span className="stk-chip" style={{ background: STICKER_CHIP_FILLS[1] }}>Interactive</span>
                <h3 className="stk-title font-heading">Salary Calculator</h3>
                <p className="stk-desc">
                  Get a personalized salary estimate based on your state, experience, setting, and specialty.
                </p>
                <StickerFooter action="Use calculator" />
              </span>
              <span className="stk-icon stk-icon-lg" aria-hidden="true"><Calculator size={26} strokeWidth={2.25} /></span>
            </Link>

            {/* PDF Download: not a link (it hosts the download form), so no hover lift.
                Copy on the left, the email gate on the right. */}
            <div className="stk-card stk-wide stk-static stk-download">
              <span className="stk-body">
              <span className="stk-chip" style={{ background: STICKER_CHIP_FILLS[2] }}>Free download</span>
              <h3 className="stk-title font-heading">Free Salary Guide PDF</h3>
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
              </span>
              <span className="stk-download-gate">
                <ResourceDownloadGate resourceUrl={SALARY_GUIDE_URL} resourceTitle="Salary Guide PDF" />
              </span>
            </div>
          </div>

          {/* P6 completeness hole #5 (nav-mesh): the /compare cluster had no
              human-navigable inbound links anywhere on the site (orphan rule
              documented in app/sitemap.ts). The footer carries the sitewide
              link; this is the in-content mention on the resources hub. Href
              matches COMPARE_HUB_PATH in lib/compare-data.ts — pinned by
              tests/regressions/p6-nav-mesh-compare-inbound.test.ts. */}
          <p style={{ textAlign: 'center', marginTop: '36px', marginBottom: 0 }}>
            <Link href="/compare" className="stk-link">
              See how {brand.name} compares to other {brand.niche.short} job boards <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </p>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 6: CTA
          ═══════════════════════════════════════════════════════════════ */}
      <div className="stk-stage stk-stage-cream">
        <div style={{ maxWidth: '760px', margin: '0 auto' }}>
          <div className="stk-cta">
            <span className="stk-icon stk-icon-lg stk-icon-on-berry" aria-hidden="true">
              <Briefcase size={26} strokeWidth={2.25} />
            </span>
            <h2 className="stk-cta-title font-heading" style={{ marginBottom: '28px' }}>Ready to Find Your Next {brand.niche.short} Role?</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '16px' }}>
              <Link href="/jobs" className="stk-btn">Browse Jobs <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link href="/job-alerts" className="stk-btn stk-btn-ghost">Set Up Job Alerts</Link>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Styles ─── */}
      <style>{`
        /* Sticker card system: same anatomy as the homepage tools band */
        .stk-grid { display: grid; gap: 24px; }
        .stk-card {
          display: flex;
          flex-direction: column;
          height: 100%;
          box-sizing: border-box;
          background: #fff;
          border: 2px solid #7A1C2B;
          box-shadow: 5px 5px 0 #7A1C2B;
          padding: 20px;
          text-decoration: none;
          color: inherit;
          text-align: left;
          transition: transform 0.15s ease;
        }
        a.stk-card { cursor: pointer; }
        a.stk-card:hover { transform: translateY(-4px); }
        a.stk-card:focus-visible { outline: 3px solid #BE185D; outline-offset: 2px; }
        .stk-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 12px;
        }
        .stk-chip {
          display: inline-block;
          align-self: flex-start;
          padding: 5px 12px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,0.5);
          box-shadow: 3px 3px 8px rgba(190,24,93,0.10), -2px -2px 5px rgba(255,255,255,0.8), inset 2px 2px 3px rgba(255,255,255,0.7);
          font-size: 10.5px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #7A1C2B;
        }
        .stk-icon {
          flex: none;
          width: 36px;
          height: 36px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #FBF2E6;
          border: 2px solid #7A1C2B;
          box-shadow: 3px 3px 0 #7A1C2B;
          color: #7A1C2B;
        }
        .stk-icon-lg { width: 60px; height: 60px; box-shadow: 4px 4px 0 #7A1C2B; }
        .stk-title {
          font-weight: 700;
          font-size: 18px;
          line-height: 1.3;
          color: #2b1a1e;
          margin: 0 0 8px;
        }
        .stk-desc {
          font-size: 12.5px;
          color: #7a6d70;
          line-height: 1.5;
          margin: 0 0 14px;
        }
        .stk-bar {
          margin-top: auto;
          display: flex;
          justify-content: flex-end;
        }
        .stk-action {
          font-size: 11px;
          font-weight: 800;
          color: #9b8291;
          text-transform: uppercase;
          letter-spacing: 0.04em;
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
        .stk-download { align-items: flex-start; }
        .stk-download-gate { flex: 0 1 420px; min-width: 0; }
        @media (max-width: 900px) {
          .stk-download { flex-direction: column; align-items: stretch; }
          .stk-download-gate { flex-basis: auto; width: 100%; }
        }
        .stk-body .stk-chip { margin-bottom: 12px; }
        .stk-more {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 11px 24px;
          font-size: 13px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #fff;
          background: #BE185D;
          border: 2px solid #7A1C2B;
          box-shadow: 4px 4px 0 #7A1C2B;
          text-decoration: none;
          transition: transform 0.15s ease, background 0.2s ease;
        }
        .stk-more:hover { transform: translateY(-2px); background: #9D174D; }
        .stk-more:focus-visible { outline: 3px solid #BE185D; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) {
          a.stk-card:hover, .stk-more:hover { transform: none; }
        }
        @media (max-width: 560px) {
          .stk-wide { flex-direction: column; align-items: flex-start; }
          .stk-wide .stk-icon-lg { display: none; }
          .stk-download-gate { flex-basis: auto; width: 100%; }
        }
        /* Stages: each band keeps its own ground (homepage rule) */
        .stk-stage { position: relative; padding: 88px 20px; }
        .stk-stage-grid {
          background-color: #F5F0EB;
          background-image: linear-gradient(rgba(122,28,43,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(122,28,43,0.07) 1px, transparent 1px);
          background-size: 44px 44px;
        }
        .stk-stage-mint { background-color: #E9F5EE; }
        .stk-stage-peach {
          background-color: #FBF2E6;
          background-image: radial-gradient(rgba(122,28,43,0.14) 1.2px, transparent 1.4px);
          background-size: 22px 22px;
        }
        .stk-stage-blush {
          background-color: #FBE7EE;
          background-image: radial-gradient(rgba(122,28,43,0.18) 1.2px, transparent 1.4px);
          background-size: 22px 22px;
        }
        .stk-stage-cream { background-color: #FDFBF7; }

        /* Headings: pink eyebrow, uppercase berry Lora, muted lede */
        .stk-head { text-align: center; margin: 0 auto 40px; max-width: 640px; }
        .stk-eyebrow {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: #BE185D;
          margin: 0 0 8px;
        }
        .stk-h1 {
          font-weight: 700;
          font-size: clamp(2.2rem, 5.2vw, 3.6rem);
          line-height: 1.02;
          letter-spacing: -0.01em;
          text-transform: uppercase;
          color: #7A1C2B;
          margin: 0;
          text-wrap: balance;
        }
        .stk-h2 {
          font-weight: 700;
          font-size: clamp(26px, 3vw, 36px);
          line-height: 1.1;
          letter-spacing: -0.01em;
          text-transform: uppercase;
          color: #7A1C2B;
          margin: 0;
          text-wrap: balance;
        }
        .stk-lede { font-size: 15px; color: #5A4A42; line-height: 1.6; max-width: 580px; margin: 12px auto 0; }

        /* Stat stickers in the hero */
        .stk-stat {
          display: inline-flex;
          align-items: baseline;
          gap: 8px;
          padding: 10px 18px;
          border: 2px solid #7A1C2B;
          box-shadow: 4px 4px 0 #7A1C2B;
        }
        .stk-stat-value { font-size: 22px; font-weight: 700; color: #7A1C2B; line-height: 1; }
        .stk-stat-label { font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #7A1C2B; }

        /* Large sticker frame around an embedded tool */
        .stk-frame { background: #fff; border: 2px solid #7A1C2B; box-shadow: 6px 6px 0 #7A1C2B; overflow: hidden; }
        /* The embedded checker ships its own rounded, shadowed shell: square it off inside the frame */
        .stk-frame > * { border-radius: 0 !important; box-shadow: none !important; border: 0 !important; margin: 0 !important; }

        /* State guide tiles: image in a sticker frame, name, action word */
        .stk-state { display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; transition: transform 0.15s ease; }
        .stk-state-img {
          position: relative;
          display: block;
          width: 100%;
          aspect-ratio: 1;
          overflow: hidden;
          background: #fff;
          border: 2px solid #7A1C2B;
          box-shadow: 5px 5px 0 #7A1C2B;
          margin-bottom: 8px;
        }
        .stk-state-name { font-size: 15px; font-weight: 700; color: #2b1a1e; text-align: center; line-height: 1.25; }
        .stk-state:hover { transform: translateY(-4px); }
        .stk-state:focus-visible { outline: 3px solid #BE185D; outline-offset: 4px; }

        /* Article category header */
        .stk-cat-head { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
        .stk-cat-title { font-size: 20px; font-weight: 700; color: #7A1C2B; text-transform: uppercase; letter-spacing: -0.01em; margin: 0; }
        .stk-cat-count {
          font-size: 11px;
          font-weight: 800;
          color: #7A1C2B;
          background: #FDE3C8;
          border: 2px solid #7A1C2B;
          padding: 2px 9px;
        }

        /* Inline text link */
        .stk-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #7A1C2B;
          text-decoration: none;
          border-bottom: 2px solid #BE185D;
          padding-bottom: 2px;
        }
        .stk-link:hover { color: #BE185D; }
        .stk-link:focus-visible { outline: 3px solid #BE185D; outline-offset: 3px; }

        /* Closing call to action: one berry sticker */
        .stk-cta {
          text-align: center;
          background: #BE185D;
          border: 2px solid #7A1C2B;
          box-shadow: 8px 8px 0 #7A1C2B;
          padding: 44px 32px;
          color: #fff;
        }
        .stk-icon-on-berry { margin: 0 auto 18px; background: #FBCFE8; }
        .stk-cta-title {
          font-size: clamp(22px, 2.6vw, 30px);
          font-weight: 700;
          text-transform: uppercase;
          line-height: 1.15;
          margin: 0 0 10px;
          color: #fff;
          text-wrap: balance;
        }
        .stk-cta-lede { font-size: 15px; color: #FDE7F0; margin: 0 0 28px; }
        .stk-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 13px 26px;
          font-size: 13px;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #7A1C2B;
          background: #fff;
          border: 2px solid #7A1C2B;
          box-shadow: 4px 4px 0 #7A1C2B;
          text-decoration: none;
          transition: transform 0.15s ease;
        }
        .stk-btn:hover { transform: translateY(-2px); }
        .stk-btn:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
        .stk-btn-ghost { background: #9D174D; color: #fff; }
        @media (prefers-reduced-motion: reduce) {
          .stk-state:hover, .stk-btn:hover { transform: none; }
        }
        @media (max-width: 768px) {
          .res-feat-grid { grid-template-columns: 1fr !important; }
          .res-state-grid { grid-template-columns: repeat(2, 1fr) !important; }
          .res-article-grid { grid-template-columns: 1fr !important; }
          .res-tools-grid { grid-template-columns: 1fr !important; }
          .stk-stage { padding: 60px 16px; }
          .stk-cta { padding: 36px 20px; }
        }
        /* A phone (760 pixels and narrower): each column may shrink to the
           screen (a plain 1fr column grows to its widest content), and the
           50 state guides are compact tiles, two to a row, words only, where
           a picture each made them about seven screens long. */
        @media (max-width: 760px) {
          .res-feat-grid, .res-article-grid, .res-tools-grid { grid-template-columns: minmax(0, 1fr) !important; }
          .res-state-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 12px !important; }
          .res-state-grid > :last-child:nth-child(odd) { grid-column: 1 / -1; }
          .stk-state-img { display: none; }
          .stk-state {
            align-items: flex-start;
            gap: 2px;
            padding: 12px 14px;
            background: #fff;
            border: 2px solid #7A1C2B;
            box-shadow: 3px 3px 0 #7A1C2B;
          }
          .stk-state-name { text-align: left; }
        }
        @media (min-width: 769px) and (max-width: 1024px) {
          .res-feat-grid { grid-template-columns: repeat(2, 1fr) !important; }
          /* An odd number of guide cards in two columns: the last one takes the full row. */
          .res-feat-grid > :last-child:nth-child(odd) { grid-column: 1 / -1; }
          .res-state-grid { grid-template-columns: repeat(3, 1fr) !important; }
          .res-article-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
      `}</style>
    </>
  );
}
