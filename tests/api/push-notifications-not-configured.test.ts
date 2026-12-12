/**
 * /api/cron/push-notifications without its VAPID keys skips, and says so once.
 *
 * Push notifications need NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY.
 * Without them the cron used to answer 500 every day, so the batch it runs in
 * reported a failure for a feature that is simply not switched on. It now
 * answers 200 with skipped: 'not configured', records a successful run that
 * sent nothing, and writes one info line. A real failure with the keys set
 * still answers 500 and raises the failure alert.
 *
 * The keys are read when the route module loads, so each case loads it fresh
 * with the environment it needs.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
    runs: [] as Array<{ name: string; metrics?: Record<string, unknown>; error?: string }>,
    jobFindMany: vi.fn(),
    subscriptionFindMany: vi.fn(),
    subscriptionDeleteMany: vi.fn(),
    setVapidDetails: vi.fn(),
    sendNotification: vi.fn(),
    sendCronFailureAlert: vi.fn(),
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/lib/auth/verify-cron-or-admin', () => ({ verifyCronOrAdmin: vi.fn().mockResolvedValue(null) }));
vi.mock('@/lib/cron/track', () => ({
    // As lib/cron/track.ts runs it: the body runs, and its metrics or its error are recorded.
    withCronTracking: async (name: string, body: () => Promise<{ response: Response; metrics?: Record<string, unknown> }>) => {
        try {
            const result = await body();
            mocks.runs.push({ name, metrics: result.metrics });
            return result.response;
        } catch (err) {
            mocks.runs.push({ name, error: err instanceof Error ? err.message : String(err) });
            throw err;
        }
    },
}));
vi.mock('@/lib/discord-notifier', () => ({ sendCronFailureAlert: mocks.sendCronFailureAlert }));
vi.mock('@/lib/logger', () => ({ logger: mocks.log }));
vi.mock('web-push', () => ({
    default: { setVapidDetails: mocks.setVapidDetails, sendNotification: mocks.sendNotification },
}));
vi.mock('@/lib/prisma', () => ({
    prisma: {
        job: { findMany: mocks.jobFindMany },
        pushSubscription: { findMany: mocks.subscriptionFindMany, deleteMany: mocks.subscriptionDeleteMany },
    },
}));

const KEYS = ['NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'OUTBOUND_MESSAGING_PAUSED'] as const;
const saved = new Map<string, string | undefined>();

type Get = (request: NextRequest) => Promise<Response>;

async function loadRoute(env: Partial<Record<(typeof KEYS)[number], string>>): Promise<Get> {
    for (const key of KEYS) {
        if (env[key] === undefined) delete process.env[key];
        else process.env[key] = env[key];
    }
    vi.resetModules();
    const { GET } = await import('@/app/api/cron/push-notifications/route');
    return GET as unknown as Get;
}

const request = () => new NextRequest('https://example.com/api/cron/push-notifications');
const ARMED = { NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'test-public-key', VAPID_PRIVATE_KEY: 'test-private-key' };

beforeEach(() => {
    vi.clearAllMocks();
    mocks.runs.length = 0;
    for (const key of KEYS) saved.set(key, process.env[key]);
});

afterEach(() => {
    for (const [key, value] of saved) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
    }
    saved.clear();
});

describe('push-notifications when the VAPID keys are not set', () => {
    it.each([
        ['neither key', {}],
        ['only the public key', { NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'test-public-key' }],
        ['only the private key', { VAPID_PRIVATE_KEY: 'test-private-key' }],
    ])('answers 200 skipped: not configured with %s, and writes one info line', async (_label, env) => {
        const GET = await loadRoute(env);

        const res = await GET(request());

        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ success: true, skipped: 'not configured', sent: 0 });
        expect(mocks.runs).toEqual([{ name: 'push-notifications', metrics: { skipped: 'not configured', sent: 0 } }]);
        expect(mocks.log.info).toHaveBeenCalledTimes(1);
        expect(String(mocks.log.info.mock.calls[0][0])).toMatch(/not configured/);
        expect(mocks.log.warn).not.toHaveBeenCalled();
        expect(mocks.log.error).not.toHaveBeenCalled();
        expect(mocks.sendCronFailureAlert).not.toHaveBeenCalled();
        expect(mocks.jobFindMany).not.toHaveBeenCalled();
        expect(mocks.sendNotification).not.toHaveBeenCalled();
    });
});

describe('push-notifications with the VAPID keys set', () => {
    it('still answers 500 and raises the failure alert when the run really fails', async () => {
        mocks.jobFindMany.mockRejectedValue(new Error('connection reset'));
        const GET = await loadRoute(ARMED);

        const res = await GET(request());

        expect(res.status).toBe(500);
        expect(await res.json()).toEqual({ error: 'Push notification failed' });
        expect(mocks.runs).toEqual([{ name: 'push-notifications', error: 'connection reset' }]);
        expect(mocks.sendCronFailureAlert).toHaveBeenCalledWith('push-notifications', expect.any(Error));
        expect(mocks.log.error).toHaveBeenCalledTimes(1);
    });

    it('sends to every subscription when there are new jobs', async () => {
        mocks.jobFindMany.mockResolvedValue([{ id: 'job-1', title: 'Family Nurse Practitioner', employer: 'Example Clinic', location: 'Boston, MA' }]);
        mocks.subscriptionFindMany.mockResolvedValue([{ id: 'sub-1', endpoint: 'https://push.example.com/1', p256dh: 'k', auth: 'a' }]);
        mocks.sendNotification.mockResolvedValue(undefined);
        const GET = await loadRoute(ARMED);

        const res = await GET(request());

        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ success: true, sent: 1 });
        expect(mocks.sendNotification).toHaveBeenCalledTimes(1);
    });
});
