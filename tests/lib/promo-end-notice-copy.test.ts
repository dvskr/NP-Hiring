/**
 * The two promo-end emails (lib/promo-end-notice/copy.ts): what an employer
 * reads, and the frame it arrives in.
 *
 * Every price, date, day count and package item comes from lib/config.ts or a
 * lib/pricing-copy.ts sentence (tests/lib/promo-end-notice-copy-tokens.test.ts
 * proves it by changing the config). Both emails say "free through", so
 * neither renders once the promo is over. The figures here are read from
 * config, never typed.
 */
import { describe, it, expect } from 'vitest';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';
import { FULL_PACKAGE, PROMO_HEADLINE, REFUND_ANSWER, ladderLine } from '@/lib/pricing-copy';
import {
    promoEndContent,
    promoEndEmailHtml,
    promoEndLedgerBody,
    promoEndPreviewHtml,
    renderPromoEndEmail,
    type PromoEndContent,
} from '@/lib/promo-end-notice/copy';
import { V2 } from '@/lib/email-templates-v2';
import { isRenewalCheckoutOpen } from '@/lib/promo-end-notice/renewal-open';
import { rowStructureFaults } from '../helpers/email-html';

/** A renewal can be bought: the notice prints every sentence it has. */
const OPEN = { renewalOpen: true } as const;

const PROMO_END = Date.parse(config.promoEndsAt);
const NOTICE_DAY = new Date('2026-12-16T15:00:00.000Z');
const DEC_29 = new Date('2026-12-29T15:00:00.000Z');
const DEC_30 = new Date('2026-12-30T15:00:00.000Z');
const DEC_31_LATE_HAWAII = new Date('2027-01-01T09:30:00.000Z');
const JAN_1 = new Date('2027-01-01T15:00:00.000Z');
const TOKEN = 'tok-fictional-0001';

/** An en or em dash, built from code points so this file holds none. */
const LONG_DASH = new RegExp(`[${String.fromCodePoint(0x2013)}${String.fromCodePoint(0x2014)}]`);
const PICTOGRAPH = /\p{Extended_Pictographic}/u;

/** Every sentence and label a recipient reads, in one string. */
function readerText(content: PromoEndContent): string {
    return [
        content.subject,
        content.preheader,
        content.heading,
        ...content.paragraphs,
        content.button.label,
        content.footnote ?? '',
        content.signOff,
    ].join('\n');
}

/** Each figure printed: a dollar amount or a number, thousands grouped. */
const figuresIn = (text: string): string[] => text.match(/\$\d+(?:,\d{3})*|\d+(?:,\d{3})*/g) ?? [];

/** The figures config allows these emails to print, the numbers inside its dates included. */
const CONFIG_FIGURES: ReadonlySet<string> = new Set([
    `$${config.introPrice}`,
    `$${config.postingPrice}`,
    config.formatDollars(config.packPrice),
    `$${config.renewalPrice}`,
    String(config.durationDays),
    String(config.packPosts),
    String(config.packValidityMonths),
    String(config.limits.candidateUnlocksPerPosting),
    String(config.limits.inmailsPerPosting),
    ...figuresIn(config.promoEndsLabel),
    ...figuresIn(config.ladderStartsLabel),
]);

const buttonsIn = (html: string): number => (html.match(/class="btn-full"/g) ?? []).length;

