/**
 * Codes and hyphenated words kept on one line. A browser may break a line
 * after any hyphen, which leaves "(29-" at the end of one line and "1171)"
 * at the start of the next, or "part-" above "time", so a reader sees two
 * pieces where there is one code or one word.
 */
import type { ReactNode } from 'react';

/** "(29-1171)" or "(SOC 29-1171)": two digits, a hyphen and four digits, in brackets. */
const OCCUPATION_CODE = /(\((?:SOC )?\d{2}-\d{4}\))/;

/** A word joined by hyphens: "part-time", "multi-state", "RN-to-BSN", "W-2". */
const HYPHENATED_WORD = /([A-Za-z0-9]+(?:-[A-Za-z0-9]+)+)/;

/** The text with each match of a one-group pattern in a span that does not break. */
function keepMatchesWhole(text: string, pattern: RegExp): ReactNode {
    const parts = text.split(pattern);
    if (parts.length === 1) return text;
    // split() with a group puts each match at an odd index.
    return parts.map((part, i) =>
        i % 2 === 1 ? (
            <span key={i} style={{ whiteSpace: 'nowrap' }}>
                {part}
            </span>
        ) : (
            part
        ),
    );
}

/** The text with each occupation code in a span that does not break. */
export function keepCodesWhole(text: string): ReactNode {
    return keepMatchesWhole(text, OCCUPATION_CODE);
}

/** The text with each hyphenated word in a span that does not break at its hyphens. */
export function keepHyphenatedWordsWhole(text: string): ReactNode {
    return keepMatchesWhole(text, HYPHENATED_WORD);
}
