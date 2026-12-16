/**
 * When a post may be renewed: one rule, read by the employer dashboard and
 * the edit page (unit E1), so a Renew button never appears on one and not the
 * other.
 *
 * A renewal is offered from RENEW_WINDOW_DAYS before the end date (the post
 * checklist's closing window, so the card's next step and the button agree)
 * and after it. It is never offered for a post the renewal checkout
 * (app/api/create-renewal-checkout) would refuse:
 *
 *   - a refunded or disputed payment: the refund pulled the post and stripped
 *     its entitlements, and a renewal would buy that revocation back;
 *   - a post that was never paid for;
 *   - a paused, archived or held post: the webhook withholds publication from
 *     those, so the money would buy days nobody can see;
 *   - a post at the one-year cap, where there is no runway left to sell.
 *
 * Pure, and safe in client components.
 */
import { ctCalendarDaysUntil } from '@/lib/email/format-date';
import { CLOSING_DAYS } from '@/lib/employer/post-checklist/policy';
import { renewalDaysOffered } from '@/lib/employer/renewal-days';
import { isPaymentReversed, toDate } from './job-status';

/** Days before the end date from which Renew is offered. */
export const RENEW_WINDOW_DAYS = CLOSING_DAYS;

export interface RenewalWindowPost {
    paymentStatus: string;
    isManuallyUnpublished?: boolean | null;
    archivedAt: string | Date | null;
    adminHoldAt?: string | Date | null;
    expiresAt: string | Date | null;
    /** When the job was first created: the anchor of the one-year cap. */
    createdAt: string | Date;
}

/** From RENEW_WINDOW_DAYS calendar days before the end date, and after it. */
export function isInRenewalWindow(expiresAt: string | Date | null, now: Date): boolean {
    const end = toDate(expiresAt);
    if (!end) return false;
    if (end.getTime() <= now.getTime()) return true;
    return ctCalendarDaysUntil(end, now) <= RENEW_WINDOW_DAYS;
}

/** Days a renewal bought now would add: 0 at the one-year cap. */
export function renewalDaysFor(post: Pick<RenewalWindowPost, 'expiresAt' | 'createdAt'>, now: Date): number {
    return renewalDaysOffered({ expiresAt: post.expiresAt, createdAt: post.createdAt }, now);
}

export function canOfferRenewal(post: RenewalWindowPost, now: Date): boolean {
    if (isPaymentReversed(post.paymentStatus)) return false;
    if (post.paymentStatus === 'pending') return false;
    if (toDate(post.archivedAt) || post.isManuallyUnpublished === true || toDate(post.adminHoldAt)) return false;
    if (renewalDaysFor(post, now) < 1) return false;
    return isInRenewalWindow(post.expiresAt, now);
}
