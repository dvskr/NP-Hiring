/**
 * GET /api/admin/analytics counts people only (lib/people-counting.ts):
 *   - views: job_view_events rows a person left (is_bot false) and
 *     jobs.human_view_count, never the rows from before people-only counting
 *     (is_bot NULL, crawlers mixed in) or the retired view_count;
 *   - apply clicks: every apply_clicks row except a bot's (is_bot true).
 * The page says what its Job Views figure counts in a fixed note
 * (lib/admin/job-views-context.ts), so the route sends no period flag any
 * more, only Search Console's clicks over the newest seven final days the
 * stored snapshots hold, a figure whose meaning never changed.
 *
 * The clicks are an addition beside the page's own figures: snapshots that
 * cannot be read leave them out and the page still loads. Fictional figures.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const db = vi.hoisted(() => ({
    /** What the top jobs read (published jobs by people's views) answers. */
    topJobs: [] as unknown[],
    snapshots: [] as unknown[],
    snapshotError: null as Error | null,
    snapshotReads: [] as unknown[],
    calls: [] as Array<{ model: string; method: string; args: { where?: Record<string, unknown>; orderBy?: unknown; select?: Record<string, unknown> } }>,
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/auth/require-api-admin', () => ({ requireApiAdmin: vi.fn().mockResolvedValue(null) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/prisma', () => {
    // Every model answers empty (counts 0, no average, lists []), except the
    // snapshots. Every call is recorded.
    const modelFor = (model: string) =>
        new Proxy({}, {
            get: (_t, method: string) => async (args: never) => {
                db.calls.push({ model, method, args: args ?? {} });
                if (model === 'gscSnapshot' && method === 'findMany') {
                    db.snapshotReads.push(args);
                    if (db.snapshotError) throw db.snapshotError;
                    return db.snapshots;
                }
                if (model === 'job' && method === 'findMany' && (args as { orderBy?: { humanViewCount?: string } } | undefined)?.orderBy?.humanViewCount === 'desc') {
                    return db.topJobs;
                }
                if (method === 'count') return 0;
                if (method === 'aggregate') return { _avg: { rating: null } };
                return [];
            },
        });
    return { prisma: new Proxy({}, { get: (_t, model: string) => modelFor(model) }) };
});

import { GET } from '@/app/api/admin/analytics/route';
import { PEOPLE_RATES_FROM } from '@/lib/admin/job-views-context';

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

const callsTo = (model: string, method?: string) =>
    db.calls.filter((call) => call.model === model && (!method || call.method === method));

describe('GET /api/admin/analytics', () => {
    let errorLog: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        // 2 PM Central on Dec 10: the 30 day period starts on Nov 11, the 7 day one on Dec 4.
        vi.useFakeTimers({ now: new Date('2026-12-10T20:00:00Z'), toFake: ['Date'] });
        db.snapshots = WEEK;
        db.snapshotError = null;
        db.snapshotReads.length = 0;
        db.calls.length = 0;
        db.topJobs = [];
        errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.useRealTimers();
        errorLog.mockRestore();
    });

    describe('top jobs', () => {
        it('give a view-to-click rate only where views and clicks cover the same days', async () => {
            const DAY_MS = 24 * 60 * 60 * 1000;
            const before = new Date(Date.parse(PEOPLE_RATES_FROM) - 7 * DAY_MS);
            const after = new Date(Date.parse(PEOPLE_RATES_FROM) + 3 * DAY_MS);
            const job = (id: string, views: number, clicks: number, createdAt: Date) => ({
                id, title: `Nurse Practitioner (${id}, fictional)`, employer: 'Fictional Clinic', humanViewCount: views,
                applyClickCount: clicks, createdAt, sourceProvider: 'employer', _count: { jobApplications: 0 },
            });
            db.topJobs = [job('older', 2, 12, before), job('newer', 40, 3, after), job('quiet', 0, 0, after)];

            const { res, body } = await analytics('?section=jobs');

            expect(res.status).toBe(200);
            expect((body.topJobs as Array<{ id: string; viewToClickRate: number | null }>).map((j) => [j.id, j.viewToClickRate])).toEqual([
                ['older', null],
                ['newer', 7.5],
                ['quiet', null],
            ]);
        });
    });

    describe('people only', () => {
        it("counts only people's view rows, in every total and the sparkline", async () => {
            await analytics('?days=30');
            const reads = callsTo('jobViewEvent');
            // 30 day, today and 7 day totals, and the sparkline.
            expect(reads.map((call) => call.method)).toEqual(['count', 'count', 'count', 'findMany']);
            for (const call of reads) expect(call.args.where).toMatchObject({ isBot: false });
        });

        it("counts every apply click row except a bot's", async () => {
            await analytics('?days=30');
            const reads = callsTo('applyClick');
            expect(reads).toHaveLength(4);
            for (const call of reads) {
                expect(call.args.where).toMatchObject({ OR: [{ isBot: false }, { isBot: null }] });
            }
        });

        it("ranks and shows the top jobs by people's views, never the retired view_count", async () => {
            await analytics('?days=30');
            const [top] = callsTo('job', 'findMany');
            expect(top.args.orderBy).toEqual({ humanViewCount: 'desc' });
            expect(top.args.select).toMatchObject({ humanViewCount: true, applyClickCount: true });
            expect(top.args.select).not.toHaveProperty('viewCount');
        });

        it("counts people only in the per-job drill-down too", async () => {
            await analytics('?days=30&jobId=job-fictional-1');
            const [job] = callsTo('job', 'findUnique');
            expect(job.args.select).toMatchObject({ humanViewCount: true });
            expect(job.args.select).not.toHaveProperty('viewCount');
            expect(callsTo('jobViewEvent', 'findMany')[0].args.where).toMatchObject({ jobId: 'job-fictional-1', isBot: false });
            expect(callsTo('applyClick', 'findMany')[0].args.where).toMatchObject({
                jobId: 'job-fictional-1',
                OR: [{ isBot: false }, { isBot: null }],
            });
        });

        it('sends no period flag: the page shows one fixed note', async () => {
            const { body } = await analytics('?days=30');
            expect(body).not.toHaveProperty('jobViewsCounting');
        });
    });

    describe('Search Console clicks', () => {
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
            expect(db.snapshotReads).toHaveLength(0);
        });
    });
});
