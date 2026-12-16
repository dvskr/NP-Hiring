/**
 * Copy for each stage of a candidate's application, written per stage rather
 * than poured into one template.
 *
 * WHY THIS IS ITS OWN MODULE. It lives outside lib/email-service.ts so it can
 * be tested directly: tests/setup.ts mocks that module wholesale, so anything
 * exported from it is unreachable from a unit test, and copy that nobody can
 * assert on is copy that drifts.
 *
 * WHAT WAS WRONG BEFORE. Every stage was built from one sentence:
 *
 *   "Your application has moved to the <strong>{label}</strong> stage."
 *
 * which rendered a rejection as "moved to the not selected stage", in bold,
 * under a party emoji subject line, with a "View Application Details" button
 * pointing at a dead application. A rejection and an offer are not the same
 * message with a different noun in the slot, so they no longer share one.
 *
 * THE SHAPE OF THE EMAIL (owner, 2026-12-14: every email organized to the job
 * alert's design). A heading in sentence case that names the step; a lede of
 * one sentence under it, which opens with the greeting ("Hi Jordan,") and says
 * who did what; the role as the alert's card (lib/email/seeker-roles.ts),
 * never a phrase in a sentence, so no copy here carries the job; then `body`,
 * what happens next; then the one button.
 *
 * RULES APPLIED HERE, each of which the old version broke:
 *   - No emoji in subject lines.
 *   - The CTA follows the outcome. After a rejection the useful click is
 *     another role, not the application that just ended.
 *   - No em or en dashes, per the repo copy rule.
 *   - Plain, warm and brief. No stacked exclamation marks.
 *   - Nothing is bolded.
 *
 * CONTRACT. `subject` and `preheader` are PLAIN TEXT and take RAW values.
 * `lede` is HTML and takes the employer ALREADY ESCAPED. `body` is fixed
 * words. Getting that backwards either double escapes the subject or injects
 * into the page.
 */

export interface StatusCopy {
  /** Stage name for logs and the dashboard. Never shown bolded to a reader. */
  label: string;
  /** The email's heading: the step, in sentence case. */
  heading: string;
  subject: (job: string, employer: string) => string;
  /**
   * The words after the greeting in the lede ("Hi Jordan, <these>"): one
   * sentence, lower case unless it opens with a name. HTML; the employer comes
   * escaped.
   */
  lede: (employer: string) => string;
  /** The paragraph under the role's card: what happens next. */
  body: string;
  preheader: (job: string, employer: string) => string;
  ctaLabel: string;
  ctaPath: string;
}

export const STATUS_COPY: Record<string, StatusCopy> = {
  screening: {
    label: 'Under Review',
    heading: 'Your application is under review',
    subject: (job, employer) => `Your application is under review: ${job} at ${employer}`,
    lede: (employer) => `${employer} has begun reviewing your application.`,
    body: 'There is nothing you need to do right now. We will email you as soon as the status changes.',
    preheader: (_job, employer) => `${employer} has begun reviewing your application.`,
    ctaLabel: 'View your application',
    ctaPath: '/my-applications',
  },
  interview: {
    label: 'Interview',
    heading: 'You have been invited to interview',
    subject: (job, employer) => `Interview invitation: ${job} at ${employer}`,
    lede: (employer) => `${employer} would like to interview you.`,
    body: 'They will contact you directly to arrange a time. It is worth re-reading the job description before you speak with them.',
    preheader: (_job, employer) => `${employer} would like to interview you.`,
    ctaLabel: 'View your application',
    ctaPath: '/my-applications',
  },
  offered: {
    label: 'Offer Extended',
    heading: 'You have received an offer',
    subject: (job, employer) => `Offer extended: ${job} at ${employer}`,
    lede: (employer) => `${employer} has extended an offer.`,
    body: 'Congratulations. They will be in touch directly with the details and the next steps.',
    preheader: (_job, employer) => `${employer} has extended an offer.`,
    ctaLabel: 'View your application',
    ctaPath: '/my-applications',
  },
  hired: {
    label: 'Hired',
    heading: 'Congratulations on your new role',
    subject: (job, employer) => `Congratulations: ${job} at ${employer}`,
    lede: (employer) => `${employer} has confirmed you for the role.`,
    body: 'Congratulations from all of us here. We wish you every success in the role.',
    preheader: (job) => `You have been hired for ${job}.`,
    ctaLabel: 'View your application',
    ctaPath: '/my-applications',
  },
  rejected: {
    label: 'Not Selected',
    // Says what happened, in the employer's own terms and without the word
    // "rejected". The neutral "Update on your application" it replaced named
    // nothing (email audit, 2026-12-14), and the preview line already said
    // this much beside the subject.
    heading: 'The employer is moving forward with other candidates',
    subject: (job, employer) => `Update on your application: ${job} at ${employer}`,
    lede: () => 'thank you for applying for this role.',
    body: 'We know that is disappointing. Your profile stays active, and new NP roles are posted here every week.',
    preheader: (_job, employer) => `${employer} is moving forward with other candidates.`,
    // Not "View Application Details". This application is over, and pointing
    // someone who was just turned down back at it is a dead end.
    ctaLabel: 'Browse current openings',
    ctaPath: '/jobs',
  },
};

/**
 * Copy for a status, or null when that status sends no mail (e.g. 'applied').
 *
 * Own-property checked, not a bare index. `STATUS_COPY['__proto__']` on an
 * object literal resolves to Object.prototype, which is truthy, so a plain
 * `?? null` would hand the caller a "copy" object whose every field is
 * undefined and send an email made of the word undefined. The status reaches
 * here from a request body on the employer's applicant tab.
 */
export function statusCopyFor(status: string): StatusCopy | null {
  if (!Object.prototype.hasOwnProperty.call(STATUS_COPY, status)) return null;
  return STATUS_COPY[status];
}
