/**
 * GET /api/cron/promo-end-notice: the cron's auth, the approval it ships
 * with, and its schedule.
 *
 * As shipped, PROMO_END_NOTICE_APPROVED is false: an authorized run reads no
 * audience, writes no broadcast, claim or recipient row and sends nothing. It
 * is still recorded as a cron run, so the cron watchdog sees a cron that
 * succeeds every day instead of one that stopped. The owner approves each
 * text by reading it (the admin email preview); the commit that sets the
 * constant true also fills in the day he said yes.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

const session = vi.hoisted(() => ({ status: 'signed_out' as 'signed_out' | 'admin' | 'not_admin' }));
vi.mock('@/lib/auth/admin-session', () => ({
    resolveAdminSession: vi.fn(async () => ({ status: session.status })),
}));
vi.mock('@/lib/discord-notifier', () => ({
    sendCronFailureAlert: vi.fn().mockResolvedValue(undefined),
    sendDiscordMessage: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
// The send path the run would use, every function a spy that must stay unused.
vi.mock('@/lib/email-service', () => ({
    isEmailSuppressed: vi.fn().mockResolvedValue(false),
    getOrCreateUnsubToken: vi.fn().mockResolvedValue('tok-fictional'),
    sendBroadcastEmail: vi.fn().mockResolvedValue({ success: true }),
    sendAndLog: vi.fn(),
    buildBroadcastHtml: vi.fn(),
}));

import { prisma } from '@/lib/prisma';
import * as emailService from '@/lib/email-service';
import { CRON_ENTRIES } from '@/config/cron-schedule';
import { PROMO_END_NOTICE_APPROVED, PROMO_END_NOTICE_APPROVED_ON } from '@/lib/promo-end-notice/settings';
import { PROMO_END_TIME_BUDGET_MS } from '@/lib/promo-end-notice/run';

const SECRET = 'test-cron-secret-fictional-0001';
const PATH = '/api/cron/promo-end-notice';

function request(authorization?: string): Request {
    const headers = new Headers();
    if (authorization) headers.set('authorization', authorization);
    return new Request(`https://board.example${PATH}`, { method: 'GET', headers });
}

async function route() {
    return import('@/app/api/cron/promo-end-notice/route');
}

// The first import of the route is a cold transform of its module graph.
beforeAll(async () => {
    await route();
}, 120_000);

beforeEach(() => {
    process.env.CRON_SECRET = SECRET;
    session.status = 'signed_out';
    vi.mocked(prisma.cronRun.create).mockResolvedValue({ id: 'cron-run-1' } as never);
});

afterEach(() => {
    delete process.env.CRON_SECRET;
});

describe('who may run it', () => {
    it('refuses a request with no bearer and no admin session, before any work', async () => {
        const { GET } = await route();
        const res = await GET(request() as never);
        expect(res.status).toBe(401);
        expect(prisma.cronRun.create).not.toHaveBeenCalled();
    });

    it('refuses a wrong bearer token', async () => {
        const { GET } = await route();
        const res = await GET(request('Bearer not-the-secret') as never);
        expect(res.status).toBe(401);
        expect(prisma.cronRun.create).not.toHaveBeenCalled();
    });

    it('refuses a signed-in account that is not an admin', async () => {
        session.status = 'not_admin';
        const { GET } = await route();
        const res = await GET(request() as never);
        expect(res.status).toBe(403);
    });

    it('runs for the cron bearer token, and for an admin', async () => {
        const { GET } = await route();
        expect((await GET(request(`Bearer ${SECRET}`) as never)).status).toBe(200);
        session.status = 'admin';
        expect((await GET(request() as never)).status).toBe(200);
    });
});

describe('as shipped, it sends nothing', () => {
    it('ships with the approval off and no approval date', () => {
        expect(PROMO_END_NOTICE_APPROVED).toBe(false);
        expect(PROMO_END_NOTICE_APPROVED_ON).toBeNull();
    });

    it('an authorized run selects, sends and records nothing, and says why', async () => {
        const { GET } = await route();
        const res = await GET(request(`Bearer ${SECRET}`) as never);
        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ success: true, outcome: 'not-approved' });

        // No audience read.
        expect(prisma.userProfile.findMany).not.toHaveBeenCalled();
        expect(prisma.employerJob.findMany).not.toHaveBeenCalled();
        // No ledger read or write: no claim, no broadcast, no recipient.
        expect(prisma.emailSend.create).not.toHaveBeenCalled();
        expect(prisma.emailSend.findMany).not.toHaveBeenCalled();
        expect(prisma.$transaction).not.toHaveBeenCalled();
        // Nothing handed to a sender.
        for (const [name, value] of Object.entries(emailService)) {
            if (vi.isMockFunction(value)) expect(value, name).not.toHaveBeenCalled();
        }
    });

    it('is recorded as a successful run, so the cron watchdog does not read it as stopped', async () => {
        const { GET } = await route();
        await GET(request(`Bearer ${SECRET}`) as never);
        expect(prisma.cronRun.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ name: 'promo-end-notice' }) }));
        expect(prisma.cronRun.update).toHaveBeenCalledWith(
            expect.objectContaining({ data: expect.objectContaining({ success: true, metrics: expect.objectContaining({ outcome: 'not-approved' }) }) }),
        );
    });
});

describe('its schedule', () => {
    it('runs four times every day, inside US working hours', () => {
        const entries = CRON_ENTRIES.filter((entry) => entry.path === PATH);
        expect(entries).toHaveLength(1);
        const [minute, hours, dayOfMonth, month, dayOfWeek] = entries[0].schedule.split(' ');
        expect([dayOfMonth, month, dayOfWeek]).toEqual(['*', '*', '*']);
        expect(Number(minute)).toBe(0);
        // 15 to 21 UTC in winter: 10 am to 4 pm Eastern, 7 am to 1 pm Pacific.
        expect(hours.split(',').map(Number)).toEqual([15, 17, 19, 21]);
    });

    it('stops sending well inside the time the platform gives the route', async () => {
        const { maxDuration } = await route();
        expect(PROMO_END_TIME_BUDGET_MS).toBeLessThan(maxDuration * 1000 - 30_000);
    });
});
