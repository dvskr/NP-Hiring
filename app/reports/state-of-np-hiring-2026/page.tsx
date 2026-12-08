/**
 * /reports/state-of-np-hiring-2026 — the 2026 State of Hiring data report
 * (P5 A7).
 *
 * TRUTH RULES this page is built around:
 *   - Every live figure renders from lib/reports/queries.ts aggregates over
 *     THIS BOARD's active postings (the same activeIndexableJobWhere()
 *     filter the sitemaps and /press use). If the database is unreachable
 *     the live sections are OMITTED and the page says so — no fallback
 *     constants, ever.
 *   - Sample gates from lib/reports/report-model.ts decide what publishes:
 *     below-threshold sections render a "sample too small" note, never a
 *     padded number. The advertised-pay table is the salary engine's
 *     (lib/salary-report/stats.ts through components/tools/benchmark-model.ts):
 *     each employer counts once, a median at BENCHMARK_MIN_EMPLOYERS
 *     employers, the 25th to 75th percentile range at
 *     BENCHMARK_FULL_MIN_EMPLOYERS, and the copy interpolates both.
 *   - National context renders ONLY from lib/stats-sources.ts entries with
 *     their citations — the same objects /press and /salary-guide cite.
 *   - The Methodology section states the basis, the as-of timestamp from
 *     the query itself, and what this report is NOT (not a national census,
 *     not a wage survey).
 *   - Designed for annual re-issue: this page is the 2026 edition object in
 *     lib/reports/editions.ts. Next year is a NEW edition entry + folder,
 *     never a rewrite of this page (published editions get cited).
 *
 * STYLE: Berry Editorial (2026-12-08; ../reports-berry.css). A cream hero,
 * the H1 with its year in berry beside a wall of palette shapes (the
 * newspaper icon in a blush arch, the reports' bar mark, the map icon in a
 * leaf round); the board at a glance as a hairline row of figures on
 * white; the live breakdowns on one white sheet on blush (specialties in
 * berry bars, states in leaf bars, the work modes as rings, the new-grad
 * share set large, the pay table ruled); the cited national context in a
 * white box on leaf tint; the method on white.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import {
    STATE_OF_HIRING_EDITIONS,
    REPORTS_HUB_PATH,
    type ReportEdition,
} from '@/lib/reports/editions';
import { loadHiringReportSnapshot, type HiringReportSnapshot } from '@/lib/reports/queries';
import {
    computeShare,
    summarizeCountGroups,
    REPORT_MIN_SHARE_SAMPLE,
    REPORT_MIN_GROUP_COUNT,
} from '@/lib/reports/report-model';
import {
    BENCHMARK_FULL_MIN_EMPLOYERS,
    BENCHMARK_MIN_EMPLOYERS,
    type BenchmarkRow,
} from '@/components/tools/benchmark-model';
import { GrowBar, RevealGroup, Rise } from '../../salary-guide/berry-reveal';
import { keepCodesWhole } from '@/components/keep-codes';
import '../../salary-guide/salary-berry.css';
import '../reports-berry.css';

/** Live aggregates refresh hourly — same cadence as /press. */
export const revalidate = 3600;

const EDITION_LOOKUP = STATE_OF_HIRING_EDITIONS.find((e) => e.year === 2026);
if (!EDITION_LOOKUP) throw new Error('reports: 2026 State of Hiring edition config is missing');
/** Re-bound after the guard so the non-null type reaches every closure. */
const EDITION: ReportEdition = EDITION_LOOKUP;
const PAGE_URL = `${brand.baseUrl}${EDITION.path}`;

export const metadata: Metadata = {
    // P7 runtime fix D7: root layout template appends `| ${brand.name}`.
    title: EDITION.title,
    description: EDITION.description,
    alternates: { canonical: PAGE_URL },
    robots: { index: true, follow: true },
    openGraph: {
        title: EDITION.title,
        description: EDITION.description,
        type: 'article',
        url: PAGE_URL,
        images: [
            {
                url: `${brand.baseUrl}/api/og?title=${encodeURIComponent(EDITION.title)}&type=page`,
                width: 1200,
                height: 630,
                alt: EDITION.title,
            },
        ],
    },
};

