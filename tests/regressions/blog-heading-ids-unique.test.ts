/**
 * A blog post that repeats a question in its FAQ section gave both headings
 * one id (2026-12-08: /blog/how-to-become-a-nurse-practitioner repeats four
 * questions). The page carried duplicate ids, the contents list linked the
 * second entry to the first heading, and React warned about duplicate keys on
 * every scroll. Headings now take their ids in document order from one
 * allocator (lib/blog-heading-ids.ts) that markdownToHtml and extractHeadings
 * share, so the first keeps the plain slug and a later one takes -2, -3.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractHeadings, markdownToHtml } from '@/lib/blog';
import { parseMdxFrontmatter } from '@/lib/blog-mdx-posts';

const ids = (html: string) => [...html.matchAll(/<h[2-6] id="([^"]+)"/g)].map((m) => m[1]);

describe('blog heading ids', () => {
    it('gives a repeated heading an id of its own, in document order', () => {
        const md = ['## Why it matters', 'Body.', '### Why it matters', '## FAQ', '### Why it matters'].join('\n\n');
        const html = markdownToHtml(md);
        expect(ids(html)).toEqual(['why-it-matters', 'why-it-matters-2', 'faq', 'why-it-matters-3']);
        expect(extractHeadings(md).map((h) => h.id)).toEqual(ids(html));
    });

    it('never hands out an id a later heading would take by its own text', () => {
        const md = ['## Pay', '## Pay', '## Pay 2'].join('\n\n');
        expect(ids(markdownToHtml(md))).toEqual(['pay', 'pay-2', 'pay-2-2']);
        expect(extractHeadings(md).map((h) => h.id)).toEqual(['pay', 'pay-2', 'pay-2-2']);
    });

    it('names a heading with no letters or digits "section", never an empty id', () => {
        const md = ['## ???', '## !!!'].join('\n\n');
        expect(ids(markdownToHtml(md))).toEqual(['section', 'section-2']);
        expect(extractHeadings(md).map((h) => h.id)).toEqual(['section', 'section-2']);
    });

    it('renders a single-hash heading as an h2, and finds no heading inside fenced code', () => {
        const md = ['# Big heading', '', '```', '## Not a heading', '```', '', '## Next'].join('\n');
        const html = markdownToHtml(md);
        expect(html).toContain('<h2 id="big-heading">Big heading</h2>');
        expect(ids(html)).toEqual(['big-heading', 'next']);
        expect(extractHeadings(md)).toEqual([{ level: 2, text: 'Next', id: 'next' }]);
    });

    it('in every post, the ids are unique and each contents entry names a heading the post carries', () => {
        const dir = path.resolve(__dirname, '../../content/blog');
        const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mdx'));
        expect(files.length).toBeGreaterThan(20);
        for (const file of files) {
            const { content } = parseMdxFrontmatter(fs.readFileSync(path.join(dir, file), 'utf8'));
            const html = ids(markdownToHtml(content));
            expect(new Set(html).size, `${file}: duplicate heading ids`).toBe(html.length);
            for (const heading of extractHeadings(content)) {
                expect(html, `${file}: contents entry ${heading.id}`).toContain(heading.id);
            }
        }
    });
});
