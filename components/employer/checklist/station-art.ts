/**
 * What each post checklist row and each "already working" line looks like and what it gets the employer, for the
 * post page's route (round 2026-12-13): a custom clay picture per row and per line, and one short phrase that says
 * what doing a step gets (a step still to do) or what is now working (a step done). Pure. Every count comes from
 * lib/config.ts or the post's own allowance, never typed here.
 *
 * Words follow the checklist's copy rules (lib/employer/post-checklist/copy.ts): plain, no long dash, no
 * exclamation mark, no promise of results, no audience figure.
 */
import { config } from '@/lib/config';
import type { ChecklistAllowance, ChecklistRow, ChecklistRowId, IncludedLineId } from '@/lib/employer/post-checklist';

const ART = '/illustrations';

/** The clay picture of each row of the checklist. */
export const ROW_ART: Readonly<Record<ChecklistRowId, string>> = {
  easy_apply: `${ART}/employer/after-review.webp`,
  pay_shown: `${ART}/post-job/step-pay.webp`,
  invite_matches: `${ART}/employer/after-reach-out.webp`,
  talent_pool: `${ART}/talent/talent-pool.webp`,
  share: `${ART}/employer/after-share.webp`,
  company_profile: `${ART}/employer/company-profile.webp`,
  screening: `${ART}/employer/screening-questions.webp`,
  applicants: `${ART}/talent/talent-ai-match.webp`,
  replies: `${ART}/employer/icon-messages.webp`,
  renew: `${ART}/employer/icon-plan.webp`,
};

/** The clay picture of each line of "Already working for this post". */
export const INCLUDED_ART: Readonly<Record<IncludedLineId, string>> = {
  featured: `${ART}/employer/icon-first-in-order.webp`,
  alerts: `${ART}/employer/icon-alert-email.webp`,
  google: `${ART}/employer/icon-job-search.webp`,
  match_score: `${ART}/talent/talent-ai-match.webp`,
  emailed_to: `${ART}/employer/icon-messages.webp`,
  verified: `${ART}/employer/icon-featured.webp`,
};

/** The picture over the post page's stage: the checklist with its launch. */
export const STAGE_ART = `${ART}/post-job/step-review.webp`;

/** What a step still to do gets the employer, in a few words. Null when the row's own sentence says it all. */
export function gainOf(row: ChecklistRow, allowance: ChecklistAllowance | null): string | null {
  if (row.done) return null;
  switch (row.id) {
    case 'easy_apply':
      return 'A match score on every application';
    case 'pay_shown':
      return 'Found by candidates who filter by pay';
    case 'invite_matches':
      return 'Matches ranked against this post';
    case 'talent_pool': {
      const unlocks = allowance?.unlocksLimit ?? config.limits.candidateUnlocksPerPosting;
      const messages = allowance?.messagesLimit ?? config.limits.inmailsPerPosting;
      return `${unlocks} profile unlocks and ${messages} messages included`;
    }
    case 'share':
      return 'Every visit through your link counted here';
    case 'company_profile':
      return 'Your logo on the job page and in search';
    case 'screening':
      return 'Answers arrive with each application';
    case 'renew':
      return `A new set of ${config.limits.candidateUnlocksPerPosting} unlocks and ${config.limits.inmailsPerPosting} messages`;
    default:
      return null;
  }
}

/** The word on a step that is done. */
export const DONE_WORD = 'Done';
/** Over what a step gets the employer. */
export const GAIN_WORD = 'You get';
