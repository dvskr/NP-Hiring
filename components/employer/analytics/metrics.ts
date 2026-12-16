/**
 * Employer analytics rules (unit X1). Pure: records and a clock in, figures
 * out. Safe in the route and in the browser.
 *
 * The comparison is per post and fair: a post's rate (applications, or apply
 * clicks, per 100 views) is set beside the median rate of other posts that
 * take applications the same way and have run at least COMPARISON_AFTER_DAYS
 * days. A rate is age-free, so a new post is never measured against weeks of
 * someone else's views; and before day 7 there is no comparison at all.
 *
 * Where there is no number we say nothing: a rate with no views is null, a
 * typical rate from too few posts is null, and the screen leaves both out.
 *
 * Views are people's views (jobs.human_view_count, lib/people-counting.ts),
 * counted since 2026-12-16; the retired view count mixed crawlers in. A post
 * that went live before that day has views from that day only, while its
 * applications and apply clicks cover its whole run, so it gets no rate and
 * no comparison (lib/employer/people-views.ts), as a post with no views does.
 */
import { clickThroughRatePercent } from '@/lib/employer/click-through-rate';
import { statusOf } from '@/lib/employer/dashboard/job-status';
import { liveSincePeopleCounting } from '@/lib/employer/people-views';
import type { AnalyticsPost, AnalyticsPostStatus, AnalyticsResponse, ComparisonVerdict, PostComparison, TypicalRates } from './types';

/** A post is compared once it has been live this many whole days. */
export const COMPARISON_AFTER_DAYS = 7;
/** Fewer posts than this make no typical rate (and would say too much about each one). */
export const MIN_COMPARISON_POSTS = 5;
/** Within this share of the typical rate, either way, a post reads as about typical. */
export const ABOUT_TYPICAL_BAND = 0.2;

const DAY_MS = 24 * 60 * 60 * 1000;

type DateLike = Date | string | null | undefined;