/** WCAG contrast ratio of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
    const luminance = (hex: string): number => {
        const [r, g, bl] = [1, 3, 5]
            .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
            .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

function content(step: 'notice' | 'reminder', now: Date): PromoEndContent {
    const built = promoEndContent(step, now, OPEN);
    if (!built) throw new Error(`no ${step} content at ${now.toISOString()}`);
    return built;
}

describe('the notice', () => {
    const notice = content('notice', NOTICE_DAY);

    it('says posting is free through the promo end, from the pricing copy and config', () => {
        expect(notice.subject).toBe(`Free job posts on ${brand.name} end ${config.promoEndsLabel}`);
        expect(notice.heading).toBe(PROMO_HEADLINE);
        expect(notice.paragraphs[0]).toBe(
            `Posting a job on ${brand.name} is free through ${config.promoEndsLabel}. A post you publish by then runs its full ${config.durationDays} days at no cost.`,
        );
        expect(notice.preheader).toBe(`A post you publish by ${config.promoEndsLabel} runs its full ${config.durationDays} days at no cost.`);
    });

    it('states the 2027 prices with the ladder sentence every page prints, the renewal joined to it while one can be bought, then the pack term', () => {
        expect(notice.paragraphs[1]).toBe(
            `${ladderLine(NOTICE_DAY).replace(/\.$/, '')}; a post from the free period can be renewed for ${config.durationDays} more days for $${config.renewalPrice}. The posts in a pack can be used for ${config.packValidityMonths} months from the day it is bought.`,
        );
    });

    it('lists the package every post gets, word for word, and says all sales are final', () => {
        expect(notice.paragraphs).toContain(FULL_PACKAGE);
        expect(notice.footnote).toBe('All sales are final.');
        expect(REFUND_ANSWER.startsWith(notice.footnote ?? '')).toBe(true);
    });

    it('has one button, to post a job, and is signed by the team', () => {
        expect(notice.button.label).toBe('Post a Job');
        expect(notice.button.url).toMatch(/^https?:\/\/[^/]+\/post-job$/);
        expect(notice.signOff).toBe(`${brand.name} Team`);
    });

    it('names every price and term the draft asks for', () => {
        const text = readerText(notice);
        for (const figure of [
            `$${config.introPrice}`,
            `$${config.postingPrice}`,
            config.formatDollars(config.packPrice),
            `$${config.renewalPrice}`,
            `${config.packPosts} posts`,
            `${config.packValidityMonths} months`,
            `${config.durationDays} days`,
            `${config.limits.candidateUnlocksPerPosting} candidate unlocks`,
            `${config.limits.inmailsPerPosting} InMails`,
            config.promoEndsLabel,
            config.ladderStartsLabel,
        ]) {
            expect(text, figure).toContain(figure);
        }
    });

    it('prints no figure that is not a config value', () => {
        expect(figuresIn(readerText(notice)).filter((figure) => !CONFIG_FIGURES.has(figure))).toEqual([]);
    });
});

describe('the reminder', () => {
    it('counts the free days left, today included, in the subject and the heading', () => {
        expect(content('reminder', DEC_29).subject).toBe(`3 days left to post free on ${brand.name}`);
        expect(content('reminder', DEC_29).heading).toBe('3 days left to post free');
        expect(content('reminder', DEC_30).subject).toBe(`2 days left to post free on ${brand.name}`);
        expect(content('reminder', DEC_31_LATE_HAWAII).subject).toBe(`Last day to post free on ${brand.name}`);
        expect(content('reminder', DEC_31_LATE_HAWAII).heading).toBe('Last day to post free');
    });

    it('is three sentences: the free period, the full run at no cost, and the 2027 prices', () => {
        const reminder = content('reminder', DEC_29);
        const sentences = reminder.paragraphs.join(' ').split(/(?<=\.)\s+/);
        expect(sentences).toEqual([
            `Posting a job on ${brand.name} is free through ${config.promoEndsLabel}.`,
            `A post you publish by then runs its full ${config.durationDays} days at no cost.`,
            ladderLine(DEC_29),
        ]);
        expect(reminder.button.label).toBe('Post a Job');
        expect(reminder.footnote).toBeNull();
        expect(reminder.signOff).toBe(`${brand.name} Team`);
    });

    it('prints no figure that is not a config value', () => {
        for (const now of [DEC_29, DEC_30, DEC_31_LATE_HAWAII]) {
            const text = readerText(content('reminder', now));
            const counted = new Set([...CONFIG_FIGURES, '2', '3']);
            expect(figuresIn(text).filter((figure) => !counted.has(figure))).toEqual([]);
        }
    });
});

describe('both emails read in plain words', () => {
    const all = [content('notice', NOTICE_DAY), content('reminder', DEC_29), content('reminder', DEC_31_LATE_HAWAII)];

    it('use no long dash, no exclamation mark and no emoji', () => {
        for (const email of all) {
            const text = readerText(email);
            expect(text).not.toMatch(LONG_DASH);
            expect(text).not.toContain('!');
            expect(text).not.toMatch(PICTOGRAPH);
        }
    });

    it('name no audience size, promise no result and offer no discount', () => {
        for (const email of all) {
            const text = readerText(email);
            expect(text).not.toMatch(/\b\d[\d,]*\+?\s+(?:employers|candidates|nurse practitioners|applicants|visitors|subscribers|members)\b/i);
            expect(text).not.toMatch(/guarantee|more hires|more applicants|discount|% off|save \$/i);
        }
    });
});

describe('the frame', () => {
    it.each([
        ['notice', NOTICE_DAY],
        ['reminder', DEC_29],
    ] as const)('the %s renders in the site email frame, with one button and the unsubscribe link', (step, now) => {
        const email = content(step, now);
        const html = promoEndEmailHtml(email, TOKEN);
        expect(html).toMatch(/<h1\b/);
        expect(html).toContain(email.heading);
        expect(rowStructureFaults(html)).toEqual([]);
        expect(buttonsIn(html)).toBe(1);
        expect(html).toContain(`href="${email.button.url}"`);
        expect(html).toContain(`/unsubscribe?token=${TOKEN}`);
        expect(html).toContain(email.preheader);
        for (const paragraph of email.paragraphs) expect(html).toContain(paragraph);
        expect(html).toContain(email.signOff);
    });

    it('the line under the button reads at 4.5 to 1 or more on the card', () => {
        const notice = content('notice', NOTICE_DAY);
        const html = promoEndEmailHtml(notice, TOKEN);
        const footnote = new RegExp(`<p style="[^"]*color:(#[0-9A-Fa-f]{6})[^"]*">${notice.footnote}</p>`).exec(html);
        expect(footnote).not.toBeNull();
        expect(contrast(footnote?.[1] ?? '#FFFFFF', V2.bgCard)).toBeGreaterThanOrEqual(4.5);
    });

    it('renderPromoEndEmail is the content and its frame, for one recipient', () => {
        const rendered = renderPromoEndEmail('notice', NOTICE_DAY, TOKEN, OPEN);
        const notice = content('notice', NOTICE_DAY);
        expect(rendered).toEqual({ subject: notice.subject, html: promoEndEmailHtml(notice, TOKEN) });
    });

    it('the ledger body keeps every paragraph a recipient reads', () => {
        const notice = content('notice', NOTICE_DAY);
        const body = promoEndLedgerBody(notice);
        for (const paragraph of notice.paragraphs) expect(body).toContain(paragraph);
        expect(body).toContain(notice.button.url);
        expect(body).toContain(notice.footnote ?? '');
    });
});

describe('once the promo is over', () => {
    it('neither email renders, from the promo end on', () => {
        for (const now of [new Date(PROMO_END), JAN_1]) {
            expect(promoEndContent('notice', now, OPEN)).toBeNull();
            expect(promoEndContent('reminder', now, OPEN)).toBeNull();
            expect(renderPromoEndEmail('notice', now, TOKEN, OPEN)).toBeNull();
            expect(renderPromoEndEmail('reminder', now, TOKEN, OPEN)).toBeNull();
        }
    });

    it('both still render in the last millisecond of the free period', () => {
        expect(promoEndContent('notice', new Date(PROMO_END - 1), OPEN)).not.toBeNull();
        expect(promoEndContent('reminder', new Date(PROMO_END - 1), OPEN)).not.toBeNull();
    });
});

describe('the admin email preview', () => {
    it('renders both emails at an instant inside the promo, whatever the date today', () => {
        for (const step of ['notice', 'reminder'] as const) {
            const html = promoEndPreviewHtml(step, OPEN);
            expect(html).toMatch(/<h1\b/);
            expect(rowStructureFaults(html)).toEqual([]);
            expect(buttonsIn(html)).toBe(1);
        }
        expect(promoEndPreviewHtml('notice', OPEN)).toContain(PROMO_HEADLINE);
        expect(promoEndPreviewHtml('reminder', OPEN)).toContain('3 days left to post free');
    });

    // Second review, finding 4: the owner reads both versions of the notice
    // before approving it, whatever the settings are today.
    it('lists the notice twice, with and without the renewal line, each forced, and the reminder once', async () => {
        const { v2Templates } = await import('@/app/api/email-preview/v2-templates');
        const withLine = v2Templates['promo-end-notice-with-renewal-line'];
        const withoutLine = v2Templates['promo-end-notice-without-renewal-line'];
        const renewal = `a post from the free period can be renewed for ${config.durationDays} more days for $${config.renewalPrice}`;

        // Forced: this suite sets no paid posting, so a preview that read the settings would leave the line out of both.
        expect(isRenewalCheckoutOpen()).toBe(false);
        expect(withLine?.fn()).toBe(promoEndPreviewHtml('notice', OPEN));
        expect(withLine?.fn()).toContain(renewal);
        expect(withoutLine?.fn()).toBe(promoEndPreviewHtml('notice', { renewalOpen: false }));
        expect(withoutLine?.fn()).not.toMatch(/renew/i);

        expect(withLine?.label).toBe('Promo End Notice, with the renewal line');
        expect(withoutLine?.label).toBe('Promo End Notice, without the renewal line');
        // One line each, saying when that version goes out.
        expect(withLine?.desc).toMatch(/while a renewal can be bought at send time/);
        expect(withoutLine?.desc).toMatch(/while a renewal cannot be bought at send time/);
        for (const desc of [withLine?.desc ?? '', withoutLine?.desc ?? '']) {
            expect(desc).not.toMatch(/\n/);
            expect(desc).not.toMatch(LONG_DASH);
        }

        const keys = Object.keys(v2Templates).filter((key) => key.startsWith('promo-end'));
        expect(keys.sort()).toEqual(['promo-end-notice-with-renewal-line', 'promo-end-notice-without-renewal-line', 'promo-end-reminder']);
        expect(v2Templates['promo-end-reminder']?.fn()).toBe(promoEndPreviewHtml('reminder', { renewalOpen: false }));
    }, 120_000);
});
