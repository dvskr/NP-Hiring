/**
 * Every word the post checklist prints, as functions of the figures they
 * print: the rows, the "already working" lines, the live page, the dashboard
 * card, the empty states and Review. The email words live in copy-email.ts and
 * the date and number formats in copy-format.ts; this file re-exports both, so
 * screens and emails import one module and cannot drift apart.
 *
 * Rules (tests/lib/post-checklist/copy.test.ts): plain words in the company's
 * voice, no long dash, no exclamation mark, no emoji, no promise of results
 * and no audience figure. Prices, limits and day counts come from
 * lib/config.ts. Pure: safe in client components.
 */
import { config } from '@/lib/config';
import { canonicalSalaryPeriod, type SalaryPeriodKey } from '@/lib/utils';
import type { ChecklistAllowance, ChecklistGroup, InviteFigures } from './types';
import { countText, formatDay, formatShortDay, moneyText, numberWord } from './copy-format';

export * from './copy-format';
export * from './copy-email';

export interface RowWords { title: string; detail: string; actionLabel: string }

const UNLOCKS = (): number => config.limits.candidateUnlocksPerPosting;
const MESSAGES = (): number => config.limits.inmailsPerPosting;

// ─── Rows ──────────────────────────────────────────────────────────────────

export function easyApplyWords(input: { done: boolean; contactEmail?: string | null; notifies?: boolean | null }): RowWords {
  if (!input.done) {
    return {
      title: 'Take applications on NP Hiring',
      detail: 'This post sends candidates to your own site, where we cannot see who applies. With Easy Apply, each application reaches your inbox with a match score.',
      actionLabel: 'Switch to Easy Apply',
    };
  }
  const detail = input.contactEmail && input.notifies !== false
    ? `Candidates apply on NP Hiring. Each application is emailed to ${input.contactEmail} and listed under Applicants.`
    : 'Candidates apply on NP Hiring, and each application is listed under Applicants.';
  return { title: 'Easy Apply is on', detail, actionLabel: 'Change how candidates apply' };
}

export function payWords(): RowWords {
  return {
    title: 'Show the pay',
    detail: 'This post shows no pay. Candidates filter by pay, and many states require it in the posting.',
    actionLabel: 'Add pay',
  };
}

/** "4 invited, 2 read, 1 replied", each figure only above zero (the owner hides every zero count). */
function inviteSummary(invites: InviteFigures): string {
  const figures: Array<[number, string]> = [
    [invites.invited, 'invited'],
    [invites.read, 'read'],
    [invites.replied, 'replied'],
    [invites.applied, 'applied'],
  ];
  return figures.filter(([count]) => count > 0).map(([count, word]) => `${count} ${word}`).join(', ');
}

export function inviteWords(input: { done: boolean; invites?: InviteFigures | null }): RowWords {
  if (input.done && input.invites) {
    return { title: 'Invitations sent', detail: `${inviteSummary(input.invites)}.`, actionLabel: 'View invitations' };
  }
  return {
    title: 'Invite your best matches',
    detail: 'We rank candidates in our talent pool against this post. You choose who gets an invitation to apply.',
    actionLabel: 'See your matches',
  };
}

export function talentPoolWords(input: { done: boolean; allowance: ChecklistAllowance | null; aiSearch: boolean }): RowWords {
  const actionLabel = input.aiSearch ? 'See matches for this post' : 'Open the talent pool';
  if (input.done) {
    const detail = input.allowance
      ? `${allowanceText(input.allowance)}.`
      : 'You have reached candidates in the talent pool about this post.';
    return { title: 'Talent pool in use', detail, actionLabel };
  }
  const unlocks = input.allowance?.unlocksLimit ?? UNLOCKS();
  const messages = input.allowance?.messagesLimit ?? MESSAGES();
  return {
    title: 'Find candidates in the talent pool',
    detail: `This post includes ${unlocks} profile unlocks and ${messages} messages to candidates. Use them to reach people who have not applied.`,
    actionLabel,
  };
}

