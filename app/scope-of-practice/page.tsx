import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import {
    AlertTriangle, CheckCircle, ExternalLink, Shield, XCircle,
} from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import ScopeOfPracticeExplorer from '@/components/ScopeOfPracticeExplorer';
import {
    AANP_STATE_PRACTICE_URL,
    NLC_LIVE_ROSTER_URL,
    NLC_SOURCE_LINE,
    SOP_COUNTS,
    SOP_LAST_REVIEWED,
    SOP_PUBLISHED_AT,
    SOP_SOURCE_LINE,
    SOP_STATE_ROWS,
    buildSopFaqs,
    buildSopGlanceRows,
    buildSopOpening,
} from '@/components/ScopeOfPracticeData';
import { getAanpTierDefinition, getAuthorityColor, getAuthorityLabel } from '@/lib/state-practice-authority';
import { buildFullPracticeAnswer, buildFullPracticeFaq } from '@/lib/full-practice-states';
// Audit CQ-12: visible byline and Article schema authorship both derive from
// brand.editorial.author and .reviewer (config/brand.ts), the same wiring as
// app/blog/[slug]/page.tsx and the /resources guides.
import EditorialByline, { editorialSchemaFields } from '@/components/EditorialByline';

/**
 * /scope-of-practice — the interactive 51-jurisdiction scope-of-practice
 * hub (P5 sop-hub).
 *
 * Everything factual on this page comes from components/ScopeOfPracticeData.ts
 * (which itself renders lib/state-practice-authority.ts and the verified
 * NCSBN board directory + corrected NLC status sets in
 * lib/blog-license-guides.ts verbatim). Dimensions the repo does not
 * store — prescribing schedules, agreement contents, fees, renewal rules
 * — are LINKED to their authorities (state board, AANP, live NCSBN
 * roster), never asserted. Compact status renders as the tri-state
 * member / enacted-pending / non-member value with its NCSBN
 * verification date; no implementation dates are asserted for pending
 * states. See the data module's header for the full truth rules.
 */

/**
 * JSON-LD serializer matching the repo convention (see
 * app/resources/fpa-guide/page.tsx): angle brackets are escaped so no
 * serialized value can terminate the surrounding script element.
 */
const ldJson = (obj: unknown): string =>
    JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

// Edge-generated OG card via /api/og (P0 OG sweep pattern). Absolute URL
// because it also feeds Article JSON-LD `image`.
const HERO_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${brand.niche.short} Scope of Practice by State`)}&type=page`;

/**
 * The quick answer and its FAQ twin. Both derive from
 * lib/state-practice-authority.ts through lib/full-practice-states.ts, so the
 * count, the state list and the AANP vintage are never hand-typed here.
 */
const FULL_PRACTICE_ANSWER = buildFullPracticeAnswer();
const PAGE_URL = `${brand.baseUrl}/scope-of-practice`;

/**
 * Answer first (2026-12-03): the 40 to 60 word opening under the H1 and the
 * at-a-glance table, both counted from the same dataset as everything else
 * here (components/ScopeOfPracticeData.ts).
 */
const SOP_OPENING = buildSopOpening();
const SOP_GLANCE_ROWS = buildSopGlanceRows();

/*
 * Absolute title: the root layout template appends " | NP Hiring", which
 * would push the title past 60 characters. It leads with the query sites
 * disagree on ("full practice authority states").
 */
const PAGE_TITLE = `Full Practice Authority States 2026: ${brand.niche.short} Scope by State`;

export const metadata: Metadata = {
    title: { absolute: PAGE_TITLE },
    description: `AANP lists ${FULL_PRACTICE_ANSWER.count} full practice states${FULL_PRACTICE_ANSWER.includesDc ? ' plus DC' : ''} for ${brand.niche.short}s. See every state's practice rule, any transition period and board of nursing link.`,
    keywords: [
        `full practice authority states`,
        `${brand.niche.short} full practice authority states`,
        `${brand.niche.short} scope of practice by state`,
        `${brand.niche.descriptor} practice authority`,
        `${brand.niche.short} independent practice states`,
        `${brand.niche.short} full practice authority map`,
        `${brand.niche.short} restricted practice states`,
        `${brand.niche.short} collaborative agreement states`,
    ],
    openGraph: {
        title: PAGE_TITLE,
        description: `Sortable, filterable practice authority classifications for all 50 states and DC, with board links and live pay and job data for each state.`,
        url: PAGE_URL,
        type: 'article',
        images: [{ url: HERO_IMAGE, width: 1200, height: 630, alt: `${brand.niche.short} scope of practice by state` }],
    },
    twitter: {
        card: 'summary_large_image',
        title: PAGE_TITLE,
        images: [HERO_IMAGE],
    },
    alternates: { canonical: PAGE_URL },
};

