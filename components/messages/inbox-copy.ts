/**
 * Words and dates for /messages, shared by job seekers and employers. Every
 * sentence a reader sees in the inbox lives here (unit M1).
 */
export { ATTACHMENT_REFUSED, DELETE_FAILED } from '@/lib/employer/compose-copy';

export const INBOX_TITLE = 'Messages';
export const LIST_HEADING = 'Conversations';
export const LOADING_LIST = 'Loading your messages';
export const LOADING_THREAD = 'Loading the conversation';

/**
 * The inbox's band: who the conversations are with, and the one rule worth
 * knowing before writing, said whole: what does not count, and against what.
 * The composer says each half where it applies (lib/employer/compose-copy.ts
 * REPLY_LINE, APPLICANT_LINE), so the two never disagree.
 */
export const EMPLOYER_STAGE_LEDE = "Replies and messages to people who applied do not count against a post's messages to candidates.";

export function stageWords(isEmployer: boolean): { eyebrow: string; lede: string } {
    return isEmployer
        ? { eyebrow: 'Conversations with candidates', lede: EMPLOYER_STAGE_LEDE }
        : { eyebrow: 'Conversations with employers', lede: 'When an employer writes to you about a job, you can reply here.' };
}

/** "1 conversation", "12 conversations": the list's own count, from the list it shows. */
export function conversationsText(count: number): string {
    return `${count} ${count === 1 ? 'conversation' : 'conversations'}`;
}

export const LIST_FAILED_TITLE = 'Your messages did not load';
export const THREAD_FAILED_TITLE = 'This conversation did not load';
export const NOTHING_CHANGED = 'Nothing was changed. Try again.';
export const TRY_AGAIN = 'Try again';
export const ATTACH_FAILED = 'The file was not attached. Try again.';
export const REPLY_FAILED = 'The message was not sent. Try again.';
export const CONVERSATION_DELETE_FAILED = 'The conversation was not deleted. Try again.';
export const EDIT_FAILED = 'The message was not changed. Try again.';
export const AWAITING_EMPLOYER = 'Awaiting employer reply. You can respond after they message back.';
export const DELETED_MESSAGE = 'This message was deleted';
export const PICK_CONVERSATION = 'Choose a conversation to read it.';
export const EMPTY_TITLE = 'No messages yet';
export const ATTACH_LABEL = 'Attach a document (PDF, DOC or DOCX)';

export const MESSAGE_OPTIONS = 'Options for this message';
export const EDIT = 'Edit';
export const DELETE = 'Delete';
export const VIEW_JOB = 'View job';
export const VIEW_APPLICATION = 'View application';
export const VIEW_PROFILE = 'View profile';
export const BACK_TO_LIST = 'Back to conversations';

/**
 * The thread's ways out: the job, and for an employer the application and the
 * profile. Each is named in full for a screen reader on every screen; on a
 * phone its noun alone shows, so the three keep one row.
 */
export const THREAD_TOOLS = {
    job: { full: VIEW_JOB, short: 'Job' },
    application: { full: VIEW_APPLICATION, short: 'Application' },
    profile: { full: VIEW_PROFILE, short: 'Profile' },
} as const;

/** "2 unread": beside the heading, and on a row. In words, never a dot. */
export function unreadText(count: number): string {
    return `${count} unread`;
}

/**
 * Whether a conversation's subject already names its job ("Regarding: {job title}" is what the composer starts
 * with). The job is then not printed a second time under it.
 */
export function namesJob(subject: string | null | undefined, jobTitle: string | null | undefined): boolean {
    const title = (jobTitle ?? '').trim().toLowerCase();
    return title.length > 0 && (subject ?? '').toLowerCase().includes(title);
}

export function attachTooLarge(limitLabel: string): string {
    return `Attach a file under ${limitLabel}.`;
}

export function replyLabel(name: string): string {
    return `Reply to ${name}`;
}

export function deleteConversationLabel(name: string): string {
    return `Delete conversation with ${name}`;
}

/** The empty inbox, by who is reading: one sentence and one next step. */
export function emptyInbox(isEmployer: boolean): { text: string; action: { label: string; href: string } } {
    return isEmployer
        ? { text: 'Start with the people who applied to your posts. Messages to them do not count.', action: { label: 'Open applicants', href: '/employer/applicants' } }
        : { text: 'When an employer writes to you, the conversation appears here.', action: { label: 'Browse jobs', href: '/jobs' } };
}

/** A message time as a date and time, never relative ("Just posted"). */
export function formatMessageDate(date: string | Date, now: Date = new Date()): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    if (d.toDateString() === now.toDateString()) return `Today ${time}`;
    if (d.toDateString() === yesterday.toDateString()) return `Yesterday ${time}`;
    return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
}

/**
 * A row's date in the list, short so the name keeps the row: the time today, "Yesterday", else the day. The thread
 * prints each message's full date and time (formatMessageDate).
 */
export function formatListDate(date: string | Date, now: Date = new Date()): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Under a sent message once the other person has opened it. */
export function readReceipt(readAt: string): string {
    return `Read ${new Date(readAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}
