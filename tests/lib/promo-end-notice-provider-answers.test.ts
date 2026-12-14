/**
 * Second review, finding 1: the last way to mail an employer twice.
 *
 * A send counts as refused only when the provider's answer proves it took
 * nothing: an HTTP 4xx (validation, authentication, rate limit, quota). A
 * refused employer goes back to pending and a later run mails them. Every
 * 5xx, with a JSON body or without, every timeout, every network error and
 * every error with no status is uncertain: the provider may have kept the
 * email, so the employer is recorded as possibly sent and never mailed again.
 * An answer with no message id is uncertain too.
 *
 * The rule is one pure function (classifyProviderReply in
 * lib/promo-end-notice/mailer.ts), tested here as a table; the second half
 * runs the real sendAndLog over a stubbed provider, so the status really
 * reaches the rule. Fixtures are fictional.
 */
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

const { sendMock } = vi.hoisted(() => ({ sendMock: vi.fn() }));
vi.mock('resend', () => ({
    Resend: vi.fn().mockImplementation(() => ({ emails: { send: sendMock } })),
}));
// tests/setup.ts stubs @/lib/email-service; this suite runs the real sendAndLog.
vi.mock('@/lib/email-service', async (importOriginal) => await importOriginal<typeof import('@/lib/email-service')>());
vi.mock('@/lib/promo-end-notice/settings', () => ({ PROMO_END_NOTICE_APPROVED: true, PROMO_END_NOTICE_APPROVED_ON: '2026-12-15' }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { prisma } from '@/lib/prisma';
import { classifyProviderReply, sendPromoEndEmail, type ProviderReply } from '@/lib/promo-end-notice/mailer';
import { runPromoEndNotice, type PromoEndMailer, type SendOutcome } from '@/lib/promo-end-notice/run';
import { NOTICE_DAY, at, harness } from '../helpers/promo-end-notice-fakes';

/** What sendAndLog throws when the provider answered with an error (lib/email-service.ts). */
const providerError = (statusCode: number | null, name: string | null, message = 'fictional provider message'): ProviderReply => ({
    threw: true,
    error: Object.assign(new Error(`Email send failed (broadcast): ${message}`), { resendErrorName: name, resendStatusCode: statusCode }),
});

const TIMEOUT = Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });

const TABLE: ReadonlyArray<readonly [string, ProviderReply, SendOutcome['status']]> = [
    ['400, a validation error', providerError(400, 'validation_error'), 'refused'],
    ['401, a missing key', providerError(401, 'missing_api_key'), 'refused'],
    ['403, an invalid key', providerError(403, 'invalid_api_key'), 'refused'],
    ['422, an invalid sender', providerError(422, 'invalid_from_address'), 'refused'],
    ['429, a rate limit or quota', providerError(429, 'rate_limit_exceeded'), 'refused'],
    ['500 with a JSON body', providerError(500, 'internal_server_error', 'Internal server error'), 'uncertain'],
    ['500 without a body', providerError(500, 'application_error'), 'uncertain'],
    ['502', providerError(502, 'application_error'), 'uncertain'],
    ['503', providerError(503, 'application_error'), 'uncertain'],
    ['504', providerError(504, 'application_error'), 'uncertain'],
    ['a network error', providerError(null, 'application_error', 'Unable to fetch data. The request could not be resolved.'), 'uncertain'],
    ['a timeout', { threw: true, error: TIMEOUT }, 'uncertain'],
    ['an unknown shape: a thrown string', { threw: true, error: 'weird' }, 'uncertain'],
    ['an unknown shape: a status written as text', { threw: true, error: Object.assign(new Error('x'), { resendStatusCode: '400' }) }, 'uncertain'],
    ['an unknown shape: a refusal name with no status', providerError(null, 'validation_error'), 'uncertain'],
    ['200 with an id', { threw: false, value: { data: { id: 'msg-fic-1' }, error: null } }, 'accepted'],
    ['200 without an id', { threw: false, value: { data: null, error: null } }, 'uncertain'],
    ['200 with an empty id', { threw: false, value: { data: { id: '' }, error: null } }, 'uncertain'],
];

