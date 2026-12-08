import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import GuidePromo from '@/components/guides/GuidePromo';
import BerryIcon from '@/components/berry/BerryIcon';
import { FaqMark, HeroWall, RelatedBand, RelatedRow, Tick, type WallArt } from '@/app/resources/read-kit';
import { READ_CSS } from '@/app/resources/read-kit-css';
import { getStatesByAuthority } from '@/lib/state-practice-authority';
import { STAT_SOURCES } from '@/lib/stats-sources';
// P6 #10: this guide carried Article JSON-LD + a review stamp but no
// E-E-A-T byline. Visible byline and schema both derive from
// brand.editorial.reviewer (config/brand.ts) so they can never disagree —
// same wiring as app/blog/[slug]/page.tsx.
import EditorialByline, { editorialSchemaFields } from '@/components/EditorialByline';
import { loadEmptyLandingSlugs } from '@/lib/pseo/landing-verdicts';
import { mayLinkLanding } from '@/lib/pseo/live-landing-links';

// The private practice jobs card follows that landing's live job count, so
// the page re-renders hourly, as the count read is cached (register 2.25).
export const revalidate = 3600;

const PRIVATE_PRACTICE_JOBS = '/jobs/private-practice';

/**
 * Berry Editorial (2026-12-08): the page reads as a long read in bands
 * (app/resources/read-kit-css.ts). The hero arch holds the private practice
 * scene, the page's LCP picture, so it says what it shows.
 */
const HERO_ART: WallArt = {
  kind: 'scene',
  src: '/images/berry/scenes/private-practice.webp',
  alt: 'Watercolour of a clinician writing notes at a wooden desk in a quiet office, an armchair and a potted plant beside her',
  round: 'startup-checklist',
};

// Editorial review constants — bump LAST_REVIEWED on each pass so Article
// dateModified reflects real freshness, not the original publish date.
const PUBLISHED_AT = '2026-03-19';
const LAST_REVIEWED = '2026-09-25';

/* ─────────────────────────────────────────────────────────────────────────
 * P2 #22 — FACTUAL FIXES ON THIS PAGE
 * ─────────────────────────────────────────────────────────────────────────
 * 1. Step 1 overstated the number of Full Practice Authority states by
 *    seven. The repo's own AANP-sourced dataset says 27 + DC, and a
 *    regression test already bans that same wrong count on /salary-guide
 *    for exactly this reason. It is now DERIVED from
 *    lib/state-practice-authority.ts and cannot drift again.
 * 2. The income-projection table published four gross/net bands with no
 *    stated basis — they were not computed from anything and not sourced
 *    to anything. They are now COMPUTED from the visit-volume and
 *    per-visit assumptions declared in PRACTICE_MODEL below, and those
 *    assumptions are rendered above the table. It is a transparent model,
 *    labelled as a model, rather than a claim about what practices earn.
 */

/**
 * JSON-LD serializer matching the repo convention (see app/companies/page.tsx
 * and app/for-employers/resources/how-to-hire/page.tsx): angle brackets are
 * escaped so no serialized value can terminate the surrounding script element.
 */
const ldJson = (obj: unknown): string =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

/**
 * Full Practice Authority state count, derived so it can never disagree
 * with /resources/fpa-guide or STAT_SOURCES.fullPracticeStates. D.C. is a
 * jurisdiction in the dataset, not a state, so it is excluded from the
 * count and named separately in copy.
 */
const FULL_PRACTICE_STATE_COUNT = getStatesByAuthority('full').filter(
  (jurisdiction) => jurisdiction !== 'District of Columbia',
).length;


/**
 * Revenue model inputs. Every figure in the income table is computed from
 * these, and the assumptions are shown to the reader above the table —
 * they are illustrative planning inputs, not survey data.
 */
const PRACTICE_MODEL = {
  /** 52 weeks less roughly six for holidays, vacation, and admin days. */
  workingWeeksPerYear: 46,
  /** Blended amount COLLECTED per visit on an insurance-based panel. */
  insuranceCollectedPerVisit: 175,
  /** Blended amount collected per visit on a cash-pay panel. */
  cashCollectedPerVisit: 250,
} as const;

