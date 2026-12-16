/**
 * Every sentence of the applicants screen (unit A1), as functions, so a part
 * and its test read the same words. The confirmation and the empty states
 * follow the growth program spec (EMPLOYER-JOURNEY.md 5.4 A1 and 4.5 D; the
 * empty-state words are the post checklist's own, imported from
 * lib/employer/post-checklist). Plain words: no long dashes, no emoji, no
 * exclamation marks. Pure: safe in client and server code.
 */
import { formatDay, formatShortDay } from '@/lib/employer/post-checklist/copy-format';
import { statusCopyFor } from '@/lib/email/application-status-copy';
import { displayJobTitle } from '@/lib/display-job-title';
import { cardActionLabels, postAgainLabel } from '@/lib/employer/dashboard/copy';

const STATUS_WORDS: Record<string, string> = {
    applied: 'Applied',
    screening: 'Screening',
    interview: 'Interview',
    offered: 'Offered',
    hired: 'Hired',
    rejected: 'Rejected',
    withdrawn: 'Withdrawn',
};

/** The word for a status; an unknown one reads as itself. Own-property checked. */
export function statusWord(status: string): string {
    return Object.prototype.hasOwnProperty.call(STATUS_WORDS, status) ? STATUS_WORDS[status] : status;
}

/** A first name for a sentence, or a plain stand-in when we have none. */
function who(firstName: string | null, sentenceStart = false): string {
    const name = firstName?.trim();
    if (name) return name;
    return sentenceStart ? 'The candidate' : 'the candidate';
}

// ─── The page ───────────────────────────────────────────────────────────────

export const APPLICANTS_TITLE = 'Applicants';
/** Says what the list is, and what is free: opening an applicant and writing to them (owner decision). */
export const APPLICANTS_LEDE = "Candidates who applied to your posts. Opening their profile and messaging them are free. Neither counts against a post's profile unlocks or messages.";

// ─── An ended post ──────────────────────────────────────────────────────────

/**
 * Said once over the applicants of a post that has ended: messaging them
 * stays free (owner decision: an applicant never counts against a post's
 * messages, live post or not), and the one way to take new applications. The
 * list shows one post's applicants then (its title is in the job filter and
 * on every row), so "this post" is enough and a phone keeps the rows near.
 * The action's words are the dashboard card's own ("Renew", "Post this role
 * again").
 */
export function endedPostWords(renewable: boolean): { title: string; text: string; action: string } {
    return {
        title: 'This post has ended',
        text: 'Messaging these applicants is still free.',
        action: renewable ? cardActionLabels().renew : postAgainLabel(),
    };
}

// ─── The score ──────────────────────────────────────────────────────────────

export const NOT_SCORED = 'Not scored';
export const HOW_WE_SCORE_SUMMARY = 'How we score';
export const HOW_WE_SCORE = 'We compare the resume and the screening answers with your post. The score is a guide for your review, not a decision.';

export function scoreText(score: number, band: string): string {
    return `${score}% match (${band})`;
}

// ─── Changing a status ──────────────────────────────────────────────────────

export const MOVE = 'Move';
export const CANCEL = 'Cancel';
export const EMAIL_MANY_LABEL = 'Email each of them about this';
/** Under the box once it is cleared, so the choice reads as made. */
export const NO_EMAIL_HINT = 'No email is sent.';
export const SELECT_ALL = 'Select all';
export const CLEAR_SELECTION = 'Clear selection';
export const MOVE_SELECTED_LABEL = 'Move the selected applicants to';
export const CHOOSE_STATUS = 'Choose a status';
export const EXPORT_CSV = 'Export CSV';

export function selectedText(count: number): string {
    return `${count} selected`;
}

export function statusFieldLabel(): string {
    return 'Status';
}

export function confirmOneTitle(name: string, status: string): string {
    return `Move ${name} to ${statusWord(status)}?`;
}

export function confirmManyTitle(count: number, status: string): string {
    return `Move ${count} applicants to ${statusWord(status)}?`;
}

export function emailOneLabel(firstName: string | null): string {
    return `Email ${who(firstName)} about this`;
}

/** The subject of the email a status sends, as the candidate will see it; null when it sends none. */
export function emailSubjectFor(status: string, jobTitle: string, employer: string): string | null {
    const copy = statusCopyFor(status);
    return copy ? copy.subject(displayJobTitle(jobTitle), employer) : null;
}

/** The words before the subject, which the confirmation sets apart so the subject's own colon reads. */
export function emailPreviewLead(firstName: string | null): string {
    return `${who(firstName, true)} gets an email that says:`;
}

export function emailPreview(firstName: string | null, subject: string): string {
    return `${emailPreviewLead(firstName)} ${subject}.`;
}

export function movedText(status: string, emailed: boolean, firstName: string | null): string {
    const moved = `Moved to ${statusWord(status)}.`;
    return emailed ? `${moved} Email sent to ${who(firstName)}.` : `${moved} No email was sent.`;
}

export function screeningNote(firstName: string | null): string {
    return `We emailed ${who(firstName)} that their application is under review.`;
}

