import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';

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
          (cream, blush, leaf tint, apricot, plum), so the page sits on cream. */}
      <div style={{ background: 'var(--be-cream, #FFF8F2)' }}>
        {/* 1. Hero — above the fold */}
        <HomepageHero indexableLandingSlugs={indexableLandingSlugs} />

        {/* 2. Employers hiring: the clay dough strip on a blush band */}
        <EmployerTrustSection />

        {/* 3. How it works for seekers, beside the latest openings */}
        <FeaturedJobsSection />

        {/* 4. Top States */}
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
  /** Clay icon from public/, set on a round blush mat. */
  icon: string;
  /** Small tag: what kind of thing opens. */
  chip: string;
}

const FREE_TOOLS: readonly FreeTool[] = [
  {
    href: '/salary-guide',
    label: `${brand.niche.short} Salary Calculator`,
    blurb: 'Filter live posted pay by state, experience, and setting.',
    icon: '/images/categories/nav/salary.webp',
    chip: 'Calculator',
  },
  {
    href: '/tools/licensure-checker',
    label: 'Licensure Checker',
    blurb: 'Select a state to see requirements, practice authority, and timeline.',
    icon: '/images/categories/nav/location.webp',
    chip: 'Checker',
  },
  {
    href: '/tools/1099-vs-w2-calculator',
    label: '1099 vs W-2 Calculator',
    blurb: 'See what contract pay actually nets after self-employment tax.',
    icon: '/images/categories/nav/per-diem.webp',
    chip: 'Calculator',
  },
  {
    href: '/resources/fpa-guide',
    label: 'Full Practice Authority Guide',
    blurb: 'What full practice authority means, and how it shapes practice and pay.',
    icon: '/images/categories/nav/correctional.webp',
    chip: 'Guide',
  },
  {
    href: '/resources/private-practice-guide',
    label: 'Private Practice Startup',
    blurb: 'LLC, credentialing, EHR, and malpractice, step by step.',
    icon: '/images/categories/nav/outpatient.webp',
    chip: 'Guide',
  },
  {
    href: '/job-alerts',
    label: 'Job Alerts',
    blurb: `New ${brand.niche.short} roles that match your search, by email.`,
    icon: '/illustrations/spot-alerts-empty.png',
    chip: 'Alerts',
  },
];

/* ── Berry Editorial tools band (2026-12-07) ──
 * Apricot ground, white paper cards (radius 24, one soft shadow, a full 1px
 * border), each with its clay icon on a round blush mat, a small tag, a
 * Young Serif title, a muted blurb and a berry "Open" at the foot.
 *
 * Static CSS only: NO template interpolations in style blocks (styled-jsx
 * dynamic styles deadlock Turbopack; see project memory). */