export function shareWords(input: { done: boolean; visits: number }): RowWords {
  if (input.done) {
    return {
      title: 'Your link is being opened',
      detail: `${countText(input.visits, 'visit', 'visits')} through the link you shared.`,
      actionLabel: 'Copy link',
    };
  }
  return {
    title: 'Share the post',
    detail: 'Send your link to colleagues or post it on LinkedIn. We count the visits your link brings.',
    actionLabel: 'Copy link',
  };
}

export function companyProfileWords(input: { done: boolean }): RowWords {
  if (input.done) {
    return {
      title: 'Company profile complete',
      detail: 'Your logo and company description appear on the job page and on your listing in search.',
      actionLabel: 'Edit your profile',
    };
  }
  return {
    title: 'Add your logo and a company description',
    detail: 'Both appear on the job page and on your listing in search.',
    actionLabel: 'Complete your profile',
  };
}

export function screeningWords(input: { done: boolean; questions: number; knockouts: number }): RowWords {
  if (!input.done) {
    return {
      title: 'Add screening questions',
      detail: 'Ask candidates a few questions when they apply. The answers arrive with each application.',
      actionLabel: 'Add questions',
    };
  }
  const count = `${countText(input.questions, 'question', 'questions')}.`;
  const detail = input.knockouts > 0
    ? `${count} ${input.knockouts} can decline an applicant automatically. Declined applicants are listed under Applicants as Rejected, and we do not email you about them.`
    : `${count} The answers arrive with each application.`;
  return { title: 'Screening questions are on', detail, actionLabel: 'Edit questions' };
}

function appliedSentence(total: number): string {
  return total === 1 ? '1 person has applied to this post.' : `${total} people have applied to this post.`;
}

export function applicantsWords(input: { total: number; fresh: number }): RowWords {
  if (input.fresh > 0) {
    return {
      title: `Review ${countText(input.fresh, 'new applicant', 'new applicants')}`,
      detail: appliedSentence(input.total),
      actionLabel: 'Review applicants',
    };
  }
  return {
    title: 'No applicants waiting',
    detail: `${appliedSentence(input.total)} None are waiting for review.`,
    actionLabel: 'View applicants',
  };
}

export function repliesWords(input: { unread: number }): RowWords {
  return {
    title: 'Reply to candidates',
    detail: `${countText(input.unread, 'unread message', 'unread messages')} from candidates about this post.`,
    actionLabel: 'Reply',
  };
}

export function renewWords(input: { endsOn: Date | null; ended: boolean; days: number }): RowWords {
  const when = input.endsOn ? `This post ${input.ended ? 'ended' : 'ends'} on ${formatDay(input.endsOn)}. ` : '';
  return {
    // The one-year cap can leave a single day (review L5).
    title: `Renew for ${countText(input.days, 'more day', 'more days')}`,
    detail: `${when}A renewal adds ${countText(input.days, 'day', 'days')} and starts a new set of ${UNLOCKS()} profile unlocks and ${MESSAGES()} messages for ${moneyText(config.renewalPrice)}.`,
    actionLabel: 'Renew',
  };
}

// ─── Already working for this post ─────────────────────────────────────────

export function featuredLine(until: Date): string {
  return `Featured until ${formatDay(until)}`;
}

/** A date once the first alert email carried the post, where it goes before that. Never a count. */
export function alertsLine(since: Date | null): string {
  return since
    ? `In job alert emails since ${formatDay(since)}`
    : 'Goes into job alert emails that match its state and work mode';
}

export function googleLine(): string {
  return 'Published with Google job search markup';
}

export function matchScoreLine(): string {
  return 'Each applicant gets a match score';
}

export function emailedToLine(email: string): string {
  return `New applications are emailed to ${email}`;
}

export function verifiedLine(): string {
  return 'Verified employer mark is on';
}

// ─── The live page and the post page ───────────────────────────────────────

export function checklistEyebrow(): string {
  return 'Post checklist';
}

