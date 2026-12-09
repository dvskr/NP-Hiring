/**
 * Checks on the HTML an email sender produced.
 *
 * Mail clients parse an email the way browsers do. Anything written directly
 * inside a table, a row group or a row, instead of inside a cell, is "foster
 * parented": the parser lifts it out of the table and puts it in front of the
 * table. The V2 shell (lib/email-templates-v2.ts) is one table, so a paragraph
 * written between two of its rows shows ABOVE the logo and the heading.
 */

/** Elements that hold rows or cells: content directly inside them is lifted out. */
const TABLE_SECTIONS: ReadonlySet<string> = new Set(['table', 'tbody', 'thead', 'tfoot', 'tr']);
/** Elements whose content stays where it is written. */
const CELLS: ReadonlySet<string> = new Set(['td', 'th', 'caption']);
/** What may start directly inside a table, a row group or a row. */
const ALLOWED_IN_SECTION: ReadonlySet<string> = new Set([
    'tr', 'td', 'th', 'tbody', 'thead', 'tfoot', 'caption', 'colgroup', 'col', 'style', 'script', 'template',
]);

/** Tags a new start tag closes when they are still open (the parser's implied end tags). */
const IMPLIED_CLOSE: Readonly<Record<string, ReadonlySet<string>>> = {
    td: new Set(['td', 'th']),
    th: new Set(['td', 'th']),
    tr: new Set(['td', 'th', 'tr']),
    tbody: new Set(['td', 'th', 'tr', 'tbody', 'thead', 'tfoot']),
    thead: new Set(['td', 'th', 'tr', 'tbody', 'thead', 'tfoot']),
    tfoot: new Set(['td', 'th', 'tr', 'tbody', 'thead', 'tfoot']),
};

/**
 * The three shapes a bare block between rows takes in the senders' source:
 * a row closes and a block opens, a table or row group opens on a paragraph,
 * a paragraph closes and a row opens.
 */
const BARE_BLOCK_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
    ['a block element right after </tr>', /<\/tr>\s*<(?:p|div|h[1-6])\b/gi],
    ['a paragraph right after a <table> or <tbody> opens', /<(?:table|tbody)\b[^>]*>\s*<p\b/gi],
    ['a row right after </p>', /<\/p>\s*<tr\b/gi],
];

function around(src: string, index: number): string {
    return src.slice(Math.max(0, index - 60), index + 90).replace(/\s+/g, ' ').trim();
}

/**
 * Every place in `html` where content sits in a table, a row group or a row
 * instead of in a cell. Empty means nothing is lifted out of its table.
 * HTML comments are removed first: Outlook's conditional blocks are comments,
 * and other clients never parse what is inside them.
 */
export function rowStructureFaults(html: string): string[] {
    const src = html.replace(/<!--[\s\S]*?-->/g, '');
    const faults: string[] = [];

    for (const [label, pattern] of BARE_BLOCK_PATTERNS) {
        for (const match of src.matchAll(pattern)) {
            faults.push(`${label}: ${around(src, match.index ?? 0)}`);
        }
    }

    // A minimal tree walk over the table elements only: whatever starts while
    // the innermost open table element is a table, row group or row (not a
    // cell) is lifted out of the table.
    const open: string[] = [];
    const innermost = (): string | undefined => open[open.length - 1];
    const tokens = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)\b[^>]*>|([^<]+)/g;
    for (const token of src.matchAll(tokens)) {
        const [, closing, rawName, text] = token;
        const at = token.index ?? 0;
        const top = innermost();
        const inSection = top !== undefined && TABLE_SECTIONS.has(top);
        if (text !== undefined) {
            if (inSection && text.trim() !== '') faults.push(`text directly in a <${top}>: ${around(src, at)}`);
            continue;
        }
        const name = rawName.toLowerCase();
        const isTableElement = TABLE_SECTIONS.has(name) || CELLS.has(name);
        if (closing) {
            if (isTableElement) {
                const index = open.lastIndexOf(name);
                if (index !== -1) open.length = index;
            }
            continue;
        }
        if (inSection && !ALLOWED_IN_SECTION.has(name)) {
            faults.push(`<${name}> directly in a <${top}>: ${around(src, at)}`);
        }
        if (!isTableElement) continue;
        const closes = IMPLIED_CLOSE[name];
        while (closes && open.length > 0 && closes.has(open[open.length - 1])) open.pop();
        open.push(name);
    }

    return faults;
}
