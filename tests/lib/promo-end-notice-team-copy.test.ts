/**
 * Review fix 4: the team copy's claim is given back only when no copy can
 * have left: the provider itself refused it, or the run failed before the
 * send. A copy whose outcome is uncertain keeps its claim, so the team never
 * gets it twice.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/promo-end-notice/settings', () => ({ PROMO_END_NOTICE_APPROVED: true, PROMO_END_NOTICE_APPROVED_ON: '2026-12-15' }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { runPromoEndNotice } from '@/lib/promo-end-notice/run';
import { MAILABLE, NOTICE_DAY, REFUSED, TEAM, UNCERTAIN, at, harness } from '../helpers/promo-end-notice-fakes';

const LATER = [at('2026-12-16T17:00:00.000Z'), at('2026-12-16T19:00:00.000Z'), at('2026-12-17T15:00:00.000Z')];

describe('the team copy', () => {
    it('refused by the provider: the claim is given back, and the next run sends it once', async () => {
        const h = harness();
        h.mailer.outcomeFor = (to) => (to === TEAM ? REFUSED : null);
        await runPromoEndNotice(h.deps(NOTICE_DAY));
        expect(h.mailer.to(TEAM)).toEqual([]);
        expect(h.ledger.claims.has('copy:notice')).toBe(false);

        h.mailer.outcomeFor = null;
        for (const now of LATER) await runPromoEndNotice(h.deps(now));
        expect(h.mailer.to(TEAM)).toHaveLength(1);
    });

    it('with an uncertain outcome: the claim stays, and no run tries it again', async () => {
        const h = harness();
        h.mailer.outcomeFor = (to) => (to === TEAM ? UNCERTAIN : null);
        await runPromoEndNotice(h.deps(NOTICE_DAY));
        expect(h.ledger.claims.has('copy:notice')).toBe(true);

        h.mailer.outcomeFor = null;
        for (const now of LATER) await runPromoEndNotice(h.deps(now));
        expect(h.mailer.attemptsTo(TEAM)).toHaveLength(1);
        expect(h.mailer.to(TEAM)).toEqual([]);
    });

    it('failing before the send: the claim is given back, and the next run sends it once', async () => {
        const h = harness();
        h.mailer.failTokenFor = TEAM;
        await runPromoEndNotice(h.deps(NOTICE_DAY));
        expect(h.mailer.attemptsTo(TEAM)).toEqual([]);
        expect(h.ledger.claims.has('copy:notice')).toBe(false);

        for (const now of LATER) await runPromoEndNotice(h.deps(now));
        expect(h.mailer.to(TEAM)).toHaveLength(1);
        for (const address of MAILABLE) expect(h.mailer.to(address)).toHaveLength(1);
    });
});
