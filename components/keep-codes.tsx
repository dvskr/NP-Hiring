/**
 * A BLS occupation code such as "(29-1171)" kept on one line. A browser may
 * break a line after the hyphen inside it, which leaves "(29-" at the end of
 * one line and "1171)" at the start of the next, so a reader sees two
 * numbers where there is one code.
 */
import type { ReactNode } from 'react';

/** "(29-1171)": two digits, a hyphen and four digits, in brackets. */
const OCCUPATION_CODE = /(\(\d{2}-\d{4}\))/;

/** The text with each occupation code in a span that does not break. */
export function keepCodesWhole(text: string): ReactNode {
    const parts = text.split(OCCUPATION_CODE);
    if (parts.length === 1) return text;
    // split() with a group puts each code at an odd index.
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
