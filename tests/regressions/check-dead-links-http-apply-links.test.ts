/**
 * check-dead-links checks jobs whose stored apply link is http://.
 *
 * The cron's SSRF guard (./url-guard.ts) refuses any apply link that is not
 * https, and a refused job came back inconclusive, so a dead one was never
 * caught: twice a day, the same Greenhouse jobs, reason non_https_scheme. The
 * guard is right to refuse them and stays as strict as it was. Two things
 * change around it:
 *
 *  1. A link on an applicant tracking host that serves https is checked at
 *     its https address (lib/ats-https.ts); the guard passes that one.
 *  2. A link the guard still refuses is never fetched, but a source with its
 *     own API (Greenhouse, Lever, SmartRecruiters) is asked by the job's id,
 *     on the API's fixed https host, which never touches the stored link.
 *
 * Every module the sweep touches is mocked; nothing reaches the network or a
 * database.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assessApplyLinkSafety } from '@/app/api/cron/check-dead-links/url-guard';

const mocks = vi.hoisted(() => ({
    jobs: [] as Array<Record<string, unknown>>,
    updateMany: vi.fn(),
    checkJobHealth: vi.fn(),
    checkJobHealthViaSourceApi: vi.fn(),
    castFlipVote: vi.fn(),
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/lib/auth/verify-cron-or-admin', () => ({ verifyCronOrAdmin: vi.fn().mockResolvedValue(null) }));
vi.mock('@/lib/cron/track', () => ({
    withCronTracking: async (_name: string, body: () => Promise<{ response: Response }>) => (await body()).response,
}));
vi.mock('@/lib/discord-notifier', () => ({ sendCronFailureAlert: vi.fn() }));
vi.mock('@/lib/inngest/client', () => ({ inngest: { send: vi.fn().mockResolvedValue(undefined) } }));
vi.mock('@/lib/prisma', () => ({
    prisma: { job: { findMany: async () => mocks.jobs, updateMany: mocks.updateMany } },
}));
vi.mock('@/lib/logger', () => ({ logger: { ...mocks.log, withContext: () => mocks.log } }));
vi.mock('@/lib/health', () => ({
    checkJobHealth: mocks.checkJobHealth,
    checkJobHealthViaSourceApi: mocks.checkJobHealthViaSourceApi,
    castFlipVote: mocks.castFlipVote,
    HealthRecorder: class {
        async stageDecision(): Promise<void> {}
        async flush(): Promise<void> {}
        stats() {
            return { staged: 0, flushed: 0, failedFlushes: 0 };
        }
    },
}));

import { GET } from '@/app/api/cron/check-dead-links/route';

const evidence = (finalUrl: string) => ({
    finalStatus: 200,
    finalUrl,
    redirectHops: 0,
    softMatch: null,
    elapsedMs: 1,
    errorKind: null,
    errorMessage: null,
    checkerVersion: 'test',
    sourceProbe: null,
});

const greenhouseJob = (id: string, applyLink: string) => ({
    id,
    applyLink,
    title: 'Family Nurse Practitioner',
    sourceProvider: 'greenhouse',
    externalId: `greenhouse-example-clinic-${id.replace(/\D/g, '') || '1'}`,
});

async function sweep(): Promise<Record<string, unknown>> {
    const res = await GET(new Request('https://example.com/api/cron/check-dead-links'));
    expect(res.status).toBe(200);
    return (await res.json()) as Record<string, unknown>;
}

const guardWarnings = () =>
    mocks.log.warn.mock.calls.filter(([message]) => message === 'Apply link blocked by SSRF guard');

const unpublished = (): string[] =>
    mocks.updateMany.mock.calls
        .filter(([args]) => (args as { data: Record<string, unknown> }).data.isPublished === false)
        .flatMap(([args]) => (args as { where: { id: { in: string[] } } }).where.id.in);

beforeEach(() => {
    vi.clearAllMocks();
    mocks.jobs = [];
    mocks.checkJobHealth.mockImplementation(async (url: string) => ({ alive: true, reason: 'alive_2xx', evidence: evidence(url) }));
    mocks.checkJobHealthViaSourceApi.mockResolvedValue(null);
    mocks.castFlipVote.mockResolvedValue({ flip: true, outcome: 'flip' });
    mocks.updateMany.mockResolvedValue({ count: 0 });
});

describe('check-dead-links with http apply links', () => {
    it('checks an http link on an applicant tracking host at its https address', async () => {
        const job = greenhouseJob('job-1', 'http://boards.greenhouse.io/example-clinic/jobs/1001');
        mocks.jobs = [job];

        const body = await sweep();

        expect(mocks.checkJobHealth).toHaveBeenCalledTimes(1);
        expect(mocks.checkJobHealth).toHaveBeenCalledWith(
            'https://boards.greenhouse.io/example-clinic/jobs/1001',
            'greenhouse',
            { externalId: job.externalId },
        );
        expect(guardWarnings()).toEqual([]);
        expect(body.aliveTotal).toBe(1);
    });

    it("asks the source's own API about a guarded http link on an employer's site, and never fetches the link", async () => {
        const job = greenhouseJob('job-2', 'http://careers.example-clinic.org/openings?gh_jid=1002');
        mocks.jobs = [job];
        mocks.checkJobHealthViaSourceApi.mockResolvedValue({
            alive: false,
            reason: 'greenhouse_api_404',
            evidence: evidence('https://boards-api.greenhouse.io/v1/boards/example-clinic/jobs/1002'),
        });

        const body = await sweep();

        expect(mocks.checkJobHealth).not.toHaveBeenCalled();
        expect(mocks.checkJobHealthViaSourceApi).toHaveBeenCalledWith(job.applyLink, 'greenhouse', {
            externalId: job.externalId,
        });
        // A posting its source says is gone is caught now.
        expect(body.deadTotal).toBe(1);
        expect(unpublished()).toEqual([job.id]);
    });

    it('keeps a guarded link inconclusive, and says so, when its source has no API answer', async () => {
        const job = { ...greenhouseJob('job-3', 'http://careers.example-clinic.org/apply/1003'), sourceProvider: 'jazzhr' };
        mocks.jobs = [job];

        const body = await sweep();

        expect(mocks.checkJobHealth).not.toHaveBeenCalled();
        expect(guardWarnings()).toHaveLength(1);
        expect(guardWarnings()[0][1]).toMatchObject({ jobId: job.id, reason: 'non_https_scheme' });
        expect(body.inconclusive).toBe(1);
        expect(unpublished()).toEqual([]);
    });

    it('never hands the probe a link the guard refuses', async () => {
        mocks.jobs = [
            greenhouseJob('job-4', 'http://169.254.169.254/latest/meta-data/'),
            greenhouseJob('job-5', 'https://10.0.0.5/jobs/1'),
            greenhouseJob('job-6', 'http://careers.example-clinic.org/openings?gh_jid=1006'),
            greenhouseJob('job-7', 'http://boards.greenhouse.io:8080/example-clinic/jobs/1007'),
            greenhouseJob('job-8', 'http://job-boards.greenhouse.io/example-clinic/jobs/1008'),
        ];

        await sweep();

        const probed = mocks.checkJobHealth.mock.calls.map(([url]) => url as string);
        expect(probed).toEqual(['https://job-boards.greenhouse.io/example-clinic/jobs/1008']);
        for (const url of probed) expect(assessApplyLinkSafety(url)).toEqual({ safe: true });
    });
});
