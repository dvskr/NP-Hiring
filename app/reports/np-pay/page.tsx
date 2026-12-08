/**
 * /reports/np-pay: the NP Pay Report. What employers advertise for nurse
 * practitioners on live postings, beside the BLS OEWS May 2025 wages for
 * every state, with the data as a CSV.
 *
 * TRUTH RULES (lib/reports/np-pay-model.ts): every live figure is the one
 * salary engine's (each employer counted once; quartiles at 10 or more
 * employers, a median at 5 or more, nothing below); a withheld figure is a
 * sentence, never 0; BLS figures carry their source and vintage; the copy
 * never says "earn" and never "average". The Dataset JSON-LD renders only
 * with the live data, and declares no license until the owner picks one.
 *
 * Revalidates daily (Vercel usage policy), like the CSV route beside it.
 *
 * STYLE: Berry Editorial (2026-12-08; ../reports-berry.css). A cream hero,
 * the H1 beside the lifted infusion-suite scene in an arch, a round with the
 * money icon and the reports' bar mark, the key figures in a hairline row
 * under both; the four breakdowns as ruled tables on one white sheet on
 * blush; the method, the download and the related pages on white.
 */
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import CopyCitation from '@/components/CopyCitation';
import PhoneRowLimit from '@/components/PhoneRowLimit';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { brand } from '@/config/brand';
import { NP_PAY_REPORT, PAY_TRANSPARENCY_REPORT, REPORTS_HUB_PATH } from '@/lib/reports/editions';
import { loadNpPaySnapshot } from '@/lib/reports/np-pay';
import {
    buildNpPayDataset,
    citationText,
    liveMedianCell,
    liveMiddleHalfCell,
    NP_PAY_CSV_PATH,
    usd,
    type NpPayScopeRow,
} from '@/lib/reports/np-pay-model';
import { computeShare, REPORT_MIN_SHARE_SAMPLE } from '@/lib/reports/report-model';
import { BENCHMARK_FULL_MIN_EMPLOYERS, BENCHMARK_MIN_EMPLOYERS } from '@/components/tools/benchmark-model';
import { MAX_RANGE_RATIO, ONE_EMPLOYER_NOTE, SALARY_SANITY_MAX, SALARY_SANITY_MIN, TIER_RULE_NOTE } from '@/lib/salary-report/stats';
import {
    BLS_NATIONAL,
    BLS_OEWS_REFERENCE_PERIOD,
    BLS_STATE_SOURCE_LABEL,
    BLS_STATE_SOURCE_URL,
    formatBlsDollars,
} from '@/lib/salary-guide-bls-states';
import { keepCodesWhole } from '@/components/keep-codes';
import '../../salary-guide/salary-berry.css';
import '../reports-berry.css';

export const revalidate = 86400;

const PAGE_URL = `${brand.baseUrl}${NP_PAY_REPORT.path}`;
const H1 = 'NP Pay Report: What Employers Advertise for Nurse Practitioners';

export const metadata: Metadata = {
    title: { absolute: `${NP_PAY_REPORT.title} | ${brand.name}` },
    description: NP_PAY_REPORT.description,
    alternates: { canonical: PAGE_URL },
    openGraph: { title: NP_PAY_REPORT.title, description: NP_PAY_REPORT.description, url: PAGE_URL, type: 'article', siteName: brand.name },
};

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

/** The hero picture's box: the arch is as tall as the wall is wide. */
const HERO_SCENE_SIZES = '(max-width: 760px) 340px, (max-width: 1023px) 460px, 540px';

/** "November 25, 2026" in UTC, formatted on the server. */
const longDay = (iso: string): string =>
    new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