describe('classifyProviderReply: refused only on a 4xx from the provider', () => {
    it.each(TABLE.map(([label, reply, expected]) => [label, expected, reply] as const))('%s is %s', (_label, expected, reply) => {
        expect(classifyProviderReply(reply).status).toBe(expected);
    });

    it('marks only a 429 as rate limited, so only that one is retried in the run', () => {
        for (const status of [400, 401, 403, 422]) {
            expect(classifyProviderReply(providerError(status, 'validation_error')), String(status)).toMatchObject({ status: 'refused', rateLimited: false });
        }
        expect(classifyProviderReply(providerError(429, 'rate_limit_exceeded'))).toMatchObject({ status: 'refused', rateLimited: true });
    });

    it('keeps the provider message on every outcome that is not accepted', () => {
        expect(classifyProviderReply(providerError(500, 'internal_server_error', 'Internal server error'))).toMatchObject({
            status: 'uncertain',
            error: expect.stringMatching(/Internal server error/),
        });
        expect(classifyProviderReply(providerError(403, 'invalid_api_key', 'API key is invalid'))).toMatchObject({
            status: 'refused',
            error: expect.stringMatching(/API key is invalid/),
        });
    });
});

/** The provider's answers as the SDK hands them to sendAndLog. */
const answer = {
    accepted: { data: { id: 'msg-fic-1' }, error: null },
    noId: { data: {}, error: null },
    serverErrorJson: { data: null, error: { statusCode: 500, name: 'internal_server_error', message: 'Internal server error' } },
    badGateway: { data: null, error: { statusCode: 502, name: 'application_error', message: 'Internal server error. We are unable to process your request right now, please try again later.' } },
    networkError: { data: null, error: { statusCode: null, name: 'application_error', message: 'Unable to fetch data. The request could not be resolved.' } },
    validation: { data: null, error: { statusCode: 422, name: 'validation_error', message: 'Invalid `to` field' } },
    rateLimit: { data: null, error: { statusCode: 429, name: 'rate_limit_exceeded', message: 'Too many requests' } },
};

beforeAll(async () => {
    // The first import of the real email service is a cold transform of its module graph.
    await import('@/lib/email-service');
}, 120_000);

beforeEach(() => {
    sendMock.mockReset();
    vi.mocked(prisma.emailSend.create).mockResolvedValue({} as never);
});

describe('through the real sendAndLog: the provider status reaches the rule', () => {
    const send = (): Promise<SendOutcome> => sendPromoEndEmail('ana@clinic-one.example', 'Subject', '<p>x</p>', 'tok-ana');

    it('a 4xx answer is refused, a 429 rate limited', async () => {
        sendMock.mockResolvedValueOnce(answer.validation);
        expect(await send()).toMatchObject({ status: 'refused', rateLimited: false });
        sendMock.mockResolvedValueOnce(answer.rateLimit);
        expect(await send()).toMatchObject({ status: 'refused', rateLimited: true });
    });

    it('a 5xx with a JSON body, a 5xx without one and a network error are uncertain', async () => {
        for (const reply of [answer.serverErrorJson, answer.badGateway, answer.networkError]) {
            sendMock.mockResolvedValueOnce(reply);
            expect((await send()).status, JSON.stringify(reply)).toBe('uncertain');
        }
    });

    it('a thrown timeout is uncertain; an answer without a message id is uncertain; one with an id is accepted', async () => {
        sendMock.mockRejectedValueOnce(TIMEOUT);
        expect((await send()).status).toBe('uncertain');
        sendMock.mockResolvedValueOnce(answer.noId);
        expect((await send()).status).toBe('uncertain');
        sendMock.mockResolvedValueOnce(answer.accepted);
        expect(await send()).toEqual({ status: 'accepted' });
    });
});

describe('a run against a provider that answers 500 with a JSON body', () => {
    it('records that employer as possibly sent, and no later run mails them again', async () => {
        const h = harness();
        const mailer: PromoEndMailer = {
            isSuppressed: (email) => h.mailer.isSuppressed(email),
            unsubscribeToken: (email) => h.mailer.unsubscribeToken(email),
            send: sendPromoEndEmail,
        };
        sendMock.mockResolvedValueOnce(answer.serverErrorJson).mockResolvedValue(answer.accepted);

        await runPromoEndNotice(h.deps(NOTICE_DAY, { mailer }));
        const first = (sendMock.mock.calls[0][0] as { to: string }).to;
        await runPromoEndNotice(h.deps(at('2026-12-16T17:00:00.000Z'), { mailer }));
        await runPromoEndNotice(h.deps(at('2026-12-16T19:00:00.000Z'), { mailer }));

        const toFirst = sendMock.mock.calls.filter(([params]) => (params as { to: string }).to === first);
        expect(toFirst).toHaveLength(1);
        expect(h.ledger.statusOf(first, 'notice')).toBe('failed');
        expect(h.ledger.recipientOf(first, 'notice')?.error).toMatch(/^possibly sent/);
    });
});
