/**
 * Review fix 3: a refusal the email provider itself returned does not burn the
 * list.
 *
 * lib/promo-end-notice/mailer.ts sends as sendBroadcastEmail does (sendAndLog,
 * type 'broadcast', the recipient's List-Unsubscribe link) and tells three
 * outcomes apart:
 *   - accepted;
 *   - refused: the provider answered with an error of its own (a bad key, a
 *     quota, a rate limit, an outage page), so it accepted no mail;
 *   - uncertain: anything else, a network failure after the request left
 *     included, so the mail may have gone.
 * A refused recipient goes back to pending for a later run (and is failed for
 * good after three refusals, so one address the provider will never take
 * cannot hold the step open). Five sends in a row that are not accepted stop
 * the run with their own reason, and the run alerts as the crons do. An
 * uncertain send is recorded as possibly sent and never retried.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/email-service', () => ({
    sendAndLog: vi.fn(),
    isEmailSuppressed: vi.fn(),
    getOrCreateUnsubToken: vi.fn(),
}));
vi.mock('@/lib/prisma', () => ({
    prisma: { emailBroadcastRecipient: { updateMany: vi.fn(), findMany: vi.fn() } },
}));
vi.mock('@/lib/broadcast-sender', () => ({ finalizeBroadcast: vi.fn() }));
vi.mock('@/lib/promo-end-notice/settings', () => ({ PROMO_END_NOTICE_APPROVED: true, PROMO_END_NOTICE_APPROVED_ON: '2026-12-15' }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { sendAndLog } from '@/lib/email-service';
import { prisma } from '@/lib/prisma';
import { MAX_NOT_ACCEPTED_IN_A_ROW, MAX_REFUSALS_PER_RECIPIENT, runPromoEndNotice } from '@/lib/promo-end-notice/run';
import { classifySendError, sendPromoEndEmail } from '@/lib/promo-end-notice/mailer';
import { prismaPromoEndStore } from '@/lib/promo-end-notice/store';
import { MAILABLE, NOTICE_DAY, REFUSED, TEAM, UNCERTAIN, at, harness } from '../helpers/promo-end-notice-fakes';

/** What sendAndLog throws when the provider answered with an error (lib/email-service.ts). */
const providerError = (name: string, message: string): Error =>
    Object.assign(new Error(`Email send failed (broadcast): ${message}`), { resendErrorName: name });

beforeEach(() => vi.clearAllMocks());

describe('the mailer tells accepted, refused and uncertain apart', () => {
    it('sends as the broadcast sender does: type broadcast, the recipient\'s unsubscribe link', async () => {
        vi.mocked(sendAndLog).mockResolvedValueOnce({ data: { id: 'msg-1' }, error: null } as never);
        expect(await sendPromoEndEmail('ana@clinic-one.example', 'Subject', '<p>x</p>', 'tok-ana')).toEqual({ status: 'accepted' });
        const [params, type, , unsubscribeUrl] = vi.mocked(sendAndLog).mock.calls[0];
        expect(params).toMatchObject({ to: 'ana@clinic-one.example', subject: 'Subject', html: '<p>x</p>' });
        expect(type).toBe('broadcast');
        expect(unsubscribeUrl).toMatch(/\/unsubscribe\?token=tok-ana$/);
    });

    it('a provider error is a refusal, a rate limit is marked as one', () => {
        expect(classifySendError(providerError('invalid_api_key', 'API key is invalid'))).toMatchObject({ status: 'refused', rateLimited: false });
        expect(classifySendError(providerError('daily_quota_exceeded', 'quota'))).toMatchObject({ status: 'refused', rateLimited: false });
        expect(classifySendError(providerError('rate_limit_exceeded', 'Too many requests'))).toMatchObject({ status: 'refused', rateLimited: true });
    });

    it('a network failure, a thrown error with no provider answer, or the brake is uncertain', () => {
        // The SDK reports a failed fetch as application_error: the request may have left.
        expect(classifySendError(providerError('application_error', 'Unable to fetch data. The request could not be resolved.')).status).toBe('uncertain');
        expect(classifySendError(new Error('socket hang up')).status).toBe('uncertain');
        expect(classifySendError('weird').status).toBe('uncertain');
    });

    it('a send that threw comes back as an outcome, never as a throw', async () => {
        vi.mocked(sendAndLog).mockRejectedValueOnce(providerError('invalid_api_key', 'API key is invalid'));
        expect((await sendPromoEndEmail('ana@clinic-one.example', 'S', 'H', 'tok')).status).toBe('refused');
        vi.mocked(sendAndLog).mockRejectedValueOnce(new Error('socket hang up'));
        expect((await sendPromoEndEmail('ana@clinic-one.example', 'S', 'H', 'tok')).status).toBe('uncertain');
    });
});

