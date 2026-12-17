/**
 * Specialty finder (P3 #2): indexable tool route.
 *
 * The questions, the affinity sets, and the scoring live in
 * components/tools/specialty-quiz-model.ts. This route is metadata, schema,
 * visible assumptions, and cross-links only. The answer-first copy (the
 * opening under the H1, the lead questions, the coverage table and the
 * updated date) lives in ./specialty-finder-copy.ts, built from the same
 * model, and keeps every rule below.
 *
 * TRUTH RULES
 *  - The output is framed everywhere as "specialties that match the
 *    preferences you entered". It is never an aptitude assessment, a
 *    recommendation, or career advice, and the page says so above the widget,
 *    inside the widget, and in the assumptions panel.
 *  - Specialties come from the canonical taxonomy, so every result link
 *    resolves; the salary-page link is gated on the slugs that actually have a
 *    specialty salary page.
 *  - The only pay figures on the page are the premium bands already published
 *    in the salary guide, rendered as percentages over the cited median with
 *    their basis stated. No new dollar band is introduced here.
 *  - No certification requirements are published. Naming the wrong certifying
 *    body for a specialty on a YMYL surface is worse than omitting it; the
 *    specialty salary pages carry the sourced ones. The certification
 *    question is answered by the APRN Consensus Model's alignment (cited to
 *    NCSBN) and routed to the pages that name the bodies.
 *  - FAQPage JSON-LD derives from the one FAQS array: its lead questions
 *    render open as H2s, the rest in the accordion, so schema and page never
 *    diverge.
 */
import { brand } from '@/config/brand';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass, HelpCircle } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import GuidePromo from '@/components/guides/GuidePromo';
import { toolApplicationCategory } from '@/app/tools/tools-registry';
import AssumptionsPanel from '@/components/tools/AssumptionsPanel';
import SpecialtyFinderQuiz from '@/components/tools/SpecialtyFinderQuiz';
import {
  QUIZ_QUESTIONS,
  QUIZ_QUESTION_COUNT,
  SPECIALTY_PROFILES,
  TOP_MATCH_COUNT,
} from '@/components/tools/specialty-quiz-model';
import { TOOL_ACCENT, TOOL_PAGE_CSS, TOOL_HERO_BG, TOOL_PANEL_BG, clayCard } from '@/components/tools/tool-theme';
import { STAT_SOURCES } from '@/lib/stats-sources';
// The NP tracks by population focus, the list the definition guide prints,
// from the same Consensus Model source this page cites (CONSENSUS_MODEL_URL).
import { POPULATION_FOCUS_TRACKS } from '@/app/resources/what-is-a-nurse-practitioner/content';
import {
  CERTIFICATION_QUESTION,
  CONSENSUS_MODEL_URL,
  LEAD_QUESTIONS,
  QUIZ_WORKS_QUESTION,
  SPECIALTY_FINDER_COPY_UPDATED,
  formatCopyDate,
  quizOpening,
  specialtyCoverageRows,
} from './specialty-finder-copy';

const PAGE_PATH = '/tools/specialty-finder';
const PAGE_URL = `${brand.baseUrl}${PAGE_PATH}`;
// Search demand is phrased as a quiz ("np specialty quiz", "which np specialty
// is right for me quiz"; research/seo-tools.md, 2026-10-06), so the title and
// H1 say quiz. The "preference sort, not an aptitude test" line stays.
const PAGE_TITLE = `Which ${brand.niche.short} Specialty Is Right for Me? ${QUIZ_QUESTION_COUNT}-Question Quiz`;
const PAGE_DESCRIPTION = `Free ${QUIZ_QUESTION_COUNT}-question ${brand.niche.short} specialty quiz on patient population, acuity, setting, autonomy, procedures, and schedule. See which of ${SPECIALTY_PROFILES.length} ${brand.niche.short} and advanced practice specialties match what you want. A preference sort, not an aptitude test.`;
const OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${brand.niche.short} Specialty Quiz`)}&type=page`;

