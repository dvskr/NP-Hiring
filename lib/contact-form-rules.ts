/**
 * The contact form's message has to say enough to act on: one arrived whose
 * whole text was a phone number, which left support with nothing to answer.
 * The floor is 30 characters (owner, 2026-12-11). The form and /api/contact
 * both use these helpers, so the browser and the server count the same way
 * and give the person the same words.
 */
export const CONTACT_MESSAGE_MIN_LENGTH = 30;

/** Characters a message still needs to reach the floor, counted after trimming its ends. */
export function contactMessageShortfall(message: unknown): number {
    const length = typeof message === 'string' ? message.trim().length : 0;
    return Math.max(0, CONTACT_MESSAGE_MIN_LENGTH - length);
}

/** What a too-short message is told, in the form and from the server. */
export function contactMessageTooShortError(shortfall: number): string {
    const unit = shortfall === 1 ? 'character' : 'characters';
    return `Please add ${shortfall} more ${unit}. Messages need at least ${CONTACT_MESSAGE_MIN_LENGTH} characters so we can help.`;
}
