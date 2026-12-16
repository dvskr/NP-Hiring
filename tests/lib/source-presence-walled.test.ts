/**
 * Workday's browser check (2026-12-16): the presence check holds the postings
 * of a walled employer.
 *
 * An employer is walled when its board turned the importer away with HTTP 429
 * this run, or is still marked walled from an earlier one (FetchOptions.onWalled,
 * tests/aggregators/workday-wall.test.ts). Real visitors pass the wall, so its
 * postings still work: each is held, with no miss counted, whatever its last
 * sighting, until its own expires_at retires it, and that date is not moved.
 * An unreadable board (403, 5xx, timeout) keeps its 3-day grace, so a company
 * that really left still drops off.
 *
 * No database: Prisma and Redis are stubbed.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const logged = vi.hoisted(() => ({ info: vi.fn() }));
vi.mock('@/lib/logger', () => ({
    logger: {
        withContext: () => ({ info: logged.info, warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
    },
}));

import { recordSourcePresence, UNREADABLE_PART_GRACE_MS } from '@/lib/health/source-presence';
import { buildRunKey, CHUNKED_SOURCE_TOTAL_CHUNKS, recordChunkAndMaybeAggregate } from '@/lib/health/chunked-presence';

const DAY = 24 * 60 * 60 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms);
const ahead = (ms: number) => new Date(Date.now() + ms);

const PUBLISHED = [
    // Walled employer: last seen 10 days ago, its own expiry still ahead.
    { id: 'walled-old', externalId: 'workday-acme-R1', healthLastSeenAt: ago(10 * DAY), createdAt: ago(40 * DAY), expiresAt: ahead(20 * DAY) },
    // Unreadable employer (a 403 or a 5xx), last seen 4 days ago.
    { id: 'unreadable-old', externalId: 'workday-busy-R2', healthLastSeenAt: ago(4 * DAY), createdAt: ago(40 * DAY), expiresAt: ahead(20 * DAY) },
    // Listed by this run.
    { id: 'fetched', externalId: 'workday-open-R3', healthLastSeenAt: ago(DAY), createdAt: ago(40 * DAY), expiresAt: ahead(5 * DAY) },
    // Read employer that no longer lists the posting.
    { id: 'closed', externalId: 'workday-open-R4', healthLastSeenAt: ago(DAY), createdAt: ago(40 * DAY), expiresAt: ahead(20 * DAY) },
];

const RUN = {
    source: 'workday',
    fetchedExternalIds: ['workday-open-R3'],
    fetchedCount: 1,
    historicalAvgFetched: 1,
    unavailableExternalIdPrefixes: ['workday-busy-'],
    walledExternalIdPrefixes: ['workday-acme-'],
};

type UpdateMany = ReturnType<typeof vi.fn>;

function fakePrisma() {
    const updateMany: UpdateMany = vi.fn().mockResolvedValue({ count: 0 });
    const prisma = {
        job: {
            findMany: vi.fn().mockResolvedValue(PUBLISHED),
            findFirst: vi.fn().mockResolvedValue(null),
            updateMany,
        },
        // The daily baseline the chunked check reads (2 runs a day).
        $queryRaw: vi.fn().mockResolvedValue([{ avg: 2 }]),
    } as unknown as Parameters<typeof recordSourcePresence>[0];
    return { prisma, updateMany };
}

/** Ids handed to the "missing" update ({ increment: 1 }), or [] when none. */
function struckIds(updateMany: UpdateMany): string[] {
    const call = updateMany.mock.calls.find(([args]) => args.data.healthConsecutiveMissing?.increment === 1);
    return call ? [...call[0].where.id.in].sort() : [];
}

/** Every id any update touched: miss counter, last sighting or expiry. */
function touchedIds(updateMany: UpdateMany): string[] {
    return updateMany.mock.calls.flatMap(([args]) => args.where.id.in as string[]);
}

function summary(): Record<string, unknown> | undefined {
    return logged.info.mock.calls.find(([message]) => message === 'Presence check complete')?.[1];
}

beforeEach(() => {
    logged.info.mockClear();
});

