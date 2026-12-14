/**
 * The promo-end emails type no price, date, day count or package figure: with
 * every pricing value in lib/config.ts changed, the emails print the changed
 * values and none of the real ones. lib/pricing-copy.ts builds its sentences
 * from the same mocked config, so the sentences reused from it follow too.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/config', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/config')>();
    return {
        ...actual,
        config: {
            ...actual.config,
            introPrice: 111,
            postingPrice: 222,
            renewalPrice: 44,
            proRenewalPrice: 66,
            packPrice: 3333,
            packPosts: 3,
            packValidityMonths: 7,
            durationDays: 55,
            limits: { candidateUnlocksPerPosting: 17, inmailsPerPosting: 18 },
            promoEndsLabel: 'the Last Free Day',
            ladderStartsLabel: 'the First Paid Day',
        },
    };
});

import { promoEndContent, promoEndEmailHtml } from '@/lib/promo-end-notice/copy';

const NOTICE_DAY = new Date('2026-12-16T15:00:00.000Z');
const DEC_29 = new Date('2026-12-29T15:00:00.000Z');

/** The real values, which none of the text may print while config says otherwise. */
const REAL = ['$249', '$349', '$199', '$1,245', '60', '12 months', '25 candidate', '25 InMails', 'December 31', 'January 1', '2026', '2027'];

/** The words the content area of the HTML shows: tags, styles and Outlook-only comments removed. */
function visibleText(html: string): string {
    return html
        .replace(/<style[\s\S]*?<\/style>/g, ' ')
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ');
}

function bodyOf(step: 'notice' | 'reminder', now: Date): string {
    const content = promoEndContent(step, now, { renewalOpen: true });
    if (!content) throw new Error(`no ${step} content`);
    const html = promoEndEmailHtml(content, 'tok-fictional-0002');
    // The text a recipient reads, and what the HTML shows between the heading
    // and the footer (the footer's year and address are not pricing).
    const contentArea = visibleText(html.slice(html.indexOf('<h1'), html.indexOf('class="footer-bg"')));
    return [content.subject, content.preheader, content.heading, ...content.paragraphs, content.footnote ?? '', contentArea].join('\n');
}

describe('with every pricing value in config changed', () => {
    it('the notice prints the changed prices, dates, day counts and package figures', () => {
        const text = bodyOf('notice', NOTICE_DAY);
        for (const figure of ['$111', '$222', '$3,333', '$44', '3 posts', '7 months', '55 days', '17 candidate unlocks', '18 InMails', 'the Last Free Day', 'the First Paid Day']) {
            expect(text, figure).toContain(figure);
        }
        for (const real of REAL) expect(text, real).not.toContain(real);
    });

    it('the reminder does too', () => {
        const text = bodyOf('reminder', DEC_29);
        for (const figure of ['$111', '$222', '$3,333', '3 posts', '55 days', 'the Last Free Day', 'the First Paid Day']) {
            expect(text, figure).toContain(figure);
        }
        for (const real of REAL) expect(text, real).not.toContain(real);
    });
});
