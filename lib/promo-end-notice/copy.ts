/**
 * The promo-end notice and its reminder: the words and the HTML.
 *
 * Every price, date, day count and package item is a config token
 * (lib/config.ts) or a lib/pricing-copy.ts sentence used as it is:
 * PROMO_HEADLINE, ladderLine(now), FULL_PACKAGE and the first sentence of
 * REFUND_ANSWER. The sentences of their own are quoted with their tokens in
 * docs/pricing-system.md section 1c (tests/regressions/promo-end-notice-docs.test.ts).
 *
 * Both emails say "free through", so each builder returns null from
 * config.promoEndsAt on, at send time: a run that the promo end overtakes
 * renders nothing (tests/regressions/promo-copy-static-guard.test.ts checks
 * every sentence sits after that check).
 *
 * The frame is the site's email frame (lib/email-templates-v2.ts) with one
 * button, to post a job, and the recipient's own unsubscribe link.
 */
import { brand } from '@/config/brand';
import { config } from '@/lib/config';
import { FULL_PACKAGE, PROMO_HEADLINE, REFUND_ANSWER, ladderLine } from '@/lib/pricing-copy';
import {
    bodyRowV2,
    closeContentV2,
    emailShellV2,
    headerBlockV2,
    primaryButtonV2,
    SANS,
    spacerV2,
    unsubscribeFooterV2,
    V2,
} from '@/lib/email-templates-v2';
import { freeDaysLeft, REMINDER_FREE_DAYS_LEFT, type PromoEndStep } from './schedule';

const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl).replace(/\/$/, '');
const DAY_MS = 24 * 60 * 60 * 1000;

/** The one button both emails carry. */
const POST_A_JOB = { label: 'Post a Job', url: `${BASE_URL}/post-job` } as const;

/** "All sales are final.": the first sentence of the refund answer every pricing page prints. */
const SALES_FINAL_LINE = REFUND_ANSWER.slice(0, REFUND_ANSWER.indexOf('.') + 1);

/** What one email says, before it is framed for a recipient. */
export interface PromoEndContent {
    readonly subject: string;
    /** The line an inbox shows beside the subject. */
    readonly preheader: string;
    readonly heading: string;
    readonly paragraphs: readonly string[];
    readonly button: { readonly label: string; readonly url: string };
    /** A small line under the button; null when there is none. */
    readonly footnote: string | null;
    readonly signOff: string;
}

/** The opening both emails share. Null once the promo is over. */
function freePeriodSentences(now: Date): { opening: string; preheader: string } | null {
    if (!config.isPromoActive(now)) return null;
    return {
        opening: `Posting a job on ${brand.name} is free through ${config.promoEndsLabel}. A post you publish by then runs its full ${config.durationDays} days at no cost.`,
        preheader: `A post you publish by ${config.promoEndsLabel} runs its full ${config.durationDays} days at no cost.`,
    };
}

/** What decides an email's words besides the promo clock, read at send time. */
export interface PromoEndRenderOptions {
    /**
     * A renewal can be bought right now (isRenewalCheckoutOpen in
     * ./renewal-open.ts, the expiry emails' check). Only then does the notice
     * offer the renewal of a free-period post.
     */
    readonly renewalOpen: boolean;
}

/**
 * The 2027 prices: the ladder sentence every page prints, with the renewal of
 * a free-period post joined to its dated clause while a renewal can be bought
 * (left out entirely while it cannot: the renewal checkout would answer 503),
 * then the pack's term. Null once the promo is over.
 */
function pricesParagraph(now: Date, renewalOpen: boolean): string | null {
    if (!config.isPromoActive(now)) return null;
    const ladder = renewalOpen
        ? `${ladderLine(now).replace(/\.$/, '')}; a post from the free period can be renewed for ${config.durationDays} more days for $${config.renewalPrice}.`
        : ladderLine(now);
    return `${ladder} The posts in a pack can be used for ${config.packValidityMonths} months from the day it is bought.`;
}

/** The notice: the free period, the 2027 prices, the package. Null once the promo is over. */
function noticeContent(now: Date, options: PromoEndRenderOptions): PromoEndContent | null {
    if (!config.isPromoActive(now)) return null;
    const free = freePeriodSentences(now);
    const prices = pricesParagraph(now, options.renewalOpen);
    if (free === null || prices === null) return null;
    return {
        subject: `Free job posts on ${brand.name} end ${config.promoEndsLabel}`,
        preheader: free.preheader,
        heading: PROMO_HEADLINE,
        paragraphs: [free.opening, prices, FULL_PACKAGE],
        button: POST_A_JOB,
        footnote: SALES_FINAL_LINE,
        signOff: `${brand.name} Team`,
    };
}

