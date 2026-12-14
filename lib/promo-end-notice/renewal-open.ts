/**
 * Whether a renewal can be bought right now: the check the expiry emails make
 * before they offer one (readRenewalPurchasable in
 * app/api/cron/expiry-warnings/route.ts). The renewal checkout answers 503
 * while paid posting is off or Stripe has no secret key, and also refuses
 * while STRIPE_WEBHOOK_SECRET is unset, because the webhook could not record
 * the sale. An unreadable setting reads as closed.
 *
 * The promo-end notice prints its renewal sentence only while this is true,
 * decided at send time (lib/promo-end-notice/copy.ts).
 * tests/lib/promo-end-notice-renewal-line.test.ts holds this expression and
 * the expiry emails' to each other.
 */
import { getEnv, getPaidPostingStatus } from '@/lib/env';
import { logger } from '@/lib/logger';

export function isRenewalCheckoutOpen(): boolean {
    try {
        return getPaidPostingStatus().available && !!getEnv().STRIPE_WEBHOOK_SECRET;
    } catch (error) {
        logger.error('promo-end-notice: paid posting status unreadable, the renewal sentence is left out', error);
        return false;
    }
}
