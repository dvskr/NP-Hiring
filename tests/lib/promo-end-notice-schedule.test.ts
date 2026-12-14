/**
 * When the promo-end notice and its reminder may start (lib/promo-end-notice/schedule.ts).
 *
 * The notice starts on the first run after the owner approves it, whatever the
 * date, while the promo runs. The reminder starts once, from December 29
 * (three free days left, counted in Hawaii, the zone the promo ends in), only
 * after the notice has finished and 20 hours after its finish, only from 13:00
 * to 22:00 UTC, and never once the promo is over. The edges the spec names are
 * pinned here: December 28, December 29, December 31 late in the evening in
 * Hawaii, and January 1. (tests/lib/promo-end-notice-schedule-hours.test.ts
 * holds the hours and the wait from the finish.)
 */
import { describe, it, expect } from 'vitest';
import { config } from '@/lib/config';
import {
    MIN_HOURS_NOTICE_TO_REMINDER,
    REMINDER_FREE_DAYS_LEFT,
    freeDaysLeft,
    stepToStart,
    type StepState,
} from '@/lib/promo-end-notice/schedule';

const at = (iso: string): Date => new Date(iso);
const PROMO_END = Date.parse(config.promoEndsAt);

/** The runs are at 15, 17, 19 and 21 UTC: 15:00 is 10 am Eastern, 5 am in Hawaii. */
const NOTICE_DAY = at('2026-12-16T15:00:00.000Z');
const DEC_28 = at('2026-12-28T15:00:00.000Z');
const DEC_29 = at('2026-12-29T15:00:00.000Z');
const DEC_30 = at('2026-12-30T15:00:00.000Z');
/** The last run of the free period: 11 am on December 31 in Hawaii. */
const DEC_31_LAST_RUN = at('2026-12-31T21:00:00.000Z');
/** 11:30 pm on December 31 in Hawaii, the last free half hour anywhere in the US. */
const DEC_31_LATE_HAWAII = at('2027-01-01T09:30:00.000Z');
const JAN_1 = at('2027-01-01T15:00:00.000Z');

const NOTHING_STARTED: StepState = { noticeStartedAt: null, noticeFinishedAt: null, reminderStarted: false };
const NOTICE_DONE: StepState = { noticeStartedAt: NOTICE_DAY, noticeFinishedAt: NOTICE_DAY, reminderStarted: false };

describe('the calendar these rules read', () => {
    it('is the promo end this suite was written for: midnight in Hawaii, January 1, 2027', () => {
        expect(config.promoEndsAt).toBe('2027-01-01T10:00:00.000Z');
        expect(REMINDER_FREE_DAYS_LEFT).toBe(3);
        expect(MIN_HOURS_NOTICE_TO_REMINDER).toBeGreaterThanOrEqual(12);
        expect(MIN_HOURS_NOTICE_TO_REMINDER).toBeLessThan(24);
    });
});

describe('freeDaysLeft', () => {
    it('counts the free calendar days left in Hawaii, today included', () => {
        expect(freeDaysLeft(DEC_28)).toBe(4);
        expect(freeDaysLeft(DEC_29)).toBe(3);
        expect(freeDaysLeft(DEC_30)).toBe(2);
        expect(freeDaysLeft(DEC_31_LAST_RUN)).toBe(1);
        expect(freeDaysLeft(DEC_31_LATE_HAWAII)).toBe(1);
        expect(freeDaysLeft(new Date(PROMO_END - 1))).toBe(1);
    });

    it('is zero from the promo end on', () => {
        expect(freeDaysLeft(new Date(PROMO_END))).toBe(0);
        expect(freeDaysLeft(JAN_1)).toBe(0);
    });

    it('reads the date in Hawaii: late on December 28 in the East is still December 28 there', () => {
        // 11 pm Eastern on December 28 is 6 pm in Hawaii, still December 28.
        expect(freeDaysLeft(at('2026-12-29T04:00:00.000Z'))).toBe(4);
        // Midnight starting December 29 in Hawaii.
        expect(freeDaysLeft(at('2026-12-29T10:00:00.000Z'))).toBe(3);
        expect(freeDaysLeft(at('2026-12-29T09:59:59.999Z'))).toBe(4);
    });
});

