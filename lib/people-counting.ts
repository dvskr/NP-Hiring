import type { Prisma } from '@prisma/client';

/**
 * What every view and apply click figure counts: people only, since
 * migration 20261216c_people_only_counting (HUMAN_VIEWS_SINCE).
 *
 * Views. The job page's view beacon (app/jobs/[slug]/JobViewBeacon.tsx, the
 * reportJobView server action) adds one to jobs.human_view_count, and writes
 * a job_view_events row with is_bot = false, only for a person
 * (lib/bot-detection.ts classifyViewBeacon). Anything else on a live job gets
 * a row with is_bot = true and no count. Rows from before the release have
 * is_bot NULL and mixed crawlers in: no figure reads them, and none reads the
 * retired jobs.view_count.
 *
 * Apply clicks. POST /api/jobs/[id]/track-apply counts a click on a live job
 * in jobs.apply_click_count unless the user agent is a bot's; signed-out
 * clicks count, because applying here needs no account. With analytics
 * consent it writes an apply_clicks row. Rows before the release (is_bot
 * NULL) were already filtered by user agent when written, so they still
 * count; a row flagged as a bot's never does.
 */

/** The day views started counting people only (the release of 20261216c_people_only_counting). */
export const HUMAN_VIEWS_SINCE = '2026-12-16';

/**
 * The first moment a rate may set views beside apply clicks or applications:
 * midnight Central on the first full day after the release, which went out
 * during HUMAN_VIEWS_SINCE. A post that went live earlier that day had views
 * before people-only counting began, so it is treated as an older post, and a
 * period's rates count their clicks and applications from here. If the
 * release moves to another day, move both constants with it.
 */
export const PEOPLE_RATES_FROM = '2026-12-17T06:00:00.000Z';

/** PEOPLE_RATES_FROM as its Central Time day, YYYY-MM-DD. */
export const PEOPLE_RATES_FROM_DAY = '2026-12-17';

/** job_view_events rows that are a person's view. */
export const PERSON_VIEW_EVENT_WHERE: Prisma.JobViewEventWhereInput = {};

/** apply_clicks rows that count: every row except one flagged as a bot's. */
export const COUNTED_APPLY_CLICK_WHERE: Prisma.ApplyClickWhereInput = {};

/** The same two rules for raw SQL, on a table aliased or named as given. */
export const PERSON_VIEW_EVENT_SQL = '"is_bot" = false';
export const COUNTED_APPLY_CLICK_SQL = '("is_bot" IS NULL OR "is_bot" = false)';

/** The longest user agent a view or click row keeps. */
export const MAX_STORED_USER_AGENT_LENGTH = 512;

/** The user agent as a row stores it: trimmed and cut to 512 characters, or null. */
export function storedUserAgent(userAgent: string | null | undefined): string | null {
    const trimmed = userAgent?.trim();
    return trimmed ? trimmed.slice(0, MAX_STORED_USER_AGENT_LENGTH) : null;
}

/** The visitor's two-letter country as Vercel's edge reports it, or null. */
export function edgeCountry(headers: Pick<Headers, 'get'>): string | null {
    const value = headers.get('x-vercel-ip-country')?.trim();
    // Shape first, so a longer value is refused rather than cut to two letters.
    return value && /^[A-Za-z]{2}$/.test(value) ? value.toUpperCase() : null;
}

/**
 * The plain line every views figure carries: what the number counts and since
 * when, so a drop at the release does not read as the post losing interest.
 */
export function viewsNote(sinceLabel: string = 'Dec 16, 2026'): string {
    return `Views count people who scrolled, tapped or typed on a job page, since ${sinceLabel}. Earlier views, which mixed in crawlers, are kept and not shown.`;
}
