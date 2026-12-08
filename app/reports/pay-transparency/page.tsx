/**
 * /reports/pay-transparency — our disclosed-salary rate, computed live
 * (P5 A8).
 *
 * TRUTH RULES this page is built around:
 *   - The headline rate and the trend are computed from THIS BOARD's own
 *     database at render time (lib/reports/queries.ts). DB unreachable →
 *     the numbers are OMITTED with a note, never replaced by a constant.
 *   - "Disclosed" is strict: the pay range came from the posting itself.
 *     Figures our enrichment pipeline estimated count as NOT disclosed —
 *     the honest direction to round in, since the page's whole point is
 *     accountability.
 *   - Sample gates from lib/reports/report-model.ts: no rate below the
 *     minimum sample, no trend without enough qualifying months.
 *   - MARKET_OBSERVATIONS (RULE: competitor claims) — every entry was
 *     RE-VERIFIED live on the date in `verifiedOn` by fetching the cited
 *     page; each is a dated, observational quote of what that page said
 *     that day, never a characterization. Claims that could not be
 *     re-verified on that date were dropped, not hedged (which is why no
 *     third-party posting-level statistics appear here). Do not add an
 *     entry without re-verifying it live the same day and updating
 *     `verifiedOn`.
 *   - We do not track state pay-transparency LAW and assert none of it —
 *     the legal dimension links to the authority instead.
 *
 * STYLE: Berry Editorial (2026-12-08; ../reports-berry.css). A cream hero,
 * the H1 beside a wall of palette shapes (the pay transparency icon in a
 * blush disc, the reports' bar mark, the eye icon in an apricot round);
 * the live rate and the trend on one white sheet on blush, the trend's
 * bars growing in as it arrives; why it matters and how we apply it side
 * by side on white; the dated quotes on apricot; the method on leaf tint.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { brand } from '@/config/brand';
import {
    PAY_TRANSPARENCY_REPORT,
    REPORTS_HUB_PATH,
    CURRENT_STATE_OF_HIRING_EDITION,
} from '@/lib/reports/editions';
import { loadHiringReportSnapshot, loadDisclosureCohort } from '@/lib/reports/queries';
import {
    computeShare,
    summarizeDisclosureTrend,
    REPORT_MIN_SHARE_SAMPLE,
    TREND_MIN_MONTH_SAMPLE,
    TREND_MIN_MONTHS,
} from '@/lib/reports/report-model';
import { GrowBar, RevealGroup, Rise } from '../../salary-guide/berry-reveal';
import '../../salary-guide/salary-berry.css';
import '../reports-berry.css';

/** Live numbers refresh hourly — same cadence as /press and the report. */
export const revalidate = 3600;

const PAGE_URL = `${brand.baseUrl}${PAY_TRANSPARENCY_REPORT.path}`;

export const metadata: Metadata = {
    // P7 runtime fix D7: root layout template appends `| ${brand.name}`.
    title: PAY_TRANSPARENCY_REPORT.title,
    description: PAY_TRANSPARENCY_REPORT.description,
    alternates: { canonical: PAGE_URL },
    robots: { index: true, follow: true },
    openGraph: {
        title: PAY_TRANSPARENCY_REPORT.title,
        description: PAY_TRANSPARENCY_REPORT.description,
        type: 'article',
        url: PAGE_URL,
        images: [
            {
                url: `${brand.baseUrl}/api/og?title=${encodeURIComponent('Pay Transparency, Measured')}&type=page`,
                width: 1200,
                height: 630,
                alt: PAY_TRANSPARENCY_REPORT.title,
            },
        ],
    },
};

/**
 * Dated market observations (competitor-claims rule). Each entry is an
 * exact quote fetched live from `sourceUrl` on `verifiedOn` — see the
 * header comment's re-verification rule before editing.
 */
interface MarketObservation {
    board: string;
    /** Exact wording found on the cited page on `verifiedOn`. */
    quote: string;
    /** Where the quote appeared. */
    sourceUrl: string;
    /** Page label for the visible link. */
    sourceLabel: string;
    /** ISO date the page was fetched and the quote confirmed. */
    verifiedOn: string;
}