function applicantsCount(count: number): string {
    return count === 1 ? '1 applicant' : `${count} applicants`;
}

export function bulkMovedText(count: number, status: string, emailed: number): string {
    const moved = `Moved ${applicantsCount(count)} to ${statusWord(status)}.`;
    if (emailed <= 0) return `${moved} No email was sent.`;
    return emailed >= count ? `${moved} We emailed each of them.` : `${moved} We emailed ${emailed} of them.`;
}

export function bulkFailedText(failed: number, total: number): string {
    return `${failed} of ${applicantsCount(total)} could not be moved. They are still selected: try again.`;
}

export function nothingToChangeText(status: string): string {
    return `The selected applicants already have the status ${statusWord(status)}. Nothing was changed.`;
}

// ─── What went wrong ────────────────────────────────────────────────────────

export const LOAD_FAILED = {
    title: 'Applicants did not load',
    text: 'Nothing was changed. Try again.',
    action: 'Try again',
} as const;

export const NOT_ALLOWED = 'You do not have access to this application.';
export const STATUS_REFUSED = 'That status is not available. Reload the page and try again.';
export const NOTHING_TO_EXPORT = 'There is nothing to export yet.';

/**
 * A refused or failed save as a sentence: what happened and what to do. The
 * server's own error string never reaches the page. `httpStatus` is null when
 * the request never reached the server.
 */
export function actionErrorText(httpStatus: number | null, kind: 'status' | 'notes'): string {
    switch (httpStatus) {
        case 403:
        case 404:
            return NOT_ALLOWED;
        case 400:
            return kind === 'status' ? STATUS_REFUSED : 'Those notes were not saved. Reload the page and try again.';
        case 401:
            return 'Your session has ended. Log in again, then make the change once more.';
        case 429:
            return 'Too many changes in a short time. Wait a minute, then try again.';
        case null:
            return 'We could not reach the server, so nothing was changed. Check your connection and try again.';
        default:
            return 'That change was not saved. Try again in a moment.';
    }
}

// ─── The row ────────────────────────────────────────────────────────────────

export const KNOCKOUT_LABEL = 'Declined by a screening question';
export const WITHDRAWN_TEXT = 'The candidate withdrew this application.';
export const MESSAGE = 'Message';
export const VIEW_RESUME = 'View resume';
export const COVER_LETTER_PDF = 'Cover letter PDF';

/** A row's line under the name: "Applied to {job title} on {Dec 12}", the profile's sentence with a short date. */
export function appliedShortLine(jobTitle: string, appliedAtIso: string): string {
    return `Applied to ${displayJobTitle(jobTitle)} on ${formatShortDay(new Date(appliedAtIso))}`;
}

export function selectLabel(name: string): string {
    return `Select ${name}`;
}

/** "Applied to {job title} on {date}." for the profile of an applicant (the candidate page). */
export function appliedLine(jobTitle: string, appliedAtIso: string): string {
    return `Applied to ${jobTitle} on ${formatDay(new Date(appliedAtIso))}.`;
}

// ─── The desk (redesign of 2026-12-13) ──────────────────────────────────────

export const APPLICANTS_EYEBROW = 'Hiring pipeline';
export const TRACK_LABEL = 'Show applicants by status';
export const ALL_STOP = 'All';
/** Under the Applied stop, and on the pane of someone still at Applied: nobody has moved them yet. */
export const WAITING_ON_YOU = 'Needs review';
export const NEW_MARK = 'New';
export const RESUME_MARK = 'Resume';
export const ALL_APPLICANTS = 'All applicants';
export const VIEW_FULL_PROFILE = 'View full profile';
export const WHAT_WE_FOUND = 'Match score';
export const WHAT_THEY_SENT = 'Application';
export const APPLICANT_PANE_LABEL = 'Applicant';
export const DESK_KEYS_HINT = 'The up and down arrows move through the list.';

export function shownText(count: number): string {
    return `${count} shown`;
}

/** The people at a stop beyond the three drawn. */
export function morePeople(count: number): string {
    return `+${count}`;
}

/** What the employer does next with an applicant, by status, in one plain line. Empty for a status we do not know. */
export function nextMoveLine(status: string, firstName: string | null): string {
    switch (status) {
        case 'applied':
            return `${WAITING_ON_YOU}. Read what ${who(firstName)} sent, then choose a status.`;
        case 'screening':
            return `In screening. Move ${who(firstName)} to Interview when you want to talk.`;
        case 'interview':
            return 'Interviewing. Choose Offered or Rejected once you decide.';
        case 'offered':
            return `Offer made. Choose Hired once ${who(firstName)} accepts.`;
        case 'hired':
            return 'Hired for this post.';
        case 'rejected':
            return 'Not moving forward for this post.';
        case 'withdrawn':
            return WITHDRAWN_TEXT;
        default:
            return '';
    }
}

// ─── Empty lists ────────────────────────────────────────────────────────────

export const NO_STATUS_MATCH = {
    title: 'No applicants with this status',
    text: 'Choose another status, or show every applicant.',
    action: 'Show all applicants',
} as const;
