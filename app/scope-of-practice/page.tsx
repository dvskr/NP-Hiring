import type { CSSProperties } from 'react';
import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ExternalLink } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import InViewClass from '@/components/InViewClass';
import ScopeOfPracticeExplorer from '@/components/ScopeOfPracticeExplorer';
import { SOP_TIER_TONES, sopTierStyle } from '@/components/ScopeOfPracticeTones';
import { stateIslandSrc } from '@/components/state-islands';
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
import { getAanpTierDefinition, getAuthorityLabel, type PracticeAuthority } from '@/lib/state-practice-authority';
import { buildFullPracticeAnswer, buildFullPracticeFaq } from '@/lib/full-practice-states';
import { STAT_SOURCES } from '@/lib/stats-sources';
// Audit CQ-12: visible byline and Article schema authorship both derive from
// brand.editorial.author and .reviewer (config/brand.ts), the same wiring as
// app/blog/[slug]/page.tsx and the /resources guides.
import EditorialByline, { editorialSchemaFields } from '@/components/EditorialByline';
import { SOP_CSS } from './scope-styles';

/**
 * /scope-of-practice: the interactive 51-jurisdiction scope-of-practice
 * hub (P5 sop-hub).
 *
 * Everything factual on this page comes from components/ScopeOfPracticeData.ts
 * (which itself renders lib/state-practice-authority.ts and the verified
 * NCSBN board directory + corrected NLC status sets in
 * lib/blog-license-guides.ts verbatim). Dimensions the repo does not
 * store (prescribing schedules, agreement contents, fees, renewal rules)
 * are LINKED to their authorities (state board, AANP, live NCSBN
 * roster), never asserted. Compact status renders as the tri-state
 * member / enacted-pending / non-member value with its NCSBN
 * verification date; no implementation dates are asserted for pending
 * states. See the data module's header for the full truth rules.
 *
 * Design (Berry Editorial, 2026-12-08): each band its own ground and
 * layout, described with the motion at the top of ./scope-styles.ts. The
 * tier colours come from components/ScopeOfPracticeTones.ts, the one
 * source the explorer reads too.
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

/* The hero map is drawn whole (contain) inside its blush round, which is
   --be-arch-w wide (300 to 480 pixels): each hint is the round's width, a
   little above the width the map is painted at, and a phone, which never
   shows the round, gets the smallest copy. Quality 90 keeps the lines crisp. */
const MAP_SIZES = '(max-width: 760px) 1px, (max-width: 999px) 300px, (max-width: 1599px) 30vw, 480px';
const MAP_QUALITY = 90;

/*
 * Absolute title: the root layout template appends " | NP Hiring", which
 * would push the title past 60 characters. Top five refresh (2026-12-16):
 * it leads with the search the page is shown for most ("nurse practitioner
 * scope of practice by state") and answers "full practice states" with the
 * count from lib/stats-sources.ts, never typed. No year: the classification
 * carries its own map date on the page, and a year in the title goes stale
 * on January 1.
 */
const PAGE_TITLE = `${brand.niche.short} Scope of Practice by State: ${STAT_SOURCES.fullPracticeStates.value} Full Practice States${FULL_PRACTICE_ANSWER.includesDc ? ' + DC' : ''}`;

