/**
 * GET /api/cron/engagement-anomaly picks the jobs it probes for a broken
 * apply link by "many views, no apply click". Since 2026-12-16 the views are
 * people's views only (jobs.human_view_count): the retired view_count
 * counted automated browsers that run page scripts, so a job most of whose
 * "views" were crawlers was probed, and could be unpublished, as if people
 * had seen it and could not apply. Fictional ids.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';

const health = vi.hoisted(() => ({
    staged: [] as Array<[string, unknown, number]>,
}));

vi.mock('@/lib/auth/verify-cron-or-admin', () => ({ verifyCronOrAdmin: vi.fn().mockResolvedValue(null) }));
vi.mock('@/lib/discord-notifier', () => ({ sendCronFailureAlert: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/cron/track', () => ({
    withCronTracking: vi.fn(async (_name: string, body: () => Promise<{ response: unknown }>) => (await body()).response),
}));
vi.mock('@/lib/health', () => ({
    checkJobHealth: vi.fn(async () => ({
        alive: true,
        reason: 'alive_2xx',
        evidence: {
            finalStatus: 200, finalUrl: 'https://careers.example/apply', redirectHops: 0, softMatch: null,
            elapsedMs: 5, errorKind: null, errorMessage: null, checkerVersion: 'test', sourceProbe: null,
        },
    })),
    castFlipVote: vi.fn(),
    HealthRecorder: class {
        async stageEngagementAnomaly(jobId: string, decision: unknown, views: number) {
            health.staged.push([jobId, decision, views]);
        }
        async flush() { }
        stats() { return { staged: health.staged.length, flushed: 0, failedFlushes: 0 }; }
    },
}));

import { GET } from '@/app/api/cron/engagement-anomaly/route';

beforeEach(() => {
    health.staged.length = 0;
    vi.mocked(prisma.job.updateMany).mockResolvedValue({ count: 0 } as never);
});

describe("GET /api/cron/engagement-anomaly reads people's views", () => {
    it('selects and orders the candidates by human_view_count, never the retired view_count', async () => {
        vi.mocked(prisma.job.findMany).mockResolvedValue([] as never);

        await GET(new Request('https://example.com/api/cron/engagement-anomaly'));

        const [args] = vi.mocked(prisma.job.findMany).mock.calls[0] as unknown as [{
            where: Record<string, unknown>;
            select: Record<string, unknown>;
            orderBy: unknown;
        }];
        expect(args.where).toMatchObject({ humanViewCount: { gte: 50 }, applyClickCount: 0, isPublished: true });
        expect(args.where).not.toHaveProperty('viewCount');
        expect(args.select).toMatchObject({ humanViewCount: true });
        expect(args.select).not.toHaveProperty('viewCount');
        expect(args.orderBy).toEqual({ humanViewCount: 'desc' });
    });

    it("records the job's people-only views with each probe", async () => {
        vi.mocked(prisma.job.findMany).mockResolvedValue([
            { id: 'job-fictional-1', applyLink: 'https://careers.example/apply', title: 'Nurse Practitioner', sourceProvider: 'example', externalId: 'x1', humanViewCount: 64 },
        ] as never);

        await GET(new Request('https://example.com/api/cron/engagement-anomaly'));

        expect(health.staged).toEqual([['job-fictional-1', expect.anything(), 64]]);
    });
});
