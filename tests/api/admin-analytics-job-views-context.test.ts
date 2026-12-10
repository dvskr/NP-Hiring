/**
 * GET /api/admin/analytics tells the page two things about its Job Views
 * figure (lib/admin/job-views-context.ts): whether the period on screen
 * reaches back before the day views began counting people only, and Search
 * Console's clicks over the newest seven final days the stored snapshots
 * hold, a figure whose meaning never changed.
 *
 * The clicks are an addition beside the page's own figures: snapshots that
 * cannot be read leave them out and the page still loads. Fictional figures.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const db = vi.hoisted(() => ({
    snapshots: [] as unknown[],
    snapshotError: null as Error | null,
    snapshotReads: [] as unknown[],
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/auth/require-api-admin', () => ({ requireApiAdmin: vi.fn().mockResolvedValue(null) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/prisma', () => {
    // Every model answers empty (counts 0, no average, lists []), except the snapshots.
    const modelFor = (model: string) =>
        new Proxy({}, {
            get: (_t, method: string) => async (args: unknown) => {
                if (model === 'gscSnapshot' && method === 'findMany') {
                    db.snapshotReads.push(args);
                    if (db.snapshotError) throw db.snapshotError;
                    return db.snapshots;
                }
                if (method === 'count') return 0;
                if (method === 'aggregate') return { _avg: { rating: null } };
                return [];
            },
        });
    return { prisma: new Proxy({}, { get: (_t, model: string) => modelFor(model) }) };
});

import { GET } from '@/app/api/admin/analytics/route';

/** A row as the snapshot job stores it: the day six days before its capture, read. */
function row(capturedOn: string, weekAgoClicks: number) {
    return {
        capturedOn: new Date(`${capturedOn}T00:00:00Z`),
        raw: { searchAnalytics: { today: null, weekAgo: { clicks: weekAgoClicks, impressions: 900, ctr: 0.02, position: 16 } } },
    };
}

/** Captured Dec 3 to Dec 9, newest first: the days Nov 27 to Dec 3. */
const WEEK = [
    row('2026-12-09', 70), row('2026-12-08', 60), row('2026-12-07', 50), row('2026-12-06', 40),
    row('2026-12-05', 30), row('2026-12-04', 20), row('2026-12-03', 10),
];

async function analytics(query: string) {
    const res = await GET(new NextRequest(`http://127.0.0.1:3000/api/admin/analytics${query}`));
    return { res, body: await res.json() };
}

describe('GET /api/admin/analytics, what the Job Views figure counts', () => {
    let errorLog: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        // 2 PM Central on Dec 10: the 30 day period starts on Nov 11, the 7 day one on Dec 4.
        vi.useFakeTimers({ now: new Date('2026-12-10T20:00:00Z'), toFake: ['Date'] });
        db.snapshots = WEEK;
        db.snapshotError = null;
        db.snapshotReads.length = 0;
        errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.useRealTimers();
        errorLog.mockRestore();
    });

    it('marks the 30 day period, which starts before views counted people only', async () => {
        const { res, body } = await analytics('?days=30');
        expect(res.status).toBe(200);
        expect(body.jobViewsCounting).toEqual({ peopleOnlySince: '2026-11-22', periodIncludesEarlierDays: true });
    });

    it('does not mark the 7 day period, which counts people only', async () => {
        const { body } = await analytics('?days=7');
        expect(body.jobViewsCounting).toEqual({ peopleOnlySince: '2026-11-22', periodIncludesEarlierDays: false });
    });

    it('sends the Google clicks of the newest seven snapshots', async () => {
        const { body } = await analytics('?days=30');
        expect(body.googleClicks).toEqual({ clicks: 280, from: '2026-11-27', to: '2026-12-03', days: 7, daysRead: 7 });
        expect(db.snapshotReads).toEqual([
            expect.objectContaining({ orderBy: { capturedOn: 'desc' }, take: 7 }),
        ]);
    });

    it('sends no Google clicks when no snapshot is stored', async () => {
        db.snapshots = [];
        const { res, body } = await analytics('?days=30');
        expect(res.status).toBe(200);
        expect(body.googleClicks).toBeNull();
    });

    it('still loads, without Google clicks, when the snapshots cannot be read, and logs why', async () => {
        db.snapshotError = new Error('snapshot table unavailable');
        const { res, body } = await analytics('?days=30');
        expect(res.status).toBe(200);
        expect(body.googleClicks).toBeNull();
        expect(body.summary).toBeDefined();
        expect(errorLog).toHaveBeenCalled();
    });

    it('reads no snapshot for a section that shows no Job Views total', async () => {
        const { body } = await analytics('?section=reports');
        expect(body.googleClicks).toBeUndefined();
        expect(body.jobViewsCounting).toBeUndefined();
        expect(db.snapshotReads).toHaveLength(0);
    });
});
