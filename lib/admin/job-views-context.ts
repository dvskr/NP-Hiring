/**
 * What the pages say about the views figure, and the Search Console clicks
 * the admin Analytics page shows beside it.
 *
 * A view counts a person who scrolled, tapped or typed on a job page
 * (POST /api/jobs/[id]/track-view, lib/bot-detection.ts), since
 * HUMAN_VIEWS_SINCE. Before that day automated browsers that run page
 * scripts were counted as people. Those older views are kept in the database
 * (jobs.view_count, job_view_events rows with is_bot NULL) and no figure
 * shows them, so a figure on any page counts from that day only, and each
 * says so.
 *
 * No server imports: the pages (client components), the routes and the
 * emails all use it.
 */
import { snapshotDay } from '@/lib/gsc-snapshot-days';

/**
 * The day views began to count people only (YYYY-MM-DD): the release day,
 * set at merge. Every line below reads it.
 */
export const HUMAN_VIEWS_SINCE = '2026-12-16';

/**
 * The first moment a rate may set apply clicks beside views: midnight Central
 * (06:00 UTC) on the day after HUMAN_VIEWS_SINCE, the first full day after
 * the release. Apply clicks keep a post's whole history while its views count
 * from the release, so only a post that went live from here has both over the
 * same days. An older post gets no click-through rate, and no typical rate
 * counts it. If the release moves to another day, move this with
 * HUMAN_VIEWS_SINCE (tests/lib/people-rates.test.ts holds them together).
 */
export const PEOPLE_RATES_FROM = '2026-12-17T06:00:00.000Z';

/** Fewer posts with a rate than this make no typical rate: it would say too much about each one. */
export const MIN_RATED_POSTS = 5;

/** Went live at PEOPLE_RATES_FROM or later, so its views and apply clicks cover the same days. An unknown date: false. */
export function liveSincePeopleCounting(wentLive: Date | string | null | undefined): boolean {
    if (wentLive == null) return false;
    const at = wentLive instanceof Date ? wentLive.getTime() : Date.parse(wentLive);
    return !Number.isNaN(at) && at >= Date.parse(PEOPLE_RATES_FROM);
}

/** Apply clicks per 100 views, to one decimal; 0 with no views. Only for posts whose views and clicks cover the same days. */
export function clickThroughRatePercent(clicks: number, views: number): number {
    return views > 0 ? Math.round((clicks / views) * 1000) / 10 : 0;
}

/**
 * A post's click-through rate, or null where there is none: a post that went
 * live before PEOPLE_RATES_FROM, or one with no views yet. Where there is no
 * number the screens say nothing.
 */
export function postClickThroughRate(wentLive: Date | string | null | undefined, clicks: number, views: number): number | null {
    return liveSincePeopleCounting(wentLive) && views > 0 ? clickThroughRatePercent(clicks, views) : null;
}

/** How many days the Google figure spans. */
export const GOOGLE_CLICKS_DAYS = 7;

/**
 * A gsc_snapshots row captured on day D holds Search Console's totals for D
 * (`today`, usually not processed yet when the cron runs) and for the day six
 * days earlier (`weekAgo`, final by then). See app/api/cron/gsc-health-check.
 */
const WEEK_AGO_OFFSET_DAYS = 6;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface GoogleClicks {
    /** Clicks over the days that were read. */
    clicks: number;
    /** YYYY-MM-DD, the first and last day of the span. */
    from: string;
    to: string;
    days: number;
    /** Days of the span Search Console returned a row for. */
    daysRead: number;
}

export interface SnapshotRow {
    capturedOn: Date;
    raw: unknown;
}

const isoDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/**
 * Search Console's clicks over the newest seven final days the stored rows
 * hold: each row gives the day six days before its capture, so the span ends
 * six days before the newest capture. A day with no row, or one Search
 * Console returned nothing for, is not read (never zero clicks). Null when no
 * day of the span was read: the page then shows no Google line.
 */
export function googleClicksFromSnapshots(rows: readonly SnapshotRow[]): GoogleClicks | null {
    if (rows.length === 0) return null;
    const newestCapture = Math.max(...rows.map((row) => row.capturedOn.getTime()));
    const to = newestCapture - WEEK_AGO_OFFSET_DAYS * DAY_MS;
    const from = to - (GOOGLE_CLICKS_DAYS - 1) * DAY_MS;

    const clicksByDay = new Map<string, number>();
    for (const row of rows) {
        const dayMs = row.capturedOn.getTime() - WEEK_AGO_OFFSET_DAYS * DAY_MS;
        if (dayMs < from || dayMs > to) continue;
        const day = snapshotDay(row.raw, 'weekAgo');
        if (day) clicksByDay.set(isoDay(dayMs), day.clicks);
    }
    if (clicksByDay.size === 0) return null;

    return {
        clicks: [...clicksByDay.values()].reduce((sum, clicks) => sum + clicks, 0),
        from: isoDay(from),
        to: isoDay(to),
        days: GOOGLE_CLICKS_DAYS,
        daysRead: clicksByDay.size,
    };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Dec 3", or "Dec 3, 2026" with the year. Reads the day as written, in no time zone. */
function dayLabel(isoDate: string, withYear: boolean): string {
    const [year, month, day] = isoDate.split('-').map(Number);
    const label = `${MONTHS[month - 1]} ${day}`;
    return withYear ? `${label}, ${year}` : label;
}

/** What a view is, from `since` on, and what happened to the views before it. */
function viewsMeaning(subject: string, since: string): string {
    return `${subject} count people who scrolled, tapped or typed on a job page, since ${dayLabel(since, true)}. Earlier views, which mixed in crawlers, are kept and not shown.`;
}

/** The line under the admin funnel that says what Job Views count. */
export function jobViewsNote(since: string = HUMAN_VIEWS_SINCE): string {
    return viewsMeaning('Job Views', since);
}

/**
 * The same, for employers: under the views figures of the dashboard and the
 * analytics page, and in the emails that report views.
 */
export function employerViewsNote(since: string = HUMAN_VIEWS_SINCE): string {
    return viewsMeaning('Views', since);
}

/** The Search Console line beside it. */
export function googleClicksLine(google: GoogleClicks): string {
    const span = `${dayLabel(google.from, false)} to ${dayLabel(google.to, false)}`;
    const read = google.daysRead < google.days ? ` (${google.daysRead} of ${google.days} days read)` : '';
    return `Google clicks, ${span}${read}: ${google.clicks.toLocaleString('en-US')}.`;
}