const FREE_TOOLS_CSS = `
  .ftools-wrap {
    background: #FFDCC6;
    padding: clamp(52px, 4.6vw, 66px) clamp(20px, 5vw, 96px);
  }
  .ftools-inner {
    max-width: 1200px;
    margin: 0 auto;
  }
  .ftools-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 18px 32px;
  }
  .ftools-titles {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .ftools-eyeb {
    margin: 0;
    font-size: 15.5px;
    font-weight: 700;
    color: #B8185F;
  }
  .ftools-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(34px, 3.4vw, 48px);
    line-height: 1.06;
    letter-spacing: -0.015em;
    color: #3A1626;
    text-wrap: balance;
  }
  .ftools-more {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 52px;
    padding: 0 28px;
    border-radius: 999px;
    background: #B8185F;
    color: #FFFFFF;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    white-space: nowrap;
    box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184, 24, 95, 0.16);
    transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
  }
  .ftools-more:hover { background: #9C134F; transform: translateY(-2px); }
  .ftools-more:active { transform: translateY(2px); box-shadow: 0 1px 0 #7E0F40, 0 6px 14px rgba(184, 24, 95, 0.14); }
  .ftools-more:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; box-shadow: 0 3px 0 #7E0F40; }

  .ftools-grid {
    list-style: none;
    margin: clamp(26px, 2.5vw, 36px) 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
    gap: 22px;
  }
  .ftools-grid li { display: flex; }

  .tool-card {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    padding: 24px 26px 22px;
    border-radius: 24px;
    background: #FFFFFF;
    border: 1px solid #F5CDB5;
    box-shadow: 0 14px 30px rgba(140, 66, 30, 0.10);
    text-decoration: none;
    color: #3A1626;
    transition: transform 0.22s ease, box-shadow 0.22s ease;
  }
  .tool-card:hover { transform: translateY(-4px); box-shadow: 0 24px 46px rgba(58, 22, 38, 0.13); }
  .tool-card:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
  .tool-card__top {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 6px;
  }
  .tool-card__mat {
    flex: 0 0 auto;
    width: 72px;
    height: 72px;
    border-radius: 50%;
    overflow: hidden;
    background: #FBE3EC;
    display: flex;
    align-items: center;
    justify-content: center;
    isolation: isolate;
  }
  .tool-card__mat img {
    flex: 0 0 auto;
    display: block;
    width: 94px;
    height: 94px;
    object-fit: cover;
    filter: brightness(1.05);
    mix-blend-mode: multiply;
  }
  .tool-card__chip {
    padding: 4px 12px;
    border-radius: 999px;
    border: 1px solid #EADBD3;
    font-size: 13px;
    font-weight: 600;
    color: #6B4655;
  }
  .tool-card__title {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: 22px;
    line-height: 1.2;
    color: #3A1626;
  }
  .tool-card__desc {
    margin: 0;
    font-size: 15.5px;
    line-height: 1.55;
    color: #6B4655;
  }
  .tool-card__open {
    margin-top: auto;
    padding-top: 4px;
    font-size: 15.5px;
    font-weight: 700;
    color: #B8185F;
  }
  .ftools-arrow { display: inline-block; transition: transform 0.18s ease; }
  .tool-card:hover .ftools-arrow, .ftools-more:hover .ftools-arrow { transform: translateX(3px); }
  @media (prefers-reduced-motion: reduce) {
    .tool-card, .ftools-more, .ftools-arrow { transition: none; }
    .tool-card:hover, .ftools-more:hover, .ftools-more:active,
    .tool-card:hover .ftools-arrow, .ftools-more:hover .ftools-arrow { transform: none; }
  }
`;

function FreeToolsBand() {
  return (
    <section aria-labelledby="free-tools-heading" className="ftools-wrap">
      <style>{FREE_TOOLS_CSS}</style>

      <div className="ftools-inner">
        <div className="ftools-head">
          <div className="ftools-titles">
            <p className="ftools-eyeb">Always free</p>
            <h2 id="free-tools-heading" className="ftools-h2">
              Free {brand.niche.short} career tools
            </h2>
          </div>
          {/* The tools hub carries the calculators that did not fit above
              (salary benchmark, cost-of-living comparison). Linking the hub
              rather than every tool keeps this band stable as that set grows. */}
          <Link href="/tools" className="ftools-more">
            All free tools <span className="ftools-arrow" aria-hidden="true">→</span>
          </Link>
        </div>

        <ul className="ftools-grid">
          {FREE_TOOLS.map((tool) => (
            <li key={tool.href}>
              <Link href={tool.href} className="tool-card">
                <span className="tool-card__top">
                  <span className="tool-card__mat" aria-hidden="true">
                    <Image src={tool.icon} alt="" width={94} height={94} sizes="94px" />
                  </span>
                  <span className="tool-card__chip">{tool.chip}</span>
                </span>
                <h3 className="tool-card__title">{tool.label}</h3>
                <p className="tool-card__desc">{tool.blurb}</p>
                <span className="tool-card__open" aria-hidden="true">
                  Open <span className="ftools-arrow">→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
