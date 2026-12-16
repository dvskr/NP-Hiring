/**
 * Workday's browser check (2026-12-16): the ingest run hands the employers
 * that walled the importer to the presence check, beside the ones it could not
 * read, so their postings are held until their own expiry.
 *
 * Workday runs in chunks, so its walled list rides each chunk record to the
 * cycle-wide check (tests/lib/source-presence-walled.test.ts runs that check).
 * A source read in one run hands the list to the check directly.
 *
 * The real ingestJobs runs over stand-in adapters: nothing reaches a database
 * or the network. Each listed posting is one the relevance filter turns away,
 * so no job is written.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Aggregator, FetchOptions, RawJobData } from '@/lib/aggregators/types';

const state = vi.hoisted(() => ({
    /** What the stand-in adapters return on their next fetch. */
    rows: [] as Array<Record<string, unknown>>,
    /** External-id prefixes the stand-in adapters report as unread. */
    unavailable: [] as string[],
    /** External-id prefixes the stand-in adapters report as walled. */
    walled: [] as string[],
}));

vi.mock('@/lib/prisma', () => ({
    prisma: {
        job: { findMany: vi.fn(async () => []) },
        rejectedJob: { createMany: vi.fn(async () => ({ count: 0 })) },
        $queryRaw: vi.fn(async () => []),
    },
}));

vi.mock('@/lib/aggregators/registry', () => {
    const standIn = (key: string, chunkCount: number): Aggregator =>
        ({
            key,
            chunkCount,
            async fetch(opts: FetchOptions = {}): Promise<RawJobData[]> {
                for (const prefix of state.unavailable) opts.onUnavailable?.(prefix);
                for (const prefix of state.walled) opts.onWalled?.(prefix);
                return state.rows as RawJobData[];
            },
        }) as unknown as Aggregator;
    return { aggregators: { workday: standIn('workday', 16), lever: standIn('lever', 1) } };
});

vi.mock('@/lib/health/chunked-presence', () => ({
    recordChunkAndMaybeAggregate: vi.fn(async (input: { source: string; chunkIndex: number }) => ({
        outcome: 'chunk_recorded_waiting_for_more',
        source: input.source,
        chunkIndex: input.chunkIndex,
        totalChunks: 16,
        chunksSeen: 1,
        presenceResult: null,
    })),
}));
vi.mock('@/lib/health/source-presence', () => ({
    loadHistoricalAvgFetched: vi.fn(async () => 2),
    recordSourcePresence: vi.fn(async () => ({ outcome: 'completed', seenAgain: 0, missingThisRun: 0, updatesIssued: 0, skippedReason: null })),
}));
vi.mock('@/lib/health/recorder', () => ({
    HealthRecorder: class {
        async flush(): Promise<void> {}
        stats() {
            return { staged: 0, flushed: 0, failedFlushes: 0 };
        }
    },
}));
vi.mock('@/lib/source-analytics', () => ({ recordIngestionStats: vi.fn(async () => undefined) }));
vi.mock('@/lib/employer-email-collector', () => ({ collectEmployerEmails: vi.fn(async () => ({ created: 0, updated: 0 })) }));
vi.mock('@/lib/search-indexing', () => ({ pingAllSearchEnginesBatch: vi.fn(async () => ({ google: [], bing: [], indexNow: [] })) }));
vi.mock('@/lib/inngest/client', () => ({ inngest: { send: vi.fn(async () => undefined) } }));
vi.mock('@/lib/ingestion-monitor', () => ({ generateIngestionSummary: () => '' }));
vi.mock('@/lib/discord-notifier', () => ({
    sendCronFailureAlert: vi.fn(async () => undefined),
    sendDiscordMessage: vi.fn(async () => undefined),
}));

import { recordChunkAndMaybeAggregate } from '@/lib/health/chunked-presence';
import { recordSourcePresence } from '@/lib/health/source-presence';
import { ingestJobs } from '@/lib/ingestion-service';

const recordChunk = vi.mocked(recordChunkAndMaybeAggregate);

/** One listed posting the relevance filter turns away: no database write. */
function listing(externalId: string): Record<string, unknown> {
    return {
        externalId,
        title: 'Staff Accountant',
        company: 'Open Health',
        location: 'Remote',
        description: 'Keeps the books for the finance office.',
        applyLink: `https://jobs.example/${externalId}`,
    };
}

beforeEach(() => {
    state.rows = [];
    state.unavailable = [];
    state.walled = [];
    recordChunk.mockClear();
    vi.mocked(recordSourcePresence).mockClear();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('a Workday chunk carries the employers it found walled', () => {
    it('carries the employers a chunk with postings found walled, beside the ones it could not read', async () => {
        state.walled = ['workday-acme-'];
        state.unavailable = ['workday-busy-'];
        state.rows = [listing('workday-open-R9')];

        await ingestJobs(['workday'], { chunk: 1 });

        expect(recordChunk).toHaveBeenCalledTimes(1);
        const input = recordChunk.mock.calls[0][0];
        expect(input.source).toBe('workday');
        expect(input.chunkIndex).toBe(1);
        expect(input.fetchedExternalIds).toEqual(['workday-open-R9']);
        expect(input.walledExternalIdPrefixes).toEqual(['workday-acme-']);
        expect(input.unavailableExternalIdPrefixes).toEqual(['workday-busy-']);
    });

    it('a chunk that walled no employer carries an empty walled list', async () => {
        state.rows = [listing('workday-open-R9')];

        await ingestJobs(['workday'], { chunk: 2 });

        expect(recordChunk).toHaveBeenCalledTimes(1);
        expect(recordChunk.mock.calls[0][0].walledExternalIdPrefixes).toEqual([]);
        expect(recordChunk.mock.calls[0][0].unavailableExternalIdPrefixes).toEqual([]);
    });
});

describe('a source read in one run', () => {
    it('hands its walled list to the presence check directly', async () => {
        state.walled = ['lever-acme-'];
        state.rows = [listing('lever-open-9')];

        await ingestJobs(['lever']);

        expect(recordChunk).not.toHaveBeenCalled();
        expect(vi.mocked(recordSourcePresence)).toHaveBeenCalledTimes(1);
        const [, input] = vi.mocked(recordSourcePresence).mock.calls[0];
        expect(input.source).toBe('lever');
        expect(input.walledExternalIdPrefixes).toEqual(['lever-acme-']);
    });
});
