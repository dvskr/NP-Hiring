/**
 * Pure helpers for the home page's questions (section 10): no DOM, no React, so they are tested on their own
 * (tests/components/home-faq.test.ts) and FaqAccordion.tsx only wires the page to them.
 */

/** One question and its answer, exactly as the FAQPage markup carries them. */
export interface HomeFaqEntry {
    readonly q: string;
    readonly a: string;
}

/**
 * An answer split into its first sentence, set as the quick answer, and the rest, never changing a character: the
 * two parts joined with one space are the answer again, so the visible text keeps matching the FAQPage markup.
 *
 * A sentence ends at a full stop after a lower case letter, a digit or a closing bracket, followed by a space and a
 * capital. So "U.S. Bureau" or "vs. insurance" never ends one. An answer with no such break is all lead.
 */
export function splitLead(answer: string): { lead: string; rest: string } {
    const end = /[a-z0-9)]\.\s+(?=[A-Z])/.exec(answer);
    if (!end) return { lead: answer, rest: '' };
    const cut = end.index + 2;
    return { lead: answer.slice(0, cut), rest: answer.slice(cut).trimStart() };
}

/** The keys that move between the questions (the accordion pattern's optional keys), and where each goes. */
export type FocusKey = 'ArrowDown' | 'ArrowUp' | 'Home' | 'End';

export function isFocusKey(key: string): key is FocusKey {
    return key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End';
}

/** The question to focus after `key`, from question `current` of `count`: the arrows wrap round at either end. */
export function nextFocusIndex(key: FocusKey, current: number, count: number): number {
    if (count <= 0) return -1;
    if (key === 'Home') return 0;
    if (key === 'End') return count - 1;
    const step = key === 'ArrowDown' ? 1 : -1;
    return (current + step + count) % count;
}

/** The two columns the questions sit in on a wide screen: the first half, then the rest, in their order. */
export function columnsOf<T>(items: readonly T[]): [T[], T[]] {
    const half = Math.ceil(items.length / 2);
    return [items.slice(0, half), items.slice(half)];
}
