/**
 * Rank audit 2026-12-04, B12: a listing's page of job rows is read through the
 * shared data cache for a quarter of an hour, so a listing costs one
 * query per window instead of one per request. These tests pin the cache window,
 * that no reader's own window is longer, the date revival the JSON round trip
 * needs, and the query the cached read runs.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const findMany = vi.fn();
vi.mock('@/lib/prisma', () => ({ prisma: { job: { findMany: (...a: unknown[]) => findMany(...a) } } }));
// The data cache stores JSON: emulate its round trip so a Date comes back a string.
vi.mock('next/cache', () => ({
    unstable_cache: <A extends unknown[], R>(fn: (...a: A) => Promise<R>) =>
        async (...args: A): Promise<R> => JSON.parse(JSON.stringify(await fn(...args))) as R,
}));

import { LISTING_FACTS_CACHE_SECONDS } from '@/lib/pseo/listing-facts';
import { getCachedListingRows, JOB_DATE_COLUMNS, LISTING_ROWS_CACHE_SECONDS, linkableListingRows, reviveJobRow } from '@/lib/pseo/listing-rows';
import { canonicalBucketWhere } from '@/lib/canonical-counts';
import { BEST_SORT_ORDER_BY } from '@/lib/utils/job-sort';
import { JOB_LISTING_OMIT } from '@/lib/pseo/job-listing-omit';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('the cache windows', () => {
    it('listing rows are shared for a quarter of an hour, never longer than the facts', () => {
        expect(LISTING_ROWS_CACHE_SECONDS).toBe(900);
        expect(LISTING_ROWS_CACHE_SECONDS).toBeLessThanOrEqual(LISTING_FACTS_CACHE_SECONDS);
    });

    it('is no shorter than the revalidate window of any page that reads it', () => {
        const readers = [
            'lib/pseo/category-landing-template.tsx',
            ...fs.readdirSync(path.join(ROOT, 'app/jobs'), { withFileTypes: true })
                .filter((entry) => entry.isDirectory())
                .map((entry) => `app/jobs/${entry.name}/page.tsx`)
                .filter((file) => fs.existsSync(path.join(ROOT, file))),
        ].filter((file) => read(file).includes('getCachedListingRows('));
        expect(readers.length).toBeGreaterThan(20);
        for (const file of readers) {
            const match = read(file).match(/^export const revalidate = (\d+)/m);
            if (!match) continue; // the template's pages export their own window
            expect(LISTING_ROWS_CACHE_SECONDS, file).toBeGreaterThanOrEqual(Number(match[1]));
        }
    });

    it('goes through the data cache under its own name and version', () => {
        expect(read('lib/pseo/listing-rows.ts')).toMatch(
            /sharedCachedRead\(readListingRows, \['listing-rows', 'v1'\], LISTING_ROWS_CACHE_SECONDS\)/,
        );
    });
});

describe('date revival', () => {
    it('lists exactly the Job model\'s DateTime columns', () => {
        const schema = read('prisma/schema.prisma').replace(/\r\n/g, '\n');
        const model = schema.slice(schema.indexOf('model Job {'));
        const body = model.slice(0, model.indexOf('\n}\n'));
        const dates = [...body.matchAll(/^\s+(\w+)\s+DateTime\??/gm)].map((match) => match[1]);
        expect([...JOB_DATE_COLUMNS].sort()).toEqual(dates.sort());
    });

    it('turns every stored date string back into a Date and leaves other fields alone', () => {
        const stored = { id: 'a', title: 'T', createdAt: '2026-11-30T19:17:00.000Z', expiresAt: null, originalPostedAt: '2026-11-01T00:00:00.000Z' };
        const row = reviveJobRow(stored) as unknown as Record<string, unknown>;
        expect(row.createdAt).toBeInstanceOf(Date);
        expect((row.createdAt as Date).toISOString()).toBe('2026-11-30T19:17:00.000Z');
        expect(row.originalPostedAt).toBeInstanceOf(Date);
        expect(row.expiresAt).toBeNull();
        expect(row.title).toBe('T');
    });
});

describe('rows that expire before the page is regenerated', () => {
    const now = new Date('2026-12-04T12:00:00Z');
    const at = (seconds: number) => new Date(now.getTime() + seconds * 1000);

    it('keeps rows with no expiry or one beyond the cache window, drops the rest', () => {
        const rows = [
            { id: 'open', expiresAt: null },
            { id: 'far', expiresAt: at(LISTING_ROWS_CACHE_SECONDS + 60) },
            { id: 'soon', expiresAt: at(LISTING_ROWS_CACHE_SECONDS - 60) },
            { id: 'edge', expiresAt: at(LISTING_ROWS_CACHE_SECONDS) },
            { id: 'past', expiresAt: at(-3600) },
        ];
        expect(linkableListingRows(rows, now).map((row) => row.id)).toEqual(['open', 'far']);
    });
});

describe('getCachedListingRows', () => {
    beforeEach(() => { findMany.mockReset(); });

    it('does not return a cached row whose job has expired since it was read', async () => {
        findMany.mockResolvedValue([
            { id: 'live', createdAt: new Date('2026-11-30T19:17:00Z'), expiresAt: null },
            { id: 'gone', createdAt: new Date('2026-11-30T19:17:00Z'), expiresAt: new Date(Date.now() - 60_000) },
        ]);
        const rows = await getCachedListingRows('category-landing:test-expired', {}, 0, 10);
        expect(rows.map((row) => row.id)).toEqual(['live']);
    });

    beforeEach(() => { findMany.mockReset(); });

    it('runs the canonical, best-sorted, description-free page query and returns Dates', async () => {
        findMany.mockResolvedValue([{ id: 'j1', title: 'NP', createdAt: new Date('2026-11-30T19:17:00Z'), expiresAt: null }]);
        const bucket = { categoryTags: { has: 'part-time' } };
        const rows = await getCachedListingRows('category-landing:test-scope', bucket, 30, 30);
        const arg = findMany.mock.calls[0][0];
        expect(Object.keys(arg.where).sort()).toEqual(Object.keys(canonicalBucketWhere(bucket)).sort());
        expect(arg.omit).toEqual(JOB_LISTING_OMIT);
        expect(arg.orderBy).toEqual(BEST_SORT_ORDER_BY);
        expect([arg.skip, arg.take]).toEqual([30, 30]);
        expect(rows).toHaveLength(1);
        expect(rows[0].createdAt).toBeInstanceOf(Date);
    });

    it('treats a non-array result as an empty page rather than failing the render', async () => {
        findMany.mockResolvedValue(undefined);
        expect(await getCachedListingRows('category-landing:test-empty', {}, 0, 10)).toEqual([]);
    });
});
