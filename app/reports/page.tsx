/**
 * /reports — hub for the data-report surfaces (P5 A7/A8).
 *
 * Cards render from ALL_REPORTS in lib/reports/editions.ts — the same
 * array the CollectionPage JSON-LD derives from — so the hub can never
 * advertise a report that has no config, and the schema can never claim a
 * report the visible page does not show.
 *
 * TRUTH RULES: the hub types no figure of its own. The publishing floors
 * in the methods block are interpolated from the constants the queries
 * gate on (lib/reports/report-model.ts, and the salary engine's employer
 * tiers through components/tools/benchmark-model.ts),
 * so the prose cannot describe a floor the code stopped using; and the one
 * live line comes from the same cache()d `loadHiringReportSnapshot` the
 * annual report renders from, so the hub and the report can never print
 * different totals. A hub that RETYPED "N postings" would go stale the hour
 * after it deployed, which is why nothing here is a literal.
 *
 * STYLE: Berry Editorial (2026-12-08; reports-berry.css). A cream hero,
 * the H1 beside the lifted clinic scene in an arch, a round with the chart
 * icon and the reports' bar mark; the reports on white, the current State
 * of Hiring edition as the lead story beside a ruled column of the others;
 * the small-sample method on leaf tint.
 */
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { brand } from '@/config/brand';
import {
    ALL_REPORTS,
    CURRENT_STATE_OF_HIRING_EDITION,
    NP_PAY_REPORT,
    PAY_TRANSPARENCY_REPORT,
    REPORTS_HUB_PATH,
} from '@/lib/reports/editions';
import {
    REPORT_MIN_GROUP_COUNT,
    REPORT_MIN_SHARE_SAMPLE,
    TREND_MIN_MONTHS,
    TREND_MIN_MONTH_SAMPLE,
} from '@/lib/reports/report-model';
import { BENCHMARK_FULL_MIN_EMPLOYERS, BENCHMARK_MIN_EMPLOYERS } from '@/components/tools/benchmark-model';
import { loadHiringReportSnapshot } from '@/lib/reports/queries';
import { formatCount } from '@/lib/display-text';
import { RevealGroup, Rise } from '../salary-guide/berry-reveal';
import '../salary-guide/salary-berry.css';
import './reports-berry.css';

/**
 * Live aggregates refresh hourly, the same cadence as /press and both
 * report pages. Without this the hub would be fully static and its one
 * live line would freeze at build time.
 */
export const revalidate = 3600;

const PAGE_URL = `${brand.baseUrl}${REPORTS_HUB_PATH}`;
const PAGE_TITLE = `${brand.niche.short} Hiring Data Reports`;
const PAGE_DESCRIPTION =
    `Data reports built from ${brand.name}'s own ${brand.niche.descriptor} job postings: ` +
    ALL_REPORTS.map((r) => r.title.toLowerCase()).join('; ') +
    `. Every figure has a minimum sample and a source.`;

export const metadata: Metadata = {
    // P7 runtime fix D7: root layout template appends `| ${brand.name}`.
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    alternates: { canonical: PAGE_URL },
    robots: { index: true, follow: true },
    openGraph: {
        title: PAGE_TITLE,
        description: PAGE_DESCRIPTION,
        type: 'website',
        url: PAGE_URL,
        images: [
            {
                url: `${brand.baseUrl}/api/og?title=${encodeURIComponent(PAGE_TITLE)}&type=page`,
                width: 1200,
                height: 630,
                alt: PAGE_TITLE,
            },
        ],
    },
};

/** Each report's icon from the site's own family, keyed by the report it is. */
const REPORT_ICONS: Readonly<Record<string, BerryIconName>> = {
    [CURRENT_STATE_OF_HIRING_EDITION.slug]: 'newspaper',
    [PAY_TRANSPARENCY_REPORT.slug]: 'pay-transparency',
    [NP_PAY_REPORT.slug]: 'money',
};
/** A report added to the array before it has an icon of its own. */
const DEFAULT_REPORT_ICON: BerryIconName = 'chart';

/** The hero picture's box: the arch is as tall as the wall is wide. */
const HERO_SCENE_SIZES = '(max-width: 760px) 340px, (max-width: 1023px) 460px, 540px';

