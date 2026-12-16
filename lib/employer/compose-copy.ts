/**
 * The message composer's state and words (unit M1).
 *
 * The composer names the one post a new message is charged to and shows that
 * post's own balance. Its facts come from GET /api/employer/messages
 * ?recipientId= (the compose context), which the send route builds with the
 * same functions it decides with, so the composer cannot show a balance and
 * then fail. Pure: no React, no database, safe on the server and the client.
 */

/**
 * One post a new message can be about, as the compose context reports it:
 * each live post, and each of the employer's own posts the person applied
 * to, live or not (owner decision 2: an applicant may be written to for as
 * long as the application exists).
 */
export interface ComposePosting {
    jobId: string;
    title: string;
    /** Included messages left on this post in its current cycle (0 for a post that is not live). */
    left: number;
    /** Included messages per cycle (0 for a post that is not live). */
    limit: number;
    /** The person written to applied to this post: a message to them is free. */
    applied: boolean;
    /** Live and featured: cold outreach can ride on it. */
    live: boolean;
}

export interface ComposeContext {
    /** The recipient's first name, for the words; null when unknown. */
    firstName: string | null;
    /**
     * The recipient takes new outreach from employers (their own setting). A post they applied to needs no such
     * setting: a guest applicant's profile stays hidden until their first sign-in (review H1).
     */
    acceptsMessages: boolean;
    /** Job ids of the threads this employer already has with them (null: no job). */
    threadJobIds: Array<string | null>;
    /** The employer's live posts that carry included messages. */
    postings: ComposePosting[];
}

export type ComposeState =
    | { kind: 'reply' }
    | { kind: 'applicant'; posting: ComposePosting }
    | { kind: 'cost'; posting: ComposePosting }
    | { kind: 'none_left'; posting: ComposePosting }
    | { kind: 'no_post' }
    | { kind: 'not_taking' }
    | { kind: 'choose' };

/**
 * The composer's heading and its send button, worded as the site's other
 * message forms word them (the job seeker's "Message employer" form, the
 * contact form, and the employer product demo, which mirrors this composer).
 */
export const COMPOSER_TITLE = 'New Message';
export const SEND_MESSAGE = 'Send Message';
export const CLOSE = 'Close';
export const CANCEL = 'Cancel';

export const REPLY_LINE = 'Replies do not count.';
export const APPLICANT_LINE = 'Messages to people who applied do not count.';
export const NO_LIVE_POST = 'Messages to candidates open with a live post.';
export const POST_A_JOB = 'Post a job';
export const OPEN_MESSAGES = 'Open Messages';
export const CHOOSE_POST_LABEL = 'Which post is this message about?';
export const CHOOSE_POST_HINT = 'Each post includes its own messages to candidates.';
export const ATTACHMENT_REFUSED = 'Attach a PDF, DOC or DOCX file.';
export const DELETE_FAILED = 'The message was not deleted. Try again.';
export const SEND_FAILED = 'The message was not sent. Try again.';
export const SEND_OFFLINE = 'The message was not sent. Check your connection and try again.';

const named = (firstName: string | null | undefined, fallback: string): string =>
    firstName && firstName.trim() ? firstName.trim() : fallback;

/** What a new message uses, as a headline and the sentence under it. */
function costWords(left: number, jobTitle: string): StateWords {
    const title = left === 1 ? `Uses the last message left on ${jobTitle}.` : `Uses 1 of the ${left} messages left on ${jobTitle}.`;
    return { title, text: REPLY_LINE };
}

function noneLeftWords(limit: number, jobTitle: string): StateWords {
    return { title: `You have used all ${limit} messages on ${jobTitle}.`, text: `A renewal or a new post adds ${limit}.` };
}

const joined = (words: StateWords): string => (words.text ? `${words.title} ${words.text}` : words.title);

export function costLine(left: number, jobTitle: string): string {
    return joined(costWords(left, jobTitle));
}

export function noneLeftLine(limit: number, jobTitle: string): string {
    return joined(noneLeftWords(limit, jobTitle));
}

export function notTakingLine(firstName: string | null | undefined): string {
    return `${named(firstName, 'This candidate')} is not taking messages from employers right now.`;
}

export function sentLine(firstName: string | null | undefined): string {
    return `Sent. ${named(firstName, 'The candidate')} gets an email, and replies arrive in Messages.`;
}

/**
 * The post a new message is about, before the employer chooses: the one it
 * was opened for, else the one the person applied to, else the only live
 * post. Null when there are several and none of those picks one.
 */
export function defaultPostingId(context: ComposeContext, namedJobId: string | null | undefined): string | null {
    if (namedJobId) return namedJobId;
    const applied = context.postings.find((p) => p.applied);
    if (applied) return applied.jobId;
    return context.postings.length === 1 ? context.postings[0].jobId : null;
}

/** What sending now would do, in the order the send route checks it. */
export function composeState(context: ComposeContext, chosenJobId: string | null): ComposeState {
    if (!chosenJobId) {
        if (context.postings.length > 1) return { kind: 'choose' };
        if (context.threadJobIds.length > 0) return { kind: 'reply' };
        return context.acceptsMessages ? { kind: 'no_post' } : { kind: 'not_taking' };
    }
    if (context.threadJobIds.includes(chosenJobId)) return { kind: 'reply' };
    const posting = context.postings.find((p) => p.jobId === chosenJobId);
    // Before the person's own setting and the live check, as the send checks it: a person who applied to this post
    // may be written to about it, free, for as long as the application exists (owner decision 2, review H1).
    if (posting?.applied) return { kind: 'applicant', posting };
    if (!context.acceptsMessages) return { kind: 'not_taking' };
    if (!posting) return { kind: 'no_post' };
    if (!posting.live) return { kind: 'no_post' };
    return posting.left > 0 ? { kind: 'cost', posting } : { kind: 'none_left', posting };
}

/** Whether the server would take the send. */
export function canSendIn(state: ComposeState): boolean {
    return state.kind === 'reply' || state.kind === 'applicant' || state.kind === 'cost';
}

/** A state's words as the composer prints them: what happens, then what is safe or what to do. */
export interface StateWords {
    title: string;
    text?: string;
}

/**
 * The words for a state, split for a notice: the first sentence is its
 * headline and the second, when there is one, stands under it. Null while the
 * employer chooses a post.
 */
export function stateWords(state: ComposeState, context: ComposeContext): StateWords | null {
    switch (state.kind) {
        case 'reply': return { title: REPLY_LINE };
        case 'applicant': return { title: APPLICANT_LINE };
        case 'cost': return costWords(state.posting.left, state.posting.title);
        case 'none_left': return noneLeftWords(state.posting.limit, state.posting.title);
        case 'no_post': return { title: NO_LIVE_POST };
        case 'not_taking': return { title: notTakingLine(context.firstName) };
        default: return null;
    }
}

/** The one line the composer shows for a state; empty while the employer chooses a post. */
export function stateLine(state: ComposeState, context: ComposeContext): string {
    const words = stateWords(state, context);
    return words ? joined(words) : '';
}

/**
 * A state the composer cannot send in, and that choosing another post cannot
 * change: nothing left on the one post there is, no live post, or a person
 * who takes no messages. The composer then shows the reason and the next
 * step, and no form to fill in for nothing.
 */
export function isClosed(state: ComposeState): boolean {
    return state.kind === 'none_left' || state.kind === 'no_post' || state.kind === 'not_taking';
}
