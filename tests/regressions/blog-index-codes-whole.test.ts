/**
 * /blog (2026-12-08): a story's title and description keep a code or a word
 * joined by hyphens on one line. A phone had left "FNP-" at the end of a
 * title's line and "BC" under it. The page cannot be rendered here (it loads
 * its posts on the server), so this checks that every story prints its
 * title and description through keepHyphenatedWordsWhole, which
 * tests/regressions/keep-codes-and-citation-breaks.test.ts covers.
 */
import { describe, it, expect } from 'vitest';
import { readCode } from '../helpers/source';

describe('/blog index stories', () => {
    const page = readCode('app/blog/page.tsx');

    it('prints every story title and description with its hyphenated words whole', () => {
        expect(page).toContain("import { keepHyphenatedWordsWhole } from '@/components/keep-codes';");
        expect(page).toMatch(/function storyText\(text: string \| null\) \{\s*return keepHyphenatedWordsWhole\(text \|\| ''\);\s*\}/);
        for (const story of ['lead', 'second', 'row', 'entry']) {
            expect(page, story).toContain(`<h2 className="bl-${story}-title">{storyText(entry.post.title)}</h2>`);
            expect(page, story).toContain(`<p className="bl-${story}-desc">{storyText(entry.post.meta_description)}</p>`);
        }
        // No story prints its words as they came: a picture's alt text may.
        expect(page).not.toMatch(/>\{entry\.post\.(?:title|meta_description)(?: \|\| '')?\}</);
    });
});
