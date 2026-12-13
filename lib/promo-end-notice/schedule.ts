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
 *     fewer are left (December 29, 30 or 31), after the notice has finished
 *     and at least MIN_HOURS_NOTICE_TO_REMINDER after it began, so nobody is
 *     sent both on one day.
 *   - Neither starts once the promo is over.
 */
import { config } from '@/lib/config';

export type PromoEndStep = 'notice' | 'reminder';

/** The steps in the order they go out. */
export const PROMO_END_STEPS: readonly PromoEndStep[] = ['notice', 'reminder'];

/** The reminder may start when this many free days or fewer are left, today included: December 29. */
export const REMINDER_FREE_DAYS_LEFT = 3;

/**
 * The least time between the notice's start and the reminder's. The cron runs
 * once a day, so the next run is about 24 hours later; 20 leaves room for a
 * run that starts a little early or one that started late.
 */
export const MIN_HOURS_NOTICE_TO_REMINDER = 20;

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

/** What has already happened, as the ledger says. */
export interface StepState {
    /** When the notice began going out; null before it has. */
    readonly noticeStartedAt: Date | null;
    /** Every notice recipient has been dealt with. */
    readonly noticeFinished: boolean;
    readonly reminderStarted: boolean;
}

/** The step this run may start, or null. A started step is never started again. */
export function stepToStart(state: StepState, now: Date): PromoEndStep | null {
    if (!config.isPromoActive(now)) return null;
    if (state.noticeStartedAt === null) return 'notice';
    if (state.reminderStarted || !state.noticeFinished) return null;
    if (freeDaysLeft(now) > REMINDER_FREE_DAYS_LEFT) return null;
    if (now.getTime() - state.noticeStartedAt.getTime() < MIN_HOURS_NOTICE_TO_REMINDER * HOUR_MS) return null;
    return 'reminder';
}
