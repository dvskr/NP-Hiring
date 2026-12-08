import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Image from 'next/image';
import VideoJsonLd from '@/components/VideoJsonLd';
import Link from 'next/link';
import { ArrowUpRight, ArrowRight, Plus } from 'lucide-react';
import SalaryGuideForm from '@/components/SalaryGuideForm';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import CopyCitation from '@/components/CopyCitation';
import GuidePromo from '@/components/guides/GuidePromo';
import EditorialByline, { editorialSchemaFields } from '@/components/EditorialByline';
import SalaryCalculator from '@/components/SalaryCalculator';
import SalaryProvenance from '@/components/SalaryProvenance';
import PhoneRowLimit from '@/components/PhoneRowLimit';
import { keepCodesWhole } from '@/components/keep-codes';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { STAT_SOURCES } from '@/lib/stats-sources';
// Report links derive from the edition config, so next year's edition and
// any retitle reach this page without a hand-typed path or title.
import { PAY_TRANSPARENCY_REPORT } from '@/lib/reports/editions';
import { SALARY_GUIDE_PDF_AVAILABLE } from '@/app/api/salary-guide/pdf-availability';
// P1 #7: by-specialty salary pages, linked from the measured specialty
// table and the list under it (config-driven: one array feeds the list,
// the index hub and the sitemap).
import { SALARY_SPECIALTY_PAGES } from '@/app/salary-guide/specialty/specialty-config';
// Review P9 #2c/#2d, salary build 2026-11: every posted-pay figure on this
// page reads the NP Pay Report snapshot, the one salary pool (live NP
// postings, no CRNA, CNM or CNS) through the one engine (each employer
// counted once, a median at 5 or more employers, quartiles at 10 or more),
// the same figures /reports/np-pay and the state pages print.
import { BENCHMARK_MIN_EMPLOYERS } from '@/components/tools/benchmark-model';
import { getActiveJobsByState, loadNpPaySnapshot } from '@/lib/reports/np-pay';
import { NP_PAY_REPORT_PATH, usd, type NpPaySnapshot } from '@/lib/reports/np-pay-model';
import { MAX_RANGE_RATIO, ONE_EMPLOYER_NOTE, salaryAsOfLabel, SALARY_SANITY_MAX, SALARY_SANITY_MIN, TIER_RULE_NOTE } from '@/lib/salary-report/stats';
import { buildHubFaqs, hourlyLeadAnswer, salaryLeadAnswer } from '@/lib/salary-guide-hub-faq';
import AdvertisedPaySection from './advertised-pay-section';
import { RevealGroup, Rise, GrowBar } from './berry-reveal';
import { formatStatVintage } from '@/components/SalaryProvenance';
// The BLS OEWS May 2025 state wages: the all-state table, the highest and
// lowest paying states and the state FAQ answer all read this one module.
import {
  BLS_NATIONAL,
  BLS_OEWS_REFERENCE_PERIOD,
  BLS_STATE_SOURCE_LABEL,
  BLS_STATE_SOURCE_URL,
  BLS_STATE_WAGES,
  blsRankSentence,
  blsStatesByMedianDesc,
  bottomStatesByMedian,
  formatBlsCount,
  formatBlsDollars,
  formatBlsHourly,
  topStatesByMedian,
  type BlsStateWage,
} from '@/lib/salary-guide-bls-states';
// Berry Editorial (2026-12-08): the shared salary and report parts, then
// this page's bands.
import './salary-berry.css';
import './salary-guide.css';

// ── Editorial review date (audit P0 #23, B54 principle) ─────────────────
// The Article schema's dateModified must reflect a REAL content review,
// never render time — `new Date()` fabricated freshness on every request.
// Update this literal only when the guide's figures/copy are actually
// reviewed. (State salary pages omit dates entirely for the same reason.)
// 2026-10-06: reviewed after the 2026-09-30 OEWS May 2025 refresh; the
// median and both percentiles were re-read that day from the BLS public
// data API (series OEUN000000000000029117113 / ...111 / ...115).
// 2026-12-02: the answer-first lead, the question headings and three FAQs
// (hourly, mean, starting pay). The median, both percentiles, the hourly
// median (...108), the mean (...104) and the California and Alabama state
// medians were re-read that day from the same API and matched the module.
// 2026-12-04 (rank audit B6): the "Salary per Hour" heading and its answer.
// Its three figures, the national hourly median and the Alabama and
// California state hourly medians (series OEUN000000000000029117108,
// OEUS010000000000029117108, OEUS060000000000029117108), were re-read that
// day from the same API and matched the module.
const LAST_REVIEWED_DATE = '2026-12-04';

// ── Cited figures (audit B51: single source of truth) ──────────────────
// Every national salary / growth / shortage / FPA claim on this page
// derives from lib/stats-sources.ts so it cannot disagree with the
// homepage FAQ, job-page widgets, or state FAQs. Update that file, not
// this page. The previous 126K-era hardcodes (an earlier OEWS vintage)
// contradicted the cited figure; a drift test
// (tests/regressions/aeo-content-citation-stats.test.ts) now blocks
// re-hardcoding a national salary here.
const NATIONAL_SALARY = STAT_SOURCES.npMedianWageBls; // '$132,300' (BLS OEWS May 2025 median)
const NATIONAL_SALARY_K = Math.round(Number(NATIONAL_SALARY.value) / 1000); // 132
// "May 2025" from the entry's own asOf, so the inline cite follows a
// vintage refresh of lib/stats-sources.ts instead of going stale.
const NATIONAL_SALARY_VINTAGE = formatStatVintage(NATIONAL_SALARY.asOf);
// The percentile figures cite the same OEWS release (HANDOFFS 181): nothing
// here is typed by hand. The labels name the percentile itself ("10th
// percentile wage"), so the compact $K figure rounds to the nearest $1,000.
const NATIONAL_P10 = STAT_SOURCES.salaryPercentile10; // '$101,340' (BLS OEWS May 2025)
const NATIONAL_P90 = STAT_SOURCES.salaryPercentile90; // '$174,420' (BLS OEWS May 2025)
const P10_K = Math.round(Number(NATIONAL_P10.value) / 1000); // 101
const P90_K = Math.round(Number(NATIONAL_P90.value) / 1000); // 174
const NP_GROWTH = STAT_SOURCES.blsGrowth2035; // '41%'
const FPA_STATES = STAT_SOURCES.fullPracticeStates; // '27 states + DC' (AANP)
const SHORTAGE_POP = STAT_SOURCES.hrsaShortagePopulation; // '100 million+' (HRSA, primary care)

