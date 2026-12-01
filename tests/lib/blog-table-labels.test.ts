/**
 * A blog table on a phone (760 pixels and narrower): a table of three or more
 * columns stacks its rows, each cell after its column's name. The names are
 * put on the cells when the page is rendered, after the auto linkers.
 */
import { describe, expect, it } from 'vitest';
import { labelBlogTableCells } from '@/lib/blog-table-labels';
import { markdownToHtml, resanitizeBlogHtml } from '@/lib/blog';
import { readCode } from '../helpers/source';

const table = (headings: readonly string[], rows: readonly (readonly string[])[]): string =>
    `<div class="table-wrapper" style="overflow-x:auto;"><table><thead><tr>${headings.map((h) => `<th style="text-align:left">${h}</th>`).join('')}</tr></thead><tbody>${rows
        .map((cells) => `<tr>${cells.map((c) => `<td style="text-align:left">${c}</td>`).join('')}</tr>`)
        .join('')}</tbody></table></div>`;

describe('labelBlogTableCells', () => {
    it('names each cell after its column, the first cell aside, and keeps the cell as it was', () => {
        const html = labelBlogTableCells(table(['State', 'Board', 'Renewal'], [['Texas', '<a href="https://example.org">Board</a>', 'Two years']]));
        expect(html).toContain('<table class="phone-stack phone-stack-flush">');
        expect(html).toContain(
            '<tr><td style="text-align:left">Texas</td><td style="text-align:left" data-label="Board"><a href="https://example.org">Board</a></td><td style="text-align:left" data-label="Renewal">Two years</td></tr>',
        );
        expect(html.match(/data-label=/g)).toHaveLength(2);
    });

    it('counts the cells of each row from the start', () => {
        const html = labelBlogTableCells(table(['A', 'B', 'C'], [['1', '2', '3'], ['4', '5', '6']]));
        expect([...html.matchAll(/data-label="([^"]*)">([^<]*)</g)].map((m) => [m[1], m[2]])).toEqual([['B', '2'], ['C', '3'], ['B', '5'], ['C', '6']]);
    });

    it('leaves a table of two columns as it is', () => {
        const html = table(['Term', 'Meaning'], [['NP', 'Nurse practitioner']]);
        expect(labelBlogTableCells(html)).toBe(html);
    });

    it('keeps tags and quotes of a heading out of the attribute, and its entities as they are', () => {
        const html = labelBlogTableCells(table(['State', '<strong>Fee</strong> &amp; "cost"', 'Link <a href="/jobs/state/texas">Texas</a>'], [['Texas', '$1', 'x']]));
        expect(html).toContain('data-label="Fee &amp; &quot;cost&quot;">$1</td>');
        expect(html).toContain('data-label="Link Texas">x</td>');
    });

    it('labels no more cells than there are headings', () => {
        const html = labelBlogTableCells(table(['A', 'B', 'C'], [['1', '2', '3', '4']]));
        expect(html).toContain('<td style="text-align:left">4</td>');
    });

    it('handles every table of a page and nothing outside one', () => {
        const html = `<p>Before</p>${table(['A', 'B', 'C'], [['1', '2', '3']])}<p>Between</p>${table(['D', 'E', 'F'], [['4', '5', '6']])}<p>After</p>`;
        const labelled = labelBlogTableCells(html);
        expect(labelled.match(/<table class="phone-stack phone-stack-flush">/g)).toHaveLength(2);
        expect(labelled.replace(/ data-label="[A-F]"/g, '').replace(/<table class="phone-stack phone-stack-flush">/g, '<table>')).toBe(html);
    });

    it('labels a table written in a post, as the page renders it', () => {
        const html = labelBlogTableCells(resanitizeBlogHtml(markdownToHtml('| Step | What you need | Who decides |\n| --- | --- | --- |\n| 1. Become an RN | A nursing degree | Your school |\n')));
        expect(html).toContain('data-label="What you need">A nursing degree</td>');
        expect(html).toContain('data-label="Who decides">Your school</td>');
    });
});

describe('the blog page', () => {
    it('labels its tables after the auto linkers and the second sanitize, which would link a name inside the attribute', () => {
        const page = readCode('app/blog/[slug]/page.tsx');
        const at = (text: string) => {
            const index = page.indexOf(text);
            expect(index, text).toBeGreaterThan(-1);
            return index;
        };
        const label = at('contentHtml = labelBlogTableCells(contentHtml);');
        for (const before of ['autoLinkStates(contentHtml)', 'autoLinkCategories(contentHtml)', 'unlinkClosedLandings(contentHtml', 'resanitizeBlogHtml(contentHtml)']) {
            expect(at(before), before).toBeLessThan(label);
        }
    });
});
