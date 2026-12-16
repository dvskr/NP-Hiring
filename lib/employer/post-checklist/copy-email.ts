/**
 * The post checklist's words in the employer emails (section 4.6): the "post
 * is live" block, the per-post check-in, the monthly report line and the
 * "Before you renew" note. Part of the copy module: import it through copy.ts.
 *
 * The check-in stays off behind the lifecycle `enabled` gate until the owner
 * approves this text; nothing here sends anything.
 */
import { config } from '@/lib/config';
import { countText } from './copy-format';

/** The counted rows the check-in can name, one step block per email. */
export type CheckinStep = 'easy_apply' | 'talent_pool' | 'invite_matches' | 'share' | 'pay_shown';

export interface CheckinStepWords { heading: string; text: string; buttons: string[] }

// ─── Post is live ──────────────────────────────────────────────────────────

export function postLiveStepsLabel(): string {
  return 'Three things to do next';
}

export function postLiveIncludesLine(): string {
  const unlocks = config.limits.candidateUnlocksPerPosting;
  const messages = config.limits.inmailsPerPosting;
  return `Your post includes ${config.durationDays} days live, Featured placement, ${unlocks} profile unlocks, ${messages} messages to candidates (InMails) and analytics.`;
}

// ─── The check-in ──────────────────────────────────────────────────────────

export function checkinSubject(step: CheckinStep, title: string): string {
  switch (step) {
    case 'easy_apply': return `One change for "${title}": take applications on NP Hiring`;
    case 'talent_pool': return `"${title}": your profile unlocks and messages are unused`;
    case 'invite_matches': return `"${title}": invite your best matches`;
    case 'share': return `"${title}": share your post`;
    case 'pay_shown': return `"${title}": add the pay to your post`;
  }
}

export function checkinPreheader(): string {
  return 'One step you have not used on this post.';
}

export function checkinHeading(): string {
  return 'A next step for your post';
}

export function checkinGreeting(firstName: string | null | undefined): string {
  const name = firstName?.trim();
  return name ? `Hi ${name},` : 'Hello,';
}

/** "a", "a and b", "a, b and c": the house list, no comma before and. */
function listOf(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * A check-in's views, or null at 0: employer emails show views only when there
 * are some (owner, 2026-11-22 and 2026-12-16: "hide views when 0"). With its
 * day the views end in a date, whose year closes with a comma before the rest.
 */
function checkinViews(views: number, viewsSince?: string | null): string | null {
  if (views <= 0) return null;
  const counted = countText(views, 'view', 'views');
  return viewsSince ? `${counted} from people since ${viewsSince},` : counted;
}

/**
 * "{title} has been live for {n} days. So far it has {views} views and
 * {clicks} apply clicks." With applications the sentence ends with them; an
 * external post's clicks are clicks through to the employer's site. Apply
 * clicks always show; views and applications only when there are some:
 * "So far it has 3 apply clicks."
 *
 * Views count people only, since the day that began (lib/people-counting.ts).
 * For a post that went live before it the caller passes that day as
 * `viewsSince` ("Dec 16, 2026"), and the views say so: "So far it has 3 views
 * from people since Dec 16, 2026, and 9 apply clicks." Its clicks and
 * applications cover its whole run.
 */
export function checkinOpening(input: {
  title: string; daysLive: number; views: number; clicks: number; applications: number; external: boolean;
  viewsSince?: string | null;
}): string {
  const live = `${input.title} has been live for ${countText(input.daysLive, 'day', 'days')}.`;
  const clicks = input.external
    ? `${countText(input.clicks, 'click', 'clicks')} through to your site`
    : countText(input.clicks, 'apply click', 'apply clicks');
  const rest = !input.external && input.applications > 0
    ? [clicks, countText(input.applications, 'application', 'applications')]
    : [clicks];
  const views = checkinViews(input.views, input.viewsSince);
  if (views === null) return `${live} So far it has ${listOf(rest)}.`;
  // A dated views part carries its own comma: "...2026, and 9 apply clicks", "...2026, 9 apply clicks and 2 applications".
  if (input.viewsSince) return `${live} So far it has ${views} ${rest.length > 1 ? listOf(rest) : `and ${rest[0]}`}.`;
  return `${live} So far it has ${listOf([views, ...rest])}.`;
}

export function checkinStepWords(step: CheckinStep, input: { messagesLeft: number }): CheckinStepWords {
  const unlocks = config.limits.candidateUnlocksPerPosting;
  const messages = config.limits.inmailsPerPosting;
  switch (step) {
    case 'easy_apply':
      return {
        heading: 'Take applications on NP Hiring',
        text: 'This post sends candidates to your own site, so we cannot see who applies or tell you about them. With Easy Apply, candidates apply here with a name, an email and a resume, and each application reaches you by email and is listed under Applicants with a match score. You can switch in the post\'s settings and keep everything else as it is.',
        buttons: ['Switch to Easy Apply'],
      };
    case 'talent_pool':
      return {
        heading: 'Reach candidates who have not applied',
        text: `This post includes ${unlocks} profile unlocks and ${messages} messages to candidates, and none have been used. An unlock shows a candidate's email, resume and LinkedIn. A message reaches them by email, and replies do not count.`,
        buttons: ['Open the talent pool'],
      };
    case 'invite_matches':
      return {
        heading: 'Invite your best matches',
        text: `We have ranked candidates in our talent pool against this post. You choose who gets an invitation to apply. Each invitation uses one of the ${input.messagesLeft} messages left on this post, and replies do not count.`,
        buttons: ['See your matches'],
      };
    case 'share':
      return {
        heading: 'Share the post',
        text: 'Send your link to colleagues, or post it where NPs you know will see it. We count the visits your link brings and show them on your checklist.',
        buttons: ['LinkedIn', 'Email'],
      };
    case 'pay_shown':
      return {
        heading: 'Add the pay',
        text: 'This post shows no pay. Candidates filter by pay, and many states require it in the posting.',
        buttons: ['Add pay'],
      };
  }
}

export function checkinClose(): { text: string; link: string } {
  return { text: 'Everything for this post is in one place.', link: 'Open your post checklist' };
}

// ─── Monthly report and expiry emails ──────────────────────────────────────

/** One line per live post that is short of applications: "{title}: next step, {step}." */
export function reportNextStepLine(title: string, step: string): string {
  return `${title}: next step, ${step.charAt(0).toLowerCase()}${step.slice(1)}.`;
}

export function beforeRenewLabel(): string {
  return 'Before you renew';
}

export function beforeRenewExternalText(): string {
  return 'This post sends candidates to your own site, so we could not count applications. Switching to Easy Apply before you renew lets each application reach your inbox.';
}

export function beforeRenewAllowanceText(unlocksUnused: number, messagesUnused: number): string {
  return `This post has ${countText(unlocksUnused, 'profile unlock', 'profile unlocks')} and ${countText(messagesUnused, 'message', 'messages')} to candidates that were not used. A renewal starts both again.`;
}

// ─── The employer's own share email ────────────────────────────────────────

export function shareEmailSubject(title: string): string {
  return `We are hiring: ${title}`;
}

export function shareEmailBody(title: string, url: string): string {
  return `We are hiring for this role on NP Hiring: ${title}. You can read the post and apply here: ${url}`;
}
