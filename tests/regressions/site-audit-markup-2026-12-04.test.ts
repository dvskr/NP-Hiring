/**
 * Site audit crawl of 2026-11-29, the markup findings that were still true on
 * the code that shipped after it:
 *
 *   1. Pages that set no openGraph of their own inherited og:url = the home
 *      page from the root layout (Open Graph URL not matching canonical).
 *   2. /resources and /tools put numberOfItems on a CollectionPage, a property
 *      schema.org defines on ItemList only (structured data validation error).
 *   3. A job description that opened with its own <h1> gave the job page two.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { readCode, sourceFilesUnder } from '../helpers/source';
import { sanitizeHtmlContent } from '@/lib/sanitize';

const TREE = sourceFilesUnder(['app', 'components', 'lib']);

/** The object literal starting at `open` (a '{'), with nested {...}, [...] and (...) blanked. */
function topLevelOf(src: string, open: number): string {
    let depth = 0;
    let out = '';
    for (let i = open; i < src.length; i++) {
        const ch = src[i];
        if (ch === '{' || ch === '[' || ch === '(') depth++;
        if (depth === 1 || (depth === 2 && (ch === '{' || ch === '[' || ch === '('))) out += ch;
        if (ch === '}' || ch === ']' || ch === ')') {
            depth--;
            if (depth === 1) out += ch;
            if (depth === 0) {
                out += ch;
                return out;
            }
        }
    }
    return out;
}

/** Index of the '{' that opens the object literal enclosing `at`. */
function enclosingObjectStart(src: string, at: number): number {
    let depth = 0;
    for (let i = at; i >= 0; i--) {
        const ch = src[i];
        if (ch === '}') depth++;
        else if (ch === '{') {
            if (depth === 0) return i;
            depth--;
        }
    }
    return -1;
}

describe('1. og:url', () => {
    it('the root layout names no og:url, so a page without its own openGraph never claims the home URL', () => {
        // Whole-line comments only: readCode's block-comment pass cannot be
        // used here, because a line comment in this file mentions "/blog/*".
        const layout = fs.readFileSync(path.join(process.cwd(), 'app/layout.tsx'), 'utf8')
            .replace(/^[ \t]*\/\/[^\n]*$/gm, '');
        const at = layout.indexOf('openGraph: {');
        expect(at).toBeGreaterThan(-1);
        const top = topLevelOf(layout, layout.indexOf('{', at));
        expect(top).toMatch(/\bsiteName:/);
        expect(top).not.toMatch(/\burl:/);
    });
});

describe('2. CollectionPage structured data', () => {
    it('no CollectionPage carries numberOfItems (an ItemList property)', () => {
        let seen = 0;
        const offenders: string[] = [];
        for (const file of TREE) {
            const src = readCode(file);
            const marker = /(['"])@type\1\s*:\s*(['"])CollectionPage\2/g;
            let match: RegExpExecArray | null;
            while ((match = marker.exec(src)) !== null) {
                seen++;
                const start = enclosingObjectStart(src, match.index);
                if (/\bnumberOfItems\s*:/.test(topLevelOf(src, start))) offenders.push(file);
            }
        }
        expect(seen).toBeGreaterThanOrEqual(5);
        expect(offenders).toEqual([]);
    });

    it('the check finds a CollectionPage that does carry one (guards the guard)', () => {
        const sample = "const x = { '@type': 'CollectionPage', hasPart: [{ '@type': 'Article' }], numberOfItems: 2 };";
        const at = sample.indexOf("'@type': 'CollectionPage'");
        expect(topLevelOf(sample, enclosingObjectStart(sample, at))).toMatch(/\bnumberOfItems\s*:/);
        const nested = "const y = { '@type': 'CollectionPage', mainEntity: { '@type': 'ItemList', numberOfItems: 2 } };";
        const at2 = nested.indexOf("'@type': 'CollectionPage'");
        expect(topLevelOf(nested, enclosingObjectStart(nested, at2))).not.toMatch(/\bnumberOfItems\s*:/);
    });
});

describe('3. rendered descriptions never add an H1', () => {
    it('an <h1> in the content renders as an <h2> and keeps its text and attributes', () => {
        const out = sanitizeHtmlContent('<h1 class="t">Psychiatric NP</h1><p>About the role</p>');
        expect(out).not.toMatch(/<h1\b/);
        expect(out).toBe('<h2 class="t">Psychiatric NP</h2><p>About the role</p>');
    });

    it('other headings and scripts are handled as before', () => {
        expect(sanitizeHtmlContent('<h2>Duties</h2><h3>Pay</h3>')).toBe('<h2>Duties</h2><h3>Pay</h3>');
        expect(sanitizeHtmlContent('<h1>x</h1><script>alert(1)</script>')).toBe('<h2>x</h2>');
    });
});
