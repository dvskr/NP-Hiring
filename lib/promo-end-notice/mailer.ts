/**
 * The promo-end notice's send path: the admin broadcast's own
 * (sendBroadcastEmail in lib/email-service.ts: sendAndLog with type
 * 'broadcast', the marketing sender, an EmailSend row, the outbound brake and
 * the recipient's List-Unsubscribe link), with the outcome told three ways
 * instead of one success flag:
 *   - accepted: the provider took the email;
 *   - refused: the provider answered with an error of its own, so it took
 *     nothing (a bad key, a quota, a rate limit, an error page);
 *   - uncertain: anything else. The SDK reports a request that failed before
 *     an answer came back as 'application_error', and that request may have
 *     left, so it is uncertain too.
 * lib/promo-end-notice/run.ts puts a refused recipient back to pending and
 * records an uncertain one as possibly sent, never to be tried again.
 */
import { brand } from '@/config/brand';
import { getOrCreateUnsubToken, isEmailSuppressed, sendAndLog } from '@/lib/email-service';
import type { PromoEndMailer, SendOutcome } from './run';

const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl).replace(/\/$/, '');

/** The name the SDK gives a request that got no answer from the provider (and an unreadable error page). */
const NO_ANSWER_ERROR_NAME = 'application_error';
const RATE_LIMIT_ERROR_NAME = 'rate_limit_exceeded';

/** What a failed send tells about the provider: refused only when the provider itself answered. */
export function classifySendError(err: unknown): SendOutcome {
    const error = err instanceof Error ? err.message : String(err);
    const name = (err as { resendErrorName?: unknown } | null)?.resendErrorName;
    if (typeof name === 'string' && name !== '' && name !== NO_ANSWER_ERROR_NAME) {
        return { status: 'refused', error, rateLimited: name === RATE_LIMIT_ERROR_NAME || /429|rate limit|too many/i.test(error) };
    }
    return { status: 'uncertain', error };
}

/** Sends one email as sendBroadcastEmail does, and says which of the three outcomes it had. */
export async function sendPromoEndEmail(to: string, subject: string, html: string, unsubscribeToken: string): Promise<SendOutcome> {
    try {
        await sendAndLog(
            { from: brand.email.marketingFrom, to, subject, html },
            'broadcast',
            { unit: 'promo-end-notice' },
            `${BASE_URL}/unsubscribe?token=${unsubscribeToken}`,
        );
        return { status: 'accepted' };
    } catch (err) {
        return classifySendError(err);
    }
}

export const promoEndMailer: PromoEndMailer = {
    isSuppressed: (email) => isEmailSuppressed(email),
    unsubscribeToken: (email) => getOrCreateUnsubToken(email),
    send: sendPromoEndEmail,
};
