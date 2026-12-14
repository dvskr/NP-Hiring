/**
 * Review fix 6: the admin test send of the two promo-end emails is refused
 * once the free period is over (the emails say "free through"). Before that it
 * works as for every template, since it is how the owner reads them in his
 * inbox. The previews stay readable either way.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const resendSend = vi.hoisted(() => vi.fn());
vi.mock('resend', () => ({
    Resend: vi.fn().mockImplementation(() => ({ emails: { send: resendSend } })),
}));
vi.mock('@/lib/auth/require-api-admin', () => ({ requireApiAdmin: vi.fn().mockResolvedValue(null) }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { config } from '@/lib/config';
import { promoEndTestSendRefusal } from '@/lib/promo-end-notice/copy';

/** The two versions of the notice (with and without the renewal line) and the reminder. */
const PROMO_END_TEMPLATES = ['promo-end-notice-with-renewal-line', 'promo-end-notice-without-renewal-line', 'promo-end-reminder'];
const PROMO_END = Date.parse(config.promoEndsAt);
const DURING = new Date(PROMO_END - 5 * 24 * 60 * 60 * 1000);
const AFTER = new Date(PROMO_END + 60 * 60 * 1000);

function post(template: string): Request {
    return new Request('https://board.example/api/admin/email/test', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ template, to: 'owner@board.example' }),
    });
}

beforeEach(() => {
    resendSend.mockReset().mockResolvedValue({ data: { id: 'msg-test' }, error: null });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('promoEndTestSendRefusal', () => {
    it('allows a test send while the promo runs and refuses it from its end on, with a reason', () => {
        expect(promoEndTestSendRefusal(DURING)).toBeNull();
        expect(promoEndTestSendRefusal(new Date(PROMO_END - 1))).toBeNull();
        expect(promoEndTestSendRefusal(new Date(PROMO_END))).toMatch(/\S/);
        expect(promoEndTestSendRefusal(AFTER)).toMatch(/\S/);
    });
});

describe('POST /api/admin/email/test', () => {
    it('sends the promo-end emails to the admin while the promo runs', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(DURING);
        const { POST } = await import('@/app/api/admin/email/test/route');
        for (const template of PROMO_END_TEMPLATES) {
            const res = await POST(post(template) as never);
            expect(res.status, template).toBe(200);
        }
        expect(resendSend).toHaveBeenCalledTimes(PROMO_END_TEMPLATES.length);
    }, 120_000);

    it('refuses them once the free period is over, and sends nothing', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(AFTER);
        const { POST } = await import('@/app/api/admin/email/test/route');
        for (const template of PROMO_END_TEMPLATES) {
            const res = await POST(post(template) as never);
            expect(res.status, template).toBe(409);
            expect((await res.json()).error).toBe(promoEndTestSendRefusal(AFTER));
        }
        expect(resendSend).not.toHaveBeenCalled();
    }, 120_000);

    it('still sends every other template after the free period', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(AFTER);
        const { POST } = await import('@/app/api/admin/email/test/route');
        const res = await POST(post('signup-employer') as never);
        expect(res.status).toBe(200);
        expect(resendSend).toHaveBeenCalledTimes(1);
    }, 120_000);
});
