/**
 * Review fix 5: a step the promo end cut off is given its final status by the
 * first run after the free period, so admin History does not show it as
 * 'scheduled' for ever. Its recipients still pending are marked skipped,
 * never mailed. Nothing else happens after the free period: no audience read,
 * no send, and nothing at all while the approval is off.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const approval = vi.hoisted(() => ({ approved: true }));
vi.mock('@/lib/promo-end-notice/settings', () => ({
    get PROMO_END_NOTICE_APPROVED() {
        return approval.approved;
    },
    PROMO_END_NOTICE_APPROVED_ON: '2026-12-15',
}));
vi.mock('@/lib/prisma', () => ({
    prisma: { emailBroadcastRecipient: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) } },
}));
vi.mock('@/lib/broadcast-sender', () => ({ finalizeBroadcast: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { prisma } from '@/lib/prisma';
import { finalizeBroadcast } from '@/lib/broadcast-sender';
import { config } from '@/lib/config';
import { PROMO_ENDED_REASON, runPromoEndNotice } from '@/lib/promo-end-notice/run';
import { prismaPromoEndStore } from '@/lib/promo-end-notice/store';
import { JAN_1, MAILABLE, harness, spied, spiesCalled } from '../helpers/promo-end-notice-fakes';

const PROMO_END = Date.parse(config.promoEndsAt);

beforeEach(() => {
    vi.clearAllMocks();
    approval.approved = true;
});

describe('the first run after the free period', () => {
    it('gives a cut-off step its final status, marks its pending recipients skipped, and mails nobody', async () => {
        const h = harness();
        // Two employers are mailed in the last minutes of the promo; the rest are cut off.
        const clock = () => new Date(h.mailer.sent.length < 2 ? PROMO_END - 60_000 : PROMO_END);
        await runPromoEndNotice(h.deps(clock));
        expect(h.ledger.broadcastOf('notice')?.status).toBe('scheduled');
        const sentBefore = h.mailer.sent.length;

        spied(h.ledger);
        const run = await runPromoEndNotice(h.deps(JAN_1));
        const called = spiesCalled(h.ledger).sort();
        expect(run).toMatchObject({ outcome: 'promo-over', closed: ['notice'] });

        const broadcast = h.ledger.broadcastOf('notice');
        expect(broadcast?.status).not.toBe('scheduled');
        expect(broadcast?.finishedAt).toEqual(JAN_1);
        const cutOff = MAILABLE.filter((address) => h.ledger.statusOf(address, 'notice') === 'skipped');
        expect(cutOff).toHaveLength(MAILABLE.length - 2);
        for (const address of cutOff) expect(h.ledger.recipientOf(address, 'notice')?.error).toBe(PROMO_ENDED_REASON);
        expect(h.mailer.sent).toHaveLength(sentBefore);
        expect(h.audience).toHaveBeenCalledTimes(1);
        expect(called).toEqual(['closeStep', 'finalize', 'readSteps']);
    });

    it('later runs read the ledger and change nothing', async () => {
        const h = harness();
        const clock = () => new Date(h.mailer.sent.length < 2 ? PROMO_END - 60_000 : PROMO_END);
        await runPromoEndNotice(h.deps(clock));
        await runPromoEndNotice(h.deps(JAN_1));

        spied(h.ledger);
        const run = await runPromoEndNotice(h.deps(new Date(JAN_1.getTime() + 2 * 60 * 60 * 1000)));
        expect(run).toMatchObject({ outcome: 'promo-over', closed: [] });
        expect(spiesCalled(h.ledger)).toEqual(['readSteps']);
    });

    it('with nothing started, reads the ledger and nothing else', async () => {
        const h = harness();
        spied(h.ledger);
        spied(h.mailer);
        expect(await runPromoEndNotice(h.deps(JAN_1))).toEqual({ outcome: 'promo-over', closed: [] });
        expect(spiesCalled(h.ledger)).toEqual(['readSteps']);
        expect(spiesCalled(h.mailer)).toEqual([]);
        expect(h.audience).not.toHaveBeenCalled();
    });

    it('while the approval is off, touches nothing at all', async () => {
        approval.approved = false;
        const h = harness();
        spied(h.ledger);
        expect(await runPromoEndNotice(h.deps(JAN_1))).toEqual({ outcome: 'not-approved' });
        expect(spiesCalled(h.ledger)).toEqual([]);
    });
});

describe('the store closes a step', () => {
    it('marks only the pending recipients skipped with the reason, then gives the broadcast its final status', async () => {
        await prismaPromoEndStore.closeStep('bc-1', PROMO_ENDED_REASON);
        expect(prisma.emailBroadcastRecipient.updateMany).toHaveBeenCalledWith({
            where: { broadcastId: 'bc-1', status: 'pending' },
            data: { status: 'skipped', error: PROMO_ENDED_REASON },
        });
        expect(finalizeBroadcast).toHaveBeenCalledWith('bc-1');
        expect(vi.mocked(prisma.emailBroadcastRecipient.updateMany).mock.invocationCallOrder[0]).toBeLessThan(
            vi.mocked(finalizeBroadcast).mock.invocationCallOrder[0],
        );
    });
});