export function toDate(value: DateLike): Date | null {
    if (value == null) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

/** Whole days a post has been up: to now, or to its end date once it has ended. Null when unknown. */
export function daysLive(postedAt: DateLike, endsAt: DateLike, now: Date): number | null {
    const start = toDate(postedAt);
    if (!start) return null;
    const end = toDate(endsAt);
    const stop = end && end.getTime() < now.getTime() ? end : now;
    return Math.max(0, Math.floor((stop.getTime() - start.getTime()) / DAY_MS));
}

/** The 7-day guard: true from the seventh whole day live. */
export function comparisonStarted(days: number | null): boolean {
    return days !== null && days >= COMPARISON_AFTER_DAYS;
}

/** A count per 100 views, to one decimal, capped at 100; null with no views. */
export function conversionPercent(count: number, views: number): number | null {
    return views > 0 ? clickThroughRatePercent(count, views) : null;
}

function median(values: readonly number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/** The median of the known rates, to one decimal; null from fewer than MIN_COMPARISON_POSTS. */
export function typicalRate(rates: readonly (number | null)[]): number | null {
    const known = rates.filter((rate): rate is number => typeof rate === 'number' && Number.isFinite(rate));
    if (known.length < MIN_COMPARISON_POSTS) return null;
    return Math.round(median(known) * 10) / 10;
}

export function verdictOf(rate: number, typical: number): ComparisonVerdict {
    if (typical <= 0) return rate > 0 ? 'above' : 'about';
    const ratio = rate / typical;
    if (ratio > 1 + ABOUT_TYPICAL_BAND) return 'above';
    if (ratio < 1 - ABOUT_TYPICAL_BAND) return 'below';
    return 'about';
}

export function comparisonFor(input: { status: AnalyticsPostStatus; days: number | null; rate: number | null; typical: number | null }): PostComparison {
    if (!comparisonStarted(input.days)) return input.status === 'live' ? { state: 'waiting' } : { state: 'none' };
    if (input.rate === null || input.typical === null) return { state: 'none' };
    return { state: 'ready', rate: input.rate, typical: input.typical, verdict: verdictOf(input.rate, input.typical) };
}

// ─── The state of a post ──────────────────────────────────────────────────

/** The fields that decide a post's state. */
export interface PostState {
    paymentStatus?: string | null;
    isPublished?: boolean | null;
    isManuallyUnpublished?: boolean | null;
    archivedAt?: DateLike;
    adminHoldAt?: DateLike;
    expiresAt?: DateLike;
}

/**
 * The dashboard's own rule (lib/employer/dashboard/job-status.ts statusOf,
 * unit C3): archived, removed, unpaid, paused by the employer, ended, then
 * live or paused. Read from there, so the two screens always agree; a field
 * the route could not read counts as absent.
 */
export function postStatus(post: PostState, now: Date): AnalyticsPostStatus {
    return statusOf(
        {
            paymentStatus: post.paymentStatus ?? '',
            isPublished: post.isPublished === true,
            isManuallyUnpublished: post.isManuallyUnpublished ?? null,
            archivedAt: post.archivedAt ?? null,
            adminHoldAt: post.adminHoldAt ?? null,
            expiresAt: post.expiresAt ?? null,
        },
        now,
    );
}

// ─── A post as the screen gets it ─────────────────────────────────────────

/** One posting's records, as the route reads them. */
export interface PostRecord extends PostState {
    jobId: string;
    employerJobId: string;
    title: string;
    applyOnPlatform: boolean | null | undefined;
    postedAt: DateLike;
    /** People's views (jobs.human_view_count, lib/people-counting.ts): every views figure and rate here reads it. */
    humanViewCount: number | null | undefined;
    applyClickCount: number | null | undefined;
    /** Applications received; read for Easy Apply posts only. */
    applications: number | null | undefined;
}

const count = (value: number | null | undefined): number => (typeof value === 'number' && value > 0 ? value : 0);

const noComparison = (): PostComparison => ({ state: 'none' });

export function analyticsPostOf(record: PostRecord, typical: TypicalRates | null, now: Date): AnalyticsPost {
    const status = postStatus(record, now);
    const days = daysLive(record.postedAt, record.expiresAt, now);
    const views = count(record.humanViewCount);
    // A rate only where the views and the count cover the same days; an older post has none, and so no comparison.
    const rated = liveSincePeopleCounting(record.postedAt);
    const base = {
        id: record.jobId,
        employerJobId: record.employerJobId,
        title: record.title,
        status,
        postedAt: toDate(record.postedAt)?.toISOString() ?? null,
        views,
    };
    if (record.applyOnPlatform === true) {
        const applications = count(record.applications);
        const rate = rated ? conversionPercent(applications, views) : null;
        const comparison = rated ? comparisonFor({ status, days, rate, typical: typical?.easyApply ?? null }) : noComparison();
        return { ...base, applyMethod: 'easy_apply', applications, viewsToApplications: rate, comparison };
    }
    const clicks = count(record.applyClickCount);
    const rate = rated ? conversionPercent(clicks, views) : null;
    const comparison = rated ? comparisonFor({ status, days, rate, typical: typical?.external ?? null }) : noComparison();
    return { ...base, applyMethod: 'external', clicks, ctr: rate, comparison };
}

// ─── The list ─────────────────────────────────────────────────────────────

const postedTime = (post: AnalyticsPost): number => toDate(post.postedAt)?.getTime() ?? 0;

/** Live posts first, then the rest; newest first within each. */
export function orderPosts(posts: readonly AnalyticsPost[]): AnalyticsPost[] {
    return [...posts].sort((a, b) => {
        const live = Number(b.status === 'live') - Number(a.status === 'live');
        return live !== 0 ? live : postedTime(b) - postedTime(a);
    });
}

export function postsByMethod(posts: readonly AnalyticsPost[]): { easyApply: AnalyticsPost[]; external: AnalyticsPost[] } {
    return {
        easyApply: posts.filter((post) => post.applyMethod === 'easy_apply'),
        external: posts.filter((post) => post.applyMethod === 'external'),
    };
}

export interface AnalyticsTotals {
    views: number;
    /** Over Easy Apply posts; null when there are none. */
    applications: number | null;
    /** Over posts on the employer's site; null when there are none. */
    siteClicks: number | null;
}

export function totalsOf(posts: readonly AnalyticsPost[]): AnalyticsTotals {
    const { easyApply, external } = postsByMethod(posts);
    const sum = (list: AnalyticsPost[], pick: (post: AnalyticsPost) => number | undefined) => list.reduce((total, post) => total + (pick(post) ?? 0), 0);
    return {
        views: sum([...posts], (post) => post.views),
        applications: easyApply.length > 0 ? sum(easyApply, (post) => post.applications) : null,
        siteClicks: external.length > 0 ? sum(external, (post) => post.clicks) : null,
    };
}

// ─── Reading the route's answer ───────────────────────────────────────────

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The route's answer, or null for anything else (an error body, a page, nothing). */
export function readAnalyticsResponse(value: unknown): AnalyticsResponse | null {
    if (!isRecord(value) || !isRecord(value.summary)) return null;
    if (typeof value.hasPosts !== 'boolean' || typeof value.hasLivePost !== 'boolean') return null;
    if (value.jobs !== undefined && !Array.isArray(value.jobs)) return null;
    return { ...(value as unknown as AnalyticsResponse), jobs: (value.jobs as AnalyticsPost[] | undefined) ?? [] };
}