/**
 * Legend copy for the three AANP tiers: AANP's own meaning of each tier
 * (getAanpTierDefinition, trimmed to what is true of every state in it) and
 * how states inside it differ. Never a rule for one state: the old bodies
 * ("no mandated physician relationship", "the collaborating physician
 * typically does not need to be on-site", supervision "by a physician")
 * contradicted the per-state details printed below them for the transition
 * states, Alabama, Wisconsin, Virginia, South Carolina and Michigan.
 */
const TIER_LEGEND = [
    {
        authority: 'full' as const,
        icon: CheckCircle,
        heading: getAuthorityLabel('full'),
        body: getAanpTierDefinition('full'),
        iconClass: 'text-green-600',
        headingClass: 'text-green-800',
        bodyClass: 'text-green-700',
        cardClass: 'bg-green-50 border-green-200',
    },
    {
        authority: 'reduced' as const,
        icon: AlertTriangle,
        heading: getAuthorityLabel('reduced'),
        body: `${getAanpTierDefinition('reduced')} States in this category still differ, and several offer a route out of the agreement after a set amount of experience.`,
        iconClass: 'text-yellow-600',
        headingClass: 'text-yellow-800',
        bodyClass: 'text-yellow-700',
        cardClass: 'bg-yellow-50 border-yellow-200',
    },
    {
        authority: 'restricted' as const,
        icon: XCircle,
        heading: getAuthorityLabel('restricted'),
        body: `${getAanpTierDefinition('restricted')} States in this category still differ: some limit the arrangement to certain elements of practice, and some offer a route out of it after a set amount of experience.`,
        iconClass: 'text-orange-600',
        headingClass: 'text-orange-800',
        bodyClass: 'text-orange-700',
        cardClass: 'bg-orange-50 border-orange-200',
    },
];