// The review date as readers see it ("October 6, 2026"), formatted from the
// literal above so the citation block and the schema cannot disagree. The
// citation block used to hardcode "February 2026", a date inherited from
// the donor template's initial commit that matched no review of this page.
const REVIEWED_LABEL = formatStatVintage(LAST_REVIEWED_DATE);

// One name for the guide: the H1, the Article headline, the WebPage name
// and the copy-citation title. No year in it: the figures carry their own
// vintage (NATIONAL_SALARY_VINTAGE), and a year in the name went stale.
// The H1 prints the same words with "Salary" set in berry.
const GUIDE_NAME = `${brand.niche.long} Salary Guide`;

// ── BLS state wages (May 2025 OEWS) ─────────────────────────────────────
// Ranked once from the generated module (lib/salary-guide-bls-states.ts):
// the all-state table, the highest and lowest paying state lists and the
// state FAQ answer all read these, so none of them is typed by hand.
const BLS_STATES_BY_MEDIAN = blsStatesByMedianDesc();
const TOP_PAYING_STATES = topStatesByMedian(5);
const LOWEST_PAYING_STATES = bottomStatesByMedian(5);

/**
 * A ranked state's bar: its BLS median as a share of the highest state
 * median, in whole percent. Drawn beside the sentence that states the
 * figure, so the bar adds a picture of the gap and no number of its own.
 */
const TOP_STATE_MEDIAN = TOP_PAYING_STATES[0]?.annualMedian.value ?? null;
function rankBarShare(row: BlsStateWage): number {
  const median = row.annualMedian.value;
  if (median === null || !TOP_STATE_MEDIAN) return 0;
  return Math.round((median / TOP_STATE_MEDIAN) * 100);
}


// Enable ISR with daily revalidation
export const revalidate = 86400;

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl;

// P0 OG sweep: edge-generated card via /api/og — the previous Supabase
// page-screenshot 400'd on every share (pattern: app/for-employers/page.tsx).
// The median in the title derives from STAT_SOURCES above, never hardcoded.
const SALARY_GUIDE_OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${brand.niche.long} Salary: ${NATIONAL_SALARY.formatted} Median`)}&type=page`;

// Search snippet copy (SEO/AEO release 2026-10): leads with the query
// phrase "Nurse Practitioner Salary", names the cited figures as a median
// and percentiles (never an average), and reads every figure and its
// vintage from STAT_SOURCES. Title is 60 characters rendered; the
// description 120 to 160.
const META_DESCRIPTION = `${brand.niche.descriptor.charAt(0).toUpperCase()}${brand.niche.descriptor.slice(1)} salary: the BLS ${NATIONAL_SALARY_VINTAGE} median wage is ${NATIONAL_SALARY.formatted}, with 10th and 90th percentile wages of ${NATIONAL_P10.formatted} and ${NATIONAL_P90.formatted}, plus pay by state.`;

// State codes mapping
const STATE_CODES: Record<string, string> = {
  'Alabama': 'AL', 'Alaska': 'AK', 'Arizona': 'AZ', 'Arkansas': 'AR',
  'California': 'CA', 'Colorado': 'CO', 'Connecticut': 'CT', 'Delaware': 'DE',
  'Florida': 'FL', 'Georgia': 'GA', 'Hawaii': 'HI', 'Idaho': 'ID',
  'Illinois': 'IL', 'Indiana': 'IN', 'Iowa': 'IA', 'Kansas': 'KS',
  'Kentucky': 'KY', 'Louisiana': 'LA', 'Maine': 'ME', 'Maryland': 'MD',
  'Massachusetts': 'MA', 'Michigan': 'MI', 'Minnesota': 'MN', 'Mississippi': 'MS',
  'Missouri': 'MO', 'Montana': 'MT', 'Nebraska': 'NE', 'Nevada': 'NV',
  'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY',
  'North Carolina': 'NC', 'North Dakota': 'ND', 'Ohio': 'OH', 'Oklahoma': 'OK',
  'Oregon': 'OR', 'Pennsylvania': 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC',
  'South Dakota': 'SD', 'Tennessee': 'TN', 'Texas': 'TX', 'Utah': 'UT',
  'Vermont': 'VT', 'Virginia': 'VA', 'Washington': 'WA', 'West Virginia': 'WV',
  'Wisconsin': 'WI', 'Wyoming': 'WY', 'District of Columbia': 'DC',
};

/**
 * Every posted-pay figure on this page reads ONE snapshot: the NP Pay Report's
 * (lib/reports/np-pay.ts), the one salary pool (live NP postings with a
 * non-estimated annual pay range; no CRNA, CNM or CNS postings) through the
 * one engine (each employer counted once; a median at 5 or more employers,
 * quartiles at 10 or more). /reports/np-pay prints the same figures, so the
 * two pages cannot disagree. Null only during a build with no database: the
 * page then renders its BLS figures alone.
 */
function calculatorStates(snapshot: NpPaySnapshot | null) {
  return (snapshot?.states ?? [])
    .filter((row) => row.median !== null && row.employers !== null)
    .map((row) => ({
      state: row.scope,
      stateCode: STATE_CODES[row.scope] || '',
      medianSalary: row.median as number,
      employers: row.employers as number,
    }));
}

/** All 51 BLS rows for the table: highest median first, any footnoted median last. */
const BLS_TABLE_ROWS = [
  ...BLS_STATES_BY_MEDIAN,
  ...Object.values(BLS_STATE_WAGES).filter((row) => row.annualMedian.value === null),
];

