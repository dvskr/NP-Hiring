'use client';

/**
 * Analytics, as components/employer/analytics draws it today: the mint band
 * with "How your posts are doing" and the page's title, the console with the
 * figures across the posts (Views the large one, then Applications) and
 * Export CSV, then a section per way of applying: its centred heading, its
 * legend, and a white sheet with a row per post (the post and its state, its
 * views as a bar on one scale for every post, its count, its rate) and the
 * same figures as a table under a disclosure; then How we compare.
 *
 * Every figure is the sample's own (sample-jobs.ts, counted from the day each
 * post went live) and every rule the page's: a figure shows only above zero,
 * the rate is applications per 100 views to one decimal
 * (lib/employer/click-through-rate.ts), and a post that sends candidates to
 * the practice's own site sits in the second section, its apply clicks
 * counted instead. The page sets a post's rate beside the median of other
 * posts on NP Hiring: that median is a figure about the site, so the demo
 * draws no comparison and invents none. It shows each post as the page shows
 * one before a comparison exists, and How we compare says how it works.
 *
 * Brio thinks over the figures and holds up the card when the table opens.
 */
import { useEffect, useState } from 'react';
import { ArrowRight, CalendarX2, ChevronDown, CircleCheck, CirclePause, Download } from 'lucide-react';
import { clickThroughRatePercent } from '@/lib/employer/click-through-rate';
import {
    ANALYTICS_EYEBROW,
    ANALYTICS_LEDE,
    ANALYTICS_TITLE,
    EXPORT_LABEL,
    FIGURE_WORDS,
    HOW_WE_COMPARE_SUMMARY,
    LEGEND_WORDS,
    NEXT_STEP_WORDS,
    SECTION_WORDS,
    TABLE_VIEW,
    TOTALS_HEADING,
    figureText,
    howWeCompareText,
    percentText,
} from '@/components/employer/analytics/copy';
import { statusOf } from '@/lib/employer/dashboard/job-status';
import { postedText } from '@/lib/employer/post-checklist/copy';
import { displayJobTitle } from '@/lib/display-job-title';
import { USAGE } from '@/components/product-demo/employer/sample';
import { JOBS, applicationsOf, lifetime, postRecord, postedOn, type DemoJob } from '@/components/product-demo/employer/sample-jobs';
import { band, consolePanel, sectionHead } from '@/components/product-demo/employer/desk';
import type { ScreenProps } from '@/components/product-demo/employer/types';
import { useTourRestart } from '@/components/product-demo/employer/use-tour-restart';

interface Row {
    readonly job: DemoJob;
    readonly status: 'live' | 'paused' | 'ended';
    readonly views: number;
    /** Applications on an Easy Apply post, apply clicks to the site on the other. */
    readonly count: number;
    readonly rate: number;
}

const STATE_ICON = { live: <CircleCheck size={14} aria-hidden />, paused: <CirclePause size={14} aria-hidden />, ended: <CalendarX2 size={14} aria-hidden /> } as const;
const STATE_WORD = { live: 'Live', paused: 'Paused', ended: 'Ended' } as const;
const STATE_TONE = { live: 'teal', paused: 'apricot', ended: 'neutral' } as const;

