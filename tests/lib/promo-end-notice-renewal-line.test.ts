/**
 * Review fix 1: the notice offers the $199 renewal of a free-period post only
 * when a renewal can really be bought at send time, and then as part of the
 * dated January clause.
 *
 * The renewal checkout answers 503 while paid posting is off or Stripe is not
 * fully set up. The expiry emails decide between offering a renewal and a
 * free repost with one check (readRenewalPurchasable in
 * app/api/cron/expiry-warnings/route.ts: paid posting available and the
 * webhook secret set, failing closed). isRenewalCheckoutOpen is that check;
 * this suite pins that the two stay the same expression.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const env = vi.hoisted(() => ({
    status: { enabled: true, stripeConfigured: true, available: true },
    webhookSecret: 'whsec_fictional' as string | undefined,
    throws: false,
}));
vi.mock('@/lib/env', () => ({
    getPaidPostingStatus: vi.fn(() => {
        if (env.throws) throw new Error('env unreadable');
        return env.status;
    }),
    getEnv: vi.fn(() => ({ STRIPE_WEBHOOK_SECRET: env.webhookSecret })),
}));
const approval = vi.hoisted(() => ({ approved: true }));
vi.mock('@/lib/promo-end-notice/settings', () => ({
    get PROMO_END_NOTICE_APPROVED() {
        return approval.approved;
    },
    PROMO_END_NOTICE_APPROVED_ON: '2026-12-15',
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { config } from '@/lib/config';
import { ladderLine } from '@/lib/pricing-copy';
import { promoEndContent } from '@/lib/promo-end-notice/copy';
import { isRenewalCheckoutOpen } from '@/lib/promo-end-notice/renewal-open';
import { runPromoEndNotice } from '@/lib/promo-end-notice/run';
import { readCode } from '../helpers/source';
import { DEC_29, MAILABLE, NOTICE_DAY, harness } from '../helpers/promo-end-notice-fakes';

const RENEWAL = `a post from the free period can be renewed for ${config.durationDays} more days for $${config.renewalPrice}`;
const sentencesOf = (text: string): string[] => text.split(/(?<=\.)\s+/);

function notice(renewalOpen: boolean) {
    const content = promoEndContent('notice', NOTICE_DAY, { renewalOpen });
    if (!content) throw new Error('the notice renders while the promo runs');
    return content;
}

beforeEach(() => {
    approval.approved = true;
    env.status = { enabled: true, stripeConfigured: true, available: true };
    env.webhookSecret = 'whsec_fictional';
    env.throws = false;
});

describe('the renewal sentence in the notice', () => {
    it('is printed while a renewal can be bought, inside the dated January clause', () => {
        const prices = notice(true).paragraphs[1];
        expect(prices).toBe(
            `${ladderLine(NOTICE_DAY).replace(/\.$/, '')}; ${RENEWAL}. The posts in a pack can be used for ${config.packValidityMonths} months from the day it is bought.`,
        );
        const renewalSentence = sentencesOf(prices).find((sentence) => sentence.includes('renewed'));
        expect(renewalSentence?.startsWith(`From ${config.ladderStartsLabel}`)).toBe(true);
    });

    it('is left out entirely while it cannot, and the renewal price with it', () => {
        const content = notice(false);
        expect(content.paragraphs[1]).toBe(
            `${ladderLine(NOTICE_DAY)} The posts in a pack can be used for ${config.packValidityMonths} months from the day it is bought.`,
        );
        const text = [content.subject, content.preheader, content.heading, ...content.paragraphs, content.footnote ?? ''].join('\n');
        expect(text).not.toMatch(/renew/i);
        expect(text).not.toContain(`$${config.renewalPrice}`);
    });

    it('is never in the reminder', () => {
        for (const renewalOpen of [true, false]) {
            const reminder = promoEndContent('reminder', DEC_29, { renewalOpen });
            expect(reminder?.paragraphs.join(' ')).not.toMatch(/renew/i);
        }
    });
});

describe('isRenewalCheckoutOpen: the expiry emails\' check', () => {
    it('is open only with paid posting available and the webhook secret set', () => {
        expect(isRenewalCheckoutOpen()).toBe(true);

        env.webhookSecret = undefined;
        expect(isRenewalCheckoutOpen()).toBe(false);

        env.webhookSecret = 'whsec_fictional';
        env.status = { enabled: false, stripeConfigured: true, available: false };
        expect(isRenewalCheckoutOpen()).toBe(false);

        env.status = { enabled: true, stripeConfigured: false, available: false };
        expect(isRenewalCheckoutOpen()).toBe(false);
    });

    it('fails closed when the settings cannot be read', () => {
        env.throws = true;
        expect(isRenewalCheckoutOpen()).toBe(false);
    });

    it('is the same expression the expiry emails read, so the two cannot drift apart', () => {
        const returned = (code: string, fn: string): string => {
            const body = code.slice(code.indexOf(`function ${fn}(`));
            const match = /\btry\s*\{\s*return\s+([^;\n]+)/.exec(body);
            if (!match) throw new Error(`no return in ${fn}`);
            return match[1].replace(/\s+/g, ' ').trim();
        };
        const expiry = returned(readCode('app/api/cron/expiry-warnings/route.ts'), 'readRenewalPurchasable');
        const mine = returned(readCode('lib/promo-end-notice/renewal-open.ts'), 'isRenewalCheckoutOpen');
        expect(mine).toBe(expiry);
        expect(expiry).toContain('getPaidPostingStatus().available');
        expect(expiry).toContain('STRIPE_WEBHOOK_SECRET');
    });
});

describe('the run decides at send time', () => {
    it('prints the renewal for the employers mailed while it is open, and leaves it out once it closes', async () => {
        const h = harness();
        let open = true;
        h.mailer.onSend = (count) => {
            if (count === 2) open = false;
        };
        await runPromoEndNotice(h.deps(NOTICE_DAY, { renewalCheckoutOpen: () => open }));

        const sends = h.mailer.employerSends();
        expect(sends).toHaveLength(MAILABLE.length);
        expect(sends.slice(0, 2).every((s) => s.html.includes(RENEWAL))).toBe(true);
        expect(sends.slice(2).some((s) => s.html.includes(RENEWAL))).toBe(false);
    });
});
