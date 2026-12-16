import type { Prisma } from '@prisma/client';
import { activeIndexableJobWhere } from '@/lib/active-job-filter';

export const LIVE_PAID_POSTS_CAP = 200;

export function livePaidPostsWhere(now: Date = new Date()): Prisma.JobWhereInput {
    return {
        AND: [
            activeIndexableJobWhere(now),
            { sourceType: 'employer' },
            { employerJobs: { paymentStatus: 'paid' } },
        ],
    };
}

export const LIVE_PAID_POSTS_ORDER_BY: Prisma.JobOrderByWithRelationInput[] = [
    { expiresAt: { sort: 'asc', nulls: 'last' } },
    { createdAt: 'desc' },
];

export interface PaidPostRow {
    id: string;
    sourceType?: string | null;
    lastRenewedAt?: Date | null;
    expiresAt?: Date | null;
    createdAt: Date;
}

export function byDeliveryOrder(
    a: Pick<PaidPostRow, 'id' | 'expiresAt' | 'createdAt'>,
    b: Pick<PaidPostRow, 'id' | 'expiresAt' | 'createdAt'>,
): number {
    const aEnds = a.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY;
    const bEnds = b.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY;
    if (aEnds !== bEnds) return aEnds < bEnds ? -1 : 1;
    const newer = b.createdAt.getTime() - a.createdAt.getTime();
    return newer !== 0 ? newer : a.id.localeCompare(b.id);
}

export function paidPostsFirst<T extends { id: string }>(paid: readonly T[], pool: readonly T[]): T[] {
    const paidIds = new Set(paid.map((job) => job.id));
    return [...paid, ...pool.filter((job) => !paidIds.has(job.id))];
}