export default function ScopeOfPracticePage() {
    // One array for the visible FAQ and the FAQPage JSON-LD. The full practice
    // states entry leads, built from the same answer as the quick answer box.
    const sopFaqs = [buildFullPracticeFaq(), ...buildSopFaqs()];

    return (
        <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-primary)' }}>
            <BreadcrumbSchema items={[
                { name: 'Home', url: brand.baseUrl },
                { name: 'Scope of Practice by State', url: `${brand.baseUrl}/scope-of-practice` },
            ]} />
            {/* FAQPage JSON-LD — derived from the SAME sopFaqs array rendered
                in the visible FAQ section below, so schema and page content
                can never diverge. */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: ldJson({
                        '@context': 'https://schema.org',
                        '@type': 'FAQPage',
                        mainEntity: sopFaqs.map((faq) => ({
                            '@type': 'Question',
                            name: faq.question,
                            acceptedAnswer: { '@type': 'Answer', text: faq.answer },
                        })),
                    }),
                }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: ldJson({
                        '@context': 'https://schema.org',
                        '@type': 'Article',
                        headline: `${brand.niche.short} Scope of Practice by State 2026: All 50 States + DC`,
                        description: `Interactive state-by-state scope-of-practice explorer for ${brand.niche.descriptor}s.`,
                        datePublished: SOP_PUBLISHED_AT,
                        dateModified: SOP_LAST_REVIEWED,
                        image: HERO_IMAGE,
                        author: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name },
                        publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
                        // {} while brand.editorial.author and .reviewer are
                        // null; the real people's Person records when
                        // configured. Never a fabricated name.
                        ...editorialSchemaFields(),
                    }),
                }}
            />

            {/* Hero */}
            <section className="bg-gradient-to-r from-pink-700 to-pink-800 text-white py-12 md:py-16">
                <div className="container mx-auto px-4">
                    <div className="max-w-4xl mx-auto text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/10 mb-6">
                            <Shield className="w-8 h-8" aria-hidden="true" />
                        </div>
                        <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4">
                            {brand.niche.short} Scope of Practice by State
                        </h1>
                        {/* Answer first: the direct answer is the first text
                            under the H1, counted from the dataset. */}
                        <p data-answer-first="scope-of-practice" className="text-base md:text-lg text-pink-50 max-w-3xl mx-auto mb-5 leading-relaxed">
                            {SOP_OPENING}
                        </p>
                        {/* Real editorial literal (audit B54 pattern): the same
                            constant feeds Article.dateModified — freshness is
                            never fabricated at render time. */}
                        <p className="text-sm text-pink-200 mb-1">
                            Last reviewed: {new Date(`${SOP_LAST_REVIEWED}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}
                        </p>
                        <p className="text-sm text-pink-200">
                            Source: {SOP_SOURCE_LINE}
                        </p>
                        <div className="flex flex-wrap justify-center gap-6 md:gap-8 mt-8">
                            <div className="text-center">
                                <div className="text-3xl font-bold">{SOP_COUNTS.full}</div>
                                <div className="text-sm text-pink-100">Full Practice states (+ DC)</div>
                            </div>
                            <div className="text-center">
                                <div className="text-3xl font-bold">{SOP_COUNTS.reduced}</div>
                                <div className="text-sm text-pink-100">Reduced Practice</div>
                            </div>
                            <div className="text-center">
                                <div className="text-3xl font-bold">{SOP_COUNTS.restricted}</div>
                                <div className="text-sm text-pink-100">Restricted Practice</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <div className="container mx-auto px-4 py-8 md:py-12">
                <div className="max-w-5xl mx-auto">

                    {/* Visible byline: the editorial team while the config is
                        null, the named author and reviewer once filled. */}
                    <div className="mb-8">
                        <EditorialByline variant="hero" />
                    </div>

                    {/* Quick answer: the count and every full practice
                        jurisdiction by name, derived from the dataset and
                        attributed to AANP with the map's vintage. The FAQ
                        entry below (and so FAQPage) carries the same text. */}
                    <section aria-labelledby="full-practice-states-heading" className="mb-8 md:mb-12">
                        <div className="rounded-xl p-6 md:p-8 bg-green-50 border border-green-200">
                            <h2 id="full-practice-states-heading" className="text-2xl font-bold mb-4 text-green-900">
                                Which states have full practice authority?
                            </h2>
                            <p className="mb-4 text-green-900">
                                {FULL_PRACTICE_ANSWER.summary}
                            </p>
                            <p className="mb-4 text-sm text-green-800">
                                {FULL_PRACTICE_ANSWER.attribution}{' '}
                                <a href={FULL_PRACTICE_ANSWER.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline">
                                    Open the AANP map
                                    <ExternalLink className="inline h-3.5 w-3.5 ml-1" aria-hidden="true" />
                                </a>
                            </p>
                            <p className="mb-6 text-sm text-green-800">
                                {FULL_PRACTICE_ANSWER.caveat}
                            </p>
                            {/* At a glance: jurisdictions per tier and per
                                compact status, counted from the same rows. */}
                            <table className="phone-fit w-full text-sm text-left text-green-900 bg-white/70 rounded-lg overflow-hidden">
                                <caption className="text-left font-semibold mb-2 text-green-900">
                                    {brand.niche.short} practice authority at a glance
                                </caption>
                                <thead>
                                    <tr className="border-b border-green-200">
                                        <th scope="col" className="px-3 py-2 font-semibold">Classification</th>
                                        <th scope="col" className="px-3 py-2 font-semibold">Jurisdictions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {SOP_GLANCE_ROWS.map((row) => (
                                        <tr key={row.label} className="border-b border-green-100 last:border-0">
                                            <th scope="row" className="px-3 py-2 font-medium">{row.label}</th>
                                            <td className="px-3 py-2">{row.value}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            <p className="mt-3 text-xs text-green-800">
                                Sources: {FULL_PRACTICE_ANSWER.source} map, updated {FULL_PRACTICE_ANSWER.vintage}; {NLC_SOURCE_LINE}.
                            </p>
                        </div>
                    </section>

                    {/* Tier legend */}
                    <div className="mb-8 md:mb-12">
                        <div className="rounded-xl p-6 md:p-8" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                            <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
                                What do full, reduced and restricted practice mean?
                            </h2>
                            <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
                                The AANP classifies each state&apos;s regulatory environment
                                for {brand.niche.descriptor}s into one of three tiers. The
                                tier tells you the legal structure around practice. Each state
                                board of nursing sets prescribing schedules, agreement
                                contents, fees, and renewal rules, so every state below links
                                its board directly.
                            </p>
                            <div className="grid md:grid-cols-3 gap-4 mt-6">
                                {TIER_LEGEND.map((tierInfo) => (
                                    <div key={tierInfo.authority} className={`p-4 rounded-lg border ${tierInfo.cardClass}`}>
                                        <div className="flex items-center gap-2 mb-2">
                                            <tierInfo.icon className={`h-5 w-5 ${tierInfo.iconClass}`} aria-hidden="true" />
                                            <h3 className={`font-semibold ${tierInfo.headingClass}`}>{tierInfo.heading}</h3>
                                        </div>
                                        <p className={`text-sm ${tierInfo.bodyClass}`}>{tierInfo.body}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Interactive explorer */}
                    <div className="mb-8 md:mb-12">
                        <div className="rounded-xl p-6 md:p-8" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                            <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
                                What is the {brand.niche.short} scope of practice in each state?
                            </h2>
                            <p className="mb-6" style={{ color: 'var(--text-secondary)' }}>
                                Each state&apos;s own rule decides it. The table lists all 50
                                states and DC with AANP&apos;s classification and compact
                                status, and the state sections below quote each rule.
                            </p>
                            <ScopeOfPracticeExplorer rows={[...SOP_STATE_ROWS]} />
                        </div>
                    </div>

                    {/* NLC note — the status column above comes from the
                        corrected canonical sets in lib/blog-license-guides.ts;
                        this section cites the verification date and hands the
                        reader the live roster for anything newer. */}
                    <div className="mb-8 md:mb-12">
                        <div className="rounded-xl p-6 md:p-8" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                            <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
                                Can an {brand.niche.short} practice or prescribe in another state?
                            </h2>
                            <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
                                Only with that state&apos;s own APRN license: APRN licensure,
                                and with it prescriptive authority, is issued state by state.
                                For controlled substances, the{' '}
                                <Link href="/tools/prescriptive-authority-checker" className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>
                                    Prescriptive Authority Lookup
                                </Link>{' '}
                                covers DEA and state registrations for every state.
                            </p>
                            <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
                                The Nurse Licensure Compact does not change that. It covers the <strong>RN license</strong> that
                                underpins your APRN credential. A multistate RN license is
                                recognized across member states. It does not change your
                                scope of practice: APRN licensure is issued state by state,
                                and the practice environment above is what governs how you
                                work there.
                            </p>
                            <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
                                The Compact (NLC) column in the table above marks each
                                jurisdiction as a member, not a member, or, in the
                                in-between case, <strong>enacted, implementation
                                pending</strong>: the state has passed compact legislation
                                but its board has not completed implementation, so
                                multistate licenses are neither issued nor honored there
                                yet and no implementation date is set. Verify the current
                                status of a pending state with its board of nursing.
                            </p>
                            <p style={{ color: 'var(--text-secondary)' }}>
                                Source: {NLC_SOURCE_LINE}. Membership shifts as
                                legislatures act, so check each state you plan to cover
                                against the{' '}
                                <a href={NLC_LIVE_ROSTER_URL} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>
                                    live NCSBN compact roster
                                    <ExternalLink className="inline h-3.5 w-3.5 ml-1" aria-hidden="true" />
                                </a>
                                .
                            </p>
                        </div>
                    </div>

                    {/* Per-state detail sections (deep-anchor targets) */}
                    <div className="mb-8 md:mb-12">
                        <div className="rounded-xl p-6 md:p-8" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                            <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
                                What does each state require of {brand.niche.short}s?
                            </h2>
                            <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
                                Each state shows its AANP classification and its own
                                practice rule, which can differ from other states in the
                                same tier. For prescribing schedules, agreement contents,
                                fees, and renewal rules, use the state&apos;s board of
                                nursing link. The{' '}
                                <a href={AANP_STATE_PRACTICE_URL} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>
                                    AANP State Practice Environment page
                                    <ExternalLink className="inline h-3.5 w-3.5 ml-1" aria-hidden="true" />
                                </a>{' '}
                                tracks classification changes as legislatures act.
                            </p>
                            <div className="space-y-4">
                                {SOP_STATE_ROWS.map((row) => {
                                    const colors = getAuthorityColor(row.authority);
                                    return (
                                        <section
                                            key={row.stateSlug}
                                            id={row.anchorId}
                                            aria-label={`${row.name} scope of practice`}
                                            className="rounded-lg p-4"
                                            style={{ border: '1px solid var(--border-color)', scrollMarginTop: '96px' }}
                                        >
                                            <div className="flex flex-wrap items-center gap-2 mb-2">
                                                <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                                                    {row.name} <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>({row.code})</span>
                                                </h3>
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${colors.bg} ${colors.text} ${colors.border} border`}>
                                                    {row.authorityLabel}
                                                </span>
                                            </div>
                                            <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>
                                                {row.details}
                                            </p>
                                            <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium">
                                                <a href={row.boardUrl} target="_blank" rel="noopener noreferrer" className="hover:underline" style={{ color: 'var(--color-primary)' }}>
                                                    {row.boardName}
                                                    <ExternalLink className="inline h-3 w-3 ml-1" aria-hidden="true" />
                                                </a>
                                                {row.licenseGuideHref && (
                                                    <Link href={row.licenseGuideHref} className="hover:underline" style={{ color: 'var(--color-primary)' }}>
                                                        Licensure guide
                                                    </Link>
                                                )}
                                                <Link href={row.salaryHref} className="hover:underline" style={{ color: 'var(--color-primary)' }}>
                                                    Salary data
                                                </Link>
                                                <Link href={row.jobsHref} className="hover:underline" style={{ color: 'var(--color-primary)' }}>
                                                    Open jobs
                                                </Link>
                                            </p>
                                        </section>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* FAQ — rendered from the SAME array as the FAQPage JSON-LD */}
                    <div className="mb-8 md:mb-12">
                        <div className="rounded-xl p-6 md:p-8" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: 'var(--text-primary)' }}>
                                Frequently asked questions
                            </h2>
                            {sopFaqs.map((faq) => (
                                <div key={faq.question} className="mb-6 last:mb-0">
                                    <h3 className="font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>{faq.question}</h3>
                                    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{faq.answer}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Related resources */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                        <Link href="/resources/fpa-guide" className="block p-4 rounded-lg hover:shadow-sm transition-all" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                            <h3 className="font-semibold" style={{ color: 'var(--color-primary)' }}>Full Practice Authority guide</h3>
                            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>What practice authority changes about how you can work and earn.</p>
                        </Link>
                        <Link href="/tools/licensure-checker" className="block p-4 rounded-lg hover:shadow-sm transition-all" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                            <h3 className="font-semibold" style={{ color: 'var(--color-primary)' }}>Licensure checker &amp; multi-state planner</h3>
                            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Line up the states you&apos;re considering side by side.</p>
                        </Link>
                        <Link href="/salary-guide" className="block p-4 rounded-lg hover:shadow-sm transition-all" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                            <h3 className="font-semibold" style={{ color: 'var(--color-primary)' }}>{brand.niche.short} salary guide</h3>
                            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>State-by-state pay computed from live postings.</p>
                        </Link>
                    </div>

                    {/* CTA */}
                    <div className="text-center py-8">
                        <h2 className="text-2xl font-bold mb-6" style={{ color: 'var(--text-primary)' }}>
                            Find {brand.niche.short} jobs where you want to practice
                        </h2>
                        <div className="flex flex-col sm:flex-row gap-4 justify-center">
                            <Link href="/jobs" className="inline-block bg-pink-700 text-white px-8 py-3 rounded-lg font-medium hover:bg-pink-800 transition-colors">Browse All Jobs</Link>
                            <Link href="/salary-guide" className="inline-block bg-white px-8 py-3 rounded-lg font-medium border border-pink-200 hover:bg-pink-50 transition-colors" style={{ color: 'var(--color-primary)' }}>View Salary Guide</Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