export const metadata: Metadata = {
  // `absolute` opts out of the layout title template so the brand suffix
  // doesn't get appended a second time (was rendering "... | PMHNP Hiring
  // | PMHNP Hiring" — audit 09 M-17).
  title: { absolute: `${brand.niche.long} Salary: $${NATIONAL_SALARY_K}K Median by State | ${brand.name}` },
  description: META_DESCRIPTION,
  keywords: [
    `${brand.niche.descriptor} salary`,
    `${brand.niche.short.toLowerCase()} salary`,
    `${brand.niche.short.toLowerCase()} salary by state`,
    `how much do ${brand.niche.descriptor}s make`,
    `${brand.niche.short.toLowerCase()} pay`,
    `${brand.niche.short.toLowerCase()} salary 2026`,
    `${brand.niche.descriptor} salary by state`,
    `${brand.niche.short.toLowerCase()} salary guide`,
  ],
  openGraph: {
    title: `${brand.niche.long} Salary: ${NATIONAL_SALARY.formatted} Median (BLS ${NATIONAL_SALARY_VINTAGE})`,
    description: META_DESCRIPTION,
    type: 'website',
    url: `${BASE_URL}/salary-guide`,
    images: [{ url: SALARY_GUIDE_OG_IMAGE, width: 1200, height: 630, alt: `${GUIDE_NAME} showing ${brand.niche.descriptor} pay by state with an interactive salary comparison table` }],
  },
  twitter: { card: 'summary_large_image', images: [SALARY_GUIDE_OG_IMAGE] },
  alternates: { canonical: `${brand.baseUrl}/salary-guide` },
};

/* ═══════════════════════════════════════════════════════════════════════
 * EVERY FIGURE ON THIS PAGE IS MEASURED (salary build 2026-11)
 * ═══════════════════════════════════════════════════════════════════════
 * The experience, setting and specialty premium tables and the figures in
 * the factor cards were uncited editorial estimates, labelled as such while
 * they stood. They are gone, from
 * this page and from scripts/generate-salary-pdf.ts alike. In their place:
 *   - BLS OEWS May 2025 wages for every state and DC
 *     (lib/salary-guide-bls-states.ts), each with its source and vintage;
 *   - advertised pay on live postings by state, specialty, work mode,
 *     employment type and experience, from the one salary engine through the
 *     NP Pay Report snapshot (lib/reports/np-pay.ts): each employer counted
 *     once, a median at 5 or more employers, quartiles at 10 or more.
 * The factor cards stay as guidance with no figure of their own. The FAQ
 * (lib/salary-guide-hub-faq.ts) answers from those same figures.
 * ═══════════════════════════════════════════════════════════════════════ */
const HUB_FIGURES_NOTE = `Every figure on this page is either a BLS survey estimate, shown with its source and vintage, or a median of the pay employers advertise in live postings on ${brand.name}, shown with the number of employers behind it.`;

/**
 * The six things that move pay. Each tile carries one of the site's own
 * icons (Berry Editorial, 2026-12-08: they replace the painted factor
 * pictures). The descriptions are mirrored, byte for byte, by
 * scripts/generate-salary-pdf.ts.
 */
const factorCards: ReadonlyArray<{ icon: BerryIconName; title: string; desc: string }> = [
  { icon: 'pin', title: 'Geographic Location', desc: 'Pay differs widely by state. The BLS table on the salary guide lists the median annual wage for every state and DC, from the highest paying to the lowest.' },
  { icon: 'graduation', title: 'Experience Level', desc: 'The salary guide compares advertised pay for new-grad friendly roles with roles asking for several years of experience, from live postings, each employer counted once.' },
  { icon: 'clinic', title: 'Practice Setting', desc: 'Hospitals, clinics, telehealth companies and private practices pay differently. Compare advertised pay by specialty and work mode on the salary guide before weighing an offer.' },
  { icon: 'tax-forms', title: 'Employment Type', desc: `Contract and travel ${brand.niche.short} work is quoted as an hourly or weekly rate without benefits, so it does not compare with a salary as quoted. The 1099 vs W-2 comparison works out the rate that matches a salaried package.` },
  { icon: 'stethoscope', title: 'Specialization', desc: 'Advertised pay differs by specialty. The salary guide lists the median for each specialty where enough employers disclose pay, with each specialty guide linked.' },
  { icon: 'handshake', title: 'Negotiation', desc: `Ask for the employer’s range first, anchor on your state’s BLS median and the advertised median for comparable roles, then negotiate the whole package: CME, PTO, malpractice tail and productivity terms.` },
];

/** The arch picture's width at each layout: the wall's width, since a square painting covers a tall arch by its height. */
const HERO_SCENE_SIZES = '(max-width: 760px) 92vw, (max-width: 1023px) 520px, 620px';