/** A report section: its icon on a round mat beside its heading and words. */
function Section({ icon, title, id, children }: { icon: BerryIconName; title: string; id: string; children: React.ReactNode }) {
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

/** One key figure in the hero's row: the figure, what it is, and its basis. */
function KeyFigure({ label, value, sub }: { label: string; value: string; sub: string }) {
    return (
        <li className="slr-fig">
            <span className="slr-fig-value">{value}</span>
            <span className="slr-fig-label">{label}</span>
            <span className="rpx-fig-sub">{keepCodesWhole(sub)}</span>
        </li>
    );
}

/**
 * The class of a live cell. A withheld figure prints the rule that unlocks
 * it ("Fewer than 5 employers disclose pay", "At 10 or more employers"), set
 * in the caption's small muted type so it reads as a note, not as a value.
 */
const liveMedianClass = (row: NpPayScopeRow): string | undefined =>
    row.median === null || row.employers === null ? 'rpx-withheld' : undefined;
const liveMiddleHalfClass = (row: NpPayScopeRow): string =>
    row.p25 !== null && row.p75 !== null ? 'rpx-soft' : 'rpx-withheld';

/** A breakdown table: scope, median advertised pay with its n, and the middle half. */
function BreakdownTable({ caption, scopeLabel, rows }: { caption: string; scopeLabel: string; rows: NpPayScopeRow[] }) {
    return (
        <div className="rpx-table-box">
            <table className="phone-fit rpx-table">
                <caption>{caption}</caption>
                <thead>
                    <tr>
                        <th scope="col">{scopeLabel}</th>
                        <th scope="col">Median advertised pay</th>
                        <th scope="col">Middle half</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={`${row.scopeType}-${row.scope}`}>
                            <th scope="row">{row.href ? <Link href={row.href}>{row.scope}</Link> : row.scope}</th>
                            <td className={liveMedianClass(row)}>{liveMedianCell(row)}</td>
                            <td className={liveMiddleHalfClass(row)}>{liveMiddleHalfCell(row)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default async function NpPayReportPage() {
    const snapshot = await loadNpPaySnapshot();
    const dataset = buildNpPayDataset(snapshot, NP_PAY_REPORT.datePublished);
    const asOfLabel = snapshot ? longDay(snapshot.asOf) : null;
    const national = snapshot?.national ?? null;
    const share = snapshot ? computeShare(snapshot.disclosure.disclosed, snapshot.disclosure.total) : null;

    const article = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: NP_PAY_REPORT.title,
        description: NP_PAY_REPORT.description,
        url: PAGE_URL,
        datePublished: NP_PAY_REPORT.datePublished,
        ...(snapshot ? { dateModified: snapshot.asOf.slice(0, 10) } : {}),
        author: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
        publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
        mainEntityOfPage: PAGE_URL,
    };
    const jsonLd = (value: object) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

    return (
        <div className="rpx-page">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(article) }} />
            {dataset && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(dataset) }} />}
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'Data Reports', url: `${brand.baseUrl}${REPORTS_HUB_PATH}` },
                    { name: NP_PAY_REPORT.title, url: PAGE_URL },
                ]}
            />

            {/* 1. HERO (cream): the crumbs, the H1 and its lead at the left; at
                the right the reports' bar mark, a blush round with the money
                icon and the lifted infusion-suite scene in a leaf arch. The
                key figures run under both in a hairline row. */}
            <section className="rpx-hero">
                <div className="slr-inner">
                    <div className="rpx-crumbs">
                        <Breadcrumbs
                            items={[
                                { label: 'Home', href: '/' },
                                { label: 'Data Reports', href: REPORTS_HUB_PATH },
                                { label: NP_PAY_REPORT.title },
                            ]}
                        />
                    </div>
                    <div className="rpx-hero-grid">
                        <div className="rpx-hero-words">
                            <h1 className="slr-h1 rpx-h1-long">{H1}</h1>
                            <p className="rpx-lead">
                                {national && national.postings !== null && national.employers !== null && asOfLabel
                                    ? `Advertised pay on ${national.postings.toLocaleString('en-US')} live postings that state an annual pay range, from ${national.employers.toLocaleString('en-US')} employers, as of ${asOfLabel}. Each employer counts once.`
                                    : `Advertised pay on live nurse practitioner postings, beside the BLS ${BLS_OEWS_REFERENCE_PERIOD} wages for every state. The live figures load from current postings and are recomputed daily.`}
                            </p>
                        </div>
                        <div className="rpx-wall rpx-wall-b">
                            <span className="rpx-bars" aria-hidden="true">
                                <span />
                                <span />
                                <span />
                            </span>
                            <span className="rpx-round rpx-mat-blush">
                                <BerryIcon name="money" size={96} />
                            </span>
                            <div className="rpx-arch rpx-mat-leaf">
                                <Image
                                    src="/images/berry/scenes/oncology.webp"
                                    alt="Watercolour of a nurse practitioner in a white coat talking with a smiling older woman in an infusion chair, an IV pole beside her"
                                    fill
                                    priority
                                    sizes={HERO_SCENE_SIZES}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Key numbers */}
                    <ul className="slr-figs rpx-figs">
                        {national && (
                            <KeyFigure
                                label="Median advertised pay, all live NP postings"
                                value={national.median !== null ? usd(national.median) : 'Not published'}
                                sub={national.median !== null && national.employers !== null
                                    ? `${national.employers} employers disclosing pay${national.p25 !== null && national.p75 !== null ? `; middle half ${usd(national.p25)} to ${usd(national.p75)}` : ''}`
                                    : `Fewer than ${BENCHMARK_MIN_EMPLOYERS} employers disclose pay`}
                            />
                        )}
                        {snapshot && (
                            <KeyFigure
                                label="Live postings that disclose pay"
                                value={share ? `${share.pct}%` : 'Not published'}
                                sub={share
                                    ? `${share.numerator.toLocaleString('en-US')} of ${share.denominator.toLocaleString('en-US')} live postings state a pay range`
                                    : `Published once there are at least ${REPORT_MIN_SHARE_SAMPLE} live postings`}
                            />
                        )}
                        <KeyFigure
                            label={`BLS median annual wage, ${BLS_OEWS_REFERENCE_PERIOD}`}
                            value={formatBlsDollars(BLS_NATIONAL.np.annualMedian)}
                            sub="BLS OEWS, Nurse Practitioners (29-1171), national estimate"
                        />
                    </ul>
                </div>
            </section>

            {/* 2. THE BREAKDOWNS (blush): the state table and the specialty,
                work mode and experience tables, ruled, on one white sheet. */}
            <div className="slr-band slr-on-blush">
                <article className="page-card" style={{ ...clayCard, maxWidth: '920px', margin: '0 auto', padding: '44px 36px' }}>
                    <div className="rpx-sheet">
                        <Section icon="map" title="Advertised pay vs BLS wages by state" id="by-state">
                            <p>
                                Every state and DC, with the BLS median annual wage and its 10th to 90th percentile range beside the median pay employers advertise on live postings here. A live median appears once at least {BENCHMARK_MIN_EMPLOYERS} employers in the state disclose pay.
                            </p>
                            {/* Four columns of figures and notes do not fit a
                                phone's width, so on a phone each state stacks
                                into rows, each figure after its column name. */}
                            <PhoneRowLimit total={snapshot?.states.length ?? 0} noun="rows">
                                <div className="rpx-table-box">
                                    <table className="phone-stack rpx-table">
                                        <caption>
                                            BLS columns: {keepCodesWhole(BLS_STATE_SOURCE_LABEL)}, state estimates. Live columns: {brand.name} postings{asOfLabel ? ` as of ${asOfLabel}` : ''}, each employer counted once.
                                        </caption>
                                        <thead>
                                            <tr>
                                                <th scope="col">State</th>
                                                <th scope="col">BLS median annual wage</th>
                                                <th scope="col">BLS 10th to 90th percentile</th>
                                                <th scope="col">Live advertised median</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(snapshot?.states ?? []).map((row) => (
                                                <tr key={row.scope}>
                                                    <th scope="row">{row.href ? <Link href={row.href}>{row.scope}</Link> : row.scope}</th>
                                                    <td data-label="BLS median annual wage" className="rpx-num">{row.bls ? formatBlsDollars(row.bls.median) : ''}</td>
                                                    <td data-label="BLS 10th to 90th percentile" className="rpx-soft">
                                                        {row.bls ? `${formatBlsDollars(row.bls.p10)} to ${formatBlsDollars(row.bls.p90)}` : ''}
                                                    </td>
                                                    <td data-label="Live advertised median" className={liveMedianClass(row)}>{liveMedianCell(row)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </PhoneRowLimit>
                            {!snapshot && (
                                <p className="rpx-note">
                                    The state table loads with the live figures. The BLS wages for every state are also on the <Link href="/salary-guide#salary-by-state" className="slr-link">salary guide</Link>.
                                </p>
                            )}
                        </Section>

                        {snapshot && (
                            <>
                                <Section icon="stethoscope" title="Advertised pay by specialty" id="by-specialty">
                                    <BreakdownTable caption="Each specialty links its own salary guide. CRNA and CNM pay is reported on those roles' own pages, never in an NP figure." scopeLabel="Specialty" rows={snapshot.specialties} />
                                </Section>

                                <Section icon="briefcase" title="Advertised pay by work mode and employment type" id="by-work-mode">
                                    <BreakdownTable caption="Work mode from each posting's own fields. Rows can overlap: a posting can be remote and full time." scopeLabel="Work mode" rows={snapshot.workModes} />
                                    <BreakdownTable caption="Employment type from the posting's category tags." scopeLabel="Employment type" rows={snapshot.employmentTypes} />
                                </Section>

                                <Section icon="graduation" title="New-grad friendly roles and experience required" id="by-experience">
                                    <BreakdownTable caption="Buckets overlap: a role requiring 5 or more years also requires 3 or more." scopeLabel="Roles" rows={snapshot.experience} />
                                </Section>
                            </>
                        )}
                    </div>
                </article>
            </div>

            {/* 3. METHOD, DOWNLOAD AND RELATED (white): the method as a ruled
                list at the left; the CSV and the citation card, then the
                related pages, in a column at the right. */}
            <div className="slr-band slr-on-white">
                <div className="slr-inner rpx-close">
                    <div className="rpx-loose">
                        <Section icon="checklist" title="Methodology" id="methodology">
                            <ul className="slr-method">
                                <li><strong>The pool.</strong> Live nurse practitioner postings on {brand.name} that state an annual pay range: published, not expired and passing the dead-link check.</li>
                                <li><strong>Left out.</strong> Pay the employer did not state (estimated), contract cadence (hourly, daily or weekly rates), parsing confidence below 0.8, a single figure with no range, a midpoint outside {usd(SALARY_SANITY_MIN)} to {usd(SALARY_SANITY_MAX)}, a range wider than {MAX_RANGE_RATIO} to 1, and roles that are not nurse practitioner roles, including CRNA, CNM and CNS postings.</li>
                                <li><strong>Counting.</strong> {ONE_EMPLOYER_NOTE}</li>
                                <li><strong>Tiers.</strong> {TIER_RULE_NOTE} Three or four employers show as a count only; fewer show nothing.</li>
                                <li><strong>Rounding.</strong> Advertised figures round to the nearest $500.</li>
                                <li><strong>Refresh.</strong> The figures are recomputed once a day from the postings live that day.</li>
                                <li>
                                    <strong>BLS figures.</strong> {keepCodesWhole(BLS_STATE_SOURCE_LABEL)}, national and state estimates (
                                    <a href={BLS_STATE_SOURCE_URL} rel="noopener noreferrer" className="slr-link">BLS state file</a>
                                    ). These are survey estimates of wages paid in jobs people hold, published once a year.
                                </li>
                                <li><strong>Limits.</strong> This report describes this board&apos;s postings only. It is not a census of nurse practitioner jobs, not a survey and not a measure of wages paid.</li>
                            </ul>
                        </Section>
                    </div>

                    <div className="rpx-close-side">
                        <Section icon="document" title="Download and cite" id="download">
                            <p>
                                <a href={NP_PAY_CSV_PATH} className="slr-link" download>Download the data as a CSV</a>: one row per scope, with the tier, the employers behind each figure and the BLS columns for the national and state rows. A withheld figure is an empty cell.
                            </p>
                            <div className="rpx-cite">
                                <h3 className="rpx-cite-title">How to cite</h3>
                                <CopyCitation citation={citationText(asOfLabel ?? longDay(new Date().toISOString()))} />
                                <p className="rpx-aside">
                                    Cite the date you read the figures: the page and the CSV change daily. For press requests, contact {brand.email.press}.
                                </p>
                            </div>
                        </Section>

                        <Section icon="book" title="Related" id="related">
                            <ul className="rpx-related">
                                <li><Link href="/salary-guide">Nurse practitioner salary guide</Link>, with the BLS wage table for every state</li>
                                <li><Link href="/salary-guide#highest-paying-states">Highest paying states for nurse practitioners</Link></li>
                                <li><Link href={PAY_TRANSPARENCY_REPORT.path}>{PAY_TRANSPARENCY_REPORT.title}</Link></li>
                                <li><Link href="/tools/salary-benchmark">Salary benchmark for employers</Link></li>
                            </ul>
                            <p className="rpx-aside">
                                The 25th to 75th percentile range of a scope appears once at least {BENCHMARK_FULL_MIN_EMPLOYERS} employers in it disclose pay.
                            </p>
                        </Section>
                    </div>
                </div>
            </div>
        </div>
    );
}
