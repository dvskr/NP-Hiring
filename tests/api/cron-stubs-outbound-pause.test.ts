/**
 * The seven cron routes added on 2026-12-17 (unscheduled, sending nothing
 * yet) read the one emergency brake, lib/outbound-kill-switch.ts, before
 * their first step.
 *
 * Four of them used to compare OUTBOUND_MESSAGING_PAUSED with '1', so an
 * operator who typed 'true' or 'yes' during an incident paused nothing; the
 * other three did not read it at all. Each now calls isOutboundPaused() and
 * answers { ok: true, skipped: true, reason: 'outbound_paused' }. The
 * paid post edit alerts read it before they drain their queue, so the events
 * of a paused run stay queued for the run after the brake is released. With
 * the brake off every route answers as it did before, and without the cron
 * bearer every route answers 401. The order is also pinned in source by
 * tests/regressions/cron-outbound-pause-static.test.ts.
 *
 * The routes run for real, with their real approval readers
 * (lib/reviews/config.ts and lib/email/broadcast-frame.ts). Only the edit
 * alert queue and the logger are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
    drainPaidPostEditAlerts: vi.fn(),
    buildSupportEditAlertSummary: vi.fn(),
}));

vi.mock('@/lib/employer/paid-post-edit-alert', () => ({
    drainPaidPostEditAlerts: mocks.drainPaidPostEditAlerts,
    buildSupportEditAlertSummary: mocks.buildSupportEditAlertSummary,
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

import { GET as creditExpiryWarnings } from '@/app/api/cron/credit-expiry-warnings/route';
import { GET as employerMatchDigest } from '@/app/api/cron/employer-match-digest/route';
import { GET as fullJdAlerts } from '@/app/api/cron/full-jd-alerts/route';
import { GET as lifecycleEmails } from '@/app/api/cron/lifecycle-emails/route';
import { GET as emailCampaigns } from '@/app/api/cron/email-campaigns/route';
import { GET as reviewAsks } from '@/app/api/cron/review-asks/route';
import { GET as paidPostEditAlerts } from '@/app/api/cron/paid-post-edit-alerts/route';

type CronGet = (request: NextRequest) => Promise<Response>;

/** The four stubs: when they run they answer processed: 0. */
const STUBS: ReadonlyArray<readonly [string, CronGet]> = [
    ['credit-expiry-warnings', creditExpiryWarnings],
    ['employer-match-digest', employerMatchDigest],
    ['full-jd-alerts', fullJdAlerts],
    ['lifecycle-emails', lifecycleEmails],
];

/** The two that wait on an approval before they would send: [route, its approval variable, handler]. */
const GATED: ReadonlyArray<readonly [string, string, CronGet]> = [
    ['email-campaigns', 'SCHEDULED_CAMPAIGNS_APPROVED', emailCampaigns],
    ['review-asks', 'REVIEW_ASKS_APPROVED', reviewAsks],
];

const ROUTES: ReadonlyArray<readonly [string, CronGet]> = [
    ...STUBS,
    ...GATED.map(([name, , get]) => [name, get] as const),
    ['paid-post-edit-alerts', paidPostEditAlerts],
];

const SECRET = 'test-cron-secret-stubs-0123456789';
const RIGHT_AUTHORIZATION = `Bearer ${SECRET}`;

function cronRequest(name: string, authorization?: string): NextRequest {
    const headers: Record<string, string> = {};
    if (authorization !== undefined) headers.authorization = authorization;
    return new NextRequest(`https://example.com/api/cron/${name}`, { method: 'GET', headers });
}