describe('stepToStart: the notice', () => {
    it('starts on the first run while the promo runs, whatever the date', () => {
        expect(stepToStart(NOTHING_STARTED, NOTICE_DAY)).toBe('notice');
        expect(stepToStart(NOTHING_STARTED, DEC_29)).toBe('notice');
        expect(stepToStart(NOTHING_STARTED, DEC_31_LATE_HAWAII)).toBe('notice');
    });

    it('never starts once the promo is over', () => {
        expect(stepToStart(NOTHING_STARTED, new Date(PROMO_END))).toBeNull();
        expect(stepToStart(NOTHING_STARTED, JAN_1)).toBeNull();
    });

    it('never starts twice', () => {
        const started: StepState = { noticeStartedAt: NOTICE_DAY, noticeFinishedAt: null, reminderStarted: false };
        expect(stepToStart(started, at('2026-12-17T15:00:00.000Z'))).toBeNull();
    });
});

describe('stepToStart: the reminder and its date window', () => {
    it('does not start on December 28', () => {
        expect(stepToStart(NOTICE_DONE, DEC_28)).toBeNull();
        expect(stepToStart(NOTICE_DONE, at('2026-12-28T21:00:00.000Z'))).toBeNull();
    });

    it('starts on December 29, from its first run', () => {
        expect(stepToStart(NOTICE_DONE, at('2026-12-29T13:00:00.000Z'))).toBe('reminder');
        expect(stepToStart(NOTICE_DONE, DEC_29)).toBe('reminder');
        expect(stepToStart(NOTICE_DONE, DEC_30)).toBe('reminder');
    });

    it('still starts at the last run on December 31, but not late that evening in Hawaii, which is night in the East', () => {
        expect(stepToStart(NOTICE_DONE, DEC_31_LAST_RUN)).toBe('reminder');
        expect(stepToStart(NOTICE_DONE, DEC_31_LATE_HAWAII)).toBeNull();
        expect(stepToStart(NOTICE_DONE, new Date(PROMO_END - 1))).toBeNull();
    });

    it('does not start on January 1, or at the promo end itself', () => {
        expect(stepToStart(NOTICE_DONE, new Date(PROMO_END))).toBeNull();
        expect(stepToStart(NOTICE_DONE, JAN_1)).toBeNull();
    });

    it('never starts twice', () => {
        expect(stepToStart({ ...NOTICE_DONE, reminderStarted: true }, DEC_29)).toBeNull();
        expect(stepToStart({ ...NOTICE_DONE, reminderStarted: true }, DEC_31_LAST_RUN)).toBeNull();
    });

    it('waits for the notice to finish', () => {
        expect(stepToStart({ ...NOTICE_DONE, noticeFinishedAt: null }, DEC_29)).toBeNull();
    });

    it('never starts on the same day as a notice that finished on December 29', () => {
        const lateNotice: StepState = { noticeStartedAt: DEC_29, noticeFinishedAt: DEC_29, reminderStarted: false };
        for (const hour of ['17', '19', '21']) expect(stepToStart(lateNotice, at(`2026-12-29T${hour}:00:00.000Z`)), hour).toBeNull();
        // The first run the next day, a few seconds early, sends it.
        expect(stepToStart(lateNotice, new Date(DEC_30.getTime() - 5_000))).toBe('reminder');
    });

    it('is skipped when the notice finished on the last day', () => {
        const lastDayNotice: StepState = { noticeStartedAt: at('2026-12-31T15:00:00.000Z'), noticeFinishedAt: at('2026-12-31T15:00:00.000Z'), reminderStarted: false };
        expect(stepToStart(lastDayNotice, DEC_31_LAST_RUN)).toBeNull();
        expect(stepToStart(lastDayNotice, DEC_31_LATE_HAWAII)).toBeNull();
        expect(stepToStart(lastDayNotice, JAN_1)).toBeNull();
    });
});
