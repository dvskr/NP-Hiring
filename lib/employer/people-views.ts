/**
 * When a post's views began counting people only (HUMAN_VIEWS_SINCE,
 * lib/people-counting.ts), for the employer readers that set views beside
 * something else.
 *
 * A post that went live on or after that moment has its views, apply clicks
 * and applications over the same days, so a rate made from them (applications
 * or apply clicks per 100 views) is true, and it may stand in a typical rate,
 * an average or a piece of rate advice. An older post's apply clicks and
 * applications cover its whole run while its views start that day: no rate is
 * worked out for it, and where its views show, the views line
 * (viewsNote) says what they count, even before its first view by a person.
 *
 * Pure, with no server import: safe in the browser, the routes and the emails.
 */
import { HUMAN_VIEWS_SINCE, PEOPLE_RATES_FROM } from '@/lib/people-counting';

type DateLike = Date | string | null | undefined;

/**
 * The first moment a post's views and its counts cover the same days
 * (PEOPLE_RATES_FROM): the release went out during HUMAN_VIEWS_SINCE, so a
 * post that went live earlier that day is an older post.
 */
export const PEOPLE_VIEWS_START = new Date(PEOPLE_RATES_FROM);

/** "Dec 16, 2026": the release day, as the views line names it. Noon UTC falls on that day everywhere in the US. */
export const PEOPLE_VIEWS_SINCE_LABEL = new Date(`${HUMAN_VIEWS_SINCE}T12:00:00.000Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
});

function timeOf(value: DateLike): number | null {
    if (value == null) return null;
    const at = value instanceof Date ? value.getTime() : Date.parse(value);
    return Number.isNaN(at) ? null : at;
}

/** Went live at that moment or later: its views and its counts cover the same days. Unknown date: false. */
export function liveSincePeopleCounting(wentLive: DateLike): boolean {
    const at = timeOf(wentLive);
    return at !== null && at >= PEOPLE_VIEWS_START.getTime();
}

/** Went live before that moment: its views start that day, and its earlier views are not shown. Unknown date: false. */
export function liveBeforePeopleCounting(wentLive: DateLike): boolean {
    const at = timeOf(wentLive);
    return at !== null && at < PEOPLE_VIEWS_START.getTime();
}
