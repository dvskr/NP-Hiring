/**
 * GET /api/employer/analytics: a click-through rate only for a post whose
 * views and apply clicks cover the same days.
 *
 * Views count people only from the release, while apply clicks keep a post's
 * whole history. A post that went live before PEOPLE_RATES_FROM
 * (lib/admin/job-views-context.ts) gets no rate (null), and the summary rate
 * counts only the posts that have one; with none, it is null too. The views
 * and clicks figures themselves are unchanged. Fictional rows.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getEmployerActivePostings, getEmployerTier } from '@/lib/tier-limits';
import { PEOPLE_RATES_FROM } from '@/lib/admin/job-views-context';

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), applyClickFindMany: vi.fn() }));

vi.mock('@/lib/supabase/server', () => ({
    createClient: vi.fn(async () => ({ auth: { getUser: mocks.getUser } })),
}));
vi.mock('@/lib/rate-limit', () => ({
    rateLimit: vi.fn(async () => null),
    RATE_LIMITS: { employer: { limit: 30, windowSeconds: 60 } },
}));
vi.mock('@/lib/tier-limits', () => ({
    getEmployerTier: vi.fn(),
    getEmployerActivePostings: vi.fn(),
}));

import { GET as analytics } from '@/app/api/employer/analytics/route';

// The global prisma fake has no applyClick model; the route reads it for the series.
Object.assign(prisma, { applyClick: { findMany: mocks.applyClickFindMany } });

const USER = { id: 'supabase-employer', email: 'hiring@clinic.example' };
const DAY_MS = 24 * 60 * 60 * 1000;
const BEFORE = new Date(Date.parse(PEOPLE_RATES_FROM) - 7 * DAY_MS);
const AFTER = new Date(Date.parse(PEOPLE_RATES_FROM) + 3 * DAY_MS);

const row = (id: string, views: number, clicks: number, createdAt: Date) => ({
    jobId: id,
    job: { id, title: `Nurse Practitioner (${id})`, humanViewCount: views, applyClickCount: clicks, createdAt },
});

/** 12 lifetime clicks over 2 views since the release: 600% if a rate were worked out. */
const OLDER = row('job-older', 2, 12, BEFORE);
/** 3 clicks over 40 views, both since it went live: 7.5%. */
const NEWER = row('job-newer', 40, 3, AFTER);

interface Summary { totalViews: number; totalClicks: number; ctr: number | null }
interface Body { summary: Summary; jobs?: Array<{ id: string; views: number; clicks: number; ctr: number | null }> }

function signedIn(rows: unknown[], activePosting = true): void {
    mocks.getUser.mockResolvedValue({ data: { user: USER }, error: null });
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({ id: 'profile-1', role: 'employer' } as never);
    vi.mocked(getEmployerTier).mockResolvedValue('pro' as never);
    vi.mocked(getEmployerActivePostings).mockResolvedValue((activePosting ? [{ id: 'posting-1' }] : []) as never);
    vi.mocked(prisma.employerJob.findMany).mockResolvedValue(rows as never);
}

async function read(): Promise<Body> {
    const res = await analytics(new NextRequest('http://localhost:3000/api/employer/analytics'));
    expect(res.status).toBe(200);
    return res.json() as Promise<Body>;
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.applyClickFindMany.mockResolvedValue([]);
});

describe('GET /api/employer/analytics: rates only where views and clicks cover the same days', () => {
    it('reads when each post went live', async () => {
        signedIn([OLDER, NEWER]);
        await read();

        const [args] = vi.mocked(prisma.employerJob.findMany).mock.calls[0] as unknown as [{ select: { job: { select: Record<string, boolean> } } }];
        expect(args.select.job.select.createdAt).toBe(true);
    });

    it('gives an older post no rate and a newer post its rate, and keeps every views and clicks figure', async () => {
        signedIn([OLDER, NEWER]);
        const body = await read();

        expect(body.jobs).toEqual([
            { id: 'job-older', title: 'Nurse Practitioner (job-older)', views: 2, clicks: 12, ctr: null },
            { id: 'job-newer', title: 'Nurse Practitioner (job-newer)', views: 40, clicks: 3, ctr: 7.5 },
        ]);
        expect(body.summary).toEqual({ totalViews: 42, totalClicks: 15, ctr: 7.5 });
    });

    it('gives a newer post with no views yet no rate, and leaves it out of the summary rate', async () => {
        signedIn([row('job-quiet', 0, 0, AFTER), NEWER]);
        const body = await read();

        expect(body.jobs?.map((j) => j.ctr)).toEqual([null, 7.5]);
        expect(body.summary).toEqual({ totalViews: 40, totalClicks: 3, ctr: 7.5 });
    });

    it('has no summary rate when every post went live before', async () => {
        signedIn([OLDER]);
        const body = await read();

        expect(body.summary).toEqual({ totalViews: 2, totalClicks: 12, ctr: null });
        expect(body.jobs?.[0].ctr).toBeNull();
    });

    it('holds to the same rule without an active posting (summary only)', async () => {
        signedIn([OLDER], false);
        const body = await read();

        expect(body.summary.ctr).toBeNull();
        expect(body.jobs).toBeUndefined();
    });
});