beforeEach(() => {
    vi.stubEnv('CRON_SECRET', SECRET);
    // Unset, whatever the shell running the tests holds.
    vi.stubEnv('OUTBOUND_MESSAGING_PAUSED', undefined);
    vi.stubEnv('REVIEW_ASKS_APPROVED', undefined);
    vi.stubEnv('SCHEDULED_CAMPAIGNS_APPROVED', undefined);
    // An empty queue unless a case says otherwise.
    mocks.drainPaidPostEditAlerts.mockResolvedValue([]);
    mocks.buildSupportEditAlertSummary.mockReturnValue({ subject: 'Edit alerts', text: '' });
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("with OUTBOUND_MESSAGING_PAUSED='true', a spelling the old === '1' check missed", () => {
    it.each(ROUTES)('%s answers 200 with skipped: true, reason: outbound_paused', async (name, get) => {
        vi.stubEnv('OUTBOUND_MESSAGING_PAUSED', 'true');

        const res = await get(cronRequest(name, RIGHT_AUTHORIZATION));

        // The approvals are unset here, so this reason also shows the brake
        // is read before the approval gate of email-campaigns and review-asks.
        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ ok: true, skipped: true, reason: 'outbound_paused', job: name });
    });

    it.each(GATED)('%s is held by the brake even with %s given', async (name, approval, get) => {
        vi.stubEnv('OUTBOUND_MESSAGING_PAUSED', 'true');
        vi.stubEnv(approval, 'true');

        const res = await get(cronRequest(name, RIGHT_AUTHORIZATION));

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ ok: true, skipped: true, reason: 'outbound_paused', job: name, sent: 0 });
    });

    it('paid-post-edit-alerts does not drain the queue, so the paused events stay queued', async () => {
        vi.stubEnv('OUTBOUND_MESSAGING_PAUSED', 'true');

        const res = await paidPostEditAlerts(cronRequest('paid-post-edit-alerts', RIGHT_AUTHORIZATION));

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({
            ok: true, skipped: true, reason: 'outbound_paused', job: 'paid-post-edit-alerts', count: 0,
        });
        expect(mocks.drainPaidPostEditAlerts).not.toHaveBeenCalled();
        expect(mocks.buildSupportEditAlertSummary).not.toHaveBeenCalled();
    });
});

describe('with the brake off, the routes answer as before', () => {
    it.each(STUBS)('%s answers processed: 0', async (name, get) => {
        const res = await get(cronRequest(name, RIGHT_AUTHORIZATION));

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ ok: true, job: name, processed: 0 });
    });

    it('review-asks answers review_asks_not_approved while REVIEW_ASKS_APPROVED is unset', async () => {
        const res = await reviewAsks(cronRequest('review-asks', RIGHT_AUTHORIZATION));

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ ok: true, skipped: true, reason: 'review_asks_not_approved', sent: 0 });
    });

    it('email-campaigns answers scheduled_campaigns_on_hold while SCHEDULED_CAMPAIGNS_APPROVED is unset', async () => {
        const res = await emailCampaigns(cronRequest('email-campaigns', RIGHT_AUTHORIZATION));

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ ok: true, skipped: true, reason: 'scheduled_campaigns_on_hold', sent: 0 });
    });

    it.each(GATED)('%s goes past its gate once %s is true', async (name, approval, get) => {
        vi.stubEnv(approval, 'true');

        const res = await get(cronRequest(name, RIGHT_AUTHORIZATION));

        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ ok: true, skipped: false, sent: 0 });
    });

    it('paid-post-edit-alerts drains up to 50 queued events', async () => {
        const res = await paidPostEditAlerts(cronRequest('paid-post-edit-alerts', RIGHT_AUTHORIZATION));

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ ok: true, count: 0 });
        expect(mocks.drainPaidPostEditAlerts).toHaveBeenCalledTimes(1);
        expect(mocks.drainPaidPostEditAlerts).toHaveBeenCalledWith(50);
    });
});

describe('without the right Authorization', () => {
    const WRONG_AUTHORIZATIONS: ReadonlyArray<string | undefined> = [
        undefined, // no header at all
        SECRET, // the secret without the Bearer prefix
        `Bearer ${SECRET.slice(0, -1)}X`, // a wrong secret of the same length
        'Bearer ',
    ];

    it.each(ROUTES)('%s answers 401 with the brake on or off, and drains nothing', async (name, get) => {
        // The brake is read after the bearer, so a caller without it cannot
        // tell whether sending is paused.
        for (const brake of [undefined, 'true']) {
            vi.stubEnv('OUTBOUND_MESSAGING_PAUSED', brake);
            for (const authorization of WRONG_AUTHORIZATIONS) {
                const res = await get(cronRequest(name, authorization));

                expect(res.status, `${String(authorization)} with the brake ${brake ?? 'off'}`).toBe(401);
                expect(await res.json()).toEqual({ error: 'Unauthorized' });
            }
        }
        expect(mocks.drainPaidPostEditAlerts).not.toHaveBeenCalled();
    });

    it.each(ROUTES)('%s answers 401 to every bearer while CRON_SECRET is unset or empty', async (name, get) => {
        for (const secret of [undefined, '']) {
            vi.stubEnv('CRON_SECRET', secret);
            for (const authorization of ['Bearer ', 'Bearer undefined', RIGHT_AUTHORIZATION]) {
                const res = await get(cronRequest(name, authorization));

                expect(res.status, `${authorization} with CRON_SECRET ${JSON.stringify(secret)}`).toBe(401);
            }
        }
        expect(mocks.drainPaidPostEditAlerts).not.toHaveBeenCalled();
    });
});
