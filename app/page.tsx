import { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

import { getSiteStats } from '@/lib/site-stats';
import { COUNT_DISPLAY_FLOOR } from '@/lib/canonical-counts';
import { getIndexableLandingSlugs } from '@/lib/homepage-links';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';
import EmployerTrustSection from '@/components/EmployerTrustSection';
import FeaturedJobsSection from '@/components/FeaturedJobsSection';
import TopStatesSection from '@/components/TopStatesSection';
import HomepageHero from '@/components/HomepageHero';
import VideoJsonLd from '@/components/VideoJsonLd';
import HomepageBlogSection from '@/components/HomepageBlogSection';
import HomepageFAQ from '@/components/HomepageFAQ';
import EmployerHowItWorks from '@/components/EmployerHowItWorks';
import SisterBoardBand from '@/components/sister-board/SisterBoardBand';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import dynamic from 'next/dynamic';

// P0 OG sweep: the previous OG image lived in an unpopulated Supabase
// bucket and 400'd on every social share. Bare /api/og renders the
// board's edge-generated homepage card (logo, headline, live-stat row) —
// same pattern as app/for-employers/page.tsx.
const HOME_OG_IMAGE = `${brand.baseUrl}/api/og`;

// Below-fold interactive components — defer from critical bundle
const ExitIntentPopup = dynamic(() => import('@/components/ExitIntentPopup'));


// Revalidate every 60 seconds
export const revalidate = 60;

/**
 * Total job count for dynamic metadata. Reads the cached SiteStat snapshot
 * (refreshed hourly by the refresh-site-stats cron) instead of running a live
 * COUNT on every render of the hottest page on the site.
 */
async function getTotalJobCount(): Promise<number> {
  return (await getSiteStats()).totalJobs;
}

/**
 * Unique employer count for dynamic metadata — also from the cached snapshot
 * (avoids a `findMany({ distinct: ['employer'] })` per render).
 */
async function getUniqueEmployerCount(): Promise<number> {
  return (await getSiteStats()).totalCompanies;
}

/**
 * Generate dynamic metadata with job count
 */
export async function generateMetadata(): Promise<Metadata> {
  const [totalJobs, uniqueEmployerCount] = await Promise.all([
    getTotalJobCount(),
    getUniqueEmployerCount(),
  ]);
  const jobCountDisplay = totalJobs > 1000
    ? `${(Math.floor(totalJobs / 100) * 100).toLocaleString()}+`
    : totalJobs.toLocaleString();
  // A live count is printed only at the display floor, never "0 Jobs".
  const showCount = totalJobs >= COUNT_DISPLAY_FLOOR;
  const boardName = `${brand.name}: ${brand.niche.long} Job Board`;
  const jobsClause = showCount ? `${jobCountDisplay} ${brand.niche.short} jobs` : `${brand.niche.short} jobs`;

  return {
    // SEO Fix #7: trim title to ≤60 chars (Google SERP cap). Previous title
    // ran 77 chars and got truncated mid-phrase, costing CTR.
    //
    // Indexing audit L-03: the root layout's title template does not apply to
    // the page in its own segment, so the homepage title used to carry no
    // brand at all ("638 NP Jobs: Nurse Practitioner Job Board"). Google's
    // site-name system reads the homepage <title>, so the brand leads it, set
    // as `absolute` so no template can ever append it a second time.
    //
    // Rank audit 2026-12-04 B7: the title then says what the site is, a
    // "Nurse Practitioner Job Board" (the phrase job-board searches and AI
    // answers use), with the live count last.
    title: { absolute: showCount ? `${boardName}, ${jobCountDisplay} Jobs` : boardName },
    description: `A job board for ${brand.niche.descriptor}s: ${jobsClause}, remote, telehealth and in person, updated daily, with posted pay shown. Free for job seekers.`,
    openGraph: {
      title: `${jobCountDisplay} ${brand.niche.short} Jobs: Find Your Next Position`,
      description: `Browse ${jobCountDisplay} ${brand.niche.descriptor} jobs. Remote, hybrid, and in-person positions with salary transparency.`,
      images: [
        {
          url: HOME_OG_IMAGE,
          width: 1200,
          height: 630,
          // No "across 50 states": the live inventory does not always cover
          // every state, and an unmeasured coverage claim is not a fact.
          alt: `${brand.name} job board: ${jobCountDisplay} ${brand.niche.descriptor} jobs from ${uniqueEmployerCount} companies`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      images: [HOME_OG_IMAGE],
    },
    alternates: {
      canonical: brand.baseUrl,
    },
  };
}

export default async function Home() {
  // H-04: the hero's category stickers render only while their landing is
  // indexable, so the homepage never spends a link on a noindexed or empty
  // landing (lib/homepage-links.ts).
  const indexableLandingSlugs = await getIndexableLandingSlugs();
  // Backlog 2.1: the employer band's CTA reads "free through <date>" only
  // while the launch promo runs. The phase is decided here, on this render's
  // clock, and handed to the client component, so its hydration agrees with
  // the HTML this ISR page served (rendered on an earlier request) instead of
  // re-reading the browser's clock, which can disagree around
  // config.promoEndsAt. Same pattern as app/for-employers/page.tsx.
  const promoActive = config.isPromoActive(new Date());

  return (
    <>
      {/* Structured data — outside content div to prevent hydration mismatch */}
      {/* Note: Organization schema is rendered site-wide in layout.tsx @graph.
          Removed standalone duplicate here to prevent conflicting signals in GSC. */}
      <VideoJsonLd pathname="/" />
      {/* No BreadcrumbList here: the root page IS the top of the hierarchy,
          and a one-item trail ("Home") carries no navigational meaning and is
          flagged by rich-result validators. Child pages emit their own. */}
      {/* FAQ schema + visible FAQ content now live together in
          components/HomepageFAQ.tsx (audit F11): one array feeds both the
          JSON-LD and the rendered accordion so they cannot diverge, and every
          stat derives from lib/stats-sources.ts or live per-state job counts.
          Rendered below with the other page sections. */}

      {/* SEO Fix #10: WebSite + SearchAction is already emitted globally
          from app/layout.tsx (lines 215-232) inside the @graph block.
          Re-emitting it here produced duplicate WebSite nodes that conflict
          on the same URL. Removed. */}
      {/* Main content */}
      {/* Berry Editorial (2026-12-07): every section paints its own ground
          (cream, blush, white, leaf, apricot, berry, leaf tint), so the page
          sits on cream. */}
      <div style={{ background: 'var(--be-cream, #FFF8F2)' }}>
        {/* 1. Hero — above the fold */}
        <HomepageHero indexableLandingSlugs={indexableLandingSlugs} />

        {/* 2. Employers hiring: the clay dough strip on a blush band */}
        <EmployerTrustSection />

        {/* 3. Latest openings on white, then the four seeker steps on leaf */}
        <FeaturedJobsSection />

        {/* 4. Top states: a ranked list beside a stage of state pictures */}
        <TopStatesSection />

        {/* 4b. Free career tools — P2 #14 */}
        <FreeToolsBand />

        {/* 5. Employer How It Works (promo flag from this server render) */}
        <EmployerHowItWorks promoActive={promoActive} />

        {/* 5b. Sister board routing (owner decision 2026-10-12): after this
            board has made its own case to both audiences, before the blog. */}
        <SisterBoardBand />

        <HomepageBlogSection />

        {/* 6. FAQ — visible accordion + FAQ JSON-LD from one array (F11) */}
        <HomepageFAQ />

        <ExitIntentPopup />
      </div>
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   P2 #14 — Free career tools band.

   The homepage linked none of the board's free tools: the salary calculator,
   the state licensure checker and the practice guides were reachable only from
   the footer or the header's "Resources" pill. These are the highest-intent
   non-job entry points on the site and the strongest reason for a candidate to
   come back between job searches, so they get a band of their own.

   TRUTH RULE: every entry points at a route that exists TODAY, and
   tests/regressions/p2-mesh-directories-home-tools-band.test.ts asserts a
   page.tsx exists for each one — a renamed tool fails the gate loudly instead
   of shipping a dead homepage link.
   ═══════════════════════════════════════════════════════════════════════════ */

interface FreeTool {
  href: string;
  label: string;
  blurb: string;
  /** Its drawing in the site's own icon family (components/berry/BerryIcon.tsx). */
  icon: BerryIconName;
  /** Small tag: what kind of thing opens. */
  chip: string;
}

/* The order is the layout: the first tool takes the wide tile, the last one
   the strip across the foot (see the bento rules below). */
const FREE_TOOLS: readonly FreeTool[] = [
  {
    href: '/salary-guide',
    label: `${brand.niche.short} Salary Calculator`,
    blurb: 'Filter live posted pay by state, experience, and setting.',
    icon: 'calculator',
    chip: 'Calculator',
  },
  {
    href: '/tools/licensure-checker',
    label: 'Licensure Checker',
    blurb: 'Select a state to see requirements, practice authority, and timeline.',
    icon: 'license',
    chip: 'Checker',
  },
  {
    href: '/tools/1099-vs-w2-calculator',
    label: '1099 vs W-2 Calculator',
    blurb: 'See what contract pay actually nets after self-employment tax.',
    icon: 'scale',
    chip: 'Calculator',
  },
  {
    href: '/resources/fpa-guide',
    label: 'Full Practice Authority Guide',
    blurb: 'What full practice authority means, and how it shapes practice and pay.',
    icon: 'certificate',
    chip: 'Guide',
  },
  {
    href: '/resources/private-practice-guide',
    label: 'Private Practice Startup',
    blurb: 'LLC, credentialing, EHR, and malpractice, step by step.',
    icon: 'clinic',
    chip: 'Guide',
  },
  {
    href: '/job-alerts',
    label: 'Job Alerts',
    blurb: `New ${brand.niche.short} roles that match your search, by email.`,
    icon: 'bell',
    chip: 'Alerts',
  },
];

/* ── Berry Editorial tools band (2026-12-07): a bento on apricot ──
 * Six tiles of different sizes and grounds, each with its own drawing from
 * the site's icon family: a wide white tile (the salary calculator) beside
 * two small ones (white, blush), two halves under them (leaf tint, white)
 * and a leaf green strip across the foot (job alerts). A tile lifts on
 * hover, its icon's wash swells and its arrow turns berry. Drawings are
 * 64px, the heading is the shared section size (2026-12-09: smaller
 * drawings and heading; the wide tile is one row tall, as two rows left it
 * an empty white panel once its drawing shrank).
 *
 * Contrast: #3A1626 and #6B4655 on white, blush and leaf tint are all above
 * 6:1; on the leaf strip cream #FFF8F2 is 5.7:1 and leaf tint #DCEFE3 5.0:1;
 * berry #B8185F on apricot is 4.9:1.
 *
 * Static CSS only: NO template interpolations in style blocks (styled-jsx
 * dynamic styles deadlock Turbopack; see project memory). */
const FREE_TOOLS_CSS = `
  .ftools-wrap {
    background: #FFDCC6;
    padding: var(--be-band-pad-y) var(--be-band-gutter);
  }
  .ftools-inner {
    max-width: var(--be-band-max);
    margin: 0 auto;
  }
  .ftools-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 18px 40px;
  }
  .ftools-titles {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .ftools-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: var(--be-h2);
    line-height: 1.1;
    letter-spacing: -0.015em;
    color: #3A1626;
    text-wrap: balance;
  }
  .ftools-h2 em { font-style: normal; color: #B8185F; }
  .ftools-sub {
    margin: 0;
    font-size: 17px;
    line-height: 1.55;
    color: #4E3440;
  }
  .ftools-more {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 52px;
    padding: 0 26px;
    border-radius: 999px;
    background: #B8185F;
    color: #FFFFFF;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184, 24, 95, 0.16);
    transition: transform 0.15s ease, background-color 0.15s ease;
  }
  .ftools-more:hover { background: #9C134F; transform: translateY(-2px); }
  .ftools-more:active { transform: translateY(2px); }
  .ftools-more:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; box-shadow: 0 3px 0 #7E0F40; }
  .ftools-arrow { display: inline-flex; transition: transform 0.18s ease; }
  .ftools-more:hover .ftools-arrow { transform: translate(2px, -2px); }

  /* ── The bento: twelve columns, two rows of tiles and a strip ── */
  .ftools-bento {
    list-style: none;
    margin: clamp(30px, 3.4vw, 48px) 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    grid-template-rows: minmax(216px, auto) minmax(216px, auto) auto;
    gap: clamp(12px, 1.25vw, 18px);
  }
  .ftools-cell { display: flex; min-width: 0; }
  .ftools-cell:nth-child(1) { grid-column: 1 / 7; }
  .ftools-cell:nth-child(2) { grid-column: 7 / 10; }
  .ftools-cell:nth-child(3) { grid-column: 10 / 13; }
  .ftools-cell:nth-child(4) { grid-column: 1 / 7; }
  .ftools-cell:nth-child(5) { grid-column: 7 / 13; }
  .ftools-cell:nth-child(6) { grid-column: 1 / 13; }

  .tool-tile {
    position: relative;
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
    padding: clamp(20px, 1.9vw, 28px);
    border-radius: 28px;
    background: #FFFFFF;
    color: #3A1626;
    text-decoration: none;
    overflow: hidden;
    box-shadow: 0 16px 34px rgba(122, 62, 28, 0.10);
    transition: transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.24s ease;
  }
  .tool-tile:hover { transform: translateY(-5px); box-shadow: 0 26px 48px rgba(122, 62, 28, 0.17); }
  .tool-tile:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
  .tool-tile__icon { position: relative; display: flex; }
  .tool-tile__icon svg { width: 64px; height: 64px; }
  .tool-tile__icon .bi-w {
    transform-box: fill-box;
    transform-origin: center;
    transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .tool-tile:hover .tool-tile__icon .bi-w { transform: scale(1.16) rotate(-10deg); }
  .tool-tile__chip {
    position: absolute;
    top: clamp(20px, 1.9vw, 28px);
    right: clamp(20px, 1.9vw, 28px);
    padding: 5px 12px;
    border-radius: 999px;
    border: 1px solid #EADBD3;
    background: #FFF8F2;
    font-size: 12.5px;
    font-weight: 700;
    color: #6B4655;
  }
  .tool-tile__words {
    position: relative;
    margin-top: auto;
    padding-right: 48px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .tool-tile__title {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(21px, 1.75vw, 25px);
    line-height: 1.18;
    color: #3A1626;
  }
  .tool-tile__desc {
    margin: 0;
    font-size: 15px;
    line-height: 1.5;
    color: #6B4655;
  }
  .tool-tile__go {
    position: absolute;
    right: clamp(18px, 1.7vw, 24px);
    bottom: clamp(18px, 1.7vw, 24px);
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: #FBE3EC;
    color: #B8185F;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
  }
  .tool-tile:hover .tool-tile__go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }

  /* 1. The wide tile: the drawing sits in a 112px blush circle in the top
     right corner, the chip at the top left, the title at the foot. */
  .ftools-cell:nth-child(1) .tool-tile { padding: clamp(26px, 2.6vw, 40px); }
  .ftools-cell:nth-child(1) .tool-tile__icon {
    position: absolute;
    top: clamp(26px, 2.6vw, 40px);
    right: clamp(26px, 2.6vw, 40px);
    width: 112px;
    aspect-ratio: 1 / 1;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #FBE3EC;
    --bi-wash: #FFDCC6;
  }
  .ftools-cell:nth-child(1) .tool-tile__icon svg { width: 64px; height: 64px; }
  .ftools-cell:nth-child(1) .tool-tile__chip {
    top: clamp(26px, 2.6vw, 40px);
    right: auto;
    left: clamp(26px, 2.6vw, 40px);
  }
  .ftools-cell:nth-child(1) .tool-tile__title { font-size: clamp(24px, 2.2vw, 32px); line-height: 1.1; letter-spacing: -0.01em; }
  .ftools-cell:nth-child(1) .tool-tile__desc { max-width: 30ch; font-size: 17px; }
  .ftools-cell:nth-child(1) .tool-tile__words { padding-right: 64px; gap: 10px; }
  .ftools-cell:nth-child(1) .tool-tile__go { width: 54px; height: 54px; }

  /* 3 and 4: tinted tiles, each icon on a white wash. */
  .ftools-cell:nth-child(3) .tool-tile { background: #FBE3EC; --bi-wash: #FFFFFF; }
  .ftools-cell:nth-child(4) .tool-tile { background: #DCEFE3; --bi-wash: #FFFFFF; }
  .ftools-cell:nth-child(3) .tool-tile__chip, .ftools-cell:nth-child(4) .tool-tile__chip { background: #FFFFFF; border-color: transparent; }
  .ftools-cell:nth-child(3) .tool-tile__go, .ftools-cell:nth-child(4) .tool-tile__go { background: #FFFFFF; }
  .ftools-cell:nth-child(3) .tool-tile:hover .tool-tile__go, .ftools-cell:nth-child(4) .tool-tile:hover .tool-tile__go { background: #B8185F; }

  /* 6. The strip: leaf green, the drawing on a round cream mat. */
  .ftools-cell:nth-child(6) .tool-tile {
    flex-direction: row;
    align-items: center;
    gap: clamp(16px, 2vw, 28px);
    padding: clamp(18px, 1.8vw, 26px) clamp(22px, 2.4vw, 36px);
    background: #23704E;
    color: #FFF8F2;
    box-shadow: 0 16px 34px rgba(9, 38, 25, 0.18);
  }
  .ftools-cell:nth-child(6) .tool-tile__icon {
    flex: 0 0 auto;
    width: 86px;
    height: 86px;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #FFF8F2;
  }
  .ftools-cell:nth-child(6) .tool-tile__icon svg { width: 62px; height: 62px; }
  .ftools-cell:nth-child(6) .tool-tile__words { flex: 1 1 auto; margin-top: 0; padding-right: 0; gap: 4px; }
  .ftools-cell:nth-child(6) .tool-tile__title { font-size: clamp(23px, 2.1vw, 30px); color: #FFF8F2; }
  .ftools-cell:nth-child(6) .tool-tile__desc { font-size: 16px; color: #DCEFE3; }
  .ftools-cell:nth-child(6) .tool-tile__chip {
    position: static;
    order: 3;
    background: transparent;
    border-color: rgba(255, 248, 242, 0.5);
    color: #FFF8F2;
  }
  .ftools-cell:nth-child(6) .tool-tile__go { position: static; order: 4; flex: 0 0 auto; width: 48px; height: 48px; background: #FFF8F2; color: #23704E; }
  .ftools-cell:nth-child(6) .tool-tile:hover .tool-tile__go { background: #FFDCC6; color: #3A1626; }

  @media (prefers-reduced-motion: reduce) {
    .tool-tile, .tool-tile__go, .tool-tile__icon .bi-w, .ftools-more, .ftools-arrow { transition: none; }
    .tool-tile:hover, .tool-tile:hover .tool-tile__go, .tool-tile:hover .tool-tile__icon .bi-w,
    .ftools-more:hover, .ftools-more:active, .ftools-more:hover .ftools-arrow { transform: none; }
  }

  /* Two columns: the wide tile and the strip span both. */
  @media (max-width: 1023px) {
    .ftools-bento { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: none; grid-auto-rows: auto; }
    .ftools-cell:nth-child(n) { grid-column: auto; grid-row: auto; }
    .ftools-cell:nth-child(1), .ftools-cell:nth-child(6) { grid-column: 1 / -1; }
    .tool-tile { min-height: 204px; }
    .ftools-cell:nth-child(1) .tool-tile { min-height: 300px; }
    .ftools-cell:nth-child(6) .tool-tile { min-height: 0; }
  }
  /* Phone: one column of compact rows, the drawing beside the words. */
  @media (max-width: 620px) {
    .ftools-bento { grid-template-columns: minmax(0, 1fr); gap: 10px; }
    .ftools-cell:nth-child(n) .tool-tile {
      min-height: 0;
      flex-direction: row;
      align-items: center;
      gap: 14px;
      padding: 16px 18px;
      border-radius: 22px;
    }
    .ftools-cell:nth-child(n) .tool-tile__icon {
      position: static;
      width: auto;
      height: auto;
      aspect-ratio: auto;
      border-radius: 0;
      background: none;
    }
    .ftools-cell:nth-child(n) .tool-tile__icon svg { width: 56px; height: 56px; }
    .ftools-cell:nth-child(6) .tool-tile__icon { width: 56px; height: 56px; border-radius: 50%; background: #FFF8F2; }
    .ftools-cell:nth-child(6) .tool-tile__icon svg { width: 44px; height: 44px; }
    .tool-tile__chip, .ftools-cell:nth-child(6) .tool-tile__chip, .tool-tile__go, .ftools-cell:nth-child(6) .tool-tile__go { display: none; }
    .ftools-cell:nth-child(n) .tool-tile__words { margin-top: 0; padding-right: 0; gap: 4px; }
    .ftools-cell:nth-child(n) .tool-tile__title { font-size: 20px; line-height: 1.2; letter-spacing: 0; }
    .ftools-cell:nth-child(n) .tool-tile__desc { font-size: 14.5px; max-width: none; }
  }
`;

function FreeToolsBand() {
  return (
    <section aria-labelledby="free-tools-heading" className="ftools-wrap">
      <style>{FREE_TOOLS_CSS}</style>

      <div className="ftools-inner">
        <div className="ftools-head">
          <div className="ftools-titles">
            <h2 id="free-tools-heading" className="ftools-h2">
              Free {brand.niche.short} career <em>tools</em>
            </h2>
            <p className="ftools-sub">Calculators, checkers and guides, always free.</p>
          </div>
          {/* The tools hub carries the calculators that did not fit above
              (salary benchmark, cost-of-living comparison). Linking the hub
              rather than every tool keeps this band stable as that set grows. */}
          <Link href="/tools" className="ftools-more">
            All free tools <span className="ftools-arrow" aria-hidden="true"><ArrowUpRight size={17} /></span>
          </Link>
        </div>

        <ul className="ftools-bento">
          {FREE_TOOLS.map((tool) => (
            <li key={tool.href} className="ftools-cell">
              <Link href={tool.href} className="tool-tile">
                <div className="tool-tile__icon" aria-hidden="true">
                  <BerryIcon name={tool.icon} />
                </div>
                <span className="tool-tile__chip">{tool.chip}</span>
                <div className="tool-tile__words">
                  <h3 className="tool-tile__title">{tool.label}</h3>
                  <p className="tool-tile__desc">{tool.blurb}</p>
                </div>
                <span className="tool-tile__go" aria-hidden="true">
                  <ArrowUpRight size={19} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
