/**
 * Second review, finding 2: during a provider outage a run used to record
 * five employers as possibly sent (never to be mailed) before it stopped.
 *
 * Now two uncertain outcomes in a row stop the run, with a reason of their
 * own, and it alerts as the refusal stop does. Definite refusals keep their
 * limit of five not accepted in a row.
 *
 * The rule for a mix (lib/promo-end-notice/run.ts): both rows are counted
 * since the last accepted send, and only an accepted send starts them again.
 * A refusal between two uncertain outcomes does not break the uncertain row,
 * because only an accepted send shows the provider is taking mail again; it
 * does count toward the five not accepted. So a run with no accepted send
 * records at most two employers as possibly sent. Fixtures are fictional.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/promo-end-notice/settings', () => ({ PROMO_END_NOTICE_APPROVED: true, PROMO_END_NOTICE_APPROVED_ON: '2026-12-15' }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { MAX_NOT_ACCEPTED_IN_A_ROW, MAX_UNCERTAIN_IN_A_ROW, runPromoEndNotice, type SendOutcome } from '@/lib/promo-end-notice/run';
import { NOTICE_DAY, REFUSED, TEAM, UNCERTAIN, at, harness } from '../helpers/promo-end-notice-fakes';

/** Seven mailable employers: enough for either row to reach its stop. */
const SEVEN = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((letter) => ({ email: `${letter}@clinic-${letter}.example`, firstName: null }));
const LATER = at('2026-12-16T17:00:00.000Z');

/** The outcome of each attempt in order (1 is the first); null or a missing entry accepts it. */
const inOrder = (outcomes: ReadonlyArray<SendOutcome | null>) => (_to: string, attempt: number): SendOutcome | null => outcomes[attempt - 1] ?? null;

function sevenEmployers() {
    const h = harness();
    h.audience.mockResolvedValue(SEVEN);
    return h;
}

const stoppedBy = (run: Awaited<ReturnType<typeof runPromoEndNotice>>) => (run.outcome === 'ran' ? run.steps[0]?.stoppedBy : undefined);

beforeEach(() => vi.clearAllMocks());

describe('uncertain outcomes stop the run at the second in a row', () => {
    it('the limit is two, and the refusal limit stays five', () => {
        expect(MAX_UNCERTAIN_IN_A_ROW).toBe(2);
        expect(MAX_NOT_ACCEPTED_IN_A_ROW).toBe(5);
    });

    it('one uncertain outcome followed by an accepted send does not stop the run', async () => {
        const h = sevenEmployers();
        h.mailer.outcomeFor = inOrder([UNCERTAIN]);
        const run = await runPromoEndNotice(h.deps(NOTICE_DAY));

        expect(stoppedBy(run)).toBeNull();
        expect(h.alert).not.toHaveBeenCalled();
        expect(h.mailer.employerSends()).toHaveLength(SEVEN.length - 1);
        expect(h.ledger.recipientOf(SEVEN[0].email, 'notice')?.error).toMatch(/^possibly sent/);
    });

    it('uncertain outcomes with an accepted send between each never stop it', async () => {
        const h = sevenEmployers();
        h.mailer.outcomeFor = inOrder([UNCERTAIN, null, UNCERTAIN, null, UNCERTAIN, null, UNCERTAIN]);
        const run = await runPromoEndNotice(h.deps(NOTICE_DAY));

        expect(stoppedBy(run)).toBeNull();
        expect(h.alert).not.toHaveBeenCalled();
        expect(h.mailer.attempts.filter((a) => a.to !== TEAM)).toHaveLength(SEVEN.length);
    });

    it('two in a row stop it with their own reason, alert once, and leave the rest pending for the next run', async () => {
        const h = sevenEmployers();
        h.mailer.outcomeFor = () => UNCERTAIN;
        const run = await runPromoEndNotice(h.deps(NOTICE_DAY));

        expect(stoppedBy(run)).toBe('provider-uncertain');
        expect(h.mailer.attempts).toHaveLength(MAX_UNCERTAIN_IN_A_ROW);
        expect(h.mailer.to(TEAM)).toEqual([]);
        expect(h.alert).toHaveBeenCalledTimes(1);
        const message = String(h.alert.mock.calls[0][0]);
        expect(message).toMatch(new RegExp(`no clear answer to ${MAX_UNCERTAIN_IN_A_ROW} sends in a row`));
        expect(message).toMatch(/possibly sent/);
        expect(SEVEN.filter(({ email }) => h.ledger.statusOf(email, 'notice') === 'failed')).toHaveLength(MAX_UNCERTAIN_IN_A_ROW);
        expect(SEVEN.filter(({ email }) => h.ledger.statusOf(email, 'notice') === 'pending')).toHaveLength(SEVEN.length - MAX_UNCERTAIN_IN_A_ROW);

        h.mailer.outcomeFor = null;
        await runPromoEndNotice(h.deps(LATER));
        for (const { email } of SEVEN) expect(h.mailer.attemptsTo(email), email).toHaveLength(1);
        expect(h.mailer.employerSends()).toHaveLength(SEVEN.length - MAX_UNCERTAIN_IN_A_ROW);
        expect(h.mailer.to(TEAM)).toHaveLength(1);
    });
});

describe('a mix of refusals and uncertain outcomes', () => {
    it('a refusal between two uncertain outcomes does not break the row: the run stops at the second uncertain one', async () => {
        const h = sevenEmployers();
        h.mailer.outcomeFor = inOrder([UNCERTAIN, REFUSED, UNCERTAIN]);
        const run = await runPromoEndNotice(h.deps(NOTICE_DAY));

        expect(stoppedBy(run)).toBe('provider-uncertain');
        expect(h.mailer.attempts).toHaveLength(3);
        expect(h.ledger.statusOf(SEVEN[1].email, 'notice')).toBe('pending');
        expect(h.alert).toHaveBeenCalledTimes(1);
    });

    it('refusals and one uncertain outcome count together toward the five not accepted', async () => {
        const h = sevenEmployers();
        h.mailer.outcomeFor = inOrder([UNCERTAIN, REFUSED, REFUSED, REFUSED, REFUSED]);
        const run = await runPromoEndNotice(h.deps(NOTICE_DAY));

        expect(stoppedBy(run)).toBe('provider-refusing');
        expect(h.mailer.attempts).toHaveLength(MAX_NOT_ACCEPTED_IN_A_ROW);
        expect(h.alert).toHaveBeenCalledTimes(1);
        expect(String(h.alert.mock.calls[0][0])).toMatch(/refused or did not answer 5 sends in a row/);
    });

    it('an accepted send starts both rows again', async () => {
        const h = sevenEmployers();
        h.mailer.outcomeFor = inOrder([UNCERTAIN, REFUSED, REFUSED, REFUSED, null, UNCERTAIN, REFUSED]);
        const run = await runPromoEndNotice(h.deps(NOTICE_DAY));

        expect(stoppedBy(run)).toBeNull();
        expect(h.alert).not.toHaveBeenCalled();
        expect(h.mailer.attempts.filter((a) => a.to !== TEAM)).toHaveLength(SEVEN.length);
    });
});
