/**
 * Review fix 2: four runs a day, and the reminder's timing.
 *
 * The cron runs at 15, 17, 19 and 21 UTC, inside US working hours, so a long
 * employer list finishes the same day. The reminder still never starts before
 * December 29 (Hawaii) and never on the day the notice finished: its wait is
 * counted from when the notice's last recipient was dealt with (the
 * broadcast's final status time), not from when the notice began. It is
 * neither started nor continued outside 13:00 to 22:00 UTC, when every US zone
 * shares Hawaii's date, so a manual run at night cannot print a day count that
 * is wrong for part of the country.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
    prisma: {
        emailSend: { findMany: vi.fn() },
        emailBroadcast: { findMany: vi.fn() },
    },
}));
vi.mock('@/lib/broadcast-sender', () => ({ finalizeBroadcast: vi.fn() }));
vi.mock('@/lib/promo-end-notice/settings', () => ({ PROMO_END_NOTICE_APPROVED: true, PROMO_END_NOTICE_APPROVED_ON: '2026-12-15' }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { prisma } from '@/lib/prisma';
import { CRON_ENTRIES } from '@/config/cron-schedule';
import { MIN_HOURS_NOTICE_TO_REMINDER, isReminderHour, stepToStart, type StepState } from '@/lib/promo-end-notice/schedule';
import { runPromoEndNotice } from '@/lib/promo-end-notice/run';
import { prismaPromoEndStore, promoEndClaimKey } from '@/lib/promo-end-notice/store';
import { MAILABLE, NOTICE_DAY, at, harness } from '../helpers/promo-end-notice-fakes';

const FINISHED_EARLY: StepState = { noticeStartedAt: NOTICE_DAY, noticeFinishedAt: NOTICE_DAY, reminderStarted: false };

beforeEach(() => vi.clearAllMocks());

describe('the schedule', () => {
    it('runs four times a day, at 15, 17, 19 and 21 UTC', () => {
        const entries = CRON_ENTRIES.filter((entry) => entry.path === '/api/cron/promo-end-notice');
        expect(entries).toEqual([{ path: '/api/cron/promo-end-notice', schedule: '0 15,17,19,21 * * *' }]);
    });
});

describe('the reminder hours', () => {
    it('are 13:00 to 22:00 UTC', () => {
        expect(isReminderHour(at('2026-12-29T12:59:59.999Z'))).toBe(false);
        expect(isReminderHour(at('2026-12-29T13:00:00.000Z'))).toBe(true);
        expect(isReminderHour(at('2026-12-29T21:59:59.999Z'))).toBe(true);
        expect(isReminderHour(at('2026-12-29T22:00:00.000Z'))).toBe(false);
        expect(isReminderHour(at('2026-12-30T03:00:00.000Z'))).toBe(false);
    });

    it('keep the reminder from starting at night, even when everything else allows it', () => {
        expect(stepToStart(FINISHED_EARLY, at('2026-12-29T10:00:00.000Z'))).toBeNull();
        expect(stepToStart(FINISHED_EARLY, at('2026-12-29T12:59:00.000Z'))).toBeNull();
        expect(stepToStart(FINISHED_EARLY, at('2026-12-29T13:00:00.000Z'))).toBe('reminder');
        expect(stepToStart(FINISHED_EARLY, at('2026-12-29T21:00:00.000Z'))).toBe('reminder');
        expect(stepToStart(FINISHED_EARLY, at('2026-12-29T22:00:00.000Z'))).toBeNull();
        // Late on December 31 in Hawaii is after 22:00 UTC: the last chance is the 21:00 run.
        expect(stepToStart(FINISHED_EARLY, at('2026-12-31T21:00:00.000Z'))).toBe('reminder');
        expect(stepToStart(FINISHED_EARLY, at('2027-01-01T09:30:00.000Z'))).toBeNull();
    });

    it('do not hold the notice back', () => {
        const nothing: StepState = { noticeStartedAt: null, noticeFinishedAt: null, reminderStarted: false };
        expect(stepToStart(nothing, at('2026-12-20T03:00:00.000Z'))).toBe('notice');
    });
});

describe('the wait counts from the notice\'s finish', () => {
    it('a notice begun early but finished on December 29 sends no reminder that day', () => {
        const finishedLate: StepState = { noticeStartedAt: NOTICE_DAY, noticeFinishedAt: at('2026-12-29T15:04:00.000Z'), reminderStarted: false };
        expect(stepToStart(finishedLate, at('2026-12-29T17:00:00.000Z'))).toBeNull();
        expect(stepToStart(finishedLate, at('2026-12-29T21:00:00.000Z'))).toBeNull();
        expect(stepToStart(finishedLate, at('2026-12-30T15:00:00.000Z'))).toBe('reminder');
    });

    it('waits the full interval from the finish, across the day boundary', () => {
        const finishedAtNine: StepState = { noticeStartedAt: NOTICE_DAY, noticeFinishedAt: at('2026-12-29T21:04:00.000Z'), reminderStarted: false };
        expect(MIN_HOURS_NOTICE_TO_REMINDER).toBe(20);
        // 21:04 plus 20 hours is 17:04 the next day: the 17:00 run is four minutes early.
        expect(stepToStart(finishedAtNine, at('2026-12-30T15:00:00.000Z'))).toBeNull();
        expect(stepToStart(finishedAtNine, at('2026-12-30T17:00:00.000Z'))).toBeNull();
        expect(stepToStart(finishedAtNine, at('2026-12-30T19:00:00.000Z'))).toBe('reminder');
    });

    it('waits for the notice to finish at all', () => {
        expect(stepToStart({ noticeStartedAt: NOTICE_DAY, noticeFinishedAt: null, reminderStarted: false }, at('2026-12-30T15:00:00.000Z'))).toBeNull();
    });
});

describe('a run', () => {
    it('a notice begun at 15:00 on December 29 and finished at 21:00 is followed by the reminder 20 hours after the finish', async () => {
        const h = harness();
        let paused = false;
        h.mailer.onSend = (count) => {
            if (count === 2) paused = true;
        };
        await runPromoEndNotice(h.deps(at('2026-12-29T15:00:00.000Z'), { isPaused: () => paused }));
        expect(h.mailer.employerSends()).toHaveLength(2);
        // Paused through the 17:00 and 19:00 runs; the 21:00 run finishes the notice.
        await runPromoEndNotice(h.deps(at('2026-12-29T17:00:00.000Z'), { isPaused: () => paused }));
        await runPromoEndNotice(h.deps(at('2026-12-29T19:00:00.000Z'), { isPaused: () => paused }));
        paused = false;
        h.mailer.onSend = null;
        await runPromoEndNotice(h.deps(at('2026-12-29T21:00:00.000Z')));
        expect(h.ledger.broadcastOf('notice')?.finishedAt).toEqual(at('2026-12-29T21:00:00.000Z'));
        for (const address of MAILABLE) expect(h.mailer.to(address)).toHaveLength(1);

        // 24 hours after the notice began, but 18 after it finished: not yet.
        await runPromoEndNotice(h.deps(at('2026-12-30T15:00:00.000Z')));
        expect(h.ledger.broadcastOf('reminder')).toBeUndefined();

        await runPromoEndNotice(h.deps(at('2026-12-30T17:00:00.000Z')));
        const reminders = h.mailer.employerSends().filter((s) => s.subject.startsWith('2 days left'));
        expect(reminders.map((s) => s.to).sort()).toEqual([...MAILABLE].sort());
    });

    it('a manual run at night neither starts nor continues the reminder', async () => {
        const h = harness();
        await runPromoEndNotice(h.deps(NOTICE_DAY));
        await runPromoEndNotice(h.deps(at('2026-12-30T03:00:00.000Z')));
        expect(h.ledger.broadcastOf('reminder')).toBeUndefined();

        // The reminder starts at the 21:00 run and is cut off after two employers (a pause).
        let paused = false;
        const afterNotice = h.mailer.sent.length;
        h.mailer.onSend = (count) => {
            if (count === afterNotice + 2) paused = true;
        };
        await runPromoEndNotice(h.deps(at('2026-12-30T21:00:00.000Z'), { isPaused: () => paused }));
        expect(h.ledger.broadcastOf('reminder')).toBeDefined();
        const before = h.mailer.employerSends().length;

        paused = false;
        h.mailer.onSend = null;
        await runPromoEndNotice(h.deps(at('2026-12-31T03:00:00.000Z')));
        expect(h.mailer.employerSends()).toHaveLength(before);

        // The next morning's run finishes it, once each.
        await runPromoEndNotice(h.deps(at('2026-12-31T15:00:00.000Z')));
        for (const address of MAILABLE) expect(h.mailer.to(address), address).toHaveLength(2);
    });
});

describe('the store reports when a step finished', () => {
    it('the broadcast\'s final status time, and none while it is still going out', async () => {
        const finished = at('2026-12-29T15:04:00.000Z');
        vi.mocked(prisma.emailSend.findMany).mockResolvedValue([
            { dedupeKey: promoEndClaimKey('notice'), createdAt: NOTICE_DAY, metadata: { broadcastId: 'bc-1' } },
            { dedupeKey: promoEndClaimKey('reminder'), createdAt: at('2026-12-30T15:00:01.000Z'), metadata: { broadcastId: 'bc-2' } },
        ] as never);
        vi.mocked(prisma.emailBroadcast.findMany).mockResolvedValue([
            { id: 'bc-1', status: 'sent', sentAt: finished },
            { id: 'bc-2', status: 'scheduled', sentAt: null },
        ] as never);

        const steps = await prismaPromoEndStore.readSteps();
        expect(steps.notice?.finishedAt).toEqual(finished);
        expect(steps.reminder?.finishedAt).toBeNull();
        expect(prisma.emailBroadcast.findMany).toHaveBeenCalledWith(
            expect.objectContaining({ select: expect.objectContaining({ status: true, sentAt: true }) }),
        );
    });
});

describe('four runs a day still mail each employer once', () => {
    it('reruns at 17, 19 and 21 UTC send nothing more', async () => {
        const h = harness();
        for (const hour of ['15', '17', '19', '21']) await runPromoEndNotice(h.deps(at(`2026-12-16T${hour}:00:00.000Z`)));
        for (const address of MAILABLE) expect(h.mailer.to(address)).toHaveLength(1);
        expect(h.mailer.employerSends()).toHaveLength(MAILABLE.length);
    });
});
