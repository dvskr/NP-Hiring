/**
 * Why a post is not live, from its record (unit C2), and the one thing that
 * moves it on. The checklist's phase says only "not_live"
 * (lib/employer/post-checklist/policy.ts); the post page names the reason, in
 * the order the policy weighs them: not paid, taken down by us, archived,
 * paused by the employer, then not shown for a reason we do not name. Pure.
 *
 *   unpaid     Finish payment (Review, which leads on to payment)
 *   removed    Contact us
 *   archived   back to the dashboard, where Restore is
 *   paused     back to the dashboard, where Unpause is
 *   hidden     Contact us
 */
import { pausedText } from '@/lib/employer/post-checklist';
import type { PostFacts } from '@/lib/employer/post-checklist/types';
import { contactUsLabel, finishPaymentLabel } from '@/lib/employer/dashboard/copy';
import { CONTACT_HREF, FINISH_PAYMENT_HREF } from '@/lib/employer/dashboard/job-status';
import type { EmpPostStatus } from '@/components/employer/ui';
import { liveCopy } from './live-page-copy';

export type NotLiveStatus = Extract<EmpPostStatus, 'unpaid' | 'removed' | 'archived' | 'paused'> | 'hidden';

export interface NotLiveState {
  status: NotLiveStatus;
  text: string;
  /** The one thing that moves the post on, when it is not on the dashboard. */
  action?: { label: string; href: string };
}

const UNPAID = new Set([null, undefined, '', 'pending']);

const contact = (): { label: string; href: string } => ({ label: contactUsLabel(), href: CONTACT_HREF });

export function notLiveStateOf(facts: PostFacts): NotLiveState {
  if (UNPAID.has(facts.paymentStatus)) {
    return { status: 'unpaid', text: liveCopy.unpaidReason(), action: { label: finishPaymentLabel(), href: FINISH_PAYMENT_HREF } };
  }
  if (facts.adminHoldAt != null) return { status: 'removed', text: liveCopy.removedReason(), action: contact() };
  if (facts.archivedAt != null) return { status: 'archived', text: `${liveCopy.archivedReason()} ${liveCopy.archivedNext()}` };
  if (facts.isManuallyUnpublished === true) return { status: 'paused', text: `${pausedText(null)} ${liveCopy.pausedNext()}` };
  return { status: 'hidden', text: liveCopy.hiddenReason(), action: contact() };
}