const DIMENSION_LIST = QUIZ_QUESTIONS.map((question) => question.dimension.toLowerCase()).join(', ');

export const metadata: Metadata = {
  // P7 runtime fix D7: root layout template appends `| ${brand.name}`.
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  keywords: [
    `${brand.niche.short.toLowerCase()} specialty finder`,
    `which ${brand.niche.short.toLowerCase()} specialty is right for me`,
    `${brand.niche.descriptor} specialties compared`,
    `${brand.niche.short.toLowerCase()} specialty quiz`,
    `choosing an ${brand.niche.short.toLowerCase()} specialty`,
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

const ASSUMPTIONS: readonly string[] = [
  `Scoring is a count, not a formula: one point per answered question whose option appears in that specialty's profile, divided by the questions you answered. Nothing is weighted. Each result card lists the dimensions it matched and the ones it did not.`,
  `The specialty profiles are editorial descriptions of how each specialty is usually practiced across ${DIMENSION_LIST}. They are not survey data, and individual roles vary widely. A hospital-based role in a normally clinic-based specialty is still a real job.`,
  `The ${SPECIALTY_PROFILES.length} specialties are the same categories the job listings are tagged with, so every result links to real openings.`,
  `Where a premium band is shown it is the band already published in our salary guide, expressed as a percentage over the all-${brand.niche.short} median of ${STAT_SOURCES.npMedianWageBls.formatted} (${STAT_SOURCES.npMedianWageBls.source}) and applied to that median as an estimate.`,
  `Ties are broken by a fixed order (broadest specialties first), so the same answers always produce the same ranking.`,
  `Answers stay in your browser. Nothing is submitted, stored, or emailed.`,
];

const EXCLUSIONS: readonly string[] = [
  'Aptitude. The tool does not know what you are good at.',
  'Your certification and your program. Population-focused certification is what actually gates most of these specialties, and the tool does not know which one you hold or could pursue.',
  'What your state allows. Practice authority, collaborative-agreement requirements, and transition-to-practice periods are state law. The licensure checker covers them separately.',
  'Certification requirements and certifying bodies. They differ by specialty. The specialty salary pages list the sourced ones.',
  'Local demand and pay. Both are geographic, and the salary guide and category pages answer them from live postings instead of from a quiz.',
];

/** Answered in the accordion below the assumptions panel. */
const MORE_FAQS = [
  {
    q: 'Is this an aptitude or career-aptitude test?',
    a: `No. It compares the preferences you entered against how each specialty is usually practiced and reports how many of them line up. It has no information about your clinical strengths, your training, your certification, or your circumstances, so it cannot tell you what you would be good at, only which specialties look like what you said you wanted.`,
  },
  {
    q: 'Where do the specialty descriptions come from?',
    a: `They are editorial descriptions written for this tool, listing the population, acuity, setting, autonomy, procedural content, continuity, schedule, and payment mix each specialty normally involves. They are not survey data, so the tool shows you which answers matched instead of a confidence score. Individual jobs vary a great deal within any specialty.`,
  },
  {
    q: 'Do higher-paying specialties show up higher in the results?',
    a: `No. Pay plays no part in the ranking. The sort is purely how many of your answers a specialty matches. Where our salary guide publishes a premium band for a specialty we show it on the card, because it is useful context once a specialty is already on your list, but it never moves anything up or down.`,
  },
  {
    q: 'What should I do with the result?',
    a: `Treat the top ${TOP_MATCH_COUNT} as a shortlist to investigate, not an answer. Open the live roles for each one and read actual postings. The day-to-day work, the call expectations, and the pay basis show up there in a way no quiz can capture. Then check the specialty pay pages, and check what your state allows before you commit to a path that assumes independent practice.`,
  },
] as const;

/**
 * Every question the page answers, the lead ones first: the FAQPage schema
 * reads this one array, the lead questions render open as H2s and MORE_FAQS
 * in the accordion.
 */
const FAQS: readonly { q: string; a: string }[] = [...LEAD_QUESTIONS, ...MORE_FAQS];

const COVERAGE_ROWS = specialtyCoverageRows();

const CELL_STYLE = { padding: '10px 8px', color: '#475569', verticalAlign: 'top' } as const;

const jsonLd = (obj: object): string =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

export default function SpecialtyFinderPage() {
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

      <div style={{ background: TOOL_HERO_BG }}>
        <section style={{ maxWidth: '1080px', margin: '0 auto', padding: '32px 20px 56px' }}>
          <Breadcrumbs items={[
            { label: 'Home', href: '/' },
            { label: 'Tools', href: '/tools' },
            { label: 'Specialty Quiz' },
          ]} />
          <div style={{ maxWidth: '760px' }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: '10px' }}>
              Free Tool
            </p>
            <h1 className="font-lora" style={{ fontSize: 'clamp(2rem, 4.4vw, 2.9rem)', fontWeight: 800, lineHeight: 1.12, color: '#1A2E35', margin: '0 0 16px' }}>
              Which {brand.niche.short} specialty is right for me? Take the {QUIZ_QUESTION_COUNT}-question quiz
            </h1>
            {/* The answer under the H1: 40 to 60 words, its counts read from the
                quiz model (tests/regressions/seo-answer-first-editorial-round2.test.ts). */}
            <p style={{ fontSize: '17px', color: '#5A4A42', lineHeight: 1.65, margin: 0 }}>{quizOpening()}</p>
            <p style={{ fontSize: '12.5px', fontWeight: 600, color: '#7A6A62', margin: '12px 0 0' }}>
              Updated <time dateTime={SPECIALTY_FINDER_COPY_UPDATED}>{formatCopyDate(SPECIALTY_FINDER_COPY_UPDATED)}</time>
            </p>
            <p style={{ fontSize: '13.5px', color: '#7A6A62', margin: '16px 0 0', lineHeight: 1.6 }}>
              <strong>This is a preference sort, not an assessment.</strong> It does not measure aptitude, it does
              not know your certification or your state, and it is not career advice.
            </p>
          </div>
        </section>
      </div>

      <section style={{ background: TOOL_PANEL_BG, padding: '44px 20px 56px' }}>
        <div style={{ maxWidth: '860px', margin: '0 auto' }}>
          <SpecialtyFinderQuiz />
          <GuidePromo
            slug="first-year-playbook"
            heading={`Heading into your first ${brand.niche.short} job?`}
            pitch="Your board exam, first-job green and red flags, collaborative agreements and a year-one checklist."
            style={{ margin: '36px auto 0' }}
          />
        </div>
      </section>

      {/* The lead questions, open: each H2 is followed directly by its answer,
          the same words the FAQPage schema carries (FAQS). */}
      <section style={{ background: '#FFF', padding: '56px 20px 8px' }}>
        <div style={{ maxWidth: '860px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '40px' }}>
          {LEAD_QUESTIONS.map(({ q, a }) => (
            <div key={q}>
              <h2 className="font-lora" style={{ fontSize: 'clamp(22px, 3vw, 28px)', fontWeight: 700, color: '#1A2E35', lineHeight: 1.25, margin: '0 0 12px' }}>{q}</h2>
              <p style={{ fontSize: '15.5px', color: '#5A4A42', lineHeight: 1.7, margin: 0 }}>{a}</p>
              {q === QUIZ_WORKS_QUESTION && (
                <>
                  <div style={{ ...clayCard, padding: '6px 18px 10px', marginTop: '20px', overflowX: 'auto' }}>
                    <table className="phone-stack" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
                      <caption style={{ captionSide: 'top', textAlign: 'left', fontSize: '13px', fontWeight: 700, color: '#64748B', padding: '12px 0 6px' }}>
                        The {COVERAGE_ROWS.length} specialties the quiz covers, as its profiles describe them
                      </caption>
                      <thead>
                        <tr style={{ borderBottom: '1.5px solid #E2E8F0', textAlign: 'left', color: '#475569' }}>
                          <th scope="col" style={{ padding: '10px 8px' }}>Specialty</th>
                          <th scope="col" style={{ padding: '10px 8px' }}>Patients</th>
                          <th scope="col" style={{ padding: '10px 8px' }}>Acuity</th>
                          <th scope="col" style={{ padding: '10px 8px' }}>Usual setting</th>
                          <th scope="col" style={{ padding: '10px 8px' }}>Role</th>
                        </tr>
                      </thead>
                      <tbody>
                        {COVERAGE_ROWS.map((row) => (
                          <tr key={row.slug} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <th scope="row" style={{ ...CELL_STYLE, textAlign: 'left', fontWeight: 700 }}>
                              <Link href={row.jobsPath} className="tool-link" style={{ color: TOOL_ACCENT, textDecoration: 'none' }}>{row.label}</Link>
                            </th>
                            <td data-label="Patients" style={CELL_STYLE}>{row.patients}</td>
                            <td data-label="Acuity" style={CELL_STYLE}>{row.acuity}</td>
                            <td data-label="Usual setting" style={CELL_STYLE}>{row.setting}</td>
                            <td data-label="Role" style={CELL_STYLE}>{row.role}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p style={{ fontSize: '12.5px', color: '#7A6A62', lineHeight: 1.6, margin: '10px 0 0' }}>
                    The profiles are this quiz&apos;s editorial descriptions of how each specialty is usually practiced, not
                    survey data. Each specialty name opens its page, with open roles and its certification requirements.
                  </p>
                </>
              )}
              {q === CERTIFICATION_QUESTION && (
                <>
                  {/* Rank #1 build B17 (2026-12-04): the tracks by population
                      focus, server-rendered, each linked to its jobs hub. */}
                  <p id="population-foci" style={{ fontSize: '14px', color: '#5A4A42', lineHeight: 1.65, margin: '16px 0 8px' }}>
                    The {brand.niche.short} tracks by population focus, as the Consensus Model names the foci:
                  </p>
                  <ul style={{ ...clayCard, listStyle: 'none', margin: 0, padding: '8px 18px' }}>
                    {POPULATION_FOCUS_TRACKS.map((track) => (
                      <li key={track.abbreviation} style={{ padding: '10px 0', borderBottom: '1px solid #F1F5F9', fontSize: '14px', color: '#475569', lineHeight: 1.6 }}>
                        <strong style={{ color: '#1A2E35' }}>{track.abbreviation}</strong>, {track.name}. {track.focus}.{' '}
                        <Link href={track.link.href} className="tool-link" style={{ color: TOOL_ACCENT, fontWeight: 600, textDecoration: 'none' }}>
                          {track.link.text}
                        </Link>
                      </li>
                    ))}
                  </ul>
                <p style={{ fontSize: '14px', color: '#5A4A42', lineHeight: 1.65, margin: '12px 0 0' }}>
                  Every track and the bodies that certify it are set out in the{' '}
                  <Link href="/blog/np-certification-overview" className="tool-link" style={{ color: TOOL_ACCENT, fontWeight: 600, textDecoration: 'none' }}>
                    {brand.niche.short} certification overview
                  </Link>
                  , and each specialty&apos;s credential sits on its{' '}
                  <Link href="/salary-guide/specialty" className="tool-link" style={{ color: TOOL_ACCENT, fontWeight: 600, textDecoration: 'none' }}>
                    specialty pay page
                  </Link>
                  .
                </p>
                </>
              )}
            </div>
          ))}
          <p style={{ fontSize: '13px', color: '#5A4A42', lineHeight: 1.6, margin: 0 }}>
            <strong>Sources:</strong>{' '}
            <a href={CONSENSUS_MODEL_URL} target="_blank" rel="noopener noreferrer" className="tool-link" style={{ color: TOOL_ACCENT, fontWeight: 600, textDecoration: 'none' }}>
              NCSBN, Consensus Model for APRN Regulation
            </a>
            . Specialty profiles: this quiz&apos;s own, explained under How the matching works.
          </p>
        </div>
      </section>

      <section style={{ background: '#FFF', padding: '56px 20px' }}>
        <div style={{ maxWidth: '860px', margin: '0 auto' }}>
          <AssumptionsPanel
            title="How the matching works"
            assumptions={ASSUMPTIONS}
            exclusions={EXCLUSIONS}
            sources={[
              { label: `${brand.name} specialty pay pages: premium bands and certification`, url: '/salary-guide/specialty' },
              { label: 'Practice authority and licensure by state', url: '/tools/licensure-checker' },
              { label: STAT_SOURCES.npMedianWageBls.source, url: STAT_SOURCES.npMedianWageBls.sourceUrl },
            ]}
          />
        </div>
      </section>

      <section style={{ background: TOOL_HERO_BG, padding: '64px 20px' }}>
        <div style={{ maxWidth: '760px', margin: '0 auto' }}>
          <h2 className="font-lora" style={{ fontSize: 'clamp(24px, 3.2vw, 32px)', fontWeight: 700, color: '#1A2E35', textAlign: 'center', marginBottom: '28px' }}>
            Questions about picking a specialty
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {MORE_FAQS.map(({ q, a }) => (
              <details key={q} style={{ ...clayCard, padding: 0, overflow: 'hidden' }}>
                <summary style={{
                  padding: '18px 22px', cursor: 'pointer', listStyle: 'none',
                  display: 'flex', alignItems: 'center', gap: '12px',
                  fontSize: '15px', fontWeight: 600, color: '#1A2E35',
                }}>
                  <span style={{
                    width: '26px', height: '26px', borderRadius: '8px', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'linear-gradient(145deg, #BE185D, #9D174D)',
                  }} aria-hidden="true">
                    <HelpCircle size={14} color="#fff" />
                  </span>
                  {q}
                </summary>
                <div style={{ padding: '0 22px 18px 60px', fontSize: '14px', color: '#5A4A42', lineHeight: 1.68 }}>{a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section style={{ background: '#FFF', padding: '56px 20px 72px' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <h2 className="font-lora" style={{ fontSize: '22px', fontWeight: 700, color: '#1A2E35', margin: '0 0 18px' }}>
            Once you have a shortlist
          </h2>
          <div className="tool-three-col" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
            {[
              { href: '/salary-guide/specialty', title: 'Pay by specialty', blurb: 'Premium bands, certification, and live postings per specialty.' },
              { href: '/tools/licensure-checker', title: 'Licensure checker', blurb: 'What your state actually allows, and the steps to get licensed there.' },
              { href: '/salary-guide', title: `${brand.niche.short} salary guide`, blurb: 'State-by-state pay from live postings, with an estimator.' },
              { href: '/resources/private-practice-guide', title: 'Private practice guide', blurb: 'If your answers pointed toward owning your own panel.' },
              { href: '/tools/1099-vs-w2-calculator', title: '1099 vs W-2 calculator', blurb: 'What a contract role is worth once you self-fund benefits.' },
              { href: '/jobs', title: 'Browse every role', blurb: 'The full board, filterable by specialty, setting, and location.' },
            ].map((l) => (
              <Link key={l.href} href={l.href} className="tool-card" style={{ ...clayCard, padding: '20px 20px 18px', textDecoration: 'none', display: 'block' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <Compass size={15} color={TOOL_ACCENT} aria-hidden="true" />
                  <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#1A2E35', margin: 0 }}>{l.title}</h3>
                </div>
                <p style={{ fontSize: '12.5px', color: '#7A6A62', margin: '0 0 10px', lineHeight: 1.55 }}>{l.blurb}</p>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 700, color: TOOL_ACCENT }}>
                  Open <ArrowRight size={12} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <style>{TOOL_PAGE_CSS}</style>
    </>
  );
}
