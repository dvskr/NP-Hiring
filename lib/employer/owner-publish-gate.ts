import type { Prisma } from '@prisma/client';
import { insideRunWhere } from '@/lib/active-job-filter';

/**
 * When an employer may put one of their own paused postings back live: the
 * website's gate (app/api/employer/jobs/[jobId]/toggle-publish), in its order,
 * for every other surface that publishes an owner's posting. The employer AI
 * connector (lib/mcp/tools/employer-core.ts set_posting_live) skipped it on
 * 2026-12-17, so an abandoned checkout or a refunded or disputed posting could
 * go live there without paying.
 *
 *   1. a takedown by board moderation (adminHoldAt);
 *   2. the payment: only a paid post, a legacy free post, a launch promo post
 *      or a 5-post pack post goes back live; 'pending' (checkout never
 *      finished), 'refunded', 'disputed', 'expired', a retired 'plan' post and
 *      any unknown value are refused;
 *   3. an archived posting (restored first, then published);
 *   4. the end of its run (expiresAt).
 *
 * The write carries every gate again (ownerPublishWhere), so a takedown, a
 * refund or an archive that lands after the read cannot be overtaken.
 * tests/lib/mcp-employer-publish-gate.test.ts pins this list to the website
 * route's own, so the two cannot drift.
 */
export const DIRECTLY_REPUBLISHABLE_STATUSES: ReadonlySet<string> = new Set(['paid', 'free', 'promo', 'pack']);

export type OwnerPublishRefusal = 'admin_hold' | 'unpaid' | 'payment_invalid' | 'archived' | 'expired';

export interface OwnerPublishFacts {
    readonly paymentStatus: string;
    readonly job: {
        readonly adminHoldAt: Date | null;
        readonly archivedAt: Date | null;
        readonly expiresAt: Date | null;
    };
}

/** Why the owner may not put this posting live, or null, checked in the website's order. */
export function ownerPublishRefusalOf(posting: OwnerPublishFacts, now: Date): OwnerPublishRefusal | null {
    if (posting.job.adminHoldAt) return 'admin_hold';
    if (!DIRECTLY_REPUBLISHABLE_STATUSES.has(posting.paymentStatus)) {
        return posting.paymentStatus === 'pending' ? 'unpaid' : 'payment_invalid';
    }
    if (posting.job.archivedAt) return 'archived';
    if (posting.job.expiresAt && posting.job.expiresAt.getTime() < now.getTime()) return 'expired';
    return null;
}

/** What each refusal tells the employer, in the website's words where it has them. */
export const OWNER_PUBLISH_REFUSAL_TEXT: Readonly<Record<OwnerPublishRefusal, string>> = {
    admin_hold: 'This posting is held by board moderation and cannot be unpaused here.',
    unpaid: 'This posting has not been paid yet. Complete checkout to publish.',
    payment_invalid: 'This posting cannot be republished (refunded or invalid payment state).',
    archived: 'This post is archived. Restore it before you republish it.',
    expired: 'This posting has expired. Renew it from your employer dashboard.',
};

/** The WHERE of an owner's publish: every gate of ownerPublishRefusalOf, checked again by the write. */
export function ownerPublishWhere(jobId: string, now: Date): Prisma.JobWhereUniqueInput {
    return {
        id: jobId,
        adminHoldAt: null,
        archivedAt: null,
        employerJobs: { is: { paymentStatus: { in: [...DIRECTLY_REPUBLISHABLE_STATUSES] } } },
        ...insideRunWhere(now),
    };
}

/** True for Prisma's "no row matched the WHERE" (P2025): a gate changed after the read. */
export function isNoMatchingRow(error: unknown): boolean {
    return (error as { code?: unknown } | null)?.code === 'P2025';
}
