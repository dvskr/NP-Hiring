import { describe, it, expect, vi } from 'vitest';
import { recordSourcePresence } from '../../lib/health/source-presence';

/**
 * A source that only reaches recent postings (Adzuna) passes coveredSince.
 * A published job posted at or before it that the run did not return is out
 * of the run's reach, so its miss counter must not move: before this, every
 * Adzuna job older than the three-day fetch was struck once a day and taken
 * down about five days after it was posted, still open on Adzuna.
 */

const NOW = Date.parse('2026-12-13T09:05:00Z');
const HOUR = 60 * 60 * 1000;

function fakePrisma(rows: Array<{ id: string; externalId: string; originalPostedAt?: Date | null; createdAt?: Date | null }>) {
    const findMany = vi.fn().mockResolvedValue(rows);
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    return {
        prisma: { job: { findMany, updateMany } } as unknown as Parameters<typeof recordSourcePresence>[0],
        findMany,
        updateMany,
    };
}

describe('recordSourcePresence with coveredSince', () => {
    it('leaves jobs posted before the coverage alone, strikes newer ones, resets fetched ones', async () => {
        const { prisma, updateMany } = fakePrisma([
            { id: 'old-missing', externalId: 'adzuna_1', originalPostedAt: new Date(NOW - 100 * HOUR) },
            { id: 'old-fetched', externalId: 'adzuna_2', originalPostedAt: new Date(NOW - 100 * HOUR) },
            { id: 'new-missing', externalId: 'adzuna_3', originalPostedAt: new Date(NOW - 2 * HOUR) },
            { id: 'new-fetched', externalId: 'adzuna_4', originalPostedAt: new Date(NOW - 1 * HOUR) },
        ]);
        const r = await recordSourcePresence(prisma, {
            source: 'adzuna',
            fetchedExternalIds: ['adzuna_2', 'adzuna_4'],
            fetchedCount: 1500,
            historicalAvgFetched: 1500,
            coveredSince: new Date(NOW - 6 * HOUR),
        });
        expect(r.outcome).toBe('completed');
        expect(r.seenAgain).toBe(2);
        expect(r.missingThisRun).toBe(1);
        const [reset, strike] = updateMany.mock.calls.map((c) => c[0]);
        expect(reset.where.id.in).toEqual(['old-fetched', 'new-fetched']);
        expect(reset.data).toMatchObject({ healthConsecutiveMissing: 0 });
        expect(strike.where.id.in).toEqual(['new-missing']);
        expect(strike.data).toMatchObject({ healthConsecutiveMissing: { increment: 1 } });
    });

    it('falls back to the row creation time when the source gave no posting date', async () => {
        const { prisma, updateMany } = fakePrisma([
            { id: 'old', externalId: 'adzuna_1', originalPostedAt: null, createdAt: new Date(NOW - 50 * HOUR) },
            { id: 'new', externalId: 'adzuna_2', originalPostedAt: null, createdAt: new Date(NOW - 1 * HOUR) },
        ]);
        const r = await recordSourcePresence(prisma, {
            source: 'adzuna',
            fetchedExternalIds: ['adzuna_9'],
            fetchedCount: 1500,
            historicalAvgFetched: 1500,
            coveredSince: new Date(NOW - 6 * HOUR),
        });
        expect(r.missingThisRun).toBe(1);
        expect(updateMany.mock.calls[0][0].where.id.in).toEqual(['new']);
    });

    it('a job posted exactly at the coverage moment is left alone', async () => {
        const since = new Date(NOW - 6 * HOUR);
        const { prisma, updateMany } = fakePrisma([
            { id: 'edge', externalId: 'adzuna_1', originalPostedAt: new Date(since.getTime()) },
        ]);
        const r = await recordSourcePresence(prisma, {
            source: 'adzuna',
            fetchedExternalIds: ['adzuna_9'],
            fetchedCount: 1500,
            historicalAvgFetched: 1500,
            coveredSince: since,
        });
        expect(r.missingThisRun).toBe(0);
        expect(updateMany).not.toHaveBeenCalled();
    });

    it('without coveredSince every unfetched job is struck, as before (whole-board sources)', async () => {
        const { prisma, updateMany } = fakePrisma([
            { id: 'old', externalId: 'gh_1', originalPostedAt: new Date(NOW - 500 * HOUR) },
            { id: 'new', externalId: 'gh_2', originalPostedAt: new Date(NOW - 1 * HOUR) },
        ]);
        const r = await recordSourcePresence(prisma, {
            source: 'greenhouse',
            fetchedExternalIds: ['gh_9'],
            fetchedCount: 1500,
            historicalAvgFetched: 1500,
        });
        expect(r.missingThisRun).toBe(2);
        expect(updateMany.mock.calls[0][0].where.id.in).toEqual(['old', 'new']);
    });
});
