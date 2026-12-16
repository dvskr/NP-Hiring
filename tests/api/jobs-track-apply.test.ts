/**
 * POST /api/jobs/[id]/track-apply: one apply click, posted by ApplyButton.
 * Since 2026-12-16 it counts people only:
 *   - a signed-in visitor only (applying needs an account, and the button
 *     posts only once /api/auth/me says signed in): a signed-out request is
 *     answered 204 and counts nothing, not even a consented row;
 *   - a live listing only, by the job page's own predicate;
 *   - never a known bot: no counter moves, and a consented row is kept with
 *     is_bot true and its reason.
 * The consent rule for the per-click row is unchanged: the row is written
 * only with analytics consent. Fictional ids throughout.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';

const state = vi.hoisted(() => ({
    user: { id: 'user-fictional-1' } as { id: string } | null,
    authError: null as Error | null,
    consentCookie: undefined as string | undefined,
}));

vi.mock('@/lib/prisma', () => ({
    prisma: {
        job: { updateMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn() },
        applyClick: { create: vi.fn() },
    },
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/rate-limit', () => ({
    rateLimit: vi.fn().mockResolvedValue(null),
    RATE_LIMITS: { telemetry: { limit: 60, windowSeconds: 60 } },
}));
vi.mock('@/lib/ai/semantic-search-experiment', () => ({ recordSemanticSearchEvent: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
    createClient: vi.fn(async () => ({
        auth: {
            getUser: vi.fn(async () => {
                if (state.authError) throw state.authError;
                return { data: { user: state.user }, error: null };
            }),
        },
    })),
}));
// The route reads one cookie, the consent cookie.
vi.mock('next/headers', () => ({
    cookies: vi.fn(async () => ({
        get: () => (state.consentCookie ? { value: state.consentCookie } : undefined),
    })),
}));

import { POST } from '@/app/api/jobs/[id]/track-apply/route';
import { recordSemanticSearchEvent } from '@/lib/ai/semantic-search-experiment';
import { serializeConsent } from '@/lib/consent';

const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const BOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

function req(userAgent: string = BROWSER): Request {
    return new Request('https://example.com/api/jobs/job-1/track-apply', {
        method: 'POST',
        headers: { 'user-agent': userAgent, referer: 'https://example.com/jobs/job-1' },
    });
}

async function click(userAgent?: string) {
    return POST(req(userAgent) as never, { params: Promise.resolve({ id: 'job-1' }) } as never);
}

beforeEach(() => {
    vi.clearAllMocks();
    state.user = { id: 'user-fictional-1' };
    state.authError = null;
    state.consentCookie = undefined;
    vi.mocked(prisma.job.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(prisma.job.findFirst).mockResolvedValue({ id: 'job-1' } as never);
    vi.mocked(prisma.job.findUnique).mockResolvedValue({ sourceProvider: 'employer' } as never);
    vi.mocked(prisma.applyClick.create).mockResolvedValue({} as never);
});

describe('a signed-in person', () => {
    it('counts the click on a live listing, by the job page predicate', async () => {
        const res = await click();
        expect(await res.json()).toEqual({ success: true, counted: true });
        expect(prisma.job.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({ id: 'job-1', isPublished: true }),
                data: { applyClickCount: { increment: 1 } },
            }),
        );
        expect(recordSemanticSearchEvent).toHaveBeenCalledWith('apply', 'job-1');
    });

    it('writes no per-click row without analytics consent', async () => {
        await click();
        expect(prisma.applyClick.create).not.toHaveBeenCalled();
    });

    it('writes the per-click row, marked a person, with analytics consent', async () => {
        state.consentCookie = serializeConsent({ analytics: true, marketing: false });
        await click();
        expect(prisma.applyClick.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ jobId: 'job-1', source: 'employer', userAgent: BROWSER, isBot: false, botReason: null }),
        });
    });

    it('counts nothing for a job that is not a live listing', async () => {
        vi.mocked(prisma.job.updateMany).mockResolvedValue({ count: 0 } as never);
        state.consentCookie = serializeConsent({ analytics: true, marketing: false });
        const res = await click();
        expect(await res.json()).toEqual({ success: false, reason: 'job_not_found' });
        expect(prisma.applyClick.create).not.toHaveBeenCalled();
        expect(recordSemanticSearchEvent).not.toHaveBeenCalled();
    });

    it('reports a failed write in the body without throwing', async () => {
        vi.mocked(prisma.job.updateMany).mockRejectedValue(new Error('timeout exceeded when trying to connect'));
        const res = await click();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ success: false, reason: 'persist_failed' });
    });
});

describe('a known bot', () => {
    it('moves no counter and joins no experiment', async () => {
        const res = await click(BOT);
        expect(await res.json()).toEqual({ success: true, counted: false });
        expect(prisma.job.updateMany).not.toHaveBeenCalled();
        expect(recordSemanticSearchEvent).not.toHaveBeenCalled();
    });

    it('keeps a consented row marked as a bot with its reason', async () => {
        state.consentCookie = serializeConsent({ analytics: true, marketing: false });
        await click(BOT);
        expect(prisma.applyClick.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ jobId: 'job-1', isBot: true, botReason: 'user-agent' }),
        });
    });

    it('records nothing on a job that is not a live listing', async () => {
        vi.mocked(prisma.job.findFirst).mockResolvedValue(null as never);
        state.consentCookie = serializeConsent({ analytics: true, marketing: false });
        const res = await click(BOT);
        expect(await res.json()).toEqual({ success: false, reason: 'job_not_found' });
        expect(prisma.applyClick.create).not.toHaveBeenCalled();
    });
});

describe('a signed-out visitor', () => {
    it('is answered 204 and counts nothing, even with analytics consent', async () => {
        state.user = null;
        state.consentCookie = serializeConsent({ analytics: true, marketing: false });
        const res = await click();
        expect(res.status).toBe(204);
        expect(prisma.job.updateMany).not.toHaveBeenCalled();
        expect(prisma.job.findFirst).not.toHaveBeenCalled();
        expect(prisma.applyClick.create).not.toHaveBeenCalled();
        expect(recordSemanticSearchEvent).not.toHaveBeenCalled();
    });

    it('counts as signed out when the session cannot be read', async () => {
        state.authError = new Error('auth service unavailable');
        const res = await click();
        expect(res.status).toBe(204);
        expect(prisma.job.updateMany).not.toHaveBeenCalled();
    });
});
