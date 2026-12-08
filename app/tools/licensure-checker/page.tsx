/**
 * Standalone licensure checker + multi-state planner (P2 #6).
 *
 * The checker itself was previously reachable only by scrolling into the
 * middle of /resources, which gave a genuinely useful tool no indexable home
 * and no chance of ranking for licensure queries. This route is that home;
 * /resources keeps its embedded copy.
 *
 * DATA PROVENANCE (all read-only imports — nothing is re-typed here)
 *  - Practice authority: lib/state-practice-authority.ts (AANP).
 *  - State salary: live aggregation over published postings.
 *  - State guide slugs: the license-guide slugs in getAllPublishedSlugs()
 *    (lib/blog.ts), the list the sitemap advertises and the state pages
 *    check before they link a guide.
 *
 * NOT USED HERE, DELIBERATELY: the compact roster in lib/blog-license-guides.ts
 * (LICENSE_GUIDE_NLC_NON_MEMBERS and LICENSE_GUIDE_NLC_ENACTED_PENDING). This
 * page used to derive a per-state compact verdict and a "{n} of 51
 * jurisdictions are compact members" headline from the non-member set while
 * that set was inaccurate in both directions (it omitted Alaska, a
 * non-member, and listed Connecticut, Rhode Island and Washington as
 * non-members when all three were members), so both came out. The roster was
 * corrected and verified against NCSBN on 2026-08-11 (NLC_ROSTER_VERIFIED_AT
 * records the latest check) and now feeds the license guides, the state pages
 * and /scope-of-practice. This route still states the compact rules and links
 * NCSBN for the current roster, by choice: a per-state verdict here is
 * personalized licensure advice that is only as current as the last roster
 * check, so it would need the roster re-verified on a fixed cadence and the
 * date shown beside it. See the note at the top of
 * components/tools/MultiStatePlanner.tsx before reintroducing one.
 */
import { brand } from '@/config/brand';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import BerryIcon from '@/components/berry/BerryIcon';
import { toolApplicationCategory } from '@/app/tools/tools-registry';
import LicensureChecker from '@/components/LicensureChecker';
import AssumptionsPanel from '@/components/tools/AssumptionsPanel';
import GuidePromo from '@/components/guides/GuidePromo';
import MultiStatePlanner, { type PlannerState } from '@/components/tools/MultiStatePlanner';
import { LICENSE_GUIDE_SLUG_REGEX } from '@/config/niche/content-map';
import { getAllPublishedSlugs } from '@/lib/blog';
import { getGatedStateBenchmarks } from '@/lib/salary-analytics';
import { BENCHMARK_FULL_MIN_EMPLOYERS, BENCHMARK_MIN_EMPLOYERS } from '@/components/tools/benchmark-model';
import { logger } from '@/lib/logger';
import { STATE_PRACTICE_AUTHORITY } from '@/lib/state-practice-authority';
import { STAT_SOURCES } from '@/lib/stats-sources';
// The page shell in Berry Editorial: band box, grounds, headings (R-N3).
import './licensure-page.css';

export const revalidate = 86400;

const PAGE_PATH = '/tools/licensure-checker';
const PAGE_URL = `${brand.baseUrl}${PAGE_PATH}`;
const PAGE_TITLE = `${brand.niche.short} Licensure Checker & Multi-State Planner`;
const PAGE_DESCRIPTION = `Check ${brand.niche.short} licensure requirements, practice authority, and salary for any state, then line up every state you are considering side by side, with each one's licensure guide and how the Nurse Licensure Compact does and does not apply.`;
const OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${brand.niche.short} Licensure Checker`)}&type=page`;

export const metadata: Metadata = {
  // P7 runtime fix D7: root layout template appends `| ${brand.name}`.
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  keywords: [
    `${brand.niche.short.toLowerCase()} licensure by state`,
    `${brand.niche.descriptor} license requirements`,
    'nurse licensure compact states',
    `${brand.niche.short.toLowerCase()} multi state license`,
    `${brand.niche.short.toLowerCase()} full practice authority states`,
  ],
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    type: 'website',
    url: PAGE_URL,
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: PAGE_TITLE }],
  },
  twitter: { card: 'summary_large_image', title: PAGE_TITLE, images: [OG_IMAGE] },
  alternates: { canonical: PAGE_URL },
};

interface StateGuideRef {
  name: string;
  slug: string;
}

/**
 * P9 #2c/#2d: gated benchmark row (the salary engine's median over the NP
 * analytics pool, each employer counted once), matching LicensureChecker's
 * StateSalary shape. Only states where at least BENCHMARK_MIN_EMPLOYERS
 * employers disclose pay appear; the checker omits the salary card for the
 * rest. The quartiles are null below BENCHMARK_FULL_MIN_EMPLOYERS.
 */