export function ScreenAnalytics({ autoplay, onPose, onAnnounce, onUsage, onGo, onPath, today }: ScreenProps) {
    const [tableOpen, setTableOpen] = useState(false);
    const [compareOpen, setCompareOpen] = useState(false);

    useEffect(() => {
        onPose('think');
        onUsage(USAGE.afterInMail);
        onPath(null);
    }, [onPose, onUsage, onPath]);

    useTourRestart(autoplay, () => {
        setTableOpen(false);
        setCompareOpen(false);
        onPose('think');
        onUsage(USAGE.afterInMail);
        onPath(null);
    });

    // Live first, then newest first, as the page orders a section (analytics/metrics.ts).
    const rows: Row[] = JOBS.map((job): Row => {
        const stats = lifetime(job);
        const record = postRecord(job, today);
        const raw = statusOf(record, today);
        const status = raw === 'paused' ? 'paused' : raw === 'live' ? 'live' : 'ended';
        const count = job.external ? stats.clicks : applicationsOf(job).total;
        return { job, status, views: stats.views, count, rate: clickThroughRatePercent(count, stats.views) };
    }).sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live') || a.job.postedDaysAgo - b.job.postedDaysAgo);
    const easy = rows.filter((r) => !r.job.external);
    const site = rows.filter((r) => r.job.external);
    // One scale for every post on the page, across both sections.
    const most = Math.max(1, ...rows.map((r) => r.views));
    const totals = {
        views: rows.reduce((sum, r) => sum + r.views, 0),
        applications: easy.reduce((sum, r) => sum + r.count, 0),
        clicks: site.reduce((sum, r) => sum + r.count, 0),
    };

    function toggleTable() {
        setTableOpen(!tableOpen);
        if (!tableOpen) onPose('card');
    }

    const figures = [
        { id: 'views', label: FIGURE_WORDS.views, value: totals.views, big: true },
        { id: 'applications', label: FIGURE_WORDS.applications, value: totals.applications, big: false },
        { id: 'clicks', label: FIGURE_WORDS.siteClicks, value: totals.clicks, big: false },
    ].filter((f) => f.value > 0);

    const across = consolePanel(
        <div className="edn-console">
            <p className="edn-console-title">{TOTALS_HEADING}</p>
            <span className="edn-totals">
                {figures.map((f) => (
                    <span key={f.id} className="edn-total" data-big={f.big ? '' : undefined} data-tour={f.big ? 'analytics-views' : undefined}>
                        <span className="edn-total-label">{f.label}</span>
                        <span className="edn-total-value">{figureText(f.value)}</span>
                    </span>
                ))}
            </span>
            <button type="button" className="edk-key edk-key-sm edn-export" data-variant="secondary" onClick={() => onAnnounce('In the demo, nothing downloads.')}>
                <Download size={16} aria-hidden /> {EXPORT_LABEL}
            </button>
        </div>,
    );

    const row = (r: Row, external: boolean, index: number) => (
        <li key={r.job.id} className="edn-row">
            <span className="edn-post">
                <span className="edn-post-title">{displayJobTitle(r.job.title)}</span>
                <span className="edn-post-meta">
                    <span className="edk-pill" data-tone={STATE_TONE[r.status]}>
                        {STATE_ICON[r.status]}
                        {STATE_WORD[r.status]}
                    </span>
                    <span>{postedText(postedOn(r.job, today))}</span>
                    {/* The post's next step, on the same line here so both rows stay above a 900px laptop's fold. */}
                    {!external && r.count > 0 ? (
                        <button type="button" className="edk-link edn-next" onClick={() => onGo('applicants')}>
                            {NEXT_STEP_WORDS.openApplicants} <ArrowRight size={14} aria-hidden />
                        </button>
                    ) : null}
                </span>
            </span>
            <span className="edn-views" data-tour={index === 0 && !external ? 'analytics-bar' : undefined}>
                <span className="edn-cell-label">{FIGURE_WORDS.views}</span>
                <span className="edn-bar-line">
                    <span className="edn-bar" style={{ width: `calc(${Math.round((r.views / most) * 100)}% * 0.82)` }} aria-hidden />
                    {r.views > 0 ? <span className="edn-bar-num">{figureText(r.views)}</span> : null}
                </span>
            </span>
            <span className="edn-count">
                <span className="edn-cell-label">{external ? FIGURE_WORDS.siteClicks : FIGURE_WORDS.applications}</span>
                {r.count > 0 ? figureText(r.count) : null}
            </span>
            <span className="edn-rate">
                <span className="edn-cell-label">{external ? FIGURE_WORDS.viewsToClicks : FIGURE_WORDS.viewsToApplications}</span>
                {r.count > 0 && r.rate > 0 ? percentText(r.rate) : null}
            </span>
        </li>
    );

    const section = (list: readonly Row[], external: boolean) => (
        <div className="edn-section" key={external ? 'site' : 'easy'} data-kind={external ? 'site' : 'easy'}>
            {sectionHead(SECTION_WORDS[external ? 'external' : 'easy_apply'].title, SECTION_WORDS[external ? 'external' : 'easy_apply'].description)}
            <p className="edn-legend" aria-label={LEGEND_WORDS.label}>
                <span className="edn-legend-bar" aria-hidden /> {LEGEND_WORDS.views}
            </p>
            <div className="edk-sheet edn-sheet">
                <div className="edn-head" aria-hidden>
                    <span>{FIGURE_WORDS.post}</span>
                    <span>{FIGURE_WORDS.views}</span>
                    <span>{external ? FIGURE_WORDS.siteClicks : FIGURE_WORDS.applications}</span>
                    <span>{external ? FIGURE_WORDS.viewsToClicks : FIGURE_WORDS.viewsToApplications}</span>
                </div>
                <ul className="edn-rows">{list.map((r, i) => row(r, external, i))}</ul>
                {!external ? (
                    <div className="edn-table-wrap">
                        <button type="button" className="edn-disclose" data-tour="analytics-table" aria-expanded={tableOpen} onClick={toggleTable}>
                            {TABLE_VIEW} <ChevronDown size={16} aria-hidden />
                        </button>
                        {tableOpen ? (
                            <table className="edn-table">
                                <thead>
                                    <tr>
                                        <th scope="col">{FIGURE_WORDS.post}</th>
                                        <th scope="col">{FIGURE_WORDS.views}</th>
                                        <th scope="col">{FIGURE_WORDS.applications}</th>
                                        <th scope="col">{FIGURE_WORDS.viewsToApplications}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {list.map((r) => (
                                        <tr key={r.job.id}>
                                            <th scope="row">{displayJobTitle(r.job.title)}</th>
                                            <td>{r.views > 0 ? figureText(r.views) : ''}</td>
                                            <td>{r.count > 0 ? figureText(r.count) : ''}</td>
                                            <td>{r.count > 0 && r.rate > 0 ? percentText(r.rate) : ''}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : null}
                    </div>
                ) : null}
            </div>
        </div>
    );

    return (
        <div className="ed-s ed-desk edn">
            {band({ art: '/illustrations/analytics/analytics-band.webp', eyebrow: ANALYTICS_EYEBROW, title: ANALYTICS_TITLE, lede: ANALYTICS_LEDE, children: across })}
            <div className="edk-paper edn-report" data-stagger="">
                {easy.length > 0 ? section(easy, false) : null}
                {site.length > 0 ? section(site, true) : null}
                <div className="edn-compare">
                    <button type="button" className="edn-disclose" data-tour="analytics-compare" aria-expanded={compareOpen} onClick={() => setCompareOpen(!compareOpen)}>
                        {HOW_WE_COMPARE_SUMMARY} <ChevronDown size={18} aria-hidden />
                    </button>
                    {compareOpen ? howWeCompareText().map((line) => <p key={line}>{line}</p>) : null}
                </div>
            </div>
        </div>
    );
}