export const metadata: Metadata = {
    title: { absolute: PAGE_TITLE },
    description: `AANP classifies ${STAT_SOURCES.fullPracticeStates.formatted} as Full Practice for ${brand.niche.short}s, ${SOP_COUNTS.reduced} as Reduced and ${SOP_COUNTS.restricted} as Restricted. See each state's rule, any transition period and board link.`,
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
const TIER_LEGEND: ReadonlyArray<{ authority: PracticeAuthority; icon: BerryIconName; heading: string; body: string }> = [
    {
        authority: 'full' as const,
        icon: 'key',
        heading: getAuthorityLabel('full'),
        body: getAanpTierDefinition('full'),
    },
    {
        authority: 'reduced' as const,
        icon: 'handshake',
        heading: getAuthorityLabel('reduced'),
        body: `${getAanpTierDefinition('reduced')} States in this category still differ, and several offer a route out of the agreement after a set amount of experience.`,
    },
    {
        authority: 'restricted' as const,
        icon: 'eye',
        heading: getAuthorityLabel('restricted'),
        body: `${getAanpTierDefinition('restricted')} States in this category still differ: some limit the arrangement to certain elements of practice, and some offer a route out of it after a set amount of experience.`,
    },
];

/** A tier's ground and words, from the one tone source. */
const toneOf = (authority: PracticeAuthority): CSSProperties => ({
    backgroundColor: SOP_TIER_TONES[authority].ground,
    color: SOP_TIER_TONES[authority].ink,
});

/** The place of an item in its row, for the staggered entrances. */
const order = (index: number): CSSProperties => ({ '--i': index }) as CSSProperties;

/**
 * A name split before its last word, so the last word and the link icon
 * after it stay on one line (SC-N1). Joined, the two parts are the name.
 */
function splitLastWord(text: string): { head: string; tail: string } {
    const cut = text.lastIndexOf(' ');
    return cut === -1 ? { head: '', tail: text } : { head: text.slice(0, cut + 1), tail: text.slice(cut + 1) };
}

export default function ScopeOfPracticePage() {
    // One array for the visible FAQ and the FAQPage JSON-LD. The full practice
    // states entry leads, built from the same answer as the quick answer box.
    const sopFaqs = [buildFullPracticeFaq(), ...buildSopFaqs()];

    return (
        <div className="min-h-screen" style={{ backgroundColor: 'var(--be-cream)' }}>
            <BreadcrumbSchema items={[
                { name: 'Home', url: brand.baseUrl },
                { name: 'Scope of Practice by State', url: `${brand.baseUrl}/scope-of-practice` },
            ]} />
            {/* FAQPage JSON-LD: derived from the SAME sopFaqs array rendered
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
                        // The page title, so the headline names no year that goes stale.
                        headline: PAGE_TITLE,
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
            <style>{SOP_CSS}</style>

            {/* Hero: cream, the answer first, the map on a blush round (left
                out on a phone) */}
            <section className="sop-hero">
                <div className="sop-hero__in">
                    <div className="sop-hero__text">
                        <h1 className="sop-h1">
                            {brand.niche.short} Scope of Practice by State
                        </h1>
                        {/* Answer first: the direct answer is the first text
                            under the H1, counted from the dataset. */}
                        <p data-answer-first="scope-of-practice" className="sop-lede">
                            {SOP_OPENING}
                        </p>
                        <div className="sop-meta">
                            <BerryIcon name="calendar" size={44} />
                            <div>
                                {/* Real editorial literal (audit B54 pattern): the same
                                    constant feeds Article.dateModified, so freshness is
                                    never fabricated at render time. */}
                                <p>
                                    Last reviewed: {new Date(`${SOP_LAST_REVIEWED}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}
                                </p>
                                <p>
                                    Source: {SOP_SOURCE_LINE}
                                </p>
                            </div>
                        </div>
                        {/* Visible byline: the editorial team while the config is
                            null, the named author and reviewer once filled. */}
                        <div className="sop-byline">
                            <EditorialByline variant="hero" />
                        </div>
                        <ul className="sop-counts">
                            <li style={{ ...toneOf('full'), ...order(0) }}>
                                <b>{SOP_COUNTS.full}</b>
                                <span>Full Practice states (+&nbsp;DC)</span>
                            </li>
                            <li style={{ ...toneOf('reduced'), ...order(1) }}>
                                <b>{SOP_COUNTS.reduced}</b>
                                <span>Reduced Practice</span>
                            </li>
                            <li style={{ ...toneOf('restricted'), ...order(2) }}>
                                <b>{SOP_COUNTS.restricted}</b>
                                <span>Restricted Practice</span>
                            </li>
                        </ul>
                    </div>
                    <div className="sop-stage" aria-hidden="true" data-phone-hide="">
                        <div className="sop-stage__frame">
                            <Image
                                src="/images/berry/scenes/us-map.webp"
                                alt=""
                                fill
                                priority
                                sizes={MAP_SIZES}
                                quality={MAP_QUALITY}
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Quick answer: the count and every full practice
                jurisdiction by name, derived from the dataset and
                attributed to AANP with the map's vintage. The FAQ
                entry below (and so FAQPage) carries the same text. */}
            <section aria-labelledby="full-practice-states-heading" className="sop-answer">
                <div className="sop-in sop-answer__in">
                    <div>
                        <h2 id="full-practice-states-heading" className="sop-h2">
                            Which states have <em>full</em> practice authority?
                        </h2>
                        <p className="sop-answer__summary">
                            {FULL_PRACTICE_ANSWER.summary}
                        </p>
                        <p className="sop-answer__note">
                            {FULL_PRACTICE_ANSWER.attribution}{' '}
                            <a href={FULL_PRACTICE_ANSWER.sourceUrl} target="_blank" rel="noopener noreferrer">
                                Open the AANP map
                                <ExternalLink className="sop-ext" aria-hidden="true" />
                            </a>
                        </p>
                        <p className="sop-answer__note">
                            {FULL_PRACTICE_ANSWER.caveat}
                        </p>
                    </div>
                    {/* At a glance: jurisdictions per tier and per
                        compact status, counted from the same rows. */}
                    <InViewClass className="sop-glance">
                        <table className="phone-fit">
                            <caption>
                                {brand.niche.short} practice authority at a glance
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">Classification</th>
                                    <th scope="col">Jurisdictions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {SOP_GLANCE_ROWS.map((row) => (
                                    <tr key={row.label}>
                                        <th scope="row">{row.label}</th>
                                        <td>{row.value}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <p className="sop-glance__src">
                            Sources: {FULL_PRACTICE_ANSWER.source} map, updated {FULL_PRACTICE_ANSWER.vintage}; {NLC_SOURCE_LINE}.
                        </p>
                    </InViewClass>
                </div>
            </section>

            {/* Tier legend */}
            <section aria-labelledby="sop-tiers-heading" className="sop-tiers">
                <div className="sop-in">
                    <div className="sop-head">
                        <h2 id="sop-tiers-heading" className="sop-h2">
                            What do full, reduced and restricted practice <em>mean</em>?
                        </h2>
                        <p>
                            The AANP classifies each state&apos;s regulatory environment
                            for {brand.niche.descriptor}s into one of three tiers. The
                            tier tells you the legal structure around practice. Each state
                            board of nursing sets prescribing schedules, agreement
                            contents, fees, and renewal rules, so every state below links
                            its board directly.
                        </p>
                    </div>
                    <InViewClass as="ul" className="sop-tiers__list">
                        {TIER_LEGEND.map((tierInfo, idx) => (
                            <li
                                key={tierInfo.authority}
                                className="sop-tier"
                                style={{
                                    backgroundColor: SOP_TIER_TONES[tierInfo.authority].ground,
                                    ...({ '--bi-wash': SOP_TIER_TONES[tierInfo.authority].ground } as CSSProperties),
                                    ...order(idx),
                                }}
                            >
                                <span className="sop-tier__mat" aria-hidden="true">
                                    <BerryIcon name={tierInfo.icon} size={idx === 0 ? 64 : 56} />
                                </span>
                                <div>
                                    <h3 style={{ color: SOP_TIER_TONES[tierInfo.authority].ink }}>{tierInfo.heading}</h3>
                                    <p>{tierInfo.body}</p>
                                </div>
                            </li>
                        ))}
                    </InViewClass>
                </div>
            </section>

            {/* Interactive explorer */}
            <section aria-labelledby="sop-explore-heading" className="sop-explore">
                <div className="sop-in">
                    <div className="sop-head">
                        <h2 id="sop-explore-heading" className="sop-h2">
                            What is the {brand.niche.short} scope of practice in each <em>state</em>?
                        </h2>
                        <p>
                            Each state&apos;s own rule decides it. The table lists all 50
                            states and DC with AANP&apos;s classification and compact
                            status, and the state sections below quote each rule.
                        </p>
                    </div>
                    <div className="sop-sheet">
                        <ScopeOfPracticeExplorer rows={[...SOP_STATE_ROWS]} />
                    </div>
                </div>
            </section>

            {/* NLC note: the status column above comes from the
                corrected canonical sets in lib/blog-license-guides.ts;
                this section cites the verification date and hands the
                reader the live roster for anything newer. */}
            <section aria-labelledby="sop-nlc-heading" className="sop-nlc">
                <InViewClass className="sop-in sop-nlc__in">
                    <div className="sop-nlc__arch" aria-hidden="true" data-phone-hide="">
                        <div className="sop-nlc__frame">
                            <Image
                                src="/images/berry/scenes/travel.webp"
                                alt=""
                                fill
                                loading="lazy"
                                sizes="(max-width: 760px) 1px, (max-width: 1023px) 30vw, 430px"
                            />
                        </div>
                    </div>
                    <div className="sop-nlc__text">
                        <h2 id="sop-nlc-heading" className="sop-h2">
                            Can an {brand.niche.short} practice or prescribe in <em>another</em> state?
                        </h2>
                        <p>
                            Only with that state&apos;s own APRN license: APRN licensure,
                            and with it prescriptive authority, is issued state by state.
                            For controlled substances, the{' '}
                            <Link href="/tools/prescriptive-authority-checker">
                                Prescriptive Authority Lookup
                            </Link>{' '}
                            covers DEA and state registrations for every state.
                        </p>
                        <p>
                            The Nurse Licensure Compact does not change that. It covers the <strong>RN license</strong> that
                            underpins your APRN credential. A multistate RN license is
                            recognized across member states. It does not change your
                            scope of practice: APRN licensure is issued state by state,
                            and the practice environment above is what governs how you
                            work there.
                        </p>
                        <p>
                            The Compact (NLC) column in the table above marks each
                            jurisdiction as a member, not a member, or, in the
                            in-between case, <strong>enacted, implementation
                            pending</strong>: the state has passed compact legislation
                            but its board has not completed implementation, so
                            multistate licenses are neither issued nor honored there
                            yet and no implementation date is set. Verify the current
                            status of a pending state with its board of nursing.
                        </p>
                        <p>
                            Source: {NLC_SOURCE_LINE}. Membership shifts as
                            legislatures act, so check each state you plan to cover
                            against the{' '}
                            <a href={NLC_LIVE_ROSTER_URL} target="_blank" rel="noopener noreferrer">
                                live NCSBN compact roster
                                <ExternalLink className="sop-ext" aria-hidden="true" />
                            </a>
                            .
                        </p>
                    </div>
                </InViewClass>
            </section>

            {/* Per-state detail sections (deep-anchor targets) */}
            <section aria-labelledby="sop-atlas-heading" className="sop-atlas">
                <div className="sop-in">
                    <div className="sop-head">
                        <h2 id="sop-atlas-heading" className="sop-h2">
                            What does each state <em>require</em> of {brand.niche.short}s?
                        </h2>
                        <p>
                            Each state shows its AANP classification and its own
                            practice rule, which can differ from other states in the
                            same tier. For prescribing schedules, agreement contents,
                            fees, and renewal rules, use the state&apos;s board of
                            nursing link. The{' '}
                            <a href={AANP_STATE_PRACTICE_URL} target="_blank" rel="noopener noreferrer">
                                AANP State Practice Environment page
                                <ExternalLink className="sop-ext" aria-hidden="true" />
                            </a>{' '}
                            tracks classification changes as legislatures act.
                        </p>
                    </div>
                    <div className="sop-atlas__list">
                        {SOP_STATE_ROWS.map((row) => {
                            const island = stateIslandSrc(row.stateSlug);
                            const board = splitLastWord(row.boardName);
                            return (
                                <section
                                    key={row.stateSlug}
                                    id={row.anchorId}
                                    aria-label={`${row.name} scope of practice`}
                                    className="sop-state"
                                >
                                    <span className="sop-state__mat" aria-hidden="true">
                                        {island ? (
                                            <Image src={island} alt="" fill loading="lazy" sizes="64px" />
                                        ) : (
                                            <BerryIcon name="map" size={44} />
                                        )}
                                    </span>
                                    <div>
                                        <div className="sop-state__top">
                                            <h3 className="sop-state__name">
                                                {row.name} <span className="sop-state__code">({row.code})</span>
                                            </h3>
                                            <span className="sop-pill" style={sopTierStyle(row.authority)}>
                                                {row.authorityLabel}
                                            </span>
                                        </div>
                                        <p className="sop-state__details">
                                            {row.details}
                                        </p>
                                        <p className="sop-state__links">
                                            <a href={row.boardUrl} target="_blank" rel="noopener noreferrer">
                                                {board.head}
                                                <span className="sop-state__tail">
                                                    {board.tail}
                                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                                </span>
                                            </a>
                                            {row.licenseGuideHref && (
                                                <Link href={row.licenseGuideHref}>
                                                    Licensure guide
                                                </Link>
                                            )}
                                            <Link href={row.salaryHref}>
                                                Salary data
                                            </Link>
                                            <Link href={row.jobsHref}>
                                                Open jobs
                                            </Link>
                                        </p>
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* FAQ: rendered from the SAME array as the FAQPage JSON-LD */}
            <section aria-labelledby="sop-faq-heading" className="sop-faq">
                <div className="sop-in sop-faq__in">
                    <div className="sop-faq__head">
                        <h2 id="sop-faq-heading" className="sop-h2">
                            Frequently asked <em>questions</em>
                        </h2>
                        <span className="sop-faq__bubble" aria-hidden="true">
                            <BerryIcon name="question" size={64} />
                        </span>
                    </div>
                    <InViewClass className="sop-faq__list">
                        {sopFaqs.map((faq) => (
                            <div key={faq.question} className="sop-faq__item">
                                <h3>{faq.question}</h3>
                                <p>{faq.answer}</p>
                            </div>
                        ))}
                    </InViewClass>
                </div>
            </section>

            {/* Related resources */}
            <section className="sop-related">
                <div className="sop-in">
                    <ul className="sop-bento">
                        <li>
                            <Link href="/resources/fpa-guide" className="sop-tile sop-tile--leaf">
                                <BerryIcon name="practice-authority" size={64} />
                                <div className="sop-tile__text">
                                    <h3>Full Practice Authority guide</h3>
                                    <p>What practice authority changes about how you can work and get paid.</p>
                                </div>
                                <span className="sop-tile__circle" aria-hidden="true">
                                    <ArrowUpRight className="h-5 w-5" />
                                </span>
                            </Link>
                        </li>
                        <li>
                            <Link href="/tools/licensure-checker" className="sop-tile sop-tile--apricot">
                                <BerryIcon name="license-by-state" size={64} />
                                <div className="sop-tile__text">
                                    <h3>Licensure checker &amp; multi-state planner</h3>
                                    <p>Line up the states you&apos;re considering side by side.</p>
                                </div>
                                <span className="sop-tile__circle" aria-hidden="true">
                                    <ArrowUpRight className="h-5 w-5" />
                                </span>
                            </Link>
                        </li>
                        <li>
                            <Link href="/salary-guide" className="sop-tile sop-tile--blush">
                                <BerryIcon name="salary-benchmark" size={64} />
                                <div className="sop-tile__text">
                                    <h3>{brand.niche.short} salary guide</h3>
                                    <p>State-by-state pay computed from live postings.</p>
                                </div>
                                <span className="sop-tile__circle" aria-hidden="true">
                                    <ArrowUpRight className="h-5 w-5" />
                                </span>
                            </Link>
                        </li>
                    </ul>
                </div>
            </section>

            {/* CTA: the page's one berry band */}
            <section aria-labelledby="sop-cta-heading" className="sop-cta">
                <div className="sop-in sop-cta__in">
                    <div>
                        <h2 id="sop-cta-heading" className="sop-h2">
                            Find {brand.niche.short} jobs where you want to <em>practice</em>
                        </h2>
                        <div className="sop-cta__row">
                            <Link href="/jobs" className="sop-cta__go">
                                Browse All Jobs
                                <span className="sop-cta__arrow" aria-hidden="true">
                                    <ArrowRight className="h-5 w-5" />
                                </span>
                            </Link>
                            <Link href="/salary-guide" className="sop-cta__quiet">View Salary Guide</Link>
                        </div>
                    </div>
                    <div className="sop-cta__art" aria-hidden="true" data-phone-hide="">
                        <span className="sop-cta__big"><BerryIcon name="briefcase" size={72} /></span>
                        <span className="sop-cta__small"><BerryIcon name="map" size={56} /></span>
                        <span className="sop-cta__dot" />
                    </div>
                </div>
            </section>
        </div>
    );
}
