/**
 * docs/pricing-system.md names the promo-end notice as a surface that prints
 * prices, and quotes its own sentences with their config tokens: the two
 * emails' remaining words come from lib/pricing-copy.ts as they are. Each
 * quoted template, evaluated against config, is the sentence the email
 * prints, so the document and the emails cannot drift apart.
 */
import { describe, it, expect } from 'vitest';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';
import { promoEndContent } from '@/lib/promo-end-notice/copy';
import { between, lineWith, readRepo } from '../support/docs-vs-code';

const doc = readRepo('docs/pricing-system.md');
const section1c = between(doc, '### 1c. Helpers', '### 1d. What happens');
const section1d = between(doc, '### 1d. What happens', '## 2. End-to-end flows');
const section3a = between(doc, '### 3a. Source-of-truth files', '### 3b. API routes');
const section3c = between(doc, '### 3c. UI surfaces', '## 4. Database schema');

const NOTICE_DAY = new Date('2026-12-16T15:00:00.000Z');
const DEC_29 = new Date('2026-12-29T15:00:00.000Z');
const DEC_31_LATE_HAWAII = new Date('2027-01-01T09:30:00.000Z');

const TOKENS = {
    config,
    brand,
    durationDays: config.durationDays,
    renewalPrice: config.renewalPrice,
    packValidityMonths: config.packValidityMonths,
    daysLeft: 3,
};
const evaluated = (template: string): string =>
    new Function(...Object.keys(TOKENS), `return \`${template}\`;`)(...Object.values(TOKENS)) as string;

/** The quoted templates in the promo-end notice bullet list of section 1c. */
function quotedTemplates(): string[] {
    const list = between(section1c, '**Promo-end notice copy**', '\n\n');
    return [...list.matchAll(/`([^`]*\$\{[^`]*)`/g)].map((match) => match[1]);
}

describe('docs/pricing-system.md: the promo-end notice', () => {
    it('section 3c lists the emails as a surface, built off and decided at send time', () => {
        const row = lineWith(section3c, '| Promo-end notice');
        expect(row).toContain('(../lib/promo-end-notice/copy.ts)');
        expect(row).toContain('(../app/api/cron/promo-end-notice/route.ts)');
        expect(row).toContain('`PROMO_END_NOTICE_APPROVED`');
        expect(row).toMatch(/nothing once the promo is over/);
    });

    it('section 3a names the emails among the users of lib/pricing-copy.ts', () => {
        expect(lineWith(section3a, '[lib/pricing-copy.ts](../lib/pricing-copy.ts) (client-safe')).toContain('the promo-end notice');
    });

    it('section 1d says the notice cron stops on its own at the promo end', () => {
        expect(lineWith(section1d, '**The promo-end notice')).toMatch(/sends nothing once the promo is over/);
    });

    it('section 1c quotes each sentence of its own with its tokens, and each is what the emails print', () => {
        const templates = quotedTemplates();
        expect(templates.length).toBeGreaterThanOrEqual(4);
        const notice = promoEndContent('notice', NOTICE_DAY, { renewalOpen: true });
        const reminder = promoEndContent('reminder', DEC_29, { renewalOpen: true });
        const lastDay = promoEndContent('reminder', DEC_31_LATE_HAWAII, { renewalOpen: true });
        if (!notice || !reminder || !lastDay) throw new Error('both emails render while the promo runs');
        const printed = [notice, reminder, lastDay].flatMap((email) => [email.subject, email.preheader, ...email.paragraphs]).join('\n');
        for (const template of templates) {
            expect(printed, template).toContain(evaluated(template));
        }
        // The renewal is quoted with the check that decides it.
        expect(lineWith(section1c, 'a post from the free period can be renewed')).toContain('isRenewalCheckoutOpen()');
        // No figure is typed into the quotes: each is a token.
        for (const template of templates) {
            expect(template.replace(/\$\{[^}]*\}/g, ''), template).not.toMatch(/\d/);
        }
    });
});