interface PracticeScenario {
  label: string;
  visitsPerWeek: { min: number; max: number };
  collectedPerVisit: number;
  /** Overhead as a share of collections. */
  overhead: { min: number; max: number };
}

const PRACTICE_SCENARIOS: readonly PracticeScenario[] = [
  {
    label: 'Part-time telehealth',
    visitsPerWeek: { min: 12, max: 15 },
    collectedPerVisit: PRACTICE_MODEL.insuranceCollectedPerVisit,
    overhead: { min: 0.15, max: 0.20 },
  },
  {
    label: 'Full-time telehealth',
    visitsPerWeek: { min: 22, max: 28 },
    collectedPerVisit: PRACTICE_MODEL.insuranceCollectedPerVisit,
    overhead: { min: 0.15, max: 0.25 },
  },
  {
    label: 'Full-time office',
    visitsPerWeek: { min: 22, max: 28 },
    collectedPerVisit: PRACTICE_MODEL.insuranceCollectedPerVisit,
    overhead: { min: 0.30, max: 0.40 },
  },
  {
    label: 'Cash-pay panel',
    visitsPerWeek: { min: 18, max: 25 },
    collectedPerVisit: PRACTICE_MODEL.cashCollectedPerVisit,
    overhead: { min: 0.15, max: 0.25 },
  },
];

const grossFor = (visitsPerWeek: number, collectedPerVisit: number): number =>
  visitsPerWeek * PRACTICE_MODEL.workingWeeksPerYear * collectedPerVisit;

/** "$177K" from 177,100 — the table reads in thousands, not to the dollar. */
const asK = (n: number): string => `$${Math.round(n / 1000)}K`;

interface ScenarioRow {
  label: string;
  visits: string;
  gross: string;
  overhead: string;
  net: string;
}

function projectScenario(s: PracticeScenario): ScenarioRow {
  const grossLow = grossFor(s.visitsPerWeek.min, s.collectedPerVisit);
  const grossHigh = grossFor(s.visitsPerWeek.max, s.collectedPerVisit);
  // Worst case pairs the lowest volume with the highest overhead, and
  // vice versa — so the net band brackets the realistic outcomes rather
  // than quietly mixing best-case inputs.
  const netLow = grossLow * (1 - s.overhead.max);
  const netHigh = grossHigh * (1 - s.overhead.min);
  return {
    label: s.label,
    visits: `${s.visitsPerWeek.min} to ${s.visitsPerWeek.max}`,
    gross: `${asK(grossLow)} to ${asK(grossHigh)}`,
    overhead: `${Math.round(s.overhead.min * 100)}% to ${Math.round(s.overhead.max * 100)}%`,
    net: `${asK(netLow)} to ${asK(netHigh)}`,
  };
}

const SCENARIO_ROWS: readonly ScenarioRow[] = PRACTICE_SCENARIOS.map(projectScenario);

/** Full-time telehealth gross band — the headline the hero renders. */
const HEADLINE_GROSS = SCENARIO_ROWS[1].gross;

/**
 * A hero figure that breaks only where it may. A range (the gross band,
 * "6 to 12 mo") may break before "to" and nowhere else, so each half stays
 * whole; a figure with no "to" ("27 + DC") never breaks. The hero showed
 * the gross band on three lines with "to" alone in the middle, "6 to 12" /
 * "mo" and "27 +" / "DC".
 */
function figureText(text: string): string {
  const whole = (part: string) => part.replace(/ /g, '\u00A0');
  const at = text.indexOf(' to ');
  return at === -1 ? whole(text) : `${whole(text.slice(0, at))} ${whole(text.slice(at + 1))}`;
}

/**
 * This page's own rules, beside READ_CSS (which also lets the page's last
 * band meet the footer).
 *
 * The hero figures are long and whole (figureText), so a third of the shared
 * 620px row could not hold them. From 761px the row is wider and the ramp's
 * column a little wider than the others; from 1024px, where the words share
 * the hero with the wall, the figures are a little smaller. On a phone the
 * pay range takes the first row and the other two share the second.
 */