/** "3 days left to post free", or "Last day to post free". Null once the promo is over. */
function daysLeftLine(now: Date): string | null {
    if (!config.isPromoActive(now)) return null;
    const left = freeDaysLeft(now);
    return left === 1 ? 'Last day to post free' : `${left} days left to post free`;
}

/** The reminder: three sentences and the button. Null once the promo is over. */
function reminderContent(now: Date): PromoEndContent | null {
    if (!config.isPromoActive(now)) return null;
    const free = freePeriodSentences(now);
    const countdown = daysLeftLine(now);
    if (free === null || countdown === null) return null;
    return {
        subject: `${countdown} on ${brand.name}`,
        preheader: free.preheader,
        heading: countdown,
        paragraphs: [free.opening, ladderLine(now)],
        button: POST_A_JOB,
        footnote: null,
        signOff: `${brand.name} Team`,
    };
}

/** What `step` says at `now`, or null once the promo is over. */
export function promoEndContent(step: PromoEndStep, now: Date, options: PromoEndRenderOptions): PromoEndContent | null {
    return step === 'notice' ? noticeContent(now, options) : reminderContent(now);
}

/**
 * A centered line of small text in a row of its own. Body grey, not the
 * frame's muted grey (mutedTextV2), which reads 3.8 to 1 on the cream card.
 */
function smallRow(text: string): string {
    return `<tr><td class="content-pad" style="padding:0 40px;text-align:center;"><p style="margin:0;font-family:${SANS};font-size:14px;color:${V2.textBody};line-height:1.6;">${text}</p></td></tr>`;
}

/** The email in the site's frame, with the recipient's own unsubscribe link. */
export function promoEndEmailHtml(content: PromoEndContent, unsubscribeToken: string): string {
    const paragraphs = content.paragraphs.map((paragraph) => bodyRowV2(paragraph)).join(spacerV2(16));
    return emailShellV2(
        `
    ${headerBlockV2(content.heading, '')}
    ${spacerV2(12)}
    ${paragraphs}
    ${spacerV2(32)}
    <tr><td class="content-pad" style="padding:0 40px;text-align:center;">${primaryButtonV2(content.button.label, content.button.url)}</td></tr>
    ${content.footnote === null ? '' : `${spacerV2(16)}${smallRow(content.footnote)}`}
    ${spacerV2(32)}
    ${bodyRowV2(content.signOff)}
    ${spacerV2(48)}
    ${closeContentV2()}`,
        unsubscribeFooterV2(unsubscribeToken),
        content.preheader,
    );
}

/** One recipient's email for `step` at `now`, or null once the promo is over. */
export function renderPromoEndEmail(
    step: PromoEndStep,
    now: Date,
    unsubscribeToken: string,
    options: PromoEndRenderOptions,
): { subject: string; html: string } | null {
    const content = promoEndContent(step, now, options);
    if (content === null) return null;
    return { subject: content.subject, html: promoEndEmailHtml(content, unsubscribeToken) };
}

/** The email as plain text, for the broadcast row in admin History. */
export function promoEndLedgerBody(content: PromoEndContent): string {
    return [
        content.heading,
        ...content.paragraphs,
        `${content.button.label}: ${content.button.url}`,
        ...(content.footnote === null ? [] : [content.footnote]),
        content.signOff,
    ].join('\n\n');
}

/**
 * Why a real test send of either email is refused at `now`, or null while it
 * may be sent. Both say "free through", so from the promo end the admin test
 * send (app/api/admin/email/test/route.ts) refuses them; until then it is how
 * the owner reads them in his inbox. The preview stays readable either way.
 */
export function promoEndTestSendRefusal(now: Date): string | null {
    if (config.isPromoActive(now)) return null;
    return 'The free posting period is over, so this email is no longer sent and cannot be sent as a test. Its preview stays here to read.';
}

/**
 * The admin preview of `step`: rendered at a fixed instant inside the promo
 * (two weeks before its end for the notice, the first instant the reminder
 * may go for the reminder), so the owner can read both whatever the date.
 * The placeholder token shows where the recipient's unsubscribe link sits.
 * The caller says whether a renewal can be bought, as a send would read it.
 */
export function promoEndPreviewHtml(step: PromoEndStep, options: PromoEndRenderOptions): string {
    const end = Date.parse(config.promoEndsAt);
    const at = new Date(step === 'notice' ? end - 14 * DAY_MS : end - REMINDER_FREE_DAYS_LEFT * DAY_MS);
    return renderPromoEndEmail(step, at, 'preview', options)?.html ?? '';
}
