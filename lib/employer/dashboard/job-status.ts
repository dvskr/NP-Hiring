/**
 * statusOf(post, now): the one place that names the state of a post on the
 * employer dashboard, and statusLine(post, now): the words beside its pill.
 * Pure: the post's own fields and a clock in, an answer out. The pill draws
 * the state (EmpStatusPill in components/employer/ui); the reason is text, so
 * a greyed button never has to explain itself in a hover title.
 *
 *   archived  archived_at is set. Nothing else is said of it: an archived post
 *             is never "paused" as well, and Restore is its only way back.
 *   removed   held by NP Hiring, or its payment was refunded or disputed.
 *   unpaid    checkout was never completed.
 *   paused    paused by the employer (even past its end date, since Unpause
 *             has to come before Renew), or unpublished for another reason
 *             before its end date.
 *   ended     past its end date.
 *   live      published, paid, and before its end date.
 *
 * Days are whole US Central calendar days, as the post checklist and the
 * employer emails count them (lib/email/format-date.ts).
 */
import { ctCalendarDaysUntil } from '@/lib/email/format-date';
import { daysLeftText, pausedText } from '@/lib/employer/post-checklist/copy';
import * as words from './copy';

export type DashboardPostStatus = 'live' | 'paused' | 'ended' | 'unpaid' | 'removed' | 'archived';

/** The fields of a post that decide its state. Dates as ISO strings or Dates. */
export interface DashboardPostState {
    paymentStatus: string;
    isPublished: boolean;
    isManuallyUnpublished?: boolean | null;
    archivedAt: string | Date | null;
    adminHoldAt?: string | Date | null;
    expiresAt: string | Date | null;
    /** When the employer last paused it (jobs.unpublished_at). */
    pausedAt?: string | Date | null;
}

export interface StatusLine {
    text: string;
    /** The one thing that moves the post out of this state, when there is one. */
    action?: { label: string; href: string };
}

const REVERSED_PAYMENTS: ReadonlySet<string> = new Set(['refunded', 'disputed']);
const UNPAID = 'pending';
/**
 * Where an unfinished post picks up: Review, which shows the saved draft (it
 * restores the account's own draft when this device has none) and leads on
 * to payment. Checkout itself has nothing to show without a draft in hand.
 */
export const FINISH_PAYMENT_HREF = '/post-job/preview';
export const CONTACT_HREF = '/contact';

/** Where "Post this role again" leads: the post form, filled in from this post (its jobs.id). */
export function postAgainHref(jobId: string): string {
    return `/post-job?from=${encodeURIComponent(jobId)}`;
}

/** A refund or a chargeback pulled the post: neither Unpause nor Renew can put it back. */
export function isPaymentReversed(paymentStatus: string): boolean {
    return REVERSED_PAYMENTS.has(paymentStatus);
}

export function toDate(value: string | Date | null | undefined): Date | null {
    if (value == null) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function hasEnded(post: Pick<DashboardPostState, 'expiresAt'>, now: Date): boolean {
    const end = toDate(post.expiresAt);
    return end !== null && end.getTime() <= now.getTime();
}

export function statusOf(post: DashboardPostState, now: Date): DashboardPostStatus {
    if (toDate(post.archivedAt)) return 'archived';
    if (toDate(post.adminHoldAt) || isPaymentReversed(post.paymentStatus)) return 'removed';
    if (post.paymentStatus === UNPAID) return 'unpaid';
    if (post.isManuallyUnpublished === true && !post.isPublished) return 'paused';
    if (hasEnded(post, now)) return 'ended';
    return post.isPublished ? 'live' : 'paused';
}

/** Whole calendar days to the end date: 0 on its last day and after, null without one. */
export function daysLeftOf(post: Pick<DashboardPostState, 'expiresAt'>, now: Date): number | null {
    const end = toDate(post.expiresAt);
    if (!end) return null;
    if (end.getTime() <= now.getTime()) return 0;
    return Math.max(0, ctCalendarDaysUntil(end, now));
}

function pausedLine(post: DashboardPostState, now: Date): StatusLine {
    const end = toDate(post.expiresAt);
    if (end && hasEnded(post, now)) return { text: words.pausedEndedText(end) };
    return { text: pausedText(toDate(post.pausedAt)) };
}

/** The words beside the pill: the days left on a live post, the reason on any other. */
export function statusLine(post: DashboardPostState, now: Date): StatusLine | null {
    const status = statusOf(post, now);
    switch (status) {
        case 'live': {
            const days = daysLeftOf(post, now);
            return days === null ? null : { text: daysLeftText(days) };
        }
        case 'paused':
            return pausedLine(post, now);
        case 'ended': {
            const end = toDate(post.expiresAt);
            return end ? { text: words.endedReason(end) } : null;
        }
        case 'unpaid':
            return { text: words.unpaidText(), action: { label: words.finishPaymentLabel(), href: FINISH_PAYMENT_HREF } };
        case 'removed':
            return toDate(post.adminHoldAt)
                ? { text: words.heldText(), action: { label: words.contactUsLabel(), href: CONTACT_HREF } }
                : { text: words.reversedText(post.paymentStatus), action: { label: words.contactUsLabel(), href: CONTACT_HREF } };
        case 'archived':
            return { text: words.archivedText() };
    }
}