export default async function ReportsHubPage() {
    // The one live line on the hub. `loadHiringReportSnapshot` is the same
    // cache()d loader the annual report uses, so the hub cannot print a
    // different total from the report it links to; it resolves to null
    // during `next build` and on a repeated query failure, in which case
    // the sentence is simply absent (the /press pattern: omit, never pad).
    const snapshot = await loadHiringReportSnapshot();

    // CollectionPage schema derives from the SAME array the cards render
    // from, escaped with the repo's < pattern.
    const collectionSchema = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: PAGE_TITLE,
        url: PAGE_URL,
        description: PAGE_DESCRIPTION,
        publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
        hasPart: ALL_REPORTS.map((report) => ({
            '@type': 'Article',
            headline: report.title,
            url: `${brand.baseUrl}${report.path}`,
            datePublished: report.datePublished,
        })),
    };

    return (
        <div className="rpx-page">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(collectionSchema)
                        .replace(/</g, '\\u003c')
                        .replace(/>/g, '\\u003e'),
                }}
            />

            {/* 1. HERO (cream): the crumbs, the H1 and its lead at the left;
                at the right the lifted clinic scene in an apricot arch, a
                blush round with the chart icon and the reports' bar mark.
                No eyebrow above the H1. */}
            <section className="rpx-hero">
                <div className="slr-inner">
                    <div className="rpx-crumbs">
                        <Breadcrumbs
                            items={[
                                { label: 'Home', href: '/' },
                                { label: 'Data Reports' },
                            ]}
                        />
                    </div>
                    <div className="rpx-hero-grid">
                        <div className="rpx-hero-words">
                            <h1 className="slr-h1">
                                What our own listings <em>show</em>
                            </h1>
                            <p className="rpx-lead">
                                Reports built from {brand.name}&apos;s own {brand.niche.descriptor} postings, with live
                                figures, sample limits stated, and national context cited to primary sources. Free to
                                quote with attribution via our{' '}
                                <Link href="/press" className="slr-link">
                                    press &amp; data room
                                </Link>
                                .
                            </p>
                        </div>
                        <div className="rpx-wall rpx-wall-a">
                            <div className="rpx-arch rpx-mat-apricot">
                                <Image
                                    src="/images/berry/scenes/va.webp"
                                    alt="Watercolour of a nurse practitioner in navy scrubs talking with an older man in a plaid shirt, an American flag standing between their chairs"
                                    fill
                                    priority
                                    sizes={HERO_SCENE_SIZES}
                                />
                            </div>
                            <span className="rpx-round rpx-mat-blush">
                                <BerryIcon name="chart" size={96} />
                            </span>
                            <span className="rpx-bars" aria-hidden="true">
                                <span />
                                <span />
                                <span />
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. THE REPORTS (white): the current edition as the lead story
                beside a ruled column of the others, all from ALL_REPORTS.
                They rise in turn as the band arrives. */}
            <section className="slr-band slr-on-white">
                <div className="slr-inner">
                    <RevealGroup as="ul" className="rpx-shelf">
                        {ALL_REPORTS.map((report, i) => {
                            const icon = REPORT_ICONS[report.slug] ?? DEFAULT_REPORT_ICON;
                            return i === 0 ? (
                                <Rise as="li" key={report.slug}>
                                    <Link href={report.path} className="rpx-story">
                                        <span className="rpx-story-mat">
                                            <BerryIcon name={icon} size={96} />
                                        </span>
                                        <h2 className="rpx-story-title">{report.title}</h2>
                                        <p className="rpx-story-desc">{report.description}</p>
                                        <span className="slr-btn rpx-story-go">
                                            Read the report
                                            <span className="slr-btn-arrow" aria-hidden="true">
                                                <ArrowUpRight size={18} />
                                            </span>
                                        </span>
                                    </Link>
                                </Rise>
                            ) : (
                                <Rise as="li" key={report.slug}>
                                    <Link href={report.path} className="rpx-row">
                                        <span className="rpx-row-mat">
                                            <BerryIcon name={icon} size={56} />
                                        </span>
                                        <div>
                                            <h2 className="rpx-row-title">{report.title}</h2>
                                            <p className="rpx-row-desc">{report.description}</p>
                                            <span className="rpx-row-read">Read the report</span>
                                        </div>
                                        <span className="slr-go" aria-hidden="true">
                                            <ArrowUpRight size={18} />
                                        </span>
                                    </Link>
                                </Rise>
                            );
                        })}
                    </RevealGroup>
                </div>
            </section>

            {/* 3. METHODS (leaf tint): the heading with its icon at the left,
                the words at the right. Every threshold below is interpolated
                from the constant the queries actually gate on, so the
                paragraph cannot describe a floor the code stopped using. */}
            <section aria-labelledby="reports-methods-heading" className="slr-band slr-on-leaf">
                <div className="slr-inner rpx-split">
                    <div>
                        <span className="slr-mat rpx-split-mat">
                            <BerryIcon name="checklist" size={64} />
                        </span>
                        <h2 id="reports-methods-heading" className="slr-h2">
                            How these reports handle <em>small samples</em>
                        </h2>
                    </div>
                    <div className="rpx-prose">
                        <p>
                            Every figure is computed from {brand.name}&apos;s own active postings, and each kind
                            of figure needs a minimum sample before it is published. A rate is published as a
                            percentage only when its denominator reaches {REPORT_MIN_SHARE_SAMPLE} postings.
                            Below that the report shows the counts themselves. A row in a breakdown is named
                            only at {REPORT_MIN_GROUP_COUNT} or more postings, and the smaller rows fold into a
                            single remainder line. A month joins the
                            pay disclosure trend only at {TREND_MIN_MONTH_SAMPLE} or more postings added that
                            month, and a trend is drawn only once{' '}
                            {formatCount(TREND_MIN_MONTHS, 'such month')} exist. A pay figure is a median of
                            advertised pay, published once at least {BENCHMARK_MIN_EMPLOYERS} employers disclose
                            pay, each employer counted once at the middle of the ranges it advertises, and the
                            25th to 75th percentile range appears once at least {BENCHMARK_FULL_MIN_EMPLOYERS}{' '}
                            do. Pay we estimated rather than the employer stated is excluded from that sample.
                        </p>
                        <p>
                            Where a sample is below its floor, the report says so in place of the number. The
                            current partial month is excluded from every trend, because a half month of
                            postings reads as a decline that has not happened. These are counts of what
                            employers posted here, not a census of the profession.
                        </p>
                        {snapshot && (
                            <p className="rpx-snapshot">
                                Current snapshot: {formatCount(snapshot.inventory.totalActive, 'active posting')}{' '}
                                from {formatCount(snapshot.inventory.totalEmployers, 'employer')} across{' '}
                                {formatCount(snapshot.inventory.totalStates, 'state')}.
                            </p>
                        )}
                        <p className="rpx-small">
                            Full methodology lives on each report and on the{' '}
                            <Link href="/press" className="slr-link">
                                press &amp; data room
                            </Link>
                            . Custom cuts:{' '}
                            <a href={`mailto:${brand.email.press}`} className="slr-link">
                                {brand.email.press}
                            </a>
                            .
                        </p>
                    </div>
                </div>
            </section>
        </div>
    );
}
