/**
 * Names each cell of a blog table after its column (data-label), so a phone
 * shows a row as a short stack instead of three columns of two words a line
 * (app/phone-layout.css, .phone-stack). Wider screens show the table as before.
 *
 * Run it LAST, on the sanitized HTML: the auto linkers in lib/blog.ts and
 * lib/autoLink.ts match text, and would put a link inside an attribute that
 * names a state or a specialty.
 */

/** A table of two columns reads side by side on a phone. */
const MIN_COLUMNS = 3;

const TABLE = /<table>([\s\S]*?)<\/table>/g;
const HEADING = /<th\b[^>]*>([\s\S]*?)<\/th>/g;
const ROW = /<tr>([\s\S]*?)<\/tr>/g;
const CELL = /<td\b([^>]*)>/g;

/** The words of a heading cell, safe inside a double-quoted attribute (its entities stay as they are). */
function attributeText(html: string): string {
    return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().replace(/"/g, '&quot;');
}

function labelRow(cells: string, headings: readonly string[]): string {
    let column = -1;
    return cells.replace(CELL, (cell, attributes: string) => {
        column += 1;
        const heading = headings[column];
        // The first cell names the row and needs no label.
        return column === 0 || !heading ? cell : `<td${attributes} data-label="${heading}">`;
    });
}

export function labelBlogTableCells(html: string): string {
    return html.replace(TABLE, (table, inner: string) => {
        const headings = [...inner.matchAll(HEADING)].map((match) => attributeText(match[1]));
        if (headings.length < MIN_COLUMNS) return table;
        const rows = inner.replace(ROW, (_row, cells: string) => `<tr>${labelRow(cells, headings)}</tr>`);
        return `<table class="phone-stack phone-stack-flush">${rows}</table>`;
    });
}