interface StateSalaryRow {
  state: string;
  medianSalary: number;
  p25: number | null;
  p75: number | null;
  /** Employers behind the median, each counted once: the sample size. */
  employers: number;
}

interface CheckerData {
  stateGuides: StateGuideRef[];
  stateSalaries: StateSalaryRow[];
}

const EMPTY_CHECKER_DATA: CheckerData = { stateGuides: [], stateSalaries: [] };

/** Title-cases a hyphenated state fragment from a licensure-guide slug. */
function titleCaseSlugFragment(fragment: string): string {
  return fragment
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Slug fragment to the practice-authority state name, so "district-of-columbia"
 * resolves to "District of Columbia" (the checker and planner match guides by
 * that exact name) rather than a naive title-case.
 */
const STATE_NAME_BY_SLUG = new Map(
  Object.keys(STATE_PRACTICE_AUTHORITY).map((name) => [name.toLowerCase().replace(/\s+/g, '-'), name]),
);

/**
 * Every live blog slug, from getAllPublishedSlugs() in lib/blog.ts: published
 * rows first, then the posts /blog/<slug> renders from code (the license
 * series and the content/blog files) when blog_posts holds no row for them,
 * minus any an editor unpublished. loadCheckerData keeps the license-guide
 * slugs. This used to query blog_posts through Prisma for state_spotlight
 * rows and add the series by the same fallback rule; reading the list the
 * sitemap and the state pages' guide links read means this page cannot
 * disagree with them about which guides are live.
 */
async function loadGuideSlugs(): Promise<string[]> {
  const rows = await getAllPublishedSlugs();
  return rows.map((row) => row.slug);
}

async function loadCheckerData(): Promise<CheckerData> {
  try {
    const [guideSlugs, benchmarkRows] = await Promise.all([
      loadGuideSlugs(),
      // P9 #2c/#2d: gated per-state medians — replaces the old `_avg`
      // mean-of-min/max over every published row (psychiatrist/PA pay and
      // estimated rows included), which this tool then divided by 2080 and
      // republished as an hourly figure too.
      getGatedStateBenchmarks(),
    ]);

    // Deduplicate: some states carry a "-2" copy of their guide.
    const guideByState = new Map<string, string>();
    for (const slug of guideSlugs) {
      const match = slug.match(LICENSE_GUIDE_SLUG_REGEX);
      if (!match) continue;
      const fragment = match[1].replace(/-\d+$/, '');
      const name = STATE_NAME_BY_SLUG.get(fragment) ?? titleCaseSlugFragment(fragment);
      if (!guideByState.has(name)) guideByState.set(name, slug);
    }

    const stateSalaries: StateSalaryRow[] = benchmarkRows
      .map((row) => ({
        state: row.scope,
        medianSalary: row.median,
        p25: row.p25,
        p75: row.p75,
        employers: row.employers,
      }))
      .sort((a, b) => b.medianSalary - a.medianSalary);

    return {
      stateGuides: [...guideByState.entries()]
        .map(([name, slug]) => ({ name, slug }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      stateSalaries,
    };
  } catch (error) {
    // Practice-authority data is static, so the tools still work without live
    // salary or guide links.
    logger.error('[tools/licensure-checker] checker data load failed', error);
    return EMPTY_CHECKER_DATA;
  }
}

/** Planner rows derive from the sourced practice-authority data plus guide slugs. */
function buildPlannerStates(guides: readonly StateGuideRef[]): PlannerState[] {
  const guideByName = new Map(guides.map((g) => [g.name, g.slug]));
  return Object.entries(STATE_PRACTICE_AUTHORITY)
    .map(([name, info]) => ({
      name,
      authority: info.authority,
      guideSlug: guideByName.get(name) ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const FAQS = [
  {
    q: 'Does a compact nursing license let me practice as an APRN in another state?',
    a: `No. The Nurse Licensure Compact covers the RN license that underpins your APRN credential, not the APRN credential itself. Every state issues its own APRN license, so adding a state always means an APRN application to that state's board. The compact only removes the separate RN endorsement step, and only between member states.`,
  },
  {
    q: 'What decides whether I can hold a multistate RN license?',
    a: `Your primary state of residence. Only a compact member state can issue a multistate license, so if you live in a non-member state you have no multistate privilege to carry anywhere, regardless of where you want to work. Jurisdictions join on their own timelines, so check your home state against NCSBN's current member list before you plan around it.`,
  },
  {
    q: `How many states grant ${brand.niche.short}s full practice authority?`,
    a: `${STAT_SOURCES.fullPracticeStates.formatted}, according to ${STAT_SOURCES.fullPracticeStates.source} (as of ${STAT_SOURCES.fullPracticeStates.asOf}). Full, reduced and restricted are AANP's practice environment tiers, and states in the same tier still set different rules: some full practice states require a collaborative agreement, supervision or mentorship during a transition period, and some reduced and restricted states let experienced ${brand.niche.short}s qualify out of the arrangement. The checker and the planner show each state's own requirements beside its tier.`,
  },
  {
    q: 'How long does licensure take, and what does it cost?',
    a: `It varies by state and by your own file. The state board of nursing sets processing times, fees, CE hours, and renewal cycles, so check the board for current figures. The checker names who sets each one.`,
  },
  {
    q: 'Which states should I add first if I want telehealth or travel work?',
    a: `If you live in a compact member state, the cheapest additions are other member states: the RN layer is already covered, so each one is an APRN application rather than two. Confirm both ends against NCSBN's current member list. After that, weigh practice authority, and read each state's own requirements in the planner rather than assuming them from the tier: some full practice states still require a collaborative agreement, supervision or mentorship during a transition period, and some reduced and restricted states let experienced ${brand.niche.short}s qualify out of the arrangement.`,
  },
] as const;

const jsonLd = (obj: object): string =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

export default async function LicensureCheckerToolPage() {
  const { stateGuides, stateSalaries } = await loadCheckerData();
  const plannerStates = buildPlannerStates(stateGuides);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: PAGE_TITLE,
            description: PAGE_DESCRIPTION,
            url: PAGE_URL,
            applicationCategory: toolApplicationCategory(PAGE_PATH),
            operatingSystem: 'Any',
            browserRequirements: 'Requires JavaScript',
            isAccessibleForFree: true,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: FAQS.map(({ q, a }) => ({
              '@type': 'Question',
              name: q,
              acceptedAnswer: { '@type': 'Answer', text: a },
            })),
          }),
        }}
      />

      {/* ─── Hero. Berry Editorial (2026-12-08, R-N3; eased 2026-12-09):
          the breadcrumbs, then the words beside one arch that holds the
          tool's drawing on two white rings (left out on a phone). The
          shell's bands, grounds and headings come from ./licensure-page.css;
          the words are as they were. ─── */}
      <section className="lcx-band lcx-g-cream lcx-hero">
        <div className="lcx-hero__in">
          <div className="lcx-hero__crumbs">
            <Breadcrumbs items={[
              { label: 'Home', href: '/' },
              { label: 'Tools', href: '/tools' },
              { label: 'Licensure Checker' },
            ]} />
          </div>
          <div className="lcx-hero__row">
            <div className="lcx-hero__words">
              <h1 className="lcx-h1">
                {brand.niche.short} licensure <em>checker</em>
              </h1>
              <p className="lcx-lede">
                Pick a state for its practice authority, licensure steps, and live pay data.
                Then line up every state you are considering in the planner below: all {plannerStates.length}{' '}
                jurisdictions, sorted by what actually differs between them, starting with practice authority.
              </p>
              <p className="lcx-chip">Free Tool</p>
            </div>
            <div className="lcx-hero__arch" data-phone-hide="">
              <span className="be-arch-emblem" aria-hidden="true">
                <BerryIcon name="license-by-state" size={120} />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Single-state checker ─── */}
      <section className="lcx-band lcx-g-leaftint" aria-labelledby="lcx-check-heading">
        <div className="lcx-in">
          <h2 id="lcx-check-heading" className="lcx-h2">
            Check one <em>state</em>
          </h2>
          <div className="lcx-frame">
            <LicensureChecker
              stateGuides={stateGuides}
              stateSalaries={stateSalaries}
              practiceAuthority={STATE_PRACTICE_AUTHORITY}
            />
          </div>
        </div>
      </section>

      {/* ─── Multi-state planner ─── */}
      <section className="lcx-band lcx-g-white" aria-labelledby="lcx-plan-heading">
        <div className="lcx-in">
          <h2 id="lcx-plan-heading" className="lcx-h2">
            Plan several <em>states</em>
          </h2>
          <MultiStatePlanner states={plannerStates} />
          <div className="lcx-promo">
            <GuidePromo
              slug="telehealth-playbook"
              variant="sticker"
              heading="Licensing in more than one state?"
              pitch="A worksheet for choosing your first three states, step by step license adds, DEA registration strategy and the telehealth prescribing rules for 2027."
            />
          </div>
        </div>
      </section>

      {/* ─── Assumptions ─── */}
      <section className="lcx-band lcx-g-cream">
        <div className="lcx-in lcx-assume">
          <AssumptionsPanel
            title="What these tools do and do not tell you"
            assumptions={[
              `Practice-authority tiers (full, reduced, restricted) come from the AANP state practice environment. ${STAT_SOURCES.fullPracticeStates.formatted} grant full practice authority as of ${STAT_SOURCES.fullPracticeStates.asOf}.`,
              'The planner states the Nurse Licensure Compact rules, which are stable: a multistate RN license is issued only by a compact member state acting as your primary state of residence, and it covers the RN layer only.',
              'APRN licensure is treated as state-by-state in every case. The compact covers the RN layer only.',
              `Salary figures in the checker are medians of posted pay on live ${brand.niche.short}-eligible postings with disclosed, non-estimated salary, each employer counted once however many postings it has. A state shows a median once at least ${BENCHMARK_MIN_EMPLOYERS} employers disclose pay there, and its middle half once at least ${BENCHMARK_FULL_MIN_EMPLOYERS} do. Figures refresh daily.`,
              'For processing time, fees, and renewal terms, the checker names who sets each one rather than estimating it.',
            ]}
            exclusions={[
              'Which specific states are Nurse Licensure Compact members. Jurisdictions enact the compact and implement it on separate timelines, and some are only partly implemented. The planner links to NCSBN, which keeps the current list.',
              'Application fees, renewal cycles, CE hour requirements, and processing times. These vary by state and by applicant. Check them with the state board of nursing. Each state row links to its licensure guide.',
              'The APRN Compact. It is not treated as an operating multistate APRN privilege anywhere in this planner.',
              'Endorsement eligibility specifics such as background-check status, prior discipline, or education equivalency reviews.',
              'Prescriptive-authority detail and controlled-substance schedules, which vary within practice-authority tiers.',
            ]}
            sources={[
              { label: STAT_SOURCES.fullPracticeStates.source, url: STAT_SOURCES.fullPracticeStates.sourceUrl },
              { label: 'NCSBN: Nurse Licensure Compact, current member jurisdictions', url: 'https://www.nursecompact.com/' },
              { label: `${brand.name} salary guide: state pay from live postings`, url: '/salary-guide' },
            ]}
          />
        </div>
      </section>

      {/* ─── FAQ: the questions on hairlines, an open one on a white card ─── */}
      <section className="lcx-band lcx-g-blush" aria-labelledby="lcx-faq-heading">
        <div className="lcx-in lcx-faq">
          <div className="lcx-faq__side">
            <h2 id="lcx-faq-heading" className="lcx-h2">
              Licensure <em>questions</em>
            </h2>
            <span className="lcx-faq__mat" data-phone-hide="">
              <BerryIcon name="question" size={64} />
            </span>
          </div>
          <div className="lcx-faq__list">
            {FAQS.map(({ q, a }) => (
              <details key={q} className="lcx-faq__item">
                <summary>
                  {q}
                  <span aria-hidden="true" className="lcx-faq__mark">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
                      <path d="M5 12h14" />
                      <path className="lcx-faq__mark-v" d="M12 5v14" />
                    </svg>
                  </span>
                </summary>
                <p className="lcx-faq__answer">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Cross-links ─── */}
      <section className="lcx-band lcx-g-cream" aria-labelledby="lcx-more-heading">
        <div className="lcx-in">
          <h2 id="lcx-more-heading" className="lcx-h2">
            Keep <em>going</em>
          </h2>
          <div className="lcx-links">
            {[
              { href: '/scope-of-practice', title: 'Scope of practice by state', blurb: 'The practice rule in each state, before you license there.' },
              { href: '/resources/fpa-guide', title: 'Full practice authority guide', blurb: 'What full practice authority means, and how the three classifications differ.' },
              { href: '/tools/cost-of-living-comparison', title: 'Cost-of-living comparator', blurb: 'Before you move for a license, check what the salary is worth.' },
              { href: '/jobs/telehealth', title: 'Telehealth roles', blurb: 'Roles where a multi-state license widens where you can work.' },
              { href: '/jobs/travel', title: 'Travel roles', blurb: 'Assignment work across compact and non-compact states.' },
              { href: '/resources', title: 'All career resources', blurb: 'Guides, state licensure series, and the salary guide.' },
              { href: '/salary-guide', title: `${brand.niche.short} salary guide`, blurb: 'What each state currently pays, from live postings.' },
            ].map((l) => (
              <Link key={l.href} href={l.href} className="lcx-link">
                <h3 className="lcx-link__title">{l.title}</h3>
                <p className="lcx-link__blurb">{l.blurb}</p>
                <span className="lcx-link__go">
                  Open <ArrowRight size={13} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