const MARKET_OBSERVATIONS: readonly MarketObservation[] = [
    {
        board: 'NPHire',
        quote: 'We provide upfront salary, benefits, and work expectations, so you apply with confidence.',
        sourceUrl: 'https://www.nphire.com/candidate',
        sourceLabel: 'nphire.com/candidate',
        verifiedOn: '2026-08-07',
    },
    {
        board: 'Vivian Health',
        quote:
            'Vivian Health is a digital job marketplace for healthcare professionals that lets them browse ' +
            "1,000s of jobs with transparent salary information posted.",
        sourceUrl: 'https://www.vivian.com/faq/',
        sourceLabel: 'vivian.com/faq',
        verifiedOn: '2026-08-07',
    },
];

/**
 * The report sheet: white, a hairline edge and a soft plum shadow on its
 * blush band. The name is what the phone layout finds a policy or report
 * page's card by (tests/regressions/phone-layout.test.ts).
 */
const clayCard: React.CSSProperties = {
    background: '#FFFFFF',
    borderRadius: '40px',
    border: '1px solid #EADBD3',
    boxShadow: '0 30px 60px rgba(58, 22, 38, 0.07)',
};

const formatDay = (iso: string): string =>
    new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const formatMonth = (yyyyMm: string): string =>
    new Date(`${yyyyMm}-01T00:00:00Z`).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        timeZone: 'UTC',
    });

interface SectionProps {
    icon: BerryIconName;
    title: string;
    id?: string;
    children: React.ReactNode;
}

/** A report section: its icon on a round mat beside its heading and words. */
function Section({ icon, title, id, children }: SectionProps) {
    return (
        <section id={id} className="icon-section" style={{ display: 'flex', gap: '14px', marginTop: 0 }}>
            <div className="rpx-sec-mat">
                <BerryIcon name={icon} size={48} />
            </div>
            <div className="rpx-sec-main">
                <h2 className="rpx-sec-h2">{title}</h2>
                <div className="rpx-sec-body">{children}</div>
            </div>
        </section>
    );
}