describe('recordSourcePresence with walled employers', () => {
    it('holds a walled job last seen 10 days ago: no miss, and nothing about it is written', async () => {
        expect(10 * DAY).toBeGreaterThan(UNREADABLE_PART_GRACE_MS);
        const { prisma, updateMany } = fakePrisma();
        const r = await recordSourcePresence(prisma, RUN);

        expect(r.outcome).toBe('completed');
        expect(struckIds(updateMany)).not.toContain('walled-old');
        expect(touchedIds(updateMany)).not.toContain('walled-old');
    });

    it('still strikes an unreadable (not walled) job last seen 4 days ago, and a posting no longer listed', async () => {
        const { prisma, updateMany } = fakePrisma();
        const r = await recordSourcePresence(prisma, RUN);

        expect(struckIds(updateMany)).toEqual(['closed', 'unreadable-old']);
        expect(r.missingThisRun).toBe(2);
    });

    it('still renews a fetched job: miss counter reset and sighting stamped', async () => {
        const { prisma, updateMany } = fakePrisma();
        const r = await recordSourcePresence(prisma, RUN);

        const seen = updateMany.mock.calls.find(([args]) => args.data.healthConsecutiveMissing === 0)?.[0];
        expect(seen?.where.id.in).toEqual(['fetched']);
        expect(seen?.data.healthLastSeenAt).toBeInstanceOf(Date);
        expect(r.seenAgain).toBe(1);
    });

    it('counts the held-walled jobs in the run summary, beside the unreadable ones', async () => {
        const { prisma } = fakePrisma();
        await recordSourcePresence(prisma, {
            ...RUN,
            unavailableExternalIdPrefixes: [],
            walledExternalIdPrefixes: ['workday-acme-', 'workday-busy-'],
        });

        expect(summary()).toMatchObject({ heldBackWalled: 2, walledParts: 2, heldBackUnreadable: 0, missing: 1 });
    });

    it('a walled employer reported unreadable too (a 429 is both) is still held past the grace period', async () => {
        const { prisma, updateMany } = fakePrisma();
        await recordSourcePresence(prisma, {
            ...RUN,
            unavailableExternalIdPrefixes: ['workday-busy-', 'workday-acme-'],
        });

        expect(struckIds(updateMany)).toEqual(['closed', 'unreadable-old']);
        expect(summary()).toMatchObject({ heldBackWalled: 1, struckUnreadableTooLong: 1 });
    });

    it('without the walled report, the same job is struck once the grace period has passed (the old behaviour)', async () => {
        const { prisma, updateMany } = fakePrisma();
        await recordSourcePresence(prisma, {
            ...RUN,
            unavailableExternalIdPrefixes: ['workday-busy-', 'workday-acme-'],
            walledExternalIdPrefixes: [],
        });

        expect(struckIds(updateMany)).toEqual(['closed', 'unreadable-old', 'walled-old']);
    });
});

describe('the cycle-wide check of a chunked source', () => {
    function fakeRedis(store: Map<string, string>) {
        return {
            set: async (key: string, value: string) => { store.set(key, value); return 'OK'; },
            exists: async (key: string) => (store.has(key) ? 1 : 0),
            get: async (key: string) => store.get(key) ?? null,
            del: async () => 0,
        } as unknown as Parameters<typeof recordChunkAndMaybeAggregate>[0]['redis'];
    }

    it('holds the jobs of an employer one chunk found walled, and keeps the walled list in that chunk record', async () => {
        const { prisma, updateMany } = fakePrisma();
        const now = new Date('2026-12-16T10:15:00Z').getTime();
        const runKey = buildRunKey('workday', now);
        const store = new Map<string, string>();
        const total = CHUNKED_SOURCE_TOTAL_CHUNKS.workday;
        // Earlier chunks of the cycle, one written before this change (no walled list).
        for (let i = 1; i < total; i++) {
            const payload = { fetchedExternalIds: [], fetchedCount: 1, completedAt: now, unavailableExternalIdPrefixes: ['workday-busy-'] };
            store.set(`${runKey}:chunk:${i}`, JSON.stringify(i === 1 ? payload : { ...payload, walledExternalIdPrefixes: [] }));
        }

        const r = await recordChunkAndMaybeAggregate({
            prisma: prisma as unknown as Parameters<typeof recordChunkAndMaybeAggregate>[0]['prisma'],
            source: 'workday',
            chunkIndex: 0,
            fetchedExternalIds: ['workday-open-R3'],
            fetchedCount: 1,
            walledExternalIdPrefixes: ['workday-acme-'],
            redis: fakeRedis(store),
            nowMs: now,
        });

        expect(r.outcome).toBe('aggregated_and_checked');
        expect(struckIds(updateMany)).toEqual(['closed', 'unreadable-old']);
        expect(touchedIds(updateMany)).not.toContain('walled-old');
    });

    it('records the walled list with the chunk while the cycle waits for its other chunks', async () => {
        const { prisma } = fakePrisma();
        const now = new Date('2026-12-16T10:15:00Z').getTime();
        const store = new Map<string, string>();

        const r = await recordChunkAndMaybeAggregate({
            prisma: prisma as unknown as Parameters<typeof recordChunkAndMaybeAggregate>[0]['prisma'],
            source: 'workday',
            chunkIndex: 2,
            fetchedExternalIds: ['workday-open-R3'],
            fetchedCount: 1,
            walledExternalIdPrefixes: ['workday-acme-'],
            redis: fakeRedis(store),
            nowMs: now,
        });

        expect(r.outcome).toBe('chunk_recorded_waiting_for_more');
        const written = JSON.parse(store.get(`${buildRunKey('workday', now)}:chunk:2`) ?? '{}');
        expect(written.walledExternalIdPrefixes).toEqual(['workday-acme-']);
    });
});
