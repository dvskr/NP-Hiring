/**
 * The demo window's guard: nothing inside a demo screen may take the visitor
 * off the page or send anything anywhere. A screen is built from the app's
 * own parts, and some of them carry links (a job card, a guide link) or sit
 * in a form; the frame runs this in the capture phase on the open panel, so a
 * link's click (and a middle click, which opens a new tab) and a form's
 * submit are cancelled before any handler of the part sees them. next/link
 * skips its navigation for a click whose default was prevented. Every other
 * press is left to the screen.
 */

/** The parts of an event the guard reads; a React synthetic event has them all. */
export interface GuardedEvent {
    readonly type: string;
    readonly target: unknown;
    preventDefault(): void;
}

interface Closest {
    closest(selector: string): unknown;
}

function canLookUp(target: unknown): target is Closest {
    return typeof target === 'object' && target !== null && typeof (target as Partial<Closest>).closest === 'function';
}

/** The link a press landed in (the link itself or anything inside it), or null. */
export function linkIn(target: unknown): unknown {
    if (!canLookUp(target)) return null;
    return target.closest('a[href], area[href]') ?? null;
}

/** Cancels a link's click, middle click or a form's submit. True when it cancelled one. */
export function guardWindowEvent(event: GuardedEvent): boolean {
    const leaves = event.type === 'submit' || ((event.type === 'click' || event.type === 'auxclick') && linkIn(event.target) !== null);
    if (leaves) event.preventDefault();
    return leaves;
}
