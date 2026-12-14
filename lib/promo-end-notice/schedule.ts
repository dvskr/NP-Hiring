/**
 * When the promo-end notice and its reminder may start. Pure: no database,
 * no clock of its own.
 *
 * The promo ends at config.promoEndsAt, midnight in Hawaii (Pacific/Honolulu,
 * the last US zone to leave December 31; lib/config.ts). Days are counted on
 * the calendar there, so "December 29" is never a day on which some US
 * employers are still on December 28.
 *
 *   - The notice starts on the first run while the promo runs.
 *   - The reminder starts once, when REMINDER_FREE_DAYS_LEFT free days or
 *     fewer are left (December 29, 30 or 31), at least
 *     MIN_HOURS_NOTICE_TO_REMINDER after the notice's last recipient was dealt
 *     with, so nobody is sent both on one day, and only between
 *     REMINDER_FIRST_HOUR_UTC and REMINDER_END_HOUR_UTC.
 *   - Neither starts once the promo is over.
 *
 * The cron runs at 15, 17, 19 and 21 UTC (config/cron-schedule.ts).
 */
import { config } from '@/lib/config';

export type PromoEndStep = 'notice' | 'reminder';

/** The steps in the order they go out. */
export const PROMO_END_STEPS: readonly PromoEndStep[] = ['notice', 'reminder'];

/** The reminder may start when this many free days or fewer are left, today included: December 29. */
export const REMINDER_FREE_DAYS_LEFT = 3;

/**
 * The least time between the notice's finish (its last recipient dealt with)
 * and the reminder's start. A notice that finishes at one of the day's runs is
 * followed no earlier than a run the next day.
 */
export const MIN_HOURS_NOTICE_TO_REMINDER = 20;

/**
 * The reminder is started and sent only from 13:00 to 22:00 UTC: every US
 * zone, Hawaii included, is then on the same calendar date, so its count of
 * free days left is true wherever it is read. A run outside those hours (a
 * manual trigger at night) neither starts nor continues it.
 */
export const REMINDER_FIRST_HOUR_UTC = 13;
export const REMINDER_END_HOUR_UTC = 22;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const PROMO_TIME_ZONE = 'Pacific/Honolulu';

const HAWAII_DATE = new Intl.DateTimeFormat('en-US', {
    timeZone: PROMO_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

/** The calendar date of `at` in Hawaii, as a whole number of days since 1970-01-01. */
function hawaiiDayNumber(at: Date): number {
    const parts = HAWAII_DATE.formatToParts(at);
    const part = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((p) => p.type === type)?.value);
    return Date.UTC(part('year'), part('month') - 1, part('day')) / DAY_MS;
}

/**
 * Calendar days on which posting is still free, today included, counted in
 * Hawaii: 3 on December 29, 1 on December 31, 0 once the promo is over.
 */
export function freeDaysLeft(now: Date): number {
    if (!config.isPromoActive(now)) return 0;
    const lastFreeDay = hawaiiDayNumber(new Date(Date.parse(config.promoEndsAt) - 1));
    return lastFreeDay - hawaiiDayNumber(now) + 1;
}

/** True from 13:00 to 22:00 UTC, the hours the reminder may be started and sent. */
export function isReminderHour(now: Date): boolean {
    const hour = now.getUTCHours();
    return hour >= REMINDER_FIRST_HOUR_UTC && hour < REMINDER_END_HOUR_UTC;
}

/** What has already happened, as the ledger says. */
export interface StepState {
    /** When the notice began going out; null before it has. */
    readonly noticeStartedAt: Date | null;
    /** When the notice's last recipient was dealt with (its broadcast's final status); null until then. */
    readonly noticeFinishedAt: Date | null;
    readonly reminderStarted: boolean;
}

/** The step this run may start, or null. A started step is never started again. */
export function stepToStart(state: StepState, now: Date): PromoEndStep | null {
    if (!config.isPromoActive(now)) return null;
    if (state.noticeStartedAt === null) return 'notice';
    if (state.reminderStarted || state.noticeFinishedAt === null) return null;
    if (!isReminderHour(now)) return null;
    if (freeDaysLeft(now) > REMINDER_FREE_DAYS_LEFT) return null;
    if (now.getTime() - state.noticeFinishedAt.getTime() < MIN_HOURS_NOTICE_TO_REMINDER * HOUR_MS) return null;
    return 'reminder';
}
