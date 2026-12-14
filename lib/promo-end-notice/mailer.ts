/**
 * The promo-end notice's send path: the admin broadcast's own
 * (sendBroadcastEmail in lib/email-service.ts: sendAndLog with type
 * 'broadcast', the marketing sender, an EmailSend row, the outbound brake and
 * the recipient's List-Unsubscribe link), with the outcome told three ways
 * instead of one success flag (classifyProviderReply):
 *   - accepted: the provider answered with a message id;
 *   - refused: the provider answered with an HTTP 4xx (validation,
 *     authentication, rate limit, quota), which proves it took nothing;
 *   - uncertain: anything else. A 5xx, with a body or without, does not prove
 *     the provider kept nothing; neither does a timeout, a network error, an
 *     error with no status, or an answer with no message id.
 * lib/promo-end-notice/run.ts puts a refused recipient back to pending and
 * records an uncertain one as possibly sent, never to be tried again.
 * tests/lib/promo-end-notice-provider-answers.test.ts holds the table.
 */
import { brand } from '@/config/brand';
import { getOrCreateUnsubToken, isEmailSuppressed, sendAndLog } from '@/lib/email-service';
import type { PromoEndMailer, SendOutcome } from './run';

const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl).replace(/\/$/, '');

const RATE_LIMITED = 429;

/** What came back from one send: the value sendAndLog returned, or what it threw. */
export type ProviderReply =
    | { readonly threw: false; readonly value: unknown }
    | { readonly threw: true; readonly error: unknown };

/** The HTTP status the provider answered with, as sendAndLog attaches it; null when there is none. */
function providerStatus(error: unknown): number | null {
    const status = (error as { resendStatusCode?: unknown } | null)?.resendStatusCode;
    return typeof status === 'number' && Number.isInteger(status) ? status : null;
}

function hasMessageId(value: unknown): boolean {
    const id = (value as { data?: { id?: unknown } | null } | null)?.data?.id;
    return typeof id === 'string' && id !== '';
}

/** Which of the three outcomes one send had. Refused only on a 4xx from the provider. */
export function classifyProviderReply(reply: ProviderReply): SendOutcome {
    if (!reply.threw) {
        return hasMessageId(reply.value)
            ? { status: 'accepted' }
            : { status: 'uncertain', error: 'the provider answered without a message id' };
    }
    const error = reply.error instanceof Error ? reply.error.message : String(reply.error);
    const status = providerStatus(reply.error);
    if (status !== null && status >= 400 && status < 500) {
        return { status: 'refused', error, rateLimited: status === RATE_LIMITED };
    }
    return { status: 'uncertain', error };
}

/** Sends one email as sendBroadcastEmail does, and says which of the three outcomes it had. */
export async function sendPromoEndEmail(to: string, subject: string, html: string, unsubscribeToken: string): Promise<SendOutcome> {
    let reply: ProviderReply;
    try {
        const value = await sendAndLog(
            { from: brand.email.marketingFrom, to, subject, html },
            'broadcast',
            { unit: 'promo-end-notice' },
            `${BASE_URL}/unsubscribe?token=${unsubscribeToken}`,
        );
        reply = { threw: false, value };
    } catch (error) {
        reply = { threw: true, error };
    }
    return classifyProviderReply(reply);
}

export const promoEndMailer: PromoEndMailer = {
    isSuppressed: (email) => isEmailSuppressed(email),
    unsubscribeToken: (email) => getOrCreateUnsubToken(email),
    send: sendPromoEndEmail,
};
