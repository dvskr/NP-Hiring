import { describe, it, expect, vi } from 'vitest';
import {
    recordChunkAndMaybeAggregate,
    buildRunKey,
    CHUNKED_SOURCE_TOTAL_CHUNKS,
} from '../../lib/health/chunked-presence';

type FakeRedis = Parameters<typeof recordChunkAndMaybeAggregate>[0]['redis'];

function fakeRedis(initial: Map<string, string> = new Map()) {
    const store = initial;
    const calls: { method: string; args: unknown[] }[] = [];
    const obj = {
        async set(key: string, value: string, _opts?: unknown): Promise<'OK'> {
            calls.push({ method: 'set', args: [key, value, _opts] });
            store.set(key, value);
            return 'OK';
        },
        async exists(key: string): Promise<number> {
            calls.push({ method: 'exists', args: [key] });
            return store.has(key) ? 1 : 0;
        },
        async get<T = unknown>(key: string): Promise<T | null> {
            calls.push({ method: 'get', args: [key] });
            const v = store.get(key);
            return v === undefined ? null : (v as unknown as T);
        },
        async del(...keys: string[]): Promise<number> {
            calls.push({ method: 'del', args: keys });
            let n = 0;
            for (const k of keys) if (store.delete(k)) n++;
            return n;
        },
    } as unknown as FakeRedis;
    return { redis: obj, store, calls };
}

function fakePrisma() {
    const findMany = vi.fn().mockResolvedValue([]);
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const queryRaw = vi.fn().mockResolvedValue([{ avg: 1500 }]);
    return {
        prisma: {
            job: { findMany, findFirst: vi.fn().mockResolvedValue(null), updateMany },
            $queryRaw: queryRaw,
        } as unknown as Parameters<typeof recordChunkAndMaybeAggregate>[0]['prisma'],
        findMany,
        updateMany,
        queryRaw,
    };
}

describe('buildRunKey', () => {
    it('produces deterministic 2-hour buckets', () => {
        const t1 = new Date('2026-04-29T10:15:00Z').getTime();
        const t2 = new Date('2026-04-29T10:45:00Z').getTime();
        const t3 = new Date('2026-04-29T16:15:00Z').getTime();
        // Same source + same 2h window → same key
        expect(buildRunKey('greenhouse', t1)).toBe(buildRunKey('greenhouse', t2));
        // Different cycle (6h later) → different key
        expect(buildRunKey('greenhouse', t1)).not.toBe(buildRunKey('greenhouse', t3));
        // Different source → different key
        expect(buildRunKey('greenhouse', t1)).not.toBe(buildRunKey('workday', t1));
    });

    it('embeds the source name in the key', () => {
        expect(buildRunKey('greenhouse', Date.now())).toContain('greenhouse');
    });
});