export function livePageHeading(): string {
  return 'Your post is live.';
}

/** How a post was paid for, as the live page says it: by card, with a prepaid credit, or with a slot of a plan. */
export type LiveFunding = 'card' | 'credit' | 'plan';

/**
 * "{title} is on NP Hiring until {date}." and then how it was paid for: the
 * receipt for a card payment (the default), the credit or the plan slot
 * otherwise, since neither of those has a receipt to send.
 */
export function livePageLede(title: string, endsOn: Date | null, options: { funding?: LiveFunding } = {}): string {
  const until = endsOn ? ` until ${formatDay(endsOn)}` : '';
  return `${title} is on NP Hiring${until}. ${fundingSentence(options.funding ?? 'card')}`;
}

function fundingSentence(funding: LiveFunding): string {
  if (funding === 'credit') return creditFundedSentence();
  if (funding === 'plan') return planFundedSentence();
  return 'We emailed your receipt.';
}

export function creditFundedSentence(): string {
  return 'It used one prepaid credit, so there was nothing to pay.';
}

export function planFundedSentence(): string {
  return 'It used a slot of your plan, so there was nothing to pay.';
}

export function laterVisitLede(endsOn: Date | null, daysLeft: number | null): string {
  if (!endsOn || daysLeft === null) return 'Live on NP Hiring.';
  if (daysLeft === 0) return `Live until ${formatDay(endsOn)}, its last day.`;
  return `Live until ${formatDay(endsOn)}, ${countText(daysLeft, 'day', 'days')} left.`;
}

/** "Three things to do next", "One thing to do next" */
export function nextStepsHeading(count: number): string {
  const word = numberWord(count);
  return `${word.charAt(0).toUpperCase()}${word.slice(1)} ${count === 1 ? 'thing' : 'things'} to do next`;
}

export function progressText(done: number, total: number): string {
  return `${done} of ${total} steps done`;
}

export function allStepsDoneText(total: number): string {
  return `All ${numberWord(total)} steps are done.`;
}

export function groupHeading(group: ChecklistGroup): string {
  if (group === 'setup') return 'Set up';
  if (group === 'reach') return 'Reach candidates';
  return 'Respond';
}

export function includedHeading(): string {
  return 'Already working for this post';
}

export function pageActionLabels(): { viewPost: string; dashboard: string; openChecklist: string; openYourChecklist: string } {
  return {
    viewPost: 'View your post',
    dashboard: 'Go to dashboard',
    openChecklist: 'Open checklist',
    openYourChecklist: 'Open your post checklist',
  };
}

export function shareButtonLabels(): { copy: string; copied: string; linkedin: string; email: string } {
  return { copy: 'Copy link', copied: 'Link copied', linkedin: 'LinkedIn', email: 'Email' };
}

export type PaymentState = 'checking' | 'paid_going_live' | 'not_paid' | 'unreachable';

/** The page after payment, one heading per state, as Board Prep's success page does. */
export function paymentStateWords(state: PaymentState): { heading: string; text: string; actions: string[] } {
  switch (state) {
    case 'checking':
      return { heading: 'Confirming your payment', text: 'This takes a few seconds.', actions: [] };
    case 'paid_going_live':
      return {
        heading: 'Payment received. Your post is going live.',
        text: 'This can take a minute. This page checks again by itself, and we email you when the post is live. You can close this page.',
        actions: ['Go to dashboard'],
      };
    case 'not_paid':
      return {
        heading: 'Your payment did not go through',
        text: 'Nothing was charged. Your post is saved on this device.',
        actions: ['Back to payment', 'Contact us'],
      };
    case 'unreachable':
      return {
        heading: 'We could not confirm your payment yet',
        text: 'If your card was charged, your post goes live by itself and we email you. Try again in a moment.',
        actions: ['Check again', 'Go to dashboard'],
      };
  }
}

// ─── The dashboard job card ────────────────────────────────────────────────

