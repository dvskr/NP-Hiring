/**
 * The promo-end notice's database store (lib/promo-end-notice/store.ts): the
 * two guarantees the run relies on, and the ledger rows it writes.
 *
 *   - A step starts as ONE transaction: the EmailBroadcast, its
 *     EmailBroadcastRecipient rows and an EmailSend claim row whose dedupe key
 *     is unique. A second start of the same step fails on that key (P2002),
 *     the whole transaction rolls back, and the store answers false.
 *   - A recipient is taken with a conditional write that matches only while
 *     it is 'pending', so two runs can never both take it.
 *
 * The broadcast is written 'scheduled', never 'sending': the stuck-broadcast
 * sweep (lib/inngest/functions/broadcast-send.ts) and the History tab's
 * Resume only continue a 'sending' broadcast, and neither checks the promo
 * clock, so neither may ever pick this one up after the free period.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const tx = vi.hoisted(() => ({
    emailBroadcast: { create: vi.fn() },
    emailSend: { create: vi.fn() },
}));

vi.mock('@/lib/prisma', () => ({
    prisma: {
        $transaction: vi.fn(async (work: (client: typeof tx) => Promise<unknown>) => work(tx)),
        emailSend: { findMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
        emailBroadcast: { findMany: vi.fn(), update: vi.fn() },
        emailBroadcastRecipient: { findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn(), count: vi.fn() },
        employerJob: { findMany: vi.fn() },
    },
}));
vi.mock('@/lib/broadcast-sender', () => ({ finalizeBroadcast: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { prisma } from '@/lib/prisma';
import { finalizeBroadcast } from '@/lib/broadcast-sender';
import { prismaPromoEndStore as store, promoEndClaimKey, promoEndCopyKey } from '@/lib/promo-end-notice/store';

const NOW = new Date('2026-12-16T15:00:00.000Z');
const uniqueViolation = (): Error => Object.assign(new Error('Unique constraint failed on the fields: (`dedupe_key`)'), { code: 'P2002' });

const RECIPIENTS = [
    { email: 'ana@clinic-one.example', firstName: 'Ana' },
    { email: 'ben@clinic-two.example', firstName: null },
];

beforeEach(() => {
    vi.clearAllMocks();
    tx.emailBroadcast.create.mockResolvedValue({ id: 'bc-1' });
    tx.emailSend.create.mockResolvedValue({ id: 'claim-1' });
});

describe('starting a step', () => {
    it('writes the broadcast, its recipients and the unique claim in one transaction', async () => {
        const started = await store.startStep('notice', { subject: 'Subject', body: 'Body' }, RECIPIENTS, NOW);

        expect(started).toBe(true);
        expect(prisma.$transaction).toHaveBeenCalledTimes(1);
        expect(tx.emailBroadcast.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    subject: 'Subject',
                    body: 'Body',
                    audience: 'employers',
                    audienceCount: 2,
                    status: 'scheduled',
                    scheduledFor: NOW,
                    recipients: {
                        createMany: {
                            data: [
                                { email: 'ana@clinic-one.example', firstName: 'Ana' },
                                { email: 'ben@clinic-two.example', firstName: null },
                            ],
                        },
                    },
                }),
            }),
        );
        expect(tx.emailSend.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                dedupeKey: promoEndClaimKey('notice'),
                status: 'claimed',
                metadata: expect.objectContaining({ step: 'notice', broadcastId: 'bc-1' }),
            }),
        });
    });

    it('is never written as sending, so neither the sweep nor Resume can continue it', async () => {
        await store.startStep('reminder', { subject: 'S', body: 'B' }, RECIPIENTS, NOW);
        const data = tx.emailBroadcast.create.mock.calls[0][0].data as { status: string };
        expect(data.status).not.toBe('sending');
    });

    it('answers false when another run holds the claim', async () => {
        tx.emailSend.create.mockRejectedValue(uniqueViolation());
        expect(await store.startStep('notice', { subject: 'S', body: 'B' }, RECIPIENTS, NOW)).toBe(false);
    });

    it('rethrows any other failure, so the run fails loudly and sends nothing', async () => {
        tx.emailSend.create.mockRejectedValue(new Error('connection lost'));
        await expect(store.startStep('notice', { subject: 'S', body: 'B' }, RECIPIENTS, NOW)).rejects.toThrow('connection lost');
    });

    it('uses a distinct key for each step and each team copy', () => {
        const keys = [promoEndClaimKey('notice'), promoEndClaimKey('reminder'), promoEndCopyKey('notice'), promoEndCopyKey('reminder')];
        expect(new Set(keys).size).toBe(4);
    });
});

describe('reading the steps', () => {
    it('reports each started step with its broadcast, start, state and team copy', async () => {
        const noticeAt = new Date('2026-12-16T15:00:01.000Z');
        const reminderAt = new Date('2026-12-29T15:00:01.000Z');
        vi.mocked(prisma.emailSend.findMany).mockResolvedValue([
            { dedupeKey: promoEndClaimKey('notice'), createdAt: noticeAt, metadata: { step: 'notice', broadcastId: 'bc-1' } },
            { dedupeKey: promoEndCopyKey('notice'), createdAt: noticeAt, metadata: { step: 'notice' } },
            { dedupeKey: promoEndClaimKey('reminder'), createdAt: reminderAt, metadata: { step: 'reminder', broadcastId: 'bc-2' } },
        ] as never);
        const noticeFinishedAt = new Date('2026-12-16T15:03:00.000Z');
        vi.mocked(prisma.emailBroadcast.findMany).mockResolvedValue([
            { id: 'bc-1', status: 'sent', sentAt: noticeFinishedAt },
            { id: 'bc-2', status: 'scheduled', sentAt: null },
        ] as never);

        expect(await store.readSteps()).toEqual({
            notice: { broadcastId: 'bc-1', startedAt: noticeAt, finishedAt: noticeFinishedAt, copyClaimed: true },
            reminder: { broadcastId: 'bc-2', startedAt: reminderAt, finishedAt: null, copyClaimed: false },
        });
    });

    it('reports nothing before the first start', async () => {
        vi.mocked(prisma.emailSend.findMany).mockResolvedValue([] as never);
        vi.mocked(prisma.emailBroadcast.findMany).mockResolvedValue([] as never);
        expect(await store.readSteps()).toEqual({});
    });

    it('fails loudly on a claim that names no broadcast', async () => {
        vi.mocked(prisma.emailSend.findMany).mockResolvedValue([
            { dedupeKey: promoEndClaimKey('notice'), createdAt: NOW, metadata: {} },
        ] as never);
        vi.mocked(prisma.emailBroadcast.findMany).mockResolvedValue([] as never);
        await expect(store.readSteps()).rejects.toThrow(/broadcast/);
    });
});

describe('taking and recording a recipient', () => {
    it('takes a recipient only while it is pending', async () => {
        vi.mocked(prisma.emailBroadcastRecipient.updateMany).mockResolvedValueOnce({ count: 1 } as never);
        expect(await store.takeRecipient('r-1')).toBe(true);
        expect(prisma.emailBroadcastRecipient.updateMany).toHaveBeenCalledWith({
            where: { id: 'r-1', status: 'pending' },
            data: { status: 'sending' },
        });

        vi.mocked(prisma.emailBroadcastRecipient.updateMany).mockResolvedValueOnce({ count: 0 } as never);
        expect(await store.takeRecipient('r-1')).toBe(false);
    });

    it('returns a taken recipient to pending, and only a taken one', async () => {
        vi.mocked(prisma.emailBroadcastRecipient.updateMany).mockResolvedValueOnce({ count: 1 } as never);
        await store.returnRecipient('r-1');
        expect(prisma.emailBroadcastRecipient.updateMany).toHaveBeenCalledWith({
            where: { id: 'r-1', status: 'sending' },
            data: { status: 'pending' },
        });
    });

    it('reads the next pending recipients this run has not tried, never refused first', async () => {
        vi.mocked(prisma.emailBroadcastRecipient.findMany).mockResolvedValue([{ id: 'r-1', email: 'ana@clinic-one.example', error: null }] as never);
        expect(await store.pendingRecipients('bc-1', 25, new Set())).toEqual([{ id: 'r-1', email: 'ana@clinic-one.example', refusals: 0 }]);
        expect(prisma.emailBroadcastRecipient.findMany).toHaveBeenCalledWith({
            where: { broadcastId: 'bc-1', status: 'pending', id: { notIn: [] } },
            orderBy: [{ error: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }],
            take: 25,
            select: { id: true, email: true, error: true },
        });
    });

    it('records a sent recipient and counts it on the broadcast', async () => {
        await store.recordOutcome('r-1', 'bc-1', { status: 'sent' }, NOW);
        expect(prisma.emailBroadcastRecipient.update).toHaveBeenCalledWith({
            where: { id: 'r-1' },
            data: { status: 'sent', sentAt: NOW, error: null },
        });
        expect(prisma.emailBroadcast.update).toHaveBeenCalledWith({
            where: { id: 'bc-1' },
            data: { sentCount: { increment: 1 } },
        });
    });

    it('records a failed recipient with its reason, and a skipped one without counting it', async () => {
        await store.recordOutcome('r-2', 'bc-1', { status: 'failed', error: 'provider refused' }, NOW);
        expect(prisma.emailBroadcastRecipient.update).toHaveBeenCalledWith({
            where: { id: 'r-2' },
            data: { status: 'failed', error: 'provider refused' },
        });
        expect(prisma.emailBroadcast.update).toHaveBeenCalledWith({
            where: { id: 'bc-1' },
            data: { failedCount: { increment: 1 } },
        });

        vi.mocked(prisma.emailBroadcast.update).mockClear();
        await store.recordOutcome('r-3', 'bc-1', { status: 'skipped', error: 'suppressed' }, NOW);
        expect(prisma.emailBroadcastRecipient.update).toHaveBeenLastCalledWith({
            where: { id: 'r-3' },
            data: { status: 'skipped', error: 'suppressed' },
        });
        expect(prisma.emailBroadcast.update).not.toHaveBeenCalled();
    });
});

describe('finishing a step', () => {
    it('finalizes the broadcast once no recipient is pending', async () => {
        vi.mocked(prisma.emailBroadcastRecipient.count).mockResolvedValueOnce(0 as never);
        expect(await store.finishIfDone('bc-1')).toBe(true);
        expect(prisma.emailBroadcastRecipient.count).toHaveBeenCalledWith({ where: { broadcastId: 'bc-1', status: 'pending' } });
        expect(finalizeBroadcast).toHaveBeenCalledWith('bc-1');
    });

    it('leaves a broadcast with pending recipients as it is', async () => {
        vi.mocked(prisma.emailBroadcastRecipient.count).mockResolvedValueOnce(3 as never);
        expect(await store.finishIfDone('bc-1')).toBe(false);
        expect(finalizeBroadcast).not.toHaveBeenCalled();
    });

    it('counts the recipients the email reached', async () => {
        vi.mocked(prisma.emailBroadcastRecipient.count).mockResolvedValueOnce(4 as never);
        expect(await store.countSent('bc-1')).toBe(4);
        expect(prisma.emailBroadcastRecipient.count).toHaveBeenCalledWith({ where: { broadcastId: 'bc-1', status: 'sent' } });
    });
});

describe('the team copy claim', () => {
    it('claims once, on its own unique key', async () => {
        vi.mocked(prisma.emailSend.create).mockResolvedValueOnce({} as never);
        expect(await store.claimCopy('notice', 'team@board.example')).toBe(true);
        expect(prisma.emailSend.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ dedupeKey: promoEndCopyKey('notice'), to: 'team@board.example', status: 'claimed' }),
        });

        vi.mocked(prisma.emailSend.create).mockRejectedValueOnce(uniqueViolation());
        expect(await store.claimCopy('notice', 'team@board.example')).toBe(false);
    });

    it('rethrows any other failure', async () => {
        vi.mocked(prisma.emailSend.create).mockRejectedValueOnce(new Error('connection lost'));
        await expect(store.claimCopy('notice', 'team@board.example')).rejects.toThrow('connection lost');
    });

    it('releases only its own claim row', async () => {
        await store.releaseCopy('reminder');
        expect(prisma.emailSend.deleteMany).toHaveBeenCalledWith({ where: { dedupeKey: promoEndCopyKey('reminder'), status: 'claimed' } });
    });
});

describe('who published a post since the notice', () => {
    it('reads posts made at or after the notice by an account, and matches its address in any case', async () => {
        const since = new Date('2026-12-16T15:00:01.000Z');
        vi.mocked(prisma.employerJob.findMany).mockResolvedValue([
            { user: { email: 'ANA@clinic-one.example' } },
            { user: { email: 'someone@elsewhere.example' } },
            { user: null },
        ] as never);

        const found = await store.publishedSince(['ana@clinic-one.example', 'ben@clinic-two.example'], since);

        expect([...found]).toEqual(['ana@clinic-one.example']);
        const where = vi.mocked(prisma.employerJob.findMany).mock.calls[0][0]?.where as Record<string, unknown>;
        expect(where.createdAt).toEqual({ gte: since });
        expect(where.userId).toEqual({ not: null });
        // A checkout left unpaid is not a published post.
        expect(where.paymentStatus).toEqual({ in: expect.arrayContaining(['promo', 'pack']) });
        expect((where.paymentStatus as { in: string[] }).in).not.toContain('pending');
    });
});
