/**
 * The promo-end notice's ledger in the database: the admin broadcast's own
 * tables (EmailBroadcast, EmailBroadcastRecipient) and EmailSend claim rows,
 * whose dedupe_key is unique. No schema change.
 *
 *   - Starting a step is one transaction: the broadcast, its recipient rows
 *     and the claim row keyed `promo-end-notice:<step>`. Two runs that start
 *     the same step together both reach the claim insert; the database lets
 *     one commit and fails the other with P2002, which rolls its whole
 *     transaction back, so there is one broadcast per step, ever.
 *   - A recipient is taken with UPDATE ... WHERE status = 'pending': the row
 *     lock makes a second run's update match nothing once the first commits.
 *   - The broadcast is written 'scheduled' and goes straight to its final
 *     status (finalizeBroadcast, lib/broadcast-sender.ts). It is never
 *     'sending', the only status the stuck-broadcast sweep and the History
 *     tab's Resume continue, because neither reads the promo clock.
 *
 * tests/lib/promo-end-notice-store.test.ts
 */
import { prisma } from '@/lib/prisma';
import { finalizeBroadcast } from '@/lib/broadcast-sender';
import type { BroadcastRecipient } from '@/lib/admin/broadcast-recipients';
import { PROMO_END_STEPS, type PromoEndStep } from './schedule';
import type { PromoEndRecipient, PromoEndStore, RecipientOutcome, StartedSteps } from './run';

const UNIT = 'promo-end-notice';

/** The EmailSend dedupe key that marks `step` as started. */
export const promoEndClaimKey = (step: PromoEndStep): string => `${UNIT}:${step}`;

/** The EmailSend dedupe key that marks the team copy of `step` as sent. */
export const promoEndCopyKey = (step: PromoEndStep): string => `${UNIT}:${step}:copy`;

/** The broadcast audience both steps are drawn from (lib/admin/broadcast-audience.ts). */
const AUDIENCE = 'employers';

/** Claim rows carry the broadcast email type, and a status no send ever has. */
const CLAIM_EMAIL_TYPE = 'broadcast';
const CLAIM_STATUS = 'claimed';

/**
 * Post rows that were published: a promo post, a pack post, or a paid one.
 * 'pending' is a checkout left unpaid, which published nothing.
 */
const PUBLISHED_PAYMENT_STATUSES = ['promo', 'pack', 'paid'];

const CLAIM_TRANSACTION = { maxWait: 10_000, timeout: 60_000 } as const;

const isUniqueViolation = (err: unknown): boolean => (err as { code?: unknown } | null)?.code === 'P2002';

/**
 * The refusal count a pending recipient carries, in its error column (no schema
 * change): 'refused (2): <the provider's reason>'.
 */
const REFUSAL_NOTE = /^refused \((\d+)\): /;
const refusalNote = (count: number, error: string): string => `refused (${count}): ${error}`;
function refusalsIn(error: string | null): number {
    const match = error === null ? null : REFUSAL_NOTE.exec(error);
    return match ? Number(match[1]) : 0;
}

function broadcastIdOf(metadata: unknown, key: string): string {
    const id = (metadata as { broadcastId?: unknown } | null)?.broadcastId;
    if (typeof id !== 'string' || id === '') throw new Error(`Promo-end claim ${key} names no broadcast`);
    return id;
}