/** Seven mailable employers: more than five, so a run of refusals can reach the stop. */
const SEVEN = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((letter) => ({ email: `${letter}@clinic-${letter}.example`, firstName: null }));

describe('a run while the provider refuses', () => {
    it('stops after five refusals in a row, leaves everyone pending, alerts once, and a later run mails each once', async () => {
        expect(MAX_NOT_ACCEPTED_IN_A_ROW).toBe(5);
        const h = harness();
        h.audience.mockResolvedValue(SEVEN);
        h.mailer.outcomeFor = () => REFUSED;
        const run = await runPromoEndNotice(h.deps(NOTICE_DAY));

        expect(run).toMatchObject({ outcome: 'ran', steps: [expect.objectContaining({ step: 'notice', stoppedBy: 'provider-refusing' })] });
        expect(h.mailer.attempts).toHaveLength(MAX_NOT_ACCEPTED_IN_A_ROW);
        expect(h.mailer.sent).toEqual([]);
        for (const { email } of SEVEN) expect(h.ledger.statusOf(email, 'notice'), email).toBe('pending');
        expect(h.alert).toHaveBeenCalledTimes(1);
        expect(String(h.alert.mock.calls[0][0])).toMatch(/refused/i);
        expect(h.mailer.to(TEAM)).toEqual([]);

        h.mailer.outcomeFor = null;
        await runPromoEndNotice(h.deps(at('2026-12-16T17:00:00.000Z')));
        for (const { email } of SEVEN) expect(h.mailer.to(email), email).toHaveLength(1);
        expect(h.mailer.to(TEAM)).toHaveLength(1);
    });

    it('tries a refused employer once per run, and the next run tries the ones never refused first', async () => {
        const h = harness();
        h.audience.mockResolvedValue(SEVEN);
        h.mailer.outcomeFor = () => REFUSED;
        await runPromoEndNotice(h.deps(NOTICE_DAY));
        await runPromoEndNotice(h.deps(at('2026-12-16T17:00:00.000Z')));
        // Ten refusals over two runs, spread over all seven: nobody refused three times.
        const counts = SEVEN.map(({ email }) => h.mailer.attemptsTo(email).length);
        expect(Math.max(...counts)).toBeLessThanOrEqual(2);
        for (const { email } of SEVEN) expect(h.ledger.statusOf(email, 'notice'), email).toBe('pending');
    });

    it('four refusals then an accepted send: no stop, and the refused are mailed by the next run', async () => {
        const h = harness();
        h.audience.mockResolvedValue(SEVEN);
        h.mailer.outcomeFor = (_to, attempt) => (attempt <= 4 ? REFUSED : null);
        const run = await runPromoEndNotice(h.deps(NOTICE_DAY));
        expect(run).toMatchObject({ outcome: 'ran', steps: [expect.objectContaining({ stoppedBy: null })] });
        expect(h.alert).not.toHaveBeenCalled();
        await runPromoEndNotice(h.deps(at('2026-12-16T17:00:00.000Z')));
        for (const { email } of SEVEN) expect(h.mailer.to(email), email).toHaveLength(1);
    });

    it('a rate-limited send is retried in the same run', async () => {
        const h = harness();
        h.mailer.outcomeFor = (_to, attempt) => (attempt === 1 ? { status: 'refused', error: 'Too many requests', rateLimited: true } : null);
        await runPromoEndNotice(h.deps(NOTICE_DAY));
        expect(h.mailer.to(MAILABLE[0])).toHaveLength(1);
        expect(h.mailer.attemptsTo(MAILABLE[0])).toHaveLength(2);
    });

    it('one address the provider never takes is failed after three refusals, so the step can finish', async () => {
        expect(MAX_REFUSALS_PER_RECIPIENT).toBe(3);
        const h = harness();
        const stubborn = 'ben@clinic-two.example';
        h.mailer.outcomeFor = (to) => (to === stubborn ? REFUSED : null);
        for (const hour of ['15', '17', '19', '21']) await runPromoEndNotice(h.deps(at(`2026-12-16T${hour}:00:00.000Z`)));

        expect(h.mailer.attemptsTo(stubborn)).toHaveLength(MAX_REFUSALS_PER_RECIPIENT);
        expect(h.ledger.statusOf(stubborn, 'notice')).toBe('failed');
        expect(h.ledger.broadcastOf('notice')?.finishedAt).not.toBeNull();
        expect(h.mailer.to(TEAM)).toHaveLength(1);
        for (const address of MAILABLE.filter((a) => a !== stubborn)) expect(h.mailer.to(address), address).toHaveLength(1);
    });
});