export default async function PayTransparencyReportPage() {
    const [snapshot, cohort] = await Promise.all([
        loadHiringReportSnapshot(),
        loadDisclosureCohort(),
    ]);

    const liveRate = snapshot
        ? computeShare(snapshot.disclosure.disclosed, snapshot.disclosure.total)
        : null;
    const trend = cohort ? summarizeDisclosureTrend(cohort) : null;
    const maxTrendPct = trend ? Math.max(...trend.map((p) => p.pct), 1) : 1;

    const articleSchema = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: PAY_TRANSPARENCY_REPORT.title,
        description: PAY_TRANSPARENCY_REPORT.description,
        url: PAGE_URL,
        datePublished: PAY_TRANSPARENCY_REPORT.datePublished,
        ...(snapshot ? { dateModified: snapshot.asOf.slice(0, 10) } : {}),
        author: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
        publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
        mainEntityOfPage: PAGE_URL,
    };

    return (
        <div className="rpx-page">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(articleSchema)
                        .replace(/</g, '\\u003c')
                        .replace(/>/g, '\\u003e'),
                }}
            />

            {/* 1. HERO (cream): the crumbs, the H1 and its dateline at the
                left; at the right the pay transparency icon in a blush disc,
                the reports' bar mark, a leaf pill and the eye icon in an
                apricot round. No eyebrow above the H1. */}
            <section className="rpx-hero">
                <div className="slr-inner">
                    <div className="rpx-crumbs">
                        <Breadcrumbs
                            items={[
                                { label: 'Home', href: '/' },
                                { label: 'Data Reports', href: REPORTS_HUB_PATH },
                                { label: 'Pay Transparency' },
                            ]}
                        />
                    </div>
                    <div className="rpx-hero-grid">
                        <header className="rpx-hero-words">
                            <h1 className="slr-h1">
                                Pay transparency, <em>measured</em>
                            </h1>
                            <p className="rpx-dateline">
                                First published {formatDay(PAY_TRANSPARENCY_REPORT.datePublished)}
                                {snapshot && <> · Live figures as of {formatDay(snapshot.asOf)}</>} · Recomputed
                                from current listings on every refresh
                            </p>
                        </header>
                        <div className="rpx-wall rpx-wall-c">
                            <span className="rpx-disc rpx-mat-blush">
                                <BerryIcon name="pay-transparency" size={200} />
                            </span>
                            <span className="rpx-bars" aria-hidden="true">
                                <span />
                                <span />
                                <span />
                            </span>
                            <span className="rpx-pill rpx-mat-leaf" aria-hidden="true" />
                            <span className="rpx-round rpx-mat-apricot">
                                <BerryIcon name="eye" size={96} />
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. THE LIVE RATE AND THE TREND (blush), on one white sheet: the
                rate set large in berry beside its sentence; the monthly
                cohorts as bars that grow in as the list arrives. */}
            <div className="slr-band slr-on-blush">
                <article className="page-card" style={{ ...clayCard, maxWidth: '860px', margin: '0 auto', padding: '48px 40px' }}>
                    <div className="rpx-sheet">
                        <Section icon="percent" title="Our disclosed-pay rate, live" id="rate">
                            {liveRate ? (
                                <>
                                    <div className="rpx-rate">
                                        <span className="rpx-rate-value">{liveRate.pct}%</span>
                                        <span className="rpx-rate-words">
                                            of {liveRate.denominator.toLocaleString('en-US')} active postings state
                                            an employer-advertised pay range (
                                            {liveRate.numerator.toLocaleString('en-US')} postings)
                                        </span>
                                    </div>
                                    <p className="rpx-aside">
                                        Strict definition: the range came from the posting itself. A posting
                                        where we <em>estimated</em> pay because it stated none counts as not
                                        disclosing, and estimated pay is left out of every pay figure we publish.
                                    </p>
                                </>
                            ) : (
                                <p className="rpx-note">
                                    {snapshot
                                        ? `Sample too small to publish. A disclosure rate appears once there are at least ${REPORT_MIN_SHARE_SAMPLE} active postings.`
                                        : 'The live figure is unavailable right now. Please reload later.'}
                                </p>
                            )}
                        </Section>

                        <Section icon="trend-up" title="The trend, where the sample supports one" id="trend">
                            {trend ? (
                                <>
                                    <p>
                                        Disclosure rate among postings <em>added to the board</em> in each of the
                                        last months with a publishable sample (at least {TREND_MIN_MONTH_SAMPLE}{' '}
                                        new postings, excluding the current partial month):
                                    </p>
                                    <RevealGroup as="ul" className="rpx-barlist">
                                        {trend.map((point) => (
                                            <Rise as="li" key={point.month} className="rpx-bar-row">
                                                <span className="rpx-bar-label">{formatMonth(point.month)}</span>
                                                <span className="rpx-bar-track" aria-hidden="true">
                                                    <GrowBar
                                                        className="rpx-bar-fill"
                                                        style={{ width: `${Math.max(2, Math.round((point.pct / maxTrendPct) * 100))}%` }}
                                                    />
                                                </span>
                                                <span className="rpx-bar-value">
                                                    {point.pct}% of {point.total.toLocaleString('en-US')}
                                                </span>
                                            </Rise>
                                        ))}
                                    </RevealGroup>
                                    <p className="rpx-aside">
                                        These are monthly cohorts, not the live inventory, so this line and the
                                        headline rate above can differ. Months below the sample minimum are left
                                        out.
                                    </p>
                                </>
                            ) : (
                                <p className="rpx-note">
                                    Not enough history to publish a trend yet. A trend needs at least{' '}
                                    {TREND_MIN_MONTHS} months with {TREND_MIN_MONTH_SAMPLE}+ new postings each.
                                    The live rate above is the current number.
                                </p>
                            )}
                        </Section>
                    </div>
                </article>
            </div>

            {/* 3. WHY AND HOW (white): why the number matters and how we
                apply it, side by side. */}
            <div className="slr-band slr-on-white">
                <div className="slr-inner rpx-pair rpx-loose">
                    <Section icon="scale" title="Why this number matters" id="why">
                        <p>
                            A posting without pay asks the candidate to spend interview cycles discovering
                            what the employer already knows. For {brand.niche.descriptor}s, whose advertised
                            ranges legitimately vary by specialty, setting, and state, that discovery cost
                            is real hours, and it lands entirely on the applicant. Disclosed ranges also
                            make the market legible: our{' '}
                            <Link href="/salary-guide" className="slr-link">
                                salary guide
                            </Link>{' '}
                            and{' '}
                            <Link href="/tools/salary-benchmark" className="slr-link">
                                benchmark tool
                            </Link>{' '}
                            can only be as good as the share of postings that state real numbers.
                        </p>
                        <p>
                            Whether a posting is <em>legally required</em> to carry a pay range depends on
                            state law. Check with your state labor department (
                            <a
                                href="https://www.dol.gov/agencies/whd/state/contacts"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="slr-link"
                            >
                                directory via the U.S. Department of Labor
                            </a>
                            ).
                        </p>
                    </Section>

                    <Section icon="shield" title="How we apply it" id="ours">
                        <ul className="slr-method">
                            <li>
                                <strong>Estimated pay never enters a published figure.</strong> The benchmark
                                tool, company pay summaries, and our data reports count only
                                employer-advertised ranges.
                            </li>
                            <li>
                                <strong>Pay figures need a minimum sample.</strong> A state pay figure appears
                                only once it meets the benchmark tool&apos;s minimum postings and distinct
                                employers, here and across the site.
                            </li>
                            <li>
                                <strong>Candidates can filter by pay.</strong> Postings with advertised
                                ranges surface it on the card and in the salary-floor filter on{' '}
                                <Link href="/jobs" className="slr-link">
                                    the jobs board
                                </Link>
                                .
                            </li>
                        </ul>
                    </Section>
                </div>
            </div>

            {/* 4. MARKET OBSERVATIONS (apricot): each dated quote on a white
                card, the second set a step lower. */}
            <div className="slr-band slr-on-apricot">
                <div className="slr-inner rpx-loose">
                    <Section icon="message" title="Market observations, dated" id="market">
                        <p>
                            Other boards make commitments to pay transparency too. The quotes below are what
                            each cited page said on the date shown. Sites change, so follow the links for the
                            current wording.
                        </p>
                        <div className="rpx-quotes">
                            {MARKET_OBSERVATIONS.map((obs) => (
                                <figure key={obs.board} className="rpx-quote">
                                    <blockquote>
                                        &ldquo;{obs.quote}&rdquo;
                                    </blockquote>
                                    <figcaption>
                                        {obs.board},{' '}
                                        <a href={obs.sourceUrl} target="_blank" rel="noopener noreferrer" className="slr-link">
                                            {obs.sourceLabel}
                                        </a>
                                        , as fetched {formatDay(obs.verifiedOn)}
                                    </figcaption>
                                </figure>
                            ))}
                        </div>
                    </Section>
                </div>
            </div>

            {/* 5. METHODOLOGY (leaf tint): the heading at the left, the ruled
                list and the companion line at the right. */}
            <div className="slr-band slr-on-leaf">
                <div className="slr-inner rpx-loose rpx-wide">
                    <Section icon="checklist" title="Methodology" id="methodology">
                        <ul className="rpx-list">
                            <li>
                                <strong>Disclosed</strong> = an active posting whose normalized pay range came
                                from the posting itself (estimated pay counts as not disclosed). Active =
                                published, unexpired, and not flagged for a repeatedly broken link.
                            </li>
                            <li>
                                <strong>Trend cohorts</strong> are postings first added to the board in each
                                calendar month, over the last twelve complete months. The current partial
                                month is excluded because a half-month reads as a drop that is not there.
                            </li>
                            <li>
                                <strong>Minimums:</strong> a rate needs at least {REPORT_MIN_SHARE_SAMPLE}{' '}
                                postings. A trend month needs at least {TREND_MIN_MONTH_SAMPLE} new postings.
                                A trend needs at least {TREND_MIN_MONTHS} qualifying months.
                            </li>
                            <li>
                                <strong>Scope:</strong> this describes {brand.name}&apos;s inventory, not the{' '}
                                {brand.niche.short} job market. Aggregated postings originate from employer
                                sites and partner feeds, so the disclosure rate partly reflects what sources
                                publish.
                            </li>
                            <li>
                                <strong>Market observations</strong> are verbatim quotes, checked live on the
                                stated date, with sources linked. They say nothing about another board beyond
                                what its own cited page said that day.
                            </li>
                        </ul>
                        <p>
                            Companion report:{' '}
                            <Link href={CURRENT_STATE_OF_HIRING_EDITION.path} className="slr-link">
                                {CURRENT_STATE_OF_HIRING_EDITION.title}
                            </Link>
                            . Citation format and custom cuts:{' '}
                            <Link href="/press" className="slr-link">
                                press &amp; data room
                            </Link>{' '}
                            ·{' '}
                            <a href={`mailto:${brand.email.press}`} className="slr-link">
                                {brand.email.press}
                            </a>
                            .
                        </p>
                    </Section>
                </div>
            </div>
        </div>
    );
}