export const prismaPromoEndStore: PromoEndStore = {
    async readSteps(): Promise<StartedSteps> {
        const keys = PROMO_END_STEPS.flatMap((step) => [promoEndClaimKey(step), promoEndCopyKey(step)]);
        const claims = await prisma.emailSend.findMany({
            where: { dedupeKey: { in: keys } },
            select: { dedupeKey: true, createdAt: true, metadata: true },
        });
        const byKey = new Map(claims.map((claim) => [claim.dedupeKey, claim]));
        const started = PROMO_END_STEPS.flatMap((step) => {
            const claim = byKey.get(promoEndClaimKey(step));
            return claim ? [{ step, claim, broadcastId: broadcastIdOf(claim.metadata, promoEndClaimKey(step)) }] : [];
        });
        if (started.length === 0) return {};

        const broadcasts = await prisma.emailBroadcast.findMany({
            where: { id: { in: started.map((s) => s.broadcastId) } },
            select: { id: true, status: true, sentAt: true },
        });
        const broadcastOf = new Map(broadcasts.map((b) => [b.id, b]));

        const steps: StartedSteps = {};
        for (const { step, claim, broadcastId } of started) {
            const broadcast = broadcastOf.get(broadcastId);
            if (broadcast === undefined) throw new Error(`Promo-end claim ${promoEndClaimKey(step)} names a broadcast that does not exist`);
            const final = broadcast.status === 'sent' || broadcast.status === 'failed';
            steps[step] = {
                broadcastId,
                startedAt: claim.createdAt,
                // finalizeBroadcast stamps sentAt as it sets the final status.
                finishedAt: final ? (broadcast.sentAt ?? claim.createdAt) : null,
                copyClaimed: byKey.has(promoEndCopyKey(step)),
            };
        }
        return steps;
    },

    async startStep(step, ledger, recipients: readonly BroadcastRecipient[], now) {
        try {
            await prisma.$transaction(async (tx) => {
                const broadcast = await tx.emailBroadcast.create({
                    data: {
                        subject: ledger.subject,
                        body: ledger.body,
                        audience: AUDIENCE,
                        audienceCount: recipients.length,
                        status: 'scheduled',
                        scheduledFor: now,
                        recipients: {
                            createMany: {
                                data: recipients.map((r) => ({ email: r.email, firstName: r.firstName ?? null })),
                            },
                        },
                    },
                    select: { id: true },
                });
                await tx.emailSend.create({
                    data: {
                        dedupeKey: promoEndClaimKey(step),
                        to: AUDIENCE,
                        subject: `[claim] ${UNIT} ${step}`,
                        emailType: CLAIM_EMAIL_TYPE,
                        status: CLAIM_STATUS,
                        metadata: { unit: UNIT, step, broadcastId: broadcast.id },
                    },
                });
            }, CLAIM_TRANSACTION);
            return true;
        } catch (err) {
            if (isUniqueViolation(err)) return false;
            throw err;
        }
    },

    async pendingRecipients(broadcastId, limit, exclude): Promise<readonly PromoEndRecipient[]> {
        const rows = await prisma.emailBroadcastRecipient.findMany({
            where: { broadcastId, status: 'pending', id: { notIn: [...exclude] } },
            // A pending row's error is empty until the provider refuses it, then
            // 'refused (n): ...': never refused first, then the fewest refusals.
            orderBy: [{ error: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }],
            take: limit,
            select: { id: true, email: true, error: true },
        });
        return rows.map((row) => ({ id: row.id, email: row.email, refusals: refusalsIn(row.error) }));
    },

    async takeRecipient(recipientId) {
        const taken = await prisma.emailBroadcastRecipient.updateMany({
            where: { id: recipientId, status: 'pending' },
            data: { status: 'sending' },
        });
        return taken.count === 1;
    },

    async returnRecipient(recipientId, refusal) {
        await prisma.emailBroadcastRecipient.updateMany({
            where: { id: recipientId, status: 'sending' },
            data: refusal ? { status: 'pending', error: refusalNote(refusal.count, refusal.error) } : { status: 'pending' },
        });
    },

    async recordOutcome(recipientId, broadcastId, outcome: RecipientOutcome, at) {
        await prisma.emailBroadcastRecipient.update({
            where: { id: recipientId },
            data: outcome.status === 'sent'
                ? { status: 'sent', sentAt: at, error: null }
                : { status: outcome.status, error: outcome.error },
        });
        if (outcome.status === 'sent') {
            await prisma.emailBroadcast.update({ where: { id: broadcastId }, data: { sentCount: { increment: 1 } } });
        } else if (outcome.status === 'failed') {
            await prisma.emailBroadcast.update({ where: { id: broadcastId }, data: { failedCount: { increment: 1 } } });
        }
    },

    async finishIfDone(broadcastId) {
        const pending = await prisma.emailBroadcastRecipient.count({ where: { broadcastId, status: 'pending' } });
        if (pending > 0) return false;
        await finalizeBroadcast(broadcastId);
        return true;
    },

    async closeStep(broadcastId, reason) {
        await prisma.emailBroadcastRecipient.updateMany({
            where: { broadcastId, status: 'pending' },
            data: { status: 'skipped', error: reason },
        });
        await finalizeBroadcast(broadcastId);
    },

    async countSent(broadcastId) {
        return prisma.emailBroadcastRecipient.count({ where: { broadcastId, status: 'sent' } });
    },

    async claimCopy(step, to) {
        try {
            await prisma.emailSend.create({
                data: {
                    dedupeKey: promoEndCopyKey(step),
                    to,
                    subject: `[claim] ${UNIT} ${step} copy`,
                    emailType: CLAIM_EMAIL_TYPE,
                    status: CLAIM_STATUS,
                    metadata: { unit: UNIT, step },
                },
            });
            return true;
        } catch (err) {
            if (isUniqueViolation(err)) return false;
            throw err;
        }
    },

    async releaseCopy(step) {
        await prisma.emailSend.deleteMany({ where: { dedupeKey: promoEndCopyKey(step), status: CLAIM_STATUS } });
    },

    async publishedSince(emails, since) {
        const wanted = new Set(emails.map((email) => email.toLowerCase()));
        const posts = await prisma.employerJob.findMany({
            where: {
                createdAt: { gte: since },
                userId: { not: null },
                paymentStatus: { in: PUBLISHED_PAYMENT_STATUSES },
            },
            select: { user: { select: { email: true } } },
        });
        const found = new Set<string>();
        for (const post of posts) {
            const address = post.user?.email.toLowerCase();
            if (address && wanted.has(address)) found.add(address);
        }
        return found;
    },
};
