/**
 * A product demo's tour: for each place in the demo's rail, the caption shown
 * while it is open and, step by step, what the cursor does there when the
 * demo plays itself (owner, 2026-12-05: "an auto mode like Notion, showing
 * clicks through all features, like a video").
 *
 * Every step presses a real control in the window, so a tour can only do what
 * a visitor can do. A step whose control is not there (the visitor already
 * pressed it, the server sent no content for it, a flag keeps it off) is
 * skipped by the director. Board Prep's landing demo and the job board's
 * demos write their scripts with these shapes.
 */

/**
 * click presses the control; look only moves the cursor to it; choose sets a
 * dropdown (a native select) to `value` the way a visitor's choice does.
 */
export type TourAction = 'click' | 'look' | 'choose';

export interface TourStep<TabId extends string = string> {
    /** A place in the rail to open. */
    readonly tab?: TabId;
    /** Or a control inside the window, as a CSS selector. */
    readonly target?: string;
    /** Which match, when the selector finds several. Default 0. */
    readonly nth?: number;
    readonly action: TourAction;
    /** For choose: the value of the option to pick. */
    readonly value?: string;
    /** Wait before the cursor starts to move, in ms. Default 500. */
    readonly before?: number;
    /** Wait after the action, in ms. */
    readonly after: number;
}

export interface Chapter<Id extends string> {
    readonly id: Id;
    /** The caption beside the mascot while this place is open. */
    readonly title: string;
    readonly line: string;
    readonly steps: readonly TourStep<Id>[];
}

export interface Tour<Id extends string> {
    readonly chapters: readonly Chapter<Id>[];
    /** The chapter of a place; the first chapter for a place the tour does not know. */
    readonly chapterOf: (id: Id) => Chapter<Id>;
    /** A place's position in the rail, from 0; 0 for a place the tour does not know. */
    readonly chapterIndex: (id: Id) => number;
    /** The place after (or before) this one, around the loop. */
    readonly neighbour: (id: Id, step: 1 | -1) => Id;
}

/** The helpers for one demo's chapters. Plain functions, so a module can export them one by one. */
export function tourOf<Id extends string>(chapters: readonly Chapter<Id>[]): Tour<Id> {
    if (chapters.length === 0) throw new Error('A demo tour needs at least one chapter.');
    const chapterIndex = (id: Id): number =>
        Math.max(
            0,
            chapters.findIndex((chapter) => chapter.id === id),
        );
    const chapterOf = (id: Id): Chapter<Id> => chapters.find((chapter) => chapter.id === id) ?? chapters[0];
    const neighbour = (id: Id, step: 1 | -1): Id => chapters[(chapterIndex(id) + step + chapters.length) % chapters.length].id;
    return { chapters, chapterOf, chapterIndex, neighbour };
}