describe('recordChunkAndMaybeAggregate', () => {
    it('returns skipped_no_redis when Redis is unavailable', async () => {
        const { prisma } = fakePrisma();
        const r = await recordChunkAndMaybeAggregate({
            prisma,
            source: 'greenhouse',
            chunkIndex: 0,
            fetchedExternalIds: ['a', 'b'],
            fetchedCount: 2,
            redis: null,
        });
        expect(r.outcome).toBe('skipped_no_redis');
        expect(r.totalChunks).toBe(CHUNKED_SOURCE_TOTAL_CHUNKS.greenhouse);
    });

    it('returns skipped_unknown_source for non-chunked sources', async () => {
        const { prisma } = fakePrisma();
        const { redis } = fakeRedis();
        const r = await recordChunkAndMaybeAggregate({
            prisma,
            source: 'jooble', // not chunked
            chunkIndex: 0,
            fetchedExternalIds: ['a'],
            fetchedCount: 1,
            redis,
        });
        expect(r.outcome).toBe('skipped_unknown_source');
    });

    it('records a chunk and waits when not all have arrived', async () => {
        const { prisma } = fakePrisma();
        const { redis, calls } = fakeRedis();
        const r = await recordChunkAndMaybeAggregate({
            prisma,
            source: 'greenhouse',
            chunkIndex: 0,
            fetchedExternalIds: ['a', 'b'],
            fetchedCount: 2,
            redis,
            nowMs: new Date('2026-04-29T10:15:00Z').getTime(),
        });
        expect(r.outcome).toBe('chunk_recorded_waiting_for_more');
        expect(r.chunksSeen).toBe(1);
        expect(r.totalChunks).toBe(4); // greenhouse (4 chunks scheduled in vercel.json)
        expect(r.presenceResult).toBeNull();
        // Wrote one chunk key
        expect(calls.some((c) => c.method === 'set')).toBe(true);
    });

    it('aggregates and runs presence check when all chunks arrive', async () => {
        const { prisma, queryRaw } = fakePrisma();
        // Pre-populate every workday chunk but the last so this call closes the cycle.
        const total = CHUNKED_SOURCE_TOTAL_CHUNKS.workday;
        const last = total - 1;
        const initial = new Map<string, string>();
        const now = new Date('2026-04-29T11:30:00Z').getTime();
        const runKey = buildRunKey('workday', now);
        for (let i = 0; i < last; i++) {
            initial.set(
                `${runKey}:chunk:${i}`,
                JSON.stringify({
                    fetchedExternalIds: [`id-${i}-a`, `id-${i}-b`],
                    fetchedCount: 2,
                    completedAt: now,
                }),
            );
        }
        const { redis } = fakeRedis(initial);

        const r = await recordChunkAndMaybeAggregate({
            prisma,
            source: 'workday',
            chunkIndex: last,
            fetchedExternalIds: [`id-${last}-a`, `id-${last}-b`],
            fetchedCount: 2,
            redis,
            nowMs: now,
        });

        expect(r.outcome).toBe('aggregated_and_checked');
        expect(r.chunksSeen).toBe(total);
        expect(r.totalChunks).toBe(total);
        expect(r.presenceResult).not.toBeNull();
        // Presence check should have been invoked → loadHistoricalAvgFetched
        // does a $queryRaw call.
        expect(queryRaw).toHaveBeenCalled();
    });

    it('holds back the postings of a tenant any chunk could not read whole (2026-12-16)', async () => {
        // One chunk of the cycle had a Workday tenant it could not read whole.
        // Its postings must keep their miss counters; a posting of a tenant
        // that was read and no longer lists it is still counted missing.
        const { prisma, updateMany, findMany } = fakePrisma();
        const recent = new Date('2026-12-16T09:00:00Z');
        findMany.mockResolvedValue([
            { id: 'held', externalId: 'workday-acmehealth-R1', healthLastSeenAt: recent, createdAt: recent, originalPostedAt: recent },
            { id: 'gone', externalId: 'workday-otherhealth-R2', healthLastSeenAt: recent, createdAt: recent, originalPostedAt: recent },
        ]);
        const total = CHUNKED_SOURCE_TOTAL_CHUNKS.workday;
        const last = total - 1;
        const now = new Date('2026-12-16T11:30:00Z').getTime();
        const runKey = buildRunKey('workday', now);
        const initial = new Map<string, string>();
        for (let i = 0; i < last; i++) {
            initial.set(`${runKey}:chunk:${i}`, JSON.stringify({
                fetchedExternalIds: [`workday-t${i}-a`],
                // Above the partial-fetch floor (half the 1,500 baseline), so the check runs.
                fetchedCount: 1000,
                completedAt: now,
                ...(i === 3 ? { unavailableExternalIdPrefixes: ['workday-acmehealth-'] } : {}),
            }));
        }
        const { redis, store } = fakeRedis(initial);

        const r = await recordChunkAndMaybeAggregate({
            prisma,
            source: 'workday',
            chunkIndex: last,
            fetchedExternalIds: ['workday-tlast-a'],
            fetchedCount: 1000,
            unavailableExternalIdPrefixes: [],
            redis,
            nowMs: now,
        });

        expect(r.outcome).toBe('aggregated_and_checked');
        expect(r.presenceResult?.outcome).toBe('completed');
        const struck = updateMany.mock.calls
            .map(([args]) => args as { where: { id: { in: string[] } }; data: Record<string, unknown> })
            .filter((args) => 'healthConsecutiveMissing' in args.data && typeof args.data.healthConsecutiveMissing === 'object')
            .flatMap((args) => args.where.id.in);
        expect(struck).toEqual(['gone']);
        expect(store.size).toBe(0); // the run's keys are cleaned up
    });

    it('keeps the unreadable parts with the chunk it records', async () => {
        const { prisma } = fakePrisma();
        const { redis, store } = fakeRedis();
        const now = new Date('2026-12-16T10:30:00Z').getTime();

        await recordChunkAndMaybeAggregate({
            prisma,
            source: 'workday',
            chunkIndex: 0,
            fetchedExternalIds: ['workday-a-1'],
            fetchedCount: 1,
            unavailableExternalIdPrefixes: ['workday-slowhealth-'],
            redis,
            nowMs: now,
        });

        const saved = JSON.parse(store.get(`${buildRunKey('workday', now)}:chunk:0`) ?? '{}');
        expect(saved.unavailableExternalIdPrefixes).toEqual(['workday-slowhealth-']);
    });
});