export function daysLeftText(daysLeft: number): string {
  return daysLeft <= 0 ? 'Ends today' : `${countText(daysLeft, 'day', 'days')} left`;
}

export function liveStatusText(daysLeft: number | null): string {
  if (daysLeft === null) return 'Live';
  return daysLeft <= 0 ? 'Live, ends today' : `Live, ${daysLeftText(daysLeft)}`;
}

export function endedText(endedOn: Date): string {
  return `Ended ${formatDay(endedOn)}`;
}

export function postedText(postedOn: Date): string {
  return `Posted ${formatShortDay(postedOn)}`;
}

export function renewedText(renewedOn: Date): string {
  return `Renewed ${formatShortDay(renewedOn)}`;
}

/**
 * The post's day beside its days left: the renewal's, once it was renewed,
 * since those days count from it; else the day it was posted.
 */
export function postedOrRenewedText(postedOn: Date, renewedOn: Date | null): string {
  return renewedOn ? renewedText(renewedOn) : postedText(postedOn);
}

export function viewsText(views: number): string {
  return countText(views, 'view', 'views');
}

export function applyClicksText(clicks: number): string {
  return countText(clicks, 'apply click', 'apply clicks');
}

export function externalClicksText(clicks: number): string {
  return `${applyClicksText(clicks)} to your site`;
}

export function externalCountNote(): string {
  return 'This post sends candidates to your site, so applications are not counted here.';
}

/**
 * "2 applications, 1 new". A number is always applications; the people, and
 * the screen that lists them, are applicants (one rule for the employer side:
 * the dashboard card, the checklist page, Analytics and the emails).
 */
export function applicantsFigureText(total: number, fresh: number): string {
  const figure = countText(total, 'application', 'applications');
  return fresh > 0 ? `${figure}, ${fresh} new` : figure;
}

export function allowanceText(allowance: ChecklistAllowance): string {
  return `${allowance.unlocksUsed} of ${allowance.unlocksLimit} profile unlocks used, ${allowance.messagesUsed} of ${allowance.messagesLimit} messages sent`;
}

export function activeNoteText(): string {
  return 'This post is getting applications.';
}

export function quietProgressText(done: number, total: number): string {
  return `Checklist: ${done} of ${total} done.`;
}

export function nextStepLabel(): string {
  return 'Next step';
}

export function pausedText(pausedOn: Date | null): string {
  const on = pausedOn ? ` on ${formatDay(pausedOn)}` : '';
  return `Paused by you${on}. Your ${config.durationDays} days keep counting.`;
}

export function noPostsWords(): { title: string; text: string; action: string } {
  return {
    title: 'No posts yet',
    text: 'Post a job to reach NPs on our board and in our talent pool.',
    action: 'Post a job',
  };
}

/** The two allowances named in full, for their first mention on a screen. */
export function usageNames(): { unlocks: string; messages: string } {
  return { unlocks: 'profile unlocks', messages: 'messages to candidates (InMails)' };
}

// ─── Empty states that hand over to the checklist ──────────────────────────

export type EmptyStateKind = 'applicants_none' | 'applicants_external' | 'messages_none' | 'saved_none';

export function emptyStateWords(kind: EmptyStateKind): { title: string; text: string; action: string } {
  switch (kind) {
    case 'applicants_none':
      return { title: 'No applicants yet', text: 'While you wait, reach candidates who have not applied.', action: 'Open checklist' };
    case 'applicants_external':
      return {
        title: 'Your posts send candidates to your own site',
        text: 'Applications are not recorded here. Switch a post to Easy Apply to receive them in this list.',
        action: 'Open checklist',
      };
    case 'messages_none':
      return { title: 'No conversations yet', text: 'A message reaches the candidate by email, and replies arrive here.', action: 'Open the talent pool' };
    case 'saved_none':
      return { title: 'No saved candidates', text: 'Save a candidate from the talent pool to keep a shortlist for each post.', action: 'Open the talent pool' };
  }
}

// ─── Review: "What your post includes" ─────────────────────────────────────

