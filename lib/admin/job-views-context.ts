/**
 * What the admin Analytics page says beside its Job Views figure.
 *
 * Until 2026-11-21 a view was written by the job page's render, so crawlers
 * and link checkers were counted with people. Since then the visitor's
 * browser reports it (POST /api/jobs/[id]/track-view), which counts people
 * only, and the daily figure fell sharply with no change in visits. A total
 * that reaches back past that day mixes the two counts and reads as lost
 * traffic.
 *
 * So the page names the day the count changed, says when the period on screen
 * still includes the older count, and shows Search Console's clicks beside
 * it: a figure whose meaning never changed.
 *
 * No server imports: the pages (client components) and the route both use it.
 */
import { snapshotDay } from '@/lib/gsc-snapshot-days';

/** The first full Central Time day counted from browsers only (the change went live mid afternoon on Nov 21). */
export const JOB_VIEWS_PEOPLE_ONLY_SINCE = '2026-11-22';

/** Midnight Central on that day. November is standard time, UTC-6. */
const PEOPLE_ONLY_SINCE_MS = Date.parse(`${JOB_VIEWS_PEOPLE_ONLY_SINCE}T06:00:00Z`);

export interface JobViewsCounting {
    /** YYYY-MM-DD, a Central Time day. */
    peopleOnlySince: string;
    /** The period on screen starts before that day, so its total also holds crawler views. */
    periodIncludesEarlierDays: boolean;
}

/** `periodStart` is the first instant of the period the page totals. */
export function jobViewsCounting(periodStart: Date): JobViewsCounting {
    return {
        peopleOnlySince: JOB_VIEWS_PEOPLE_ONLY_SINCE,
        periodIncludesEarlierDays: periodStart.getTime() < PEOPLE_ONLY_SINCE_MS,
    };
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

/** The line under the funnel that says what Job Views count. */
export function jobViewsNote(counting: JobViewsCounting): string {
    const since = `Job Views count people only since ${dayLabel(counting.peopleOnlySince, true)}.`;
    return counting.periodIncludesEarlierDays
        ? `${since} This period starts before that date, so its total also includes crawler views.`
        : since;
}

/** The Search Console line beside it. */
export function googleClicksLine(google: GoogleClicks): string {
    const span = `${dayLabel(google.from, false)} to ${dayLabel(google.to, false)}`;
    const read = google.daysRead < google.days ? ` (${google.daysRead} of ${google.days} days read)` : '';
    return `Google clicks, ${span}${read}: ${google.clicks.toLocaleString('en-US')}.`;
}