const PP_CSS = `
@media (min-width: 761px) {
    .pp-figs { max-width: 680px; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, 0.95fr); }
}
@media (min-width: 1024px) {
    .pp-figs { max-width: 760px; }
    .pp-figs .rl-fig-v { font-size: clamp(34px, 3.2vw, 46px); }
}
@media (max-width: 760px) {
    .pp-figs { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 18px; }
    .pp-figs li:first-child { grid-column: 1 / -1; }
    .pp-figs li:nth-child(2) { padding-left: 0; border-left: 0; }
}
`;
// P0 OG sweep: edge-generated card via /api/og — the previous Supabase
// page-screenshot 400'd on every share (pattern: app/for-employers/page.tsx).
// Absolute URL because it also feeds Article JSON-LD `image`.
const HERO_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`How to Start an ${brand.niche.short} Private Practice`)}&type=page`;

export const metadata: Metadata = {
  title: `How to Start an ${brand.niche.short} Private Practice: Step-by-Step Guide 2026`,
  description: `Complete guide to starting your own ${brand.niche.short} private practice: PLLC formation, insurance credentialing (CAQH, NPI), EHR setup, malpractice coverage, billing, overhead, and a transparent revenue model you can re-run with your own numbers.`,
  keywords: [`${brand.niche.short} private practice`, `how to start an ${brand.niche.short} private practice`, `${brand.niche.short} private practice income`, `${brand.niche.descriptor} own practice`, `${brand.niche.short} business startup`, `independent ${brand.niche.descriptor} practice`],
  openGraph: {
    title: `How to Start an ${brand.niche.short} Private Practice: 2026 Guide`,
    description: `Step-by-step guide to launching your own ${brand.niche.descriptor} private practice.`,
    type: 'article',
    images: [{ url: HERO_IMAGE, width: 1200, height: 630, alt: `How to Start an ${brand.niche.short} Private Practice: 2026 Guide` }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `How to Start an ${brand.niche.short} Private Practice: 2026 Guide`,
    images: [HERO_IMAGE],
  },
  alternates: { canonical: `${brand.baseUrl}/resources/private-practice-guide` },
};

export default async function PrivatePracticeGuidePage() {
  // The landing answers 404 while it has no jobs (TECH-06), so its card is
  // left out then (lib/pseo/live-landing-links.ts).
  const showPracticeJobs = mayLinkLanding(PRIVATE_PRACTICE_JOBS, await loadEmptyLandingSlugs('private-practice-guide'));
  const steps = [
    {
      number: 1,
      title: 'Verify Your State Requirements',
      icon: 'practice-authority' as const,
      // Tier-level copy only (same rule as the TIER COPY RULE block in
      // app/resources/fpa-guide/page.tsx): what AANP's classification means
      // and that states inside a tier differ, never a per-state rule read
      // off the tier. It previously told readers in every Reduced and
      // Restricted state they "must have a collaborating or supervising
      // physician in place first", which the verified rows for AR, IL, KY,
      // NJ, WI, WV, CA, FL, OK and VA contradict. This string also feeds
      // the HowTo JSON-LD, so schema and page cannot diverge.
      content: `Check your state's practice authority rules before anything else, because they decide whether, and when, you can run a practice without a collaborative or supervisory agreement. AANP classifies ${FULL_PRACTICE_STATE_COUNT} states plus Washington D.C. as Full Practice Authority jurisdictions (${STAT_SOURCES.fullPracticeStates.source}), but the tier alone does not answer the question. Several Full Practice states first require a transition period of collaborative or supervised practice. Most Reduced and Restricted states require a collaborative agreement, supervision or delegation involving a physician or another health provider, and several of them offer a route out of it after a set amount of experience. Read your state's entry in the scope of practice explorer for its specific requirement.`,
      link: { href: '/scope-of-practice', text: 'View the Scope of Practice Explorer →' },
    },
    {
      number: 2,
      title: 'Form Your Business Entity',
      icon: 'building' as const,
      content: `Most ${brand.niche.short}s choose a Professional Limited Liability Company (PLLC) for liability protection and tax flexibility. Key steps: choose a business name, file with your Secretary of State, get an EIN from the IRS (free), and open a business bank account before any patient revenue lands.`,
      details: [
        'LLC/PLLC: the usual choice for solo practitioners. Formation fees are set per state, so check your Secretary of State fee schedule rather than budgeting a national average',
        'S-Corp election: worth modelling with a CPA once net profit is high enough that the payroll-tax saving clearly exceeds the added payroll and compliance cost. That threshold is specific to your numbers, not a fixed income figure',
        'Professional liability: a PLLC shields personal assets from business debts, but it does not shield you from your own clinical liability, so you still need malpractice coverage',
        'Consult a healthcare attorney for state-specific requirements. Several states restrict who may own a professional entity',
      ],
    },
    {
      number: 3,
      title: 'Get Insurance Credentialing',
      icon: 'credentialing-timeline' as const,
      content: 'Insurance credentialing allows you to bill insurance companies directly. This process takes 90 to 180 days, so start early.',
      details: [
        'Create your CAQH ProView profile (universal credentialing application)',
        'Apply for an individual NPI number (Type 1) and organizational NPI (Type 2)',
        'Credential with major payers: Aetna, BCBS, Cigna, UnitedHealthcare, Medicare',
        'Consider Medicaid credentialing for your state',
        'Typical timeline: 90 to 180 days from application to approval',
      ],
    },
    {
      number: 4,
      title: 'Set Up Your EHR & Billing',
      icon: 'em-coding' as const,
      content: `Choose an EHR (Electronic Health Records) system with integrated billing. Popular options for ${brand.niche.short} private practices include:`,
      details: [
        'SimplePractice: popular for solo and telehealth practices',
        'DrChrono: full-featured and better suited to larger practices',
        'Tebra (formerly Kareo): built for independent medical practices',
        'Outsourced billing is usually priced either as a monthly retainer or as a percentage of collections. Get both quoted and compare them against your modelled volume',
        'Vendor pricing changes often. Get a current quote directly, and confirm the plan tier includes the billing and telehealth modules you need',
      ],
    },
    {
      number: 5,
      title: 'Secure Malpractice Insurance',
      icon: 'tail-coverage' as const,
      content: `Individual malpractice (professional liability) insurance is essential. Most private practice ${brand.niche.short}s need:`,
      details: [
        'Prefer an occurrence-based policy over claims-made: it covers incidents that happened during the policy period even after you cancel, so you do not need to buy tail coverage later',
        'A commonly requested limit structure is $1M per occurrence / $3M aggregate. Confirm what your payers and any collaborating physician require',
        'Get quotes from several carriers (NSO, HPSO, CM&F, and Berxi all write individual APRN policies). Premiums vary by state, specialty, and limits, so a quote is the only reliable number',
        'Add cyber liability if you deliver telehealth or store records electronically',
        'Add general liability separately if you lease office space, since it covers premises claims that malpractice does not',
      ],
    },
    {
      number: 6,
      title: 'Launch & Build Your Caseload',
      icon: 'rocket' as const,
      content: `Plan on several months to fill a schedule. The revenue model below assumes ${PRACTICE_SCENARIOS[1].visitsPerWeek.min} to ${PRACTICE_SCENARIOS[1].visitsPerWeek.max} visits a week at full-time capacity. That is the number every projection depends on, so track it weekly from day one.`,
      details: [
        'Create a professional website with online scheduling',
        'Register on provider directories like Zocdoc and Healthgrades',
        'Network with local physicians, specialists, and community organizations for referrals',
        'Consider contract work initially to maintain income while building',
        'Set your fee schedule from your contracted payer rates and local cash-pay market, then track what you actually collect per visit, because collections, not charges, are what the revenue model runs on',
      ],
    },
  ];

  const ppFaqs = [
    {
      question: `How much does it cost to start an ${brand.niche.short} private practice?`,
      answer: `Build the number from your own quotes rather than a headline range. The line items are consistent: state filing fees for a PLLC, an EHR subscription, individual malpractice coverage, credentialing and application fees, a website and scheduling, and initial marketing. A telehealth-first practice skips the largest cost, a lease and its fit-out, which is why most ${brand.niche.short}s start virtually and add space later if demand justifies it. Filing fees vary by state and vendor pricing changes, so get current quotes for each line.`
    },
    {
      question: `How much can an ${brand.niche.short} private practice owner earn?`,
      answer: `It is a volume-times-collections calculation, so model it rather than trusting a headline number. The table on this page works it through: at ${PRACTICE_SCENARIOS[1].visitsPerWeek.min} to ${PRACTICE_SCENARIOS[1].visitsPerWeek.max} visits a week over ${PRACTICE_MODEL.workingWeeksPerYear} working weeks, collecting about $${PRACTICE_MODEL.insuranceCollectedPerVisit} per visit on an insurance panel, a full-time telehealth practice models ${HEADLINE_GROSS} of gross collections, and ${SCENARIO_ROWS[1].net} net after ${SCENARIO_ROWS[1].overhead} overhead. An office-based practice models the same gross with materially higher overhead, and a cash-pay panel models higher collections per visit at lower volume. Change any input (your real reimbursement rate, your no-show rate, your weeks worked) and the answer changes with it. The national median annual wage for employed ${brand.niche.descriptor}s, for comparison, is ${STAT_SOURCES.npMedianWageBls.formatted} (${STAT_SOURCES.npMedianWageBls.source}).`
    },
    {
      question: "How long does it take to build a full private practice caseload?",
      answer: `Most ${brand.niche.short}s reach a full caseload within 6 to 12 months. Factors that speed this up include accepting insurance (rather than cash-only), being in an underserved area, directory listings (Zocdoc, Healthgrades), networking with local providers, and having a specialty niche. Many ${brand.niche.short}s maintain part-time employment while building their practice.`
    },
    {
      question: "Should I accept insurance or go cash-pay only?",
      answer: `Insurance panels fill faster and reach more patients, at a lower collected amount per visit and with real billing and credentialing overhead. Cash-pay collects more per visit with far less paperwork, but fills slowly and is sensitive to your local market. Many practices run a mix. The model on this page uses $${PRACTICE_MODEL.insuranceCollectedPerVisit} collected per insurance visit and $${PRACTICE_MODEL.cashCollectedPerVisit} per cash-pay visit as planning inputs. Replace both with the contracted rates you are actually offered before you commit to a model, since payer contracts vary widely by state and specialty.`
    },
    {
      question: `Can new grad ${brand.niche.short}s open a private practice?`,
      answer: `It depends on the state, and newly licensed ${brand.niche.short}s face the tightest rules. Most Reduced and Restricted Practice states require a collaborative agreement or supervision, and several Full Practice Authority states require a transition period of collaborative or supervised practice before an ${brand.niche.short} practices independently, so check your state's entry in the scope of practice explorer first. Even where it is allowed, clinical experience in structured settings (community health centers, group practices) before opening a private practice builds clinical confidence, medication management skills, and a professional network for referrals.`
    },
  ];

  return (
    <div className="rl-page">
      <style>{READ_CSS}</style>
      <style>{PP_CSS}</style>
      <BreadcrumbSchema items={[
        { name: "Home", url: brand.baseUrl },
        { name: "Resources", url: `${brand.baseUrl}/resources` },
        { name: "Private Practice Guide", url: `${brand.baseUrl}/resources/private-practice-guide` }
      ]} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: ppFaqs.map((faq) => ({
              '@type': 'Question',
              name: faq.question,
              acceptedAnswer: { '@type': 'Answer', text: faq.answer },
            })),
          }),
        }}
      />
      {/* Article schema (audit 14 M-3): page is long-form editorial content
          with a named publisher and a hero image — qualifies for Article
          rich results alongside the existing HowTo + FAQPage. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson({
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `How to Start an ${brand.niche.short} Private Practice: 2026 Step-by-Step Guide`,
            description: `Complete guide to starting your own ${brand.niche.short} private practice: LLC formation, insurance credentialing, EHR setup, malpractice, billing, and income projections.`,
            datePublished: PUBLISHED_AT,
            dateModified: LAST_REVIEWED,
            image: HERO_IMAGE,
            author: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name },
            publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
            mainEntityOfPage: { '@type': 'WebPage', '@id': `${brand.baseUrl}/resources/private-practice-guide` },
            // {} while brand.editorial.reviewer is null; the real reviewer's
            // Person record when configured. Never a fabricated name.
            ...editorialSchemaFields(),
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson({
            '@context': 'https://schema.org',
            '@type': 'HowTo',
            name: `How to Start an ${brand.niche.short} Private Practice`,
            description: `Step-by-step guide to launching your own ${brand.niche.descriptor} private practice.`,
            step: steps.map((s) => ({
              '@type': 'HowToStep',
              name: s.title,
              text: s.content,
              position: s.number,
            })),
          }),
        }}
      />

      {/* Hero: the words and three figures on cream, the private practice
          scene in the arch beside them. */}
      <section className="rl-hero">
        <div className="rl-hero-in">
          <div className="rl-hero-words">
            <h1 className="rl-h1">
              How to Start an {brand.niche.short} Private Practice
            </h1>
            <p className="rl-answer">
              From LLC formation to a full caseload: everything you need to launch your {brand.niche.short} practice
            </p>
            {/* Headline figure is the MODELLED full-time telehealth gross
                band, computed from PRACTICE_MODEL — not an earnings claim. */}
            <ul className="rl-figs pp-figs">
              <li>
                <span className="rl-fig-v">{figureText(HEADLINE_GROSS)}</span>
                <span className="rl-fig-l">Modelled full-time gross</span>
              </li>
              <li className="is-plum">
                <span className="rl-fig-v">{figureText('6 to 12 mo')}</span>
                <span className="rl-fig-l">Typical ramp to a full caseload</span>
              </li>
              <li className="is-leaf">
                <span className="rl-fig-v">{figureText(`${FULL_PRACTICE_STATE_COUNT} + DC`)}</span>
                <span className="rl-fig-l">Full Practice Authority states</span>
              </li>
            </ul>
            <p className="rl-updated">
              {/* Audit P0 #23: render the real review date (same constant the
                  Article schema emits) — never render time, which fabricated
                  freshness and contradicted dateModified. */}
              Last Updated: {new Date(`${LAST_REVIEWED}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
            </p>
            {/* P6 #10: visible review-status byline — renders the honest
                editorial-team state while brand.editorial.reviewer is null,
                the named credentialed reviewer once contracted. */}
            <div className="rl-byline">
              <EditorialByline variant="hero" />
            </div>
          </div>
          <HeroWall art={HERO_ART} tone="leaf" />
        </div>
      </section>

      {/* Step-by-Step Guide: a route of six stones, a dotted path from each
          to the next, and the step beside it with its own drawing. */}
      <div className="rl-band rl-g-white">
        <div className="rl-in">
          <ol className="rl-route">
            {steps.map((step) => (
              <li key={step.number} id={`step-${step.number}`} className="rl-stop">
                <span className="rl-stone">{step.number}</span>
                <div className="rl-stop-body">
                  <div className="rl-stop-head">
                    <h2 className="rl-stop-h">
                      {step.title}
                    </h2>
                    <span className="rl-stop-ico"><BerryIcon name={step.icon} size={64} /></span>
                  </div>
                  <p className="rl-p">
                    {step.content}
                  </p>
                  {step.details && (
                    <ul className="rl-checks">
                      {step.details.map((detail, idx) => (
                        <li key={idx}>
                          <Tick />
                          <span>{detail}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {step.link && (
                    <Link href={step.link.href} className="rl-pill">
                      {step.link.text}
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Income Projections */}
      <section id="revenue-model" aria-labelledby="revenue-model-heading" className="rl-band rl-sec rl-g-blush">
        <div className="rl-in rl-sec-in">
          <div className="rl-rail" aria-hidden="true">
            <span className="rl-ico"><BerryIcon name="practice-revenue" size={96} /></span>
          </div>
          <div className="rl-main">
            <h2 id="revenue-model-heading" className="rl-h2">Revenue <em>Model</em></h2>
            <div className="rl-read">
              {/* Assumptions render ABOVE the table because every number in
                  it is computed from them (P2 #22). */}
              <div className="rl-note">
                <h3 className="rl-note-h">What this model assumes</h3>
                <ul className="rl-ruled">
                  <li><strong>Gross collections = visits per week × {PRACTICE_MODEL.workingWeeksPerYear} working weeks × amount collected per visit.</strong> {PRACTICE_MODEL.workingWeeksPerYear} weeks leaves roughly six for holidays, vacation, and admin days.</li>
                  <li>Collections of <strong>${PRACTICE_MODEL.insuranceCollectedPerVisit} per visit</strong> on an insurance panel and <strong>${PRACTICE_MODEL.cashCollectedPerVisit} per visit</strong> cash-pay are planning inputs, not contracted rates. Replace them with your own payer contracts.</li>
                  <li>Net is collections less overhead. Each net band pairs the <em>lowest</em> volume with the <em>highest</em> overhead and vice versa, so it brackets outcomes rather than stacking best cases.</li>
                  <li>Net is <strong>before</strong> self-employment tax and income tax. A practice owner is a contractor for tax purposes. See the <Link href="/resources/1099-vs-w2" className="rl-a">1099 vs W2 guide</Link> for what comes off next.</li>
                  <li>This is a model you can re-run with your own inputs, not a survey of what practices earn.</li>
                </ul>
              </div>

              <div className="rl-table-box overflow-x-auto">
                <table className="phone-stack phone-stack-flush rl-table">
                  <caption className="sr-only">
                    Modelled gross collections and net income by practice scenario, computed from the stated visit-volume, per-visit collection, and overhead assumptions.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Scenario</th>
                      <th scope="col" className="is-num">Visits/week</th>
                      <th scope="col" className="is-num">Gross collections</th>
                      <th scope="col" className="is-num">Overhead</th>
                      <th scope="col" className="is-num is-key">Net before tax</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SCENARIO_ROWS.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">{row.label}</th>
                        <td data-label="Visits/week" className="is-num">{row.visits}</td>
                        <td data-label="Gross collections" className="is-num">{row.gross}</td>
                        <td data-label="Overhead" className="is-num">{row.overhead}</td>
                        <td data-label="Net before tax" className="is-num is-key">{row.net}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="rl-caption">
                For comparison, the national median annual wage for employed {brand.niche.descriptor}s is {STAT_SOURCES.npMedianWageBls.formatted} ({STAT_SOURCES.npMedianWageBls.source}), with malpractice, health coverage, and payroll taxes largely handled by an employer. Our <Link href="/salary-guide" className="rl-a">salary guide</Link> shows state-level medians of advertised pay from live postings.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section: native details, so every answer stays in the page's
          HTML and the visible questions match the FAQPage JSON-LD. The first
          is open on a wide screen; data-phone-fold closes it on a phone. */}
      <section id="faq" aria-labelledby="faq-heading" className="rl-band rl-g-cream">
        <div className="rl-in rl-faq-in">
          <div className="rl-faq-side">
            <h2 id="faq-heading" className="rl-h2">Private Practice <em>FAQs</em></h2>
            <div className="rl-bubble" aria-hidden="true">
              <BerryIcon name="question" size={120} />
            </div>
          </div>
          <div className="rl-faq-list">
            {ppFaqs.map((faq, idx) => (
              <details key={idx} className="rl-q" open={idx === 0} data-phone-fold="">
                <summary>
                  <h3 data-faq-question="" className="rl-q-t">{faq.question}</h3>
                  <FaqMark />
                </summary>
                <p data-faq-answer="" className="rl-q-a">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Related Resources — P2 #22: full cross-linking across the
          /resources guide cluster plus the salary guide, as ruled rows on
          leaf tint, with the guides store card under the heading. */}
      <RelatedBand
        heading={<>Keep <em>reading</em></>}
        aside={
          <GuidePromo
            slug="launch-your-practice"
            heading="Ready to open your own practice?"
            pitch="A 120-day launch timeline with the forms, costs, billing codes and templates for each step, from choosing your entity to your first claim."
            variant="sticker"
          />
        }
      >
        {/* CQ-13: /scope-of-practice is the state by state reference;
            /resources/fpa-guide explains the concept. */}
        <RelatedRow href="/scope-of-practice" title="Scope of practice by state" description="Your state's practice rule and any transition period. Check this before anything else." />
        <RelatedRow href="/resources/fpa-guide" title="Full Practice Authority guide" description="What full practice authority means, and how the three AANP classifications differ." />
        <RelatedRow href="/resources/1099-vs-w2" title="1099 vs W2 guide" description="Self-employment tax, deductions, and retirement capacity: what comes off your net." />
        <RelatedRow href="/salary-guide" title={`${brand.niche.short} salary guide`} description="What employed roles pay in your state: the opportunity cost of going independent." />
        {showPracticeJobs && (
          <RelatedRow href={PRIVATE_PRACTICE_JOBS} title="Private practice jobs" description={`Browse private practice ${brand.niche.short} positions.`} />
        )}
      </RelatedBand>
    </div>
  );
}