/**
 * The live-section titles. Rendered as the visible <h2>s AND used as the
 * Dataset schema's variableMeasured — one array, so the schema can never
 * claim a measurement the visible page does not show.
 */
const LIVE_SECTION_TITLES = {
    specialty: 'Active postings by specialty',
    state: 'Active postings by state',
    mode: 'Where the work happens',
    newGrad: 'New-grad openness',
    pay: 'Advertised pay',
} as const;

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
const money = (n: number): string => `$${n.toLocaleString('en-US')}`;

/**
 * A pay row's 25th to 75th percentile range, or the reason it is absent. The
 * engine publishes quartiles only at the full tier, so a median-tier row has
 * null p25 and p75 and must never print as "$null" or "$0".
 */
function quartileRangeCell(row: BenchmarkRow): string {
    if (row.p25 === null || row.p75 === null) return `Under ${BENCHMARK_FULL_MIN_EMPLOYERS} employers`;
    return `${money(row.p25)} to ${money(row.p75)}`;
}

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

/** The honest below-threshold state: a note, never a padded number. */
function SampleTooSmallNote({ what }: { what: string }) {
    return (
        <p className="rpx-note">
            Sample too small to publish {what}. The minimums are listed in the methodology below.
        </p>
    );
}

/**
 * One labelled count with a proportional bar. Value is text; bar is decor,
 * and grows from its start as the list arrives.
 */
function BarRow({ label, count, max }: { label: string; count: number; max: number }) {
    const widthPct = max > 0 ? Math.max(2, Math.round((count / max) * 100)) : 0;
    return (
        <Rise as="li" className="rpx-bar-row">
            <span className="rpx-bar-label">{label}</span>
            <span className="rpx-bar-track" aria-hidden="true">
                <GrowBar className="rpx-bar-fill" style={{ width: `${widthPct}%` }} />
            </span>
            <span className="rpx-bar-value">{count.toLocaleString('en-US')}</span>
        </Rise>
    );
}

/** How many state rows render individually before the honest remainder line. */
const STATE_ROWS_SHOWN = 10;

function buildSchemas(snapshot: HiringReportSnapshot | null) {
    const articleSchema = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: EDITION.title,
        description: EDITION.description,
        url: PAGE_URL,
        datePublished: EDITION.datePublished,
        ...(snapshot ? { dateModified: snapshot.asOf.slice(0, 10) } : {}),
        author: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
        publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
        mainEntityOfPage: PAGE_URL,
    };
    // Dataset schema exists ONLY when the live aggregates rendered — schema
    // for data the page is not currently showing would be a false claim.
    const datasetSchema = snapshot
        ? {
              '@context': 'https://schema.org',
              '@type': 'Dataset',
              name: `${EDITION.title}: live posting aggregates`,
              description:
                  `Aggregates over ${brand.name}'s own active ${brand.niche.descriptor} job postings ` +
                  `as of ${snapshot.asOf.slice(0, 10)} (${snapshot.inventory.totalActive} active postings). ` +
                  `Describes this job board's listings only. It is not a national census and not a wage survey.`,
              url: PAGE_URL,
              creator: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
              dateModified: snapshot.asOf.slice(0, 10),
              spatialCoverage: 'United States',
              variableMeasured: Object.values(LIVE_SECTION_TITLES),
          }
        : null;
    return { articleSchema, datasetSchema };
}

