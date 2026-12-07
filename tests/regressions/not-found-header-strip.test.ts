/**
 * The 404's graph paper runs up behind the floating header (owner, 2026-12-03:
 * "fix both", the strip behind the header took the site's plain colour where
 * the approved artboard draws the paper).
 *
 * The header's strip is a fixed band with an opaque inline background, so a
 * page cannot paint it from a stylesheet. It reads --site-header-strip
 * instead, with the page colour as its fallback, and only the 404 sets that
 * property. Pins:
 *   1. The strip reads the property, falling back to the page colour, so
 *      every page that sets nothing keeps the strip it had.
 *   2. Only app/not-found.css sets the property, and only under
 *      body:has(.nb-404): it never leaks onto another page.
 *   3. The strip's paper is the page's paper: the same lines, the same cell,
 *      both from the top left, so at the top of the page they meet. The body
 *      draws it, and the main lets it through on the 404 with a selector that
 *      outranks the name badge's own paper rule.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { blankComments, readCode } from '../helpers/source';

const ROOT = process.cwd();
const PAGE_COLOUR = '#F5F0EB';
/** The header strip's own fallback: the Berry Editorial cream ground (2026-12-07). */
const HEADER_STRIP_FALLBACK = 'var(--be-cream)';

const css = (rel: string): string => blankComments(fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n'));
const NOT_FOUND_CSS = css('app/not-found.css');
const NAME_BADGE_CSS = css('components/name-badge/name-badge.css');

/** The declarations of the one rule whose selector is exactly `selector`. */
function rule(sheet: string, selector: string): Map<string, string> {
    const blocks = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === selector);
    expect(blocks, `one rule for ${selector}`).toHaveLength(1);
    const decls = new Map<string, string>();
    for (const part of blocks[0][2].split(';')) {
        const at = part.indexOf(':');
        if (at > 0) decls.set(part.slice(0, at).trim(), part.slice(at + 1).replace(/\s+/g, ' ').trim());
    }
    return decls;
}

/** The gradient layers of a background value, without their position, size or colour. */
const gradients = (value: string): string[] => [...value.matchAll(/linear-gradient\([^()]*(?:\([^()]*\)[^()]*)*\)/g)].map((m) => m[0]);

/** A background value's layers: its commas outside every bracket. */
function layers(value: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < value.length; i += 1) {
        if (value[i] === '(') depth += 1;
        else if (value[i] === ')') depth -= 1;
        else if (value[i] === ',' && depth === 0) {
            out.push(value.slice(start, i).trim());
            start = i + 1;
        }
    }
    out.push(value.slice(start).trim());
    return out;
}

/** Specificity as [ids, classes and pseudo-classes, types] for the plain selectors used here. */
function specificity(selector: string): [number, number, number] {
    const ids = (selector.match(/#[\w-]+/g) ?? []).length;
    const classes = (selector.match(/\.[\w-]+/g) ?? []).length;
    const types = selector.replace(/:has\(/g, ' (').split(/[\s>+~(]+/).filter((part) => /^[a-z]/.test(part)).length;
    return [ids, classes, types];
}
const outranks = (a: [number, number, number], b: [number, number, number]): boolean =>
    a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] > b[2];

describe('the header strip on the 404', () => {
    it('reads --site-header-strip, with the page colour when a page sets nothing', () => {
        const header = readCode('components/Header.tsx');
        const strip = header.match(/className="fixed top-0 left-0 right-0 z-\[100\]"\s*style=\{\{([^}]*)\}\}/);
        expect(strip, 'the fixed strip around the bar').not.toBeNull();
        expect(strip![1]).toContain(`background: 'var(--site-header-strip, ${HEADER_STRIP_FALLBACK})'`);
        expect(readCode('app/globals.css')).toMatch(/--be-cream:\s*#FFF8F2;/);
    });

    it('is given its paper by the 404 alone, scoped to a page that draws the 404', () => {
        const setters: string[] = [];
        const walk = (dir: string) => {
            for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
                const rel = `${dir}/${entry.name}`;
                if (entry.isDirectory()) walk(rel);
                else if (/\.(css|tsx?)$/.test(entry.name) && /--site-header-strip\s*:/.test(css(rel))) setters.push(rel);
            }
        };
        for (const dir of ['app', 'components', 'lib']) walk(dir);
        expect(setters).toEqual(['app/not-found.css']);
        expect(NOT_FOUND_CSS.match(/--site-header-strip\s*:/g)).toHaveLength(1);
        expect(rule(NOT_FOUND_CSS, 'body:has(.nb-404)').has('--site-header-strip')).toBe(true);
    });

    it('draws the same paper as the page, from the same corner, so the lines meet at the top', () => {
        const body = rule(NOT_FOUND_CSS, 'body:has(.nb-404)');
        const strip = body.get('--site-header-strip')!;
        const page = body.get('background-image')!;
        const size = body.get('background-size')!;

        expect(gradients(page)).toHaveLength(2);
        expect(gradients(strip)).toEqual(gradients(page));
        expect(body.get('background-position')).toBe('0 0');
        const [lines, cross, colour] = layers(strip);
        for (const layer of [lines, cross]) expect(layer.endsWith(`0 0 / ${size}`), layer).toBe(true);
        expect(colour).toBe(PAGE_COLOUR);

        // The paper is the name badge pages' own: the same lines at the same cell.
        const badgePaper = rule(NAME_BADGE_CSS, '#main-content:has(.nb-ground)');
        expect(gradients(page)).toEqual(gradients(badgePaper.get('background-image')!));
        expect(size).toBe(badgePaper.get('background-size'));
    });

    it('lets the body paper through the main on the 404, over the name badge paper rule', () => {
        const through = '#main-content:has(.nb-404)';
        const selector = [...NOT_FOUND_CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
            .map((m) => m[1].trim())
            .find((s) => s.endsWith(through) && s !== through && /background\s*:\s*none/.test(NOT_FOUND_CSS.split(s)[1].split('}')[0]));
        expect(selector, 'a rule that clears the main background on the 404').toBeDefined();
        expect(outranks(specificity(selector!), specificity('#main-content:has(.nb-ground)'))).toBe(true);
    });
});