describe('an uncertain send', () => {
    it('is recorded as possibly sent and never retried', async () => {
        const h = harness();
        const lost = 'cara@clinic-three.example';
        h.mailer.outcomeFor = (to) => (to === lost ? UNCERTAIN : null);
        await runPromoEndNotice(h.deps(NOTICE_DAY));
        h.mailer.outcomeFor = null;
        await runPromoEndNotice(h.deps(at('2026-12-16T17:00:00.000Z')));

        expect(h.mailer.attemptsTo(lost)).toHaveLength(1);
        expect(h.ledger.statusOf(lost, 'notice')).toBe('failed');
        expect(h.ledger.recipientOf(lost, 'notice')?.error).toMatch(/^possibly sent/);
    });

    it('five uncertain sends in a row stop the run too, and alert; none of them is tried again', async () => {
        const h = harness();
        h.audience.mockResolvedValue(SEVEN);
        h.mailer.outcomeFor = () => UNCERTAIN;
        const run = await runPromoEndNotice(h.deps(NOTICE_DAY));
        expect(run).toMatchObject({ outcome: 'ran', steps: [expect.objectContaining({ stoppedBy: 'provider-refusing' })] });
        expect(h.alert).toHaveBeenCalledTimes(1);

        h.mailer.outcomeFor = null;
        await runPromoEndNotice(h.deps(at('2026-12-16T17:00:00.000Z')));
        const tried = SEVEN.map(({ email }) => h.mailer.attemptsTo(email).length);
        expect(tried.filter((n) => n === 1)).toHaveLength(SEVEN.length);
        expect(SEVEN.filter(({ email }) => h.ledger.statusOf(email, 'notice') === 'failed')).toHaveLength(MAX_NOT_ACCEPTED_IN_A_ROW);
    });
});

describe('the store keeps a refusal count on the recipient', () => {
    it('returns a refused recipient to pending with its count, and reads the count back', async () => {
        await prismaPromoEndStore.returnRecipient('r-1', { count: 2, error: 'invalid_api_key: API key is invalid' });
        expect(prisma.emailBroadcastRecipient.updateMany).toHaveBeenCalledWith({
            where: { id: 'r-1', status: 'sending' },
            data: { status: 'pending', error: 'refused (2): invalid_api_key: API key is invalid' },
        });

        vi.mocked(prisma.emailBroadcastRecipient.findMany).mockResolvedValue([
            { id: 'r-2', email: 'ben@clinic-two.example', error: null },
            { id: 'r-1', email: 'ana@clinic-one.example', error: 'refused (2): invalid_api_key: API key is invalid' },
        ] as never);
        expect(await prismaPromoEndStore.pendingRecipients('bc-1', 25, new Set(['r-9']))).toEqual([
            { id: 'r-2', email: 'ben@clinic-two.example', refusals: 0 },
            { id: 'r-1', email: 'ana@clinic-one.example', refusals: 2 },
        ]);
        const query = vi.mocked(prisma.emailBroadcastRecipient.findMany).mock.calls[0][0] as { where: unknown; orderBy: unknown; take: number };
        // Not the ones this run already tried; never refused first, then fewest refusals.
        expect(query.where).toEqual({ broadcastId: 'bc-1', status: 'pending', id: { notIn: ['r-9'] } });
        expect(query.orderBy).toEqual([{ error: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }]);
        expect(query.take).toBe(25);
    });
});