export default async function StateOfHiring2026Page() {
    const snapshot = await loadHiringReportSnapshot();
    const { articleSchema, datasetSchema } = buildSchemas(snapshot);

    const specialty = snapshot ? summarizeCountGroups(snapshot.bySpecialty) : null;
    const states = snapshot ? summarizeCountGroups(snapshot.byState) : null;
    const remoteShare = snapshot ? computeShare(snapshot.modes.remote, snapshot.modes.total) : null;
    const hybridShare = snapshot ? computeShare(snapshot.modes.hybrid, snapshot.modes.total) : null;
    const onSiteShare = snapshot ? computeShare(snapshot.modes.onSite, snapshot.modes.total) : null;
    const newGradShare = snapshot
        ? computeShare(snapshot.newGradFriendly, snapshot.inventory.totalActive)
        : null;

    const topStates = states ? states.shown.slice(0, STATE_ROWS_SHOWN) : [];
    const remainingStateCount = states
        ? states.total - topStates.reduce((sum, s) => sum + s.count, 0)
        : 0;
    const remainingStateGroups = states
        ? Math.max(0, states.shown.length - topStates.length) + states.otherGroups
        : 0;

    const nationalContextRows = [
        { label: `Median ${brand.niche.short} salary, United States`, stat: STAT_SOURCES.npMedianWageBls },
        { label: `Projected ${brand.niche.short} employment growth`, stat: STAT_SOURCES.blsGrowth2035 },
        { label: 'Full Practice Authority jurisdictions', stat: STAT_SOURCES.fullPracticeStates },
    ];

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
            {datasetSchema && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(datasetSchema)
                            .replace(/</g, '\\u003c')
                            .replace(/>/g, '\\u003e'),
                    }}
                />
            )}

            {/* 1. HERO (cream): the crumbs, the H1 with its year in berry,
                the dateline and the lead at the left; at the right the
                newspaper icon in a blush arch, the reports' bar mark and the
                map icon in a leaf round. No eyebrow above the H1. */}
            <section className="rpx-hero">
                <div className="slr-inner">
                    <div className="rpx-crumbs">
                        <Breadcrumbs
                            items={[
                                { label: 'Home', href: '/' },
                                { label: 'Data Reports', href: REPORTS_HUB_PATH },
                                { label: EDITION.title },
                            ]}
                        />
                    </div>
                    <div className="rpx-hero-grid">
                        <header className="rpx-hero-words">
                            <h1 className="slr-h1">
                                The State of {brand.niche.short} Hiring{' '}
                                <em>{EDITION.year}</em>
                            </h1>
                            <p className="rpx-dateline">
                                First published {formatDay(EDITION.datePublished)}
                                {snapshot && <> · Live figures as of {formatDay(snapshot.asOf)}</>} · Free to
                                quote with attribution:{' '}
                                <Link href="/press" className="slr-link">
                                    how to cite us
                                </Link>
                            </p>
                            <p className="rpx-lead">
                                This report is built from the active {brand.niche.descriptor} postings on{' '}
                                {brand.name}. It describes this board&apos;s listings, not the national{' '}
                                {brand.niche.short} labor market. Where a sample is too small, the report says so
                                instead of showing a figure. National context is cited to the federal and
                                professional sources that publish it.
                            </p>
                            {!snapshot && (
                                <p className="rpx-note">
                                    The live aggregates are unavailable right now, so the sections built from our
                                    listings are hidden. The national context and methodology below still apply.
                                    Reload later for the live figures.
                                </p>
                            )}
                        </header>
                        <div className="rpx-wall rpx-wall-d">
                            <span className="rpx-arch rpx-mat-blush">
                                <BerryIcon name="newspaper" size={240} />
                            </span>
                            <span className="rpx-bars" aria-hidden="true">
                                <span />
                                <span />
                                <span />
                            </span>
                            <span className="rpx-round rpx-mat-leaf">
                                <BerryIcon name="map" size={96} />
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. THE BOARD AT A GLANCE (white): the three counts as a hairline
                row in the serif, rising in turn. */}
            {snapshot && (
                <div className="slr-band slr-on-white">
                    <div className="slr-inner rpx-loose">
                        <Section icon="building" title="The board at a glance" id="inventory">
                            <RevealGroup as="ul" className="slr-figs">
                                {[
                                    { n: snapshot.inventory.totalActive.toLocaleString('en-US'), label: 'Active postings' },
                                    { n: snapshot.inventory.totalEmployers.toLocaleString('en-US'), label: 'Hiring organizations' },
                                    { n: snapshot.inventory.totalStates.toLocaleString('en-US'), label: 'States represented' },
                                ].map((s) => (
                                    <Rise as="li" key={s.label} className="slr-fig">
                                        <span className="slr-fig-value">{s.n}</span>
                                        <span className="slr-fig-label">{s.label}</span>
                                    </Rise>
                                ))}
                            </RevealGroup>
                        </Section>
                    </div>
                </div>
            )}

            {/* 3. THE LIVE BREAKDOWNS (blush), on one white sheet: the
                specialties in berry bars, the states in leaf bars, the work
                modes as rings, the new-grad share set large, the pay table
                ruled. */}
            {snapshot && (
                <div className="slr-band slr-on-blush">
                    <article className="page-card" style={{ ...clayCard, maxWidth: '860px', margin: '0 auto', padding: '48px 40px' }}>
                        <div className="rpx-sheet">
                            {specialty && (
                                <Section icon="stethoscope" title={LIVE_SECTION_TITLES.specialty} id="specialty">
                                    {specialty.total >= REPORT_MIN_SHARE_SAMPLE ? (
                                        <>
                                            <p>
                                                Active postings in each clinical specialty. A posting can match more
                                                than one specialty (and some match none), so the rows overlap and do
                                                not add up to the total:
                                            </p>
                                            <RevealGroup as="ul" className="rpx-barlist">
                                                {specialty.shown.map((row) => (
                                                    <BarRow
                                                        key={row.key}
                                                        label={row.label}
                                                        count={row.count}
                                                        max={specialty.shown[0]?.count ?? 0}
                                                    />
                                                ))}
                                            </RevealGroup>
                                            {/* One grouped specialty reads in the singular all
                                                the way through: no "each", no "combined". */}
                                            {specialty.otherGroups === 1 && (
                                                <p className="rpx-aside">
                                                    {specialty.otherGroups} further specialty has fewer than{' '}
                                                    {REPORT_MIN_GROUP_COUNT} matching postings (
                                                    {specialty.otherCount.toLocaleString('en-US')} in total) and is
                                                    grouped here.
                                                </p>
                                            )}
                                            {specialty.otherGroups > 1 && (
                                                <p className="rpx-aside">
                                                    {specialty.otherGroups} further specialties have fewer than{' '}
                                                    {REPORT_MIN_GROUP_COUNT} matching postings each (
                                                    {specialty.otherCount.toLocaleString('en-US')} combined) and are
                                                    grouped here.
                                                </p>
                                            )}
                                        </>
                                    ) : (
                                        <SampleTooSmallNote what="a specialty breakdown" />
                                    )}
                                </Section>
                            )}

                            {states && (
                                <Section icon="pin" title={LIVE_SECTION_TITLES.state} id="states">
                                    {states.total >= REPORT_MIN_SHARE_SAMPLE ? (
                                        <>
                                            <p>The {Math.min(STATE_ROWS_SHOWN, states.shown.length)} states with the most active postings:</p>
                                            <RevealGroup as="ul" className="rpx-barlist rpx-barlist-leaf">
                                                {topStates.map((row) => (
                                                    <BarRow
                                                        key={row.key}
                                                        label={row.label}
                                                        count={row.count}
                                                        max={topStates[0]?.count ?? 0}
                                                    />
                                                ))}
                                            </RevealGroup>
                                            {remainingStateCount > 0 && (
                                                <p className="rpx-aside">
                                                    The remaining {remainingStateCount.toLocaleString('en-US')} active{' '}
                                                    {remainingStateCount === 1 ? 'posting is' : 'postings are'}{' '}
                                                    {remainingStateGroups === 1
                                                        ? 'in 1 further state'
                                                        : `spread across ${remainingStateGroups} further states`}
                                                    . Per-state detail is on the{' '}
                                                    <Link href="/salary-guide" className="slr-link">
                                                        salary guide
                                                    </Link>{' '}
                                                    and the state job pages.
                                                </p>
                                            )}
                                        </>
                                    ) : (
                                        <SampleTooSmallNote what="a state breakdown" />
                                    )}
                                </Section>
                            )}

                            <Section icon="telehealth" title={LIVE_SECTION_TITLES.mode} id="mode">
                                {remoteShare && hybridShare && onSiteShare ? (
                                    <>
                                        <p>
                                            Of {snapshot.modes.total.toLocaleString('en-US')} active postings, the
                                            share flagged for each work mode (hybrid counts exclude postings
                                            already flagged remote):
                                        </p>
                                        <ul className="rpx-rings">
                                            {[
                                                { share: remoteShare, label: 'Remote' },
                                                { share: hybridShare, label: 'Hybrid' },
                                                { share: onSiteShare, label: 'On-site' },
                                            ].map((s) => (
                                                <li key={s.label} className="rpx-ring">
                                                    <span
                                                        className="rpx-ring-dial"
                                                        style={{ '--share': s.share.pct } as React.CSSProperties}
                                                    >
                                                        <span className="rpx-ring-value">{s.share.pct}%</span>
                                                    </span>
                                                    <span className="rpx-ring-label">{s.label}</span>
                                                    <span className="rpx-ring-sub">
                                                        {s.share.numerator.toLocaleString('en-US')} postings
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                ) : (
                                    <SampleTooSmallNote what="work-mode shares" />
                                )}
                            </Section>

                            <Section icon="graduation" title={LIVE_SECTION_TITLES.newGrad} id="new-grad">
                                {newGradShare ? (
                                    <p className="rpx-dropcap">
                                        <strong className="rpx-dropnum">{newGradShare.pct}%</strong>{' '}
                                        of active postings ({newGradShare.numerator.toLocaleString('en-US')} of{' '}
                                        {newGradShare.denominator.toLocaleString('en-US')}) are flagged open to new
                                        graduates, meaning either an explicit zero-experience requirement or an
                                        employer&apos;s &quot;new grads welcome&quot; flag. Browse them under{' '}
                                        <Link href="/jobs/new-grad" className="slr-link">
                                            new-grad roles
                                        </Link>
                                        .
                                    </p>
                                ) : (
                                    <SampleTooSmallNote what="a new-grad share" />
                                )}
                            </Section>

                            <Section icon="wallet" title={LIVE_SECTION_TITLES.pay} id="pay">
                                <p>
                                    What employers advertise, from postings that state a pay range. Estimated
                                    pay is excluded, and each employer counts once, at the middle of the ranges
                                    it advertises, however many postings it has. A state appears with its median
                                    once at least {BENCHMARK_MIN_EMPLOYERS} employers disclose pay there, and
                                    with its 25th to 75th percentile range once at least{' '}
                                    {BENCHMARK_FULL_MIN_EMPLOYERS} do (the same rules as our{' '}
                                    <Link href="/tools/salary-benchmark" className="slr-link">
                                        salary benchmark tool
                                    </Link>
                                    ). These are advertised ranges on this board, not a wage survey.
                                </p>
                                {snapshot.salary.national ? (
                                    <div className="rpx-table-box">
                                        <table className="phone-stack rpx-table">
                                            <caption>
                                                Median posted pay: the middle of employer-advertised annual ranges on{' '}
                                                {brand.name}, each employer counted once. Employers is the sample size;
                                                postings are shown for context. The 25th to 75th percentile range
                                                appears once at least {BENCHMARK_FULL_MIN_EMPLOYERS} employers in a
                                                scope disclose pay.
                                            </caption>
                                            <thead>
                                                <tr>
                                                    <th scope="col">Scope</th>
                                                    <th scope="col">Median</th>
                                                    <th scope="col">25th to 75th percentile</th>
                                                    <th scope="col">Employers</th>
                                                    <th scope="col">Postings</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {[snapshot.salary.national, ...snapshot.salary.states].map((row) => (
                                                    <tr key={row.scope} className={row.scope === 'National' ? 'rpx-row-lead' : undefined}>
                                                        <th scope="row">{row.scope}</th>
                                                        <td data-label="Median" className="rpx-num">{money(row.median)}</td>
                                                        {/* The range may break at "to" on a tablet, so five
                                                            columns fit the sheet; a range the sample does not
                                                            support names its rule in the caption's muted type. */}
                                                        <td
                                                            data-label="25th to 75th percentile"
                                                            className={row.p25 === null || row.p75 === null ? 'rpx-withheld' : undefined}
                                                        >
                                                            {quartileRangeCell(row)}
                                                        </td>
                                                        <td data-label="Employers">{row.employers.toLocaleString('en-US')}</td>
                                                        <td data-label="Postings">{row.postings.toLocaleString('en-US')}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <SampleTooSmallNote what="an advertised-pay distribution" />
                                )}
                                <p className="rpx-aside">
                                    How many postings disclose pay at all is covered in its own report:{' '}
                                    <Link href="/reports/pay-transparency" className="slr-link">
                                        pay transparency on {brand.name}
                                    </Link>
                                    .
                                </p>
                            </Section>
                        </div>
                    </article>
                </div>
            )}

            {/* 4. NATIONAL CONTEXT (leaf tint): the cited figures as a ruled
                table in a white box. */}
            <div className="slr-band slr-on-leaf">
                <div className="slr-inner rpx-loose">
                    <Section icon="globe" title="National context, cited" id="context">
                        <div className="rpx-table-box rpx-boxed">
                            <table className="phone-stack rpx-table">
                                <caption>National {brand.niche.long} statistics with primary sources.</caption>
                                <thead>
                                    <tr>
                                        <th scope="col">Figure</th>
                                        <th scope="col">Value</th>
                                        <th scope="col">Primary source</th>
                                        <th scope="col">As of</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {nationalContextRows.map((row) => (
                                        <tr key={row.label}>
                                            <th scope="row">{row.label}</th>
                                            <td data-label="Value" className="rpx-num">{row.stat.formatted}</td>
                                            <td data-label="Primary source">
                                                <a href={row.stat.sourceUrl} target="_blank" rel="noopener noreferrer">
                                                    {keepCodesWhole(row.stat.source)}
                                                </a>
                                            </td>
                                            <td data-label="As of" className="rpx-num">{row.stat.asOf}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Section>
                </div>
            </div>

            {/* 5. METHODOLOGY (white): the heading at the left, the ruled list
                with its serif leads and the footer line at the right. */}
            <div className="slr-band slr-on-white">
                <div className="slr-inner rpx-loose rpx-wide">
                    <Section icon="checklist" title="Methodology, and what this report is not" id="methodology">
                        <ul className="slr-method">
                            <li>
                                <strong>Basis.</strong> Every live figure is computed from {brand.name}&apos;s
                                own active postings (published, unexpired, and not flagged for a repeatedly
                                broken link) at the &quot;as of&quot; time shown in the header. Nothing is
                                sampled, imputed, or carried over from a previous run.
                            </li>
                            <li>
                                <strong>This is not a national census.</strong> It describes one job
                                board&apos;s inventory. Postings that were never listed here are invisible
                                to it, and in the posting counts, employers who list many roles here weigh
                                more than those who do not. Pay figures count each employer once.
                            </li>
                            <li>
                                <strong>Not a wage survey.</strong> Pay figures are medians of
                                employer-advertised ranges, which skew toward employers willing to
                                advertise pay at all. Estimated pay is excluded.
                            </li>
                            <li>
                                <strong>Minimum samples.</strong> Percentages appear only over at least{' '}
                                {REPORT_MIN_SHARE_SAMPLE} postings. A distribution row shows on its own only
                                with at least {REPORT_MIN_GROUP_COUNT} postings. A pay row needs at least{' '}
                                {BENCHMARK_MIN_EMPLOYERS} employers that disclose pay for a median, each
                                employer counted once, and at least {BENCHMARK_FULL_MIN_EMPLOYERS} for the
                                25th to 75th percentile range. Below a minimum the section says &quot;sample
                                too small&quot;, and a state below it is left out of the pay table.
                            </li>
                            <li>
                                <strong>National context is republished, not produced.</strong> Those
                                figures come from the cited federal and professional sources, with their
                                dates shown, and every page of this site quotes the same figures.
                            </li>
                            <li>
                                <strong>Editions.</strong> This is the {EDITION.year} edition. Future
                                editions will be published as new pages so that citations of this one keep
                                meaning what they meant.
                            </li>
                        </ul>
                        <p>
                            How our pages are produced and corrected is on the{' '}
                            <Link href="/editorial-policy" className="slr-link">
                                editorial policy
                            </Link>
                            . Citation format and custom cuts are on the{' '}
                            <Link href="/press" className="slr-link">
                                press &amp; data room
                            </Link>
                            . Questions about a figure:{' '}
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