export default async function SalaryGuidePage() {
  const [snapshot, activeJobsByState] = await Promise.all([loadNpPaySnapshot(), getActiveJobsByState()]);
  const national = snapshot?.national ?? null;
  const nationalPublished = national && national.median !== null && national.employers !== null ? national : null;
  const liveByState = new Map((snapshot?.states ?? []).map((row) => [row.scope, row]));
  // The day the live figures describe, formatted on the server.
  const asOfLabel = snapshot ? salaryAsOfLabel(new Date(snapshot.asOf)) : null;

  // Calculator base: the national median advertised pay when the engine
  // publishes one; otherwise the cited BLS OEWS national median, never an
  // ungated posting mean.
  const calculatorNational = nationalPublished
    ? { base: nationalPublished.median as number, basis: 'postings' as const, employers: nationalPublished.employers as number }
    : { base: Number(NATIONAL_SALARY.value), basis: 'bls' as const };

  // ONE array feeds the visible FAQ and the FAQPage JSON-LD, and every answer
  // comes from a cited figure or the snapshot (lib/salary-guide-hub-faq.ts).
  const faqs = buildHubFaqs(snapshot);
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(faq => ({
      '@type': 'Question' as const,
      name: faq.q,
      acceptedAnswer: { '@type': 'Answer' as const, text: faq.a },
    })),
  };

  // Article Schema
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": GUIDE_NAME,
    "description": `${brand.niche.long} salary data: the BLS ${NATIONAL_SALARY_VINTAGE} median wage and its 10th and 90th percentiles, the BLS median for every state and DC, and the pay employers advertise on live postings by state, specialty, work mode and experience, each employer counted once. Based on ${NATIONAL_SALARY.source} and live job postings listed on ${brand.name}.`,
    "image": SALARY_GUIDE_OG_IMAGE,
    // No datePublished: the literal "2026-01-01" predated the repository
    // itself (first commit 2026-07-02), and no record fixes the day this
    // page went live, so no date is claimed (B54 principle). dateModified is
    // the real review date the page shows beside the figures.
    "dateModified": `${LAST_REVIEWED_DATE}T00:00:00Z`,
    "author": { "@type": "Organization", "@id": `${brand.baseUrl}/#organization`, "name": brand.name, "url": brand.baseUrl, "logo": { "@type": "ImageObject", "url": `${brand.baseUrl}/logo.png` } },
    // CQ-12: a configured named author replaces the Organization author, and
    // a configured reviewer adds reviewedBy; {} while neither is set.
    ...editorialSchemaFields(),
    // B56: publisher logo previously referenced an SVG path that does not
    // exist in public/ — /logo.png is the real asset.
    "publisher": { "@type": "Organization", "@id": `${brand.baseUrl}/#organization`, "name": brand.name, "url": brand.baseUrl, "logo": { "@type": "ImageObject", "url": `${brand.baseUrl}/logo.png` } },
    "mainEntityOfPage": { "@type": "WebPage", "@id": `${brand.baseUrl}/salary-guide` }
  };

  const sanitizeJson = (obj: object): string => {
    return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  };

  return (
    <>
      <VideoJsonLd pathname="/salary-guide" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: sanitizeJson(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: sanitizeJson(articleSchema) }} />
      <BreadcrumbSchema items={[
        { name: "Home", url: brand.baseUrl },
        { name: "Salary Guide", url: `${brand.baseUrl}/salary-guide` }
      ]} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: sanitizeJson({
        "@context": "https://schema.org", "@type": "WebPage",
        "name": GUIDE_NAME,
        "speakable": { "@type": "SpeakableSpecification", "cssSelector": ["h1", ".salary-lead-answer", ".quick-answer-box"] },
        "url": `${brand.baseUrl}/salary-guide`
      }) }} />

      {/* ═══════════════════════════════════════════════════════════════
          1. HERO (cream): the H1, the answer first, the review line and
          the byline at the left; a wall of palette shapes at the right,
          the arch holding the page's own scene. Under them, the headline
          figures on hairline columns.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="sgx-hero">
        <div className="slr-inner">
          <div className="sgx-hero-grid">
            <div className="sgx-hero-words">
              <h1 className="slr-h1">
                {brand.niche.long} <em>Salary</em> Guide
              </h1>
              {/* Answer first (SEO/AEO pass 2026-12): the first paragraph under
                  the H1 answers "nurse practitioner salary" on its own, in 40
                  to 60 words, every figure read from the BLS module
                  (lib/salary-guide-hub-faq.ts#salaryLeadAnswer). */}
              <p className="salary-lead-answer sgx-lead">
                {salaryLeadAnswer()}
              </p>
              {/* The trust line: the real review date (a literal, never render
                  time) and the day the live figures describe. */}
              <p className="sgx-reviewed">
                Reviewed {REVIEWED_LABEL}.{asOfLabel ? ` Live advertised pay recomputed daily, as of ${asOfLabel}.` : ''}
              </p>
              {/* CQ-12: the visible authorship line, matching the Article
                  JSON-LD below (the editorial team until a named author or
                  reviewer is configured in brand.editorial). */}
              <div className="sgx-byline">
                <EditorialByline variant="hero" />
              </div>
            </div>

            {/* The arch holds the LCP picture: no entrance hides it. */}
            <div className="sgx-wall">
              <div className="sgx-arch">
                <Image
                  src="/images/berry/scenes/orthopedic.webp"
                  alt="Watercolour of a nurse practitioner in a white coat examining a patient's knee in a bright clinic room"
                  fill
                  priority
                  sizes={HERO_SCENE_SIZES}
                />
              </div>
              <div className="sgx-round" aria-hidden="true">
                <BerryIcon name="salary-benchmark" size={120} />
              </div>
              <div className="sgx-dot" aria-hidden="true" />
              <div className="sgx-leaf" aria-hidden="true" />
            </div>
          </div>

          {/* The headline figures, from the same cited entries and snapshot
              as the answer below. The posted-pay sample is counted in
              employers, each once; without live data the last figure is the
              BLS employment count. */}
          <div className="sgx-figs">
            <ul className="slr-figs">
              {[
                { value: NATIONAL_SALARY.formatted, label: 'National Median (BLS)' },
                { value: NATIONAL_P90.formatted, label: '90th Percentile Wage (BLS)' },
                { value: NP_GROWTH.formatted, label: 'Job Growth by 2035' },
                nationalPublished
                  ? { value: (nationalPublished.employers as number).toLocaleString('en-US'), label: 'Employers Disclosing Pay' }
                  : { value: formatBlsCount(BLS_NATIONAL.np.employment), label: 'NPs Employed (BLS)' },
              ].map(s => (
                <li key={s.label} className="slr-fig">
                  <span className="slr-fig-value">{s.value}</span>
                  <span className="slr-fig-label">{s.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          2. THE ANSWER (white): the yearly question at the left; the key
          numbers and the hourly question at the right.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="slr-band slr-on-white">
        <div className="slr-inner sgx-answer-grid">
          <div className="quick-answer-box">
            <h2 className="slr-h2"><em>How Much</em> Do {brand.niche.long}s Make a Year?</h2>
            {/* SEO/AEO release 2026-10: the block answer engines lift
                now carries ONLY cited figures: the OEWS median and the
                10th and 90th percentiles, all read from STAT_SOURCES,
                named as a median and percentiles (never an average),
                and linked to the BLS source. The editorial ranges it
                used to print are gone from the page (salary build
                2026-11), replaced by the BLS state table and the
                advertised pay sections below. The PDF's Quick Answer card
                (scripts/generate-salary-pdf.ts) prints the same three
                figures since the 2026-10-13 regeneration, and
                tests/regressions/p1-salary-pdf-deliverable.test.ts
                pins the two together. */}
            <p className="sgx-answer-copy">
              The median {brand.niche.descriptor} salary is <strong>{NATIONAL_SALARY.formatted} per year</strong>, according to
              the{' '}
              <a href={NATIONAL_SALARY.sourceUrl} target="_blank" rel="noopener noreferrer" className="slr-link">
                Bureau of Labor Statistics wage survey for {NATIONAL_SALARY_VINTAGE}
              </a>
              . Half of {brand.niche.short} wages sit above the median and half below. The 10th percentile
              wage is <strong>{NATIONAL_P10.formatted}</strong>, and the 90th percentile wage
              is <strong>{NATIONAL_P90.formatted}</strong>.
            </p>
            <p className="sgx-answer-copy">
              State medians run from {formatBlsDollars(LOWEST_PAYING_STATES[0].annualMedian)} in {LOWEST_PAYING_STATES[0].state} to{' '}
              {formatBlsDollars(TOP_PAYING_STATES[0].annualMedian)} in {TOP_PAYING_STATES[0].state} in the same survey: see{' '}
              <a href="#salary-by-state" className="slr-link">the table for every state</a>.
              For the pay employers advertise now, the same table carries the live median for each state, and the{' '}
              <Link href={NP_PAY_REPORT_PATH} className="slr-link">
                NP Pay Report
              </Link>
              {' '}covers advertised pay on {brand.name} in full. Our{' '}
              <Link href={PAY_TRANSPARENCY_REPORT.path} className="slr-link">
                pay transparency report
              </Link>
              {' '}shows how many postings disclose a pay range.
            </p>
            <p className="sgx-answer-note">
              {HUB_FIGURES_NOTE}
            </p>
            {/* A4 (teardown parity): the date-stamp, assembled honestly:
                cited vintage from STAT_SOURCES, the live basis in
                employers from the snapshot that already ran, the
                review date a literal (never render time; P0 #23). */}
            <SalaryProvenance
              cited={[NATIONAL_SALARY, NATIONAL_P10, NATIONAL_P90]}
              live={nationalPublished ? { count: nationalPublished.employers as number, minimum: BENCHMARK_MIN_EMPLOYERS, noun: 'employers that disclose pay in live postings' } : undefined}
              reviewedOn={LAST_REVIEWED_DATE}
              style={{ fontSize: '13px', color: '#6B4655', marginTop: '10px' }}
            />
          </div>

          <div className="sgx-aside">
            <div>
              <h3 className="sgx-keys-title">Key Numbers</h3>
              <ul className="sgx-keys-list">
                {[
                  { value: `$${NATIONAL_SALARY_K}K`, label: 'National Median' },
                  { value: `$${P10_K}K`, label: '10th percentile wage' },
                  { value: `$${P90_K}K`, label: '90th percentile wage' },
                  { value: NP_GROWTH.formatted, label: 'Job Growth' },
                ].map(s => (
                  <li key={s.label}>
                    <span className="sgx-key-value">{s.value}</span>
                    <span className="sgx-key-label">{s.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Rank audit 2026-12-04 B6: the hourly question answered under
                its own heading near the top. Every figure is generated from
                the BLS OEWS module (lib/salary-guide-hub-faq.ts
                #hourlyLeadAnswer): the national hourly median and the lowest
                and highest state hourly medians, never typed. */}
            <div id="salary-per-hour" className="quick-answer-box sgx-hour">
              <span className="slr-mat sgx-hour-mat"><BerryIcon name="clock" size={50} /></span>
              <h2 className="sgx-card-h2">{brand.niche.long} Salary per Hour</h2>
              <p className="sgx-hour-answer">
                {hourlyLeadAnswer()}{' '}
                <a href="#salary-by-state" className="slr-link">The table by state</a> gives every state&apos;s median wage.
              </p>
              <p className="sgx-hour-source">
                Source: {keepCodesWhole(BLS_STATE_SOURCE_LABEL)}, national and state estimates.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          3. THE CALCULATOR (leaf tint), with the free PDF beside it and
          the compensation report under them.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="slr-band slr-on-leaf">
        <div className="slr-inner">
          <div className="sgx-calc-grid">
            <div style={{ minWidth: 0 }}>
              <SalaryCalculator
                stateSalaries={calculatorStates(snapshot)}
                national={calculatorNational}
              />
            </div>

            {/* PDF download card — gated until the PDF deliverable is
                real (audit P0 #6): the email funnel previously promised
                a PDF whose storage object 404s. Flip the flag in
                app/api/salary-guide/pdf-availability.ts once uploaded. */}
            {SALARY_GUIDE_PDF_AVAILABLE && (
              <div className="sgx-pdf">
                <span className="slr-mat sgx-pdf-mat"><BerryIcon name="document" size={44} /></span>
                <h3 className="sgx-pdf-title">Download the Free PDF Guide</h3>
                <SalaryGuideForm />
                {/* Must list only what the delivered PDF's Methodology
                    section actually cites (scripts/generate-salary-pdf.ts →
                    methodologySources = the four STAT_SOURCES entries, plus
                    this board's own live postings). Commercial aggregators
                    were named here but appear nowhere in the artifact —
                    unsourced attribution on a YMYL page. Guarded by
                    tests/regressions/p1-salary-pdf-copy-truth.test.ts. */}
                <p className="sgx-pdf-sources">
                  Sources: BLS OEWS, BLS Employment Projections, AANP, HRSA, and live {brand.name} postings
                </p>
              </div>
            )}
          </div>

          <div className="sgx-promo-row">
            <GuidePromo
              slug="compensation-report"
              heading="Want every state and setting in one report?"
              pitch="A state by state pay table for all 50 states and DC, pay by specialty and setting, W-2 vs. 1099 math and a negotiation method built on the data."
              variant="sticker"
            />
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          4. BLS WAGES BY STATE (white): a ruled table on white paper.
          All 50 states and DC from the BLS OEWS May 2025 state file
          (lib/salary-guide-bls-states.ts). Every cell is a BLS figure or
          the BLS footnote label, never a number BLS did not publish, and
          the caption names the source and vintage. A state links its own
          salary page and its jobs only where it has active jobs, because
          /salary-guide/[state] 404s at zero.
          ═══════════════════════════════════════════════════════════════ */}
      <section id="salary-by-state" className="slr-band slr-on-white">
        <div className="slr-inner">
          <div className="sgx-state-head">
            <div className="sgx-state-words">
              <h2 className="slr-h2">
                {brand.niche.long} Salary by <em>State</em> (BLS, {BLS_OEWS_REFERENCE_PERIOD})
              </h2>
              <p className="slr-sub">
                {/* Answer first: the range, then what the table holds. */}
                {brand.niche.long} salaries by state run from a median of {formatBlsDollars(LOWEST_PAYING_STATES[0].annualMedian)} in {LOWEST_PAYING_STATES[0].state} to {formatBlsDollars(TOP_PAYING_STATES[0].annualMedian)} in {TOP_PAYING_STATES[0].state}. The table gives the median annual wage for {brand.niche.descriptor}s in each state and DC, from the BLS Occupational Employment and Wage Statistics survey ({BLS_OEWS_REFERENCE_PERIOD}), sorted from the highest state median to the lowest.
                {snapshot ? ` Where at least ${BENCHMARK_MIN_EMPLOYERS} employers disclose pay in live postings, the live column shows the median advertised pay, each employer counted once.` : ''}
              </p>
            </div>
            <div className="sgx-stage" data-phone-hide="">
              <div className="sgx-stage-in">
                <Image src="/images/berry/scenes/us-map.webp" alt="" fill loading="lazy" sizes="(max-width: 760px) 1px, 320px" />
              </div>
            </div>
          </div>

          {/* On a phone, the first ten rows and a Show all button; every row
              stays in the page (components/PhoneRowLimit.tsx). 50 states and
              DC, so the button counts rows rather than states. */}
          <PhoneRowLimit total={BLS_TABLE_ROWS.length} noun="rows">
          <div className="slr-table-box">
            <table className="phone-fit phone-fit-flush slr-table">
              <caption>
                Source: {keepCodesWhole(BLS_STATE_SOURCE_LABEL)}, state estimates (
                <a href={BLS_STATE_SOURCE_URL} rel="noopener noreferrer" className="slr-link">BLS state file</a>
                ). The national median in the same survey is {NATIONAL_SALARY.formatted}.
              </caption>
              <thead>
                <tr>
                  <th scope="col">State</th>
                  <th scope="col">Median annual wage</th>
                  <th scope="col" className="sal-bls-optional sal-bls-wide">Median hourly wage</th>
                  <th scope="col" className="sal-bls-optional">10th to 90th percentile</th>
                  <th scope="col" className="sal-bls-optional sal-bls-wide">{brand.niche.short} employment</th>
                  {snapshot && <th scope="col">Live advertised median</th>}
                  <th scope="col">Open jobs</th>
                </tr>
              </thead>
              <tbody>
                {BLS_TABLE_ROWS.map((row) => {
                  const jobs = activeJobsByState.get(row.state) ?? 0;
                  const live = liveByState.get(row.state);
                  return (
                    <tr key={row.state}>
                      <th scope="row">
                        {jobs > 0 ? (
                          <Link href={`/salary-guide/${row.slug}`}>
                            {row.state}
                          </Link>
                        ) : row.state}
                      </th>
                      <td className="slr-strong">{formatBlsDollars(row.annualMedian)}</td>
                      <td className="sal-bls-optional sal-bls-wide slr-soft">{formatBlsHourly(row.hourlyMedian)}</td>
                      <td className="sal-bls-optional slr-soft">
                        {row.annualP10.value !== null && row.annualP90.value !== null
                          ? `${formatBlsDollars(row.annualP10)} to ${formatBlsDollars(row.annualP90)}`
                          : `${formatBlsDollars(row.annualP10)}; ${formatBlsDollars(row.annualP90)}`}
                      </td>
                      <td className="sal-bls-optional sal-bls-wide slr-soft">{formatBlsCount(row.employment)}</td>
                      {snapshot && (
                        <td className="slr-soft sgx-state-wrap">
                          {live && live.median !== null && live.employers !== null ? (
                            <>
                              <span className="slr-strong">{usd(live.median)}</span>
                              <span className="slr-small">{live.employers} employers</span>
                            </>
                          ) : `Fewer than ${BENCHMARK_MIN_EMPLOYERS} employers`}
                        </td>
                      )}
                      <td className="sgx-state-wrap">
                        {jobs > 0 ? (
                          <Link href={`/jobs/state/${row.slug}`} className="slr-jobs">
                            {jobs.toLocaleString('en-US')} <ArrowUpRight size={13} aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="slr-soft">None open</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </PhoneRowLimit>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          5. THE HIGHEST AND LOWEST PAYING STATES (blush): five each, from
          the same rows, one generated sentence per state (figures and
          comparison read from the module), each with a bar that grows to
          the state median's share of the highest state median.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="slr-band slr-on-blush">
        <div className="slr-inner sgx-rank-grid">
          {[
            { id: 'highest-paying-states', title: `Which States Pay ${brand.niche.long}s the Most?`, rows: TOP_PAYING_STATES, tone: 'sgx-rank-high' },
            { id: 'lowest-paying-states', title: `Which States Pay ${brand.niche.long}s the Least?`, rows: LOWEST_PAYING_STATES, tone: 'sgx-rank-low' },
          ].map((group) => (
            <div key={group.id} id={group.id} className={group.tone}>
              <h2 className="sgx-rank-h2">{group.title}</h2>
              <RevealGroup as="ol" className="sgx-rank-list">
                {group.rows.map((row, index) => (
                  <Rise as="li" key={row.state}>
                    <span className="sgx-rank-num" aria-hidden="true">{index + 1}</span>
                    <span className="sgx-rank-text">{blsRankSentence(row)}</span>
                    <span className="sgx-rank-track">
                      <GrowBar className="sgx-rank-fill" style={{ width: `${rankBarShare(row)}%` }} />
                    </span>
                  </Rise>
                ))}
              </RevealGroup>
              <p className="sgx-rank-src">{keepCodesWhole(BLS_STATE_SOURCE_LABEL)}, median annual wage.</p>
            </div>
          ))}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          6. ADVERTISED PAY ON LIVE POSTINGS (cream)
          The measured breakdowns that replaced the editorial estimate
          tables (experience, setting, specialty premiums): the NP Pay
          Report snapshot, rows at the engine's median tier only.
          ═══════════════════════════════════════════════════════════════ */}
      {snapshot && asOfLabel && <AdvertisedPaySection snapshot={snapshot} asOfLabel={asOfLabel} />}

      {/* ═══════════════════════════════════════════════════════════════
          7. SPECIALTY GUIDES AND PRACTICE AUTHORITY (white)
          ═══════════════════════════════════════════════════════════════ */}
      <section className="slr-band slr-on-white">
        <div className="slr-inner sgx-spec-grid">

          {/* Specialty guides: config-driven, one array feeds this list,
              the specialty index hub and the sitemap (P1 #7). */}
          <div>
            <h3 className="sgx-spec-h3">Salary Guides by <em>Specialty</em></h3>
            <p className="sgx-spec-intro">
              Each specialty guide carries the BLS context for the role, the open roles and, where at least {BENCHMARK_MIN_EMPLOYERS} employers disclose pay, the median advertised pay for that specialty.
            </p>
            <ul className="sgx-spec-list">
              {SALARY_SPECIALTY_PAGES.map(p => (
                <li key={p.slug}>
                  <Link href={`/salary-guide/specialty/${p.slug}`} className="sgx-spec-link">
                    {p.credential ?? p.label}
                    <span className="slr-go" aria-hidden="true"><ArrowUpRight size={16} /></span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/salary-guide/specialty" className="slr-quiet sgx-spec-all">
              Compare all specialties <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {/* Practice authority, on leaf tint */}
          <div className="sgx-fpa">
            <div className="sgx-fpa-top">
              <span className="slr-mat sgx-fpa-mat"><BerryIcon name="practice-authority" size={46} /></span>
              <h3 className="sgx-spec-h3">Full Practice <em>Authority</em></h3>
            </div>
            <p className="sgx-fpa-copy">
              {/* P2 #22 follow-up: no FPA pay premium is claimed here; none is
                  cited anywhere. What practice authority controls is
                  readable off lib/state-practice-authority.ts.
                  scripts/generate-salary-pdf.ts mirrors this block and must
                  be edited with it. */}
              <strong>{FPA_STATES.formatted}</strong> grant FPA ({FPA_STATES.source}). Practice authority is a legal classification, not a pay scale. It decides which kinds of practice and contract work are open to you in that state.
            </p>
            {/* sal-tier-panels: app/phone-layout.css stands the two tiers one
                to a row on a phone through it. */}
            <div className="sgx-tiers sal-tier-panels">
              <div className="sgx-tier">
                <h4>✓ Full Practice Authority</h4>
                <ul>
                  {/* The panels describe the TIERS, so each carries the
                      within-tier caveat the verified per-state details
                      demand. The PDF mirrors these lines. */}
                  <li>Own and bill under your own practice</li>
                  <li>Independent 1099 and telehealth work</li>
                  <li>Several states first require a transition period</li>
                </ul>
              </div>
              <div className="sgx-tier sgx-tier-soft">
                <h4>Restricted / Reduced</h4>
                <ul>
                  <li>Most require an agreement, supervision or delegation first</li>
                  <li>That agreement is usually a paid one</li>
                  <li>Several offer a route out after a set amount of experience</li>
                </ul>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          8. MARKET DEMAND (berry, the page's one berry band)
          Audit P0 #22: the former "Market Trends" table (invented monthly
          posting counts, telehealth share, and time-to-fill trend rows)
          was fabricated — those figures appear nowhere in
          lib/stats-sources.ts or any cited source, so the table was
          deleted. Only sourced claims remain. Do not re-add trend rows
          without a citable source.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="slr-band slr-on-berry">
        <div className="slr-inner sgx-demand-grid">
          <RevealGroup className="sgx-demand-words">
            <Rise>
              <h2 className="slr-h2">Is Demand for {brand.niche.long}s <em>Growing?</em></h2>
            </Rise>
            {/* The question heading's answer, in one sentence, from the two
                cited STAT_SOURCES entries the bullets here used to print. */}
            <Rise as="p" className="sgx-demand-answer">
              Yes. BLS projects <strong>{NP_GROWTH.formatted}</strong> growth in {brand.niche.descriptor} employment through 2035, and <strong>{SHORTAGE_POP.formatted}</strong> Americans live in primary care shortage areas (HRSA).
            </Rise>
          </RevealGroup>
          <span className="slr-mat sgx-demand-mat"><BerryIcon name="trend-up" size={120} /></span>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          9. WHAT MOVES PAY (apricot): a bento of six tiles
          ═══════════════════════════════════════════════════════════════ */}
      <section className="slr-band slr-on-apricot">
        <div className="slr-inner">
          <div className="slr-head">
            <h2 className="slr-h2">
              What Affects a {brand.niche.long}&apos;s <em>Salary?</em>
            </h2>
            <p className="slr-sub">
              {brand.niche.short} pay moves with six things: the state, the experience a role asks for, the practice setting, the employment type, the specialty and how you negotiate. Each card below explains one.
            </p>
          </div>

          {/* The page's bento. sal-bento and sal-factor-grid are the phone
              stylesheet's hooks (app/phone-layout.css): one column on a
              phone, and each tile compact. */}
          <RevealGroup className="sgx-factors sal-bento">
            {factorCards.map((card, index) => (
              <Rise key={card.title} className="sgx-factor-cell sal-factor-grid">
                <div className="sgx-factor">
                  <BerryIcon name={card.icon} size={index === 0 ? 112 : 72} />
                  <h3 className="sgx-factor-title">{card.title}</h3>
                  <p className="sgx-factor-desc">{card.desc}</p>
                </div>
              </Rise>
            ))}
          </RevealGroup>
          {/* CQ-13: the long-form companion to these cards. */}
          <p className="sgx-factor-foot">
            How each factor shows up in a real offer:{' '}
            <Link href="/blog/np-salary-guide" className="slr-link">
              What moves NP pay
            </Link>
          </p>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          10. QUESTIONS (leaf tint): the heading and a speech bubble
          picture at the left; an open question lifts onto a white card.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="slr-band slr-on-leaf">
        <div className="slr-inner sgx-faq-grid">
          <div className="sgx-faq-side">
            <h2 className="slr-h2">
              Frequently Asked <em>Questions</em>
            </h2>
            <div className="sgx-bubble" data-phone-hide="">
              <div className="sgx-bubble-in">
                <Image src="/images/berry/scenes/telehealth.webp" alt="" fill loading="lazy" sizes="(max-width: 760px) 1px, (max-width: 1023px) 240px, 320px" />
              </div>
            </div>
          </div>
          <div className="slr-faq">
            {faqs.map(({ q, a }) => (
              <details key={q} className="slr-faq-item">
                <summary>
                  {q}
                  <span className="slr-faq-mark" aria-hidden="true"><Plus size={20} /></span>
                </summary>
                <div className="slr-faq-answer">{a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          11. METHODOLOGY AND CITATION (white)
          The methodology states the pool, the exclusions, the counting
          rule, the tiers, the rounding, the BLS series and what the figures
          are not; the citation block sits beside it.
          ═══════════════════════════════════════════════════════════════ */}
      <section id="methodology" className="slr-band slr-on-white">
        <div className="slr-inner sgx-method-grid">
          <div className="sgx-method-head">
            <span className="slr-mat sgx-method-mat"><BerryIcon name="checklist" size={48} /></span>
            <h2 className="slr-h2">Methodology</h2>
          </div>
          <div className="sgx-method-body">
            <ul className="slr-method">
              <li><strong>BLS figures.</strong> {keepCodesWhole(BLS_STATE_SOURCE_LABEL)}: the national median and percentiles and the state estimates (<a href={BLS_STATE_SOURCE_URL} rel="noopener noreferrer" className="slr-link">BLS state file</a>, <a href={NATIONAL_SALARY.sourceUrl} target="_blank" rel="noopener noreferrer" className="slr-link">national data</a>). They are survey estimates of wages paid in jobs people hold, published once a year.</li>
              <li><strong>Advertised pay.</strong> Live {brand.niche.short} postings on {brand.name} that state an annual pay range: published, not expired and passing the dead-link check. Left out: pay the employer did not state, hourly, daily or weekly rates, parsing confidence below 0.8, a single figure with no range, a midpoint outside {usd(SALARY_SANITY_MIN)} to {usd(SALARY_SANITY_MAX)}, a range wider than {MAX_RANGE_RATIO} to 1, and roles that are not {brand.niche.short} roles, including CRNA, CNM and CNS postings.</li>
              <li><strong>Counting.</strong> {ONE_EMPLOYER_NOTE} {TIER_RULE_NOTE}</li>
              <li><strong>Rounding.</strong> Advertised figures round to the nearest $500 and are recomputed daily{asOfLabel ? `, last on ${asOfLabel}` : ''}.</li>
              <li><strong>What the figures are not.</strong> Advertised pay is what employers post, not what anyone is paid, and this board&apos;s postings are not a census or a survey. The full breakdown, with a CSV, is in the <Link href={NP_PAY_REPORT_PATH} className="slr-link">NP Pay Report</Link>.</li>
            </ul>
            <p className="sgx-sources">
              {/* Each source links its STAT_SOURCES sourceUrl, so the main
                  content cites the primary source behind every figure. */}
              <strong>Other sources:</strong>{' '}
              <a href={NP_GROWTH.sourceUrl} target="_blank" rel="noopener noreferrer">BLS Employment Projections</a>,{' '}
              <a href={SHORTAGE_POP.sourceUrl} target="_blank" rel="noopener noreferrer">HRSA</a> and{' '}
              <a href={FPA_STATES.sourceUrl} target="_blank" rel="noopener noreferrer">AANP</a>. Page last reviewed {REVIEWED_LABEL}.
            </p>
            <p className="sgx-related">
              Related guides:{' '}
              <Link href="/resources/what-is-a-nurse-practitioner" className="slr-link">What is a nurse practitioner</Link>,{' '}
              <Link href="/resources/np-vs-pa" className="slr-link">NP vs PA</Link> and{' '}
              <Link href="/resources/1099-vs-w2" className="slr-link">1099 vs W-2</Link>. New to the field? Read{' '}
              <Link href="/blog/how-to-become-a-nurse-practitioner" className="slr-link">how to become a nurse practitioner</Link>.
            </p>
          </div>

          {/* Citation, beside the methodology it rests on */}
          <div className="sgx-cite">
            <h3 className="sgx-cite-title">Cite This Page</h3>
            <CopyCitation citation={`${brand.name}. "${GUIDE_NAME}." ${brand.name}, last reviewed ${REVIEWED_LABEL}, ${brand.domain}/salary-guide.`} />
            <p className="sgx-cite-press">For media inquiries or custom data requests, contact {brand.email.press}</p>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          12. THE CLOSE (apricot): the jobs, and a picture in a cream arch
          ═══════════════════════════════════════════════════════════════ */}
      <section className="slr-band slr-on-apricot">
        <div className="slr-inner sgx-cta-grid">
          <div className="sgx-cta-words">
            <h2 className="slr-h2">
              Find Your Next High-Paying{' '}
              <em>{brand.niche.short} Job</em>
            </h2>
            <div className="sgx-cta-actions">
              <Link href="/jobs" className="slr-btn">
                Browse All Jobs <span className="slr-btn-arrow"><ArrowRight size={17} aria-hidden="true" /></span>
              </Link>
              {[
                { label: 'Remote', href: '/jobs/remote' },
                { label: 'Telehealth', href: '/jobs/telehealth' },
                { label: 'Travel', href: '/jobs/travel' },
              ].map(l => (
                <Link key={l.label} href={l.href} className="slr-quiet">
                  {l.label}
                </Link>
              ))}
            </div>
          </div>
          <div className="sgx-cta-arch" data-phone-hide="">
            <Image src="/images/berry/scenes/1099.webp" alt="" fill loading="lazy" sizes="(max-width: 760px) 1px, 340px" />
          </div>
        </div>
      </section>
    </>
  );
}