export function postIncludesHeading(): string {
  return 'What your post includes';
}

export function postIncludesSubhead(): string {
  return `Every post gets all of this for ${config.durationDays} days.`;
}

export function postIncludesItems(input: { easyApply: boolean }): Array<{ id: string; label: string; text: string }> {
  return [
    { id: 'featured', label: 'Featured placement', text: 'A Featured badge, a place in the Featured jobs sections across the site, and first position in the default job list.' },
    { id: 'alerts', label: 'Job alert emails', text: 'Your post goes into alert emails that match its state and work mode.' },
    { id: 'unlocks', label: `${UNLOCKS()} profile unlocks`, text: 'See the email, resume and LinkedIn of candidates in our talent pool, including people who have not applied.' },
    { id: 'messages', label: `${MESSAGES()} messages to candidates (InMails)`, text: 'Start a conversation with a candidate. They get an email, and replies do not count.' },
    { id: 'inbox', label: 'Applicant inbox and match scores', text: inboxItemText(input.easyApply) },
    { id: 'analytics', label: 'Analytics', text: 'Views and apply clicks for this post, and a monthly report.' },
  ];
}

/** The inbox line: what Easy Apply gives, or why an external post has no inbox. */
export function inboxItemText(easyApply: boolean): string {
  return easyApply ? 'With Easy Apply, every application arrives here with a match score.' : externalInboxText();
}

export function setUpHeading(): string {
  return 'How this post is set up';
}

export function draftRowLabels(): { applyMethod: string; screening: string; pay: string; emailedTo: string; closes: string } {
  return {
    applyMethod: 'How candidates apply',
    screening: 'Screening questions',
    pay: 'Pay',
    emailedTo: 'Applications are emailed to',
    closes: 'Applications close',
  };
}

export function easyApplyName(): string {
  return 'Easy Apply on NP Hiring';
}

export function externalApplyText(url: string | null | undefined): string {
  return url?.trim() || 'An external link, not given yet';
}

export function externalInboxText(): string {
  return 'Not on this post: it sends candidates to your own site, where we cannot see who applies.';
}

/** "3 questions. 1 declines an applicant automatically.", or "None". */
export function screeningSummaryText(count: number, knockouts: number): string {
  if (count <= 0) return 'None';
  const questions = `${countText(count, 'question', 'questions')}.`;
  if (knockouts <= 0) return questions;
  return `${questions} ${knockouts} ${knockouts === 1 ? 'declines' : 'decline'} an applicant automatically.`;
}

const PERIOD_WORDS: Record<SalaryPeriodKey, string> = {
  hourly: 'an hour',
  daily: 'a day',
  weekly: 'a week',
  biweekly: 'every two weeks',
  monthly: 'a month',
  annual: 'a year',
  unknown: 'a year',
};

/** "$150,000 to $180,000 a year", "$85 an hour", or "Not given". */
export function payText(min: number | null | undefined, max: number | null | undefined, period: string | null | undefined): string {
  const low = typeof min === 'number' && min > 0 ? min : null;
  const high = typeof max === 'number' && max > 0 ? max : null;
  if (low === null && high === null) return 'Not given';
  const per = PERIOD_WORDS[canonicalSalaryPeriod(period)];
  if (low !== null && high !== null && low !== high) return `${moneyText(low)} to ${moneyText(high)} ${per}`;
  return `${moneyText((low ?? high) as number)} ${per}`;
}

/** A closing day as the form stores it (YYYY-MM-DD), printed as that calendar day. */
export function closingText(choice: 'open' | 'date', day: string | null | undefined): string {
  if (choice === 'date' && day && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    const date = new Date(`${day}T12:00:00Z`);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    }
  }
  return 'Open until filled';
}

export function changeLinkLabel(hasValue: boolean): string {
  return hasValue ? 'Change' : 'Add';
}

export function afterPublishNote(): string {
  return 'After you publish, we show you three next steps: reach candidates in the talent pool, share the post, and complete your company profile.';
}
