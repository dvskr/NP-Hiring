/**
 * GET /api/employer/analytics/benchmarks: the typical click-through rate and
 * each post's rate count only posts whose views and apply clicks cover the
 * same days (went live at PEOPLE_RATES_FROM or later,
 * lib/admin/job-views-context.ts).
 *
 * Older posts' whole-run clicks over their since-release views would lift
 * the typical rate far above any real one, so every newer post would read as
 * "Low click-through rate". The typical rate needs MIN_RATED_POSTS posts with
 * a rate; with fewer it is null and no post is told its rate is low. An
 * older post gets no rate and no rate advice. Fictional rows.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prisma } from '@/lib/prisma';
import { getEmployerTier } from '@/lib/tier-limits';
import { MIN_RATED_POSTS, PEOPLE_RATES_FROM } from '@/lib/admin/job-views-context';

const mocks = vi.hoisted(() => ({ getUser: vi.fn() }));

vi.mock('@/lib/supabase/server', () => ({
    createClient: vi.fn(async () => ({ auth: { getUser: mocks.getUser } })),
}));
vi.mock('@/lib/tier-limits', () => ({ getEmployerTier: vi.fn() }));

import { GET as benchmarks } from '@/app/api/employer/analytics/benchmarks/route';

const DAY_MS = 24 * 60 * 60 * 1000;
const BEFORE = new Date(Date.parse(PEOPLE_RATES_FROM) - 7 * DAY_MS);
const AFTER = new Date(Date.parse(PEOPLE_RATES_FROM) + 3 * DAY_MS);
const LOW_RATE_TIP = /Low click-through rate/;

const poolRow = (views: number, clicks: number, createdAt: Date) => ({
    job: { humanViewCount: views, applyClickCount: clicks, isFeatured: false, createdAt, normalizedMinSalary: null, normalizedMaxSalary: null, displaySalary: null },
});

const myRow = (id: string, views: number, clicks: number, createdAt: Date) => ({
    job: {
        id, title: `Nurse Practitioner (${id})`, humanViewCount: views, applyClickCount: clicks, isFeatured: false, createdAt,
        normalizedMinSalary: 120_000, normalizedMaxSalary: 140_000, displaySalary: '$120k to $140k', salaryRange: null,
        description: 'Duties, schedule and requirements. '.repeat(20), mode: 'on-site', isRemote: false,
    },
});

/** Each newer pool post: 5 clicks over 50 views, 10%. */
const newerPool = (n: number) => Array.from({ length: n }, () => poolRow(50, 5, AFTER));
/** Each older pool post: 20 whole-run clicks over 2 views since the release. */
const olderPool = (n: number) => Array.from({ length: n }, () => poolRow(2, 20, BEFORE));

interface Body {
    benchmarks: { avgCtr: number | null };
    employerJobs: Array<{ id: string; ctr: number | null; suggestions: string[] }>;
}

async function read(pool: unknown[], mine: unknown[]): Promise<Body> {
    vi.mocked(prisma.employerJob.findMany)
        .mockResolvedValueOnce(pool as never)
        .mockResolvedValueOnce(mine as never);
    const res = await benchmarks();
    expect(res.status).toBe(200);
    return res.json() as Promise<Body>;
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'supabase-employer', email: 'hiring@clinic.example' } }, error: null });
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({ id: 'profile-1', role: 'employer' } as never);
    vi.mocked(getEmployerTier).mockResolvedValue('pro' as never);
});

describe('the typical click-through rate', () => {
    it('counts only posts that went live from PEOPLE_RATES_FROM', async () => {
        const body = await read([...newerPool(MIN_RATED_POSTS), ...olderPool(10)], []);

        expect(body.benchmarks.avgCtr).toBe(10);
    });

    it('is null until MIN_RATED_POSTS posts have a rate', async () => {
        const body = await read([...newerPool(MIN_RATED_POSTS - 1), ...olderPool(10)], []);

        expect(body.benchmarks.avgCtr).toBeNull();
    });
});

describe("each of the employer's own posts", () => {
    it('an older post gets no rate and no rate advice', async () => {
        const body = await read(newerPool(MIN_RATED_POSTS), [myRow('mine-older', 2, 0, BEFORE)]);

        expect(body.employerJobs[0].ctr).toBeNull();
        expect(body.employerJobs[0].suggestions.join(' ')).not.toMatch(LOW_RATE_TIP);
    });

    it('a newer post with a rate well under the typical one is told so', async () => {
        const body = await read(newerPool(MIN_RATED_POSTS), [myRow('mine-newer', 100, 2, AFTER)]);

        expect(body.employerJobs[0].ctr).toBe(2);
        expect(body.employerJobs[0].suggestions.join(' ')).toMatch(LOW_RATE_TIP);
    });

    it('no post is told its rate is low while there is no typical rate', async () => {
        const body = await read(newerPool(MIN_RATED_POSTS - 1), [myRow('mine-newer', 100, 2, AFTER)]);

        expect(body.employerJobs[0].ctr).toBe(2);
        expect(body.employerJobs[0].suggestions.join(' ')).not.toMatch(LOW_RATE_TIP);
    });

    it("reads when each of the employer's posts went live", async () => {
        await read(newerPool(MIN_RATED_POSTS), [myRow('mine-newer', 100, 2, AFTER)]);

        const [args] = vi.mocked(prisma.employerJob.findMany).mock.calls[1] as unknown as [{ include: { job: { select: Record<string, boolean> } } }];
        expect(args.include.job.select.createdAt).toBe(true);
    });
});
