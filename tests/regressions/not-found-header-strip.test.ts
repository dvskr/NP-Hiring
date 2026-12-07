/**
 * The 404 and the strip behind the floating header, in Berry Editorial
 * (owner's pick, 2026-12-07).
 *
 * Under design A the 404 drew graph paper from the very top of the page and
 * painted the header's fixed strip with the same paper through
 * --site-header-strip, so the lines met (owner, 2026-12-03: "fix both"). The
 * Berry Editorial 404 draws no paper: it sits on the site's own ground like
 * every other page, so it must not repaint the strip either, or a band of a
 * different ground would sit behind the header. Pins:
 *   1. No file sets --site-header-strip, so every page, the 404 included,
 *      keeps the header's own strip.
 *   2. The 404 draws no graph paper and repaints neither the body nor the
 *      main; the name badge layer that drew the paper on the main is gone.
 *   3. The 404 still zeroes the main's top padding (its hero starts right
 *      under the header's spacer at every address), and only on the 404.
 *   4. The 404 is in the new look: Young Serif 400 headings, the 32px frame
 *      token, the berry focus ring; no oxblood, no hard offset shadow, no
 *      tilt, no square sticker.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { blankComments, readCode } from '../helpers/source';

const ROOT = process.cwd();
/** The header strip's own fallback: the Berry Editorial cream ground (2026-12-07). */
const HEADER_STRIP_FALLBACK = 'var(--be-cream)';

const css = (rel: string): string => blankComments(fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n'));
const NOT_FOUND_CSS = css('app/not-found.css');
const NOT_FOUND_TSX = fs.readFileSync(path.join(ROOT, 'app/not-found.tsx'), 'utf8').replace(/\r\n/g, '\n');

/** Every rule as [selector, declarations]. */
const rules = (sheet: string): Array<[string, Map<string, string>]> =>
    [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => {
        const decls = new Map<string, string>();
        for (const part of m[2].split(';')) {
            const at = part.indexOf(':');
            if (at > 0) decls.set(part.slice(0, at).trim(), part.slice(at + 1).replace(/\s+/g, ' ').trim());
        }
        return [m[1].trim(), decls];
    });

/**
 * The declarations of the first rule whose selector is exactly `selector`:
 * the base rule, which the sheet writes before its media queries.
 */
function rule(sheet: string, selector: string): Map<string, string> {
    const found = rules(sheet).filter(([s]) => s === selector);
    expect(found.length, `a rule for ${selector}`).toBeGreaterThan(0);
    return found[0][1];
}

/** Every stylesheet and source file under app, components and lib. */
function sources(): string[] {
    const out: string[] = [];
    const walk = (dir: string) => {
        for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
            const rel = `${dir}/${entry.name}`;
            if (entry.isDirectory()) walk(rel);
            else if (/\.(css|tsx?)$/.test(entry.name)) out.push(rel);
        }
    };
    for (const dir of ['app', 'components', 'lib']) walk(dir);
    return out;
}

describe('the header strip on the 404', () => {
    it('paints the Berry cream when no page sets it', () => {
        const header = readCode('components/Header.tsx');
        const strip = header.match(/className="fixed top-0 left-0 right-0 z-\[100\]"\s*style=\{\{([^}]*)\}\}/);
        expect(strip, 'the fixed strip around the bar').not.toBeNull();
        expect(strip![1]).toContain(`background: 'var(--site-header-strip, ${HEADER_STRIP_FALLBACK})'`);
        expect(readCode('app/globals.css')).toMatch(/--be-cream:\s*#FFF8F2;/);
    });

    it('is set by no page: every page, the 404 included, keeps the header strip it has', () => {
        const setters = sources().filter((rel) => /--site-header-strip\s*:/.test(css(rel)));
        expect(setters).toEqual([]);
    });

    it('sits over no graph paper: the 404 repaints neither the body nor the main', () => {
        expect(NOT_FOUND_CSS).not.toMatch(/linear-gradient/);
        expect(NOT_FOUND_CSS).not.toMatch(/background-size/);
        for (const [selector, decls] of rules(NOT_FOUND_CSS)) {
            if (!/\bbody\b|#main-content/.test(selector)) continue;
            const painted = [...decls.keys()].filter((k) => k.startsWith('background'));
            expect(painted, `${selector} paints the page`).toEqual([]);
        }
        expect(NOT_FOUND_CSS).not.toMatch(/body:has\(\.nb-404\)/);
        expect(fs.existsSync(path.join(ROOT, 'components/name-badge'))).toBe(false);
        const paper = sources().filter((rel) => /#main-content:has\(\.nb-ground\)/.test(css(rel)));
        expect(paper).toEqual([]);
    });

    it('still starts its hero right under the header, on the 404 alone', () => {
        expect(rules(NOT_FOUND_CSS).filter(([selector]) => selector === '#main-content:has(.nb-404)')).toHaveLength(1);
        expect(rule(NOT_FOUND_CSS, '#main-content:has(.nb-404)').get('padding-top')).toBe('0');
        const zeroers = sources().filter((rel) => /#main-content:has\(\.nb-404\)/.test(css(rel)));
        expect(zeroers).toEqual(['app/not-found.css']);
        expect(NOT_FOUND_TSX).toMatch(/<div className="nb-404">/);
    });
});

describe('the 404 in Berry Editorial', () => {
    it('sets its headings in Young Serif at its one weight', () => {
        for (const selector of ['.nb-404__h1', '.nb-sheet__title', '.nb-way__name']) {
            const decls = rule(NOT_FOUND_CSS, selector);
            expect(decls.get('font-family'), selector).toMatch(/^var\(--font-lora\)/);
            expect(decls.get('font-weight'), selector).toBe('400');
            expect(decls.get('text-transform'), selector).toBeUndefined();
        }
    });

    it('frames its picture at the 32px frame radius with nothing laid over it', () => {
        const frame = rule(NOT_FOUND_CSS, '.nb-404__frame');
        expect(frame.get('border-radius')).toBe('var(--be-radius-frame)');
        expect(frame.get('overflow')).toBe('hidden');
        const open = '<div className="nb-404__frame">';
        expect(NOT_FOUND_TSX.split(open)).toHaveLength(2);
        const markup = NOT_FOUND_TSX.slice(NOT_FOUND_TSX.indexOf(open) + open.length);
        const inner = markup.slice(0, markup.indexOf('</div>'));
        expect(inner).toContain('src="/images/categories/heroes/us-map.webp"');
        expect(inner.match(/<[A-Za-z]/g)).toHaveLength(1);
    });

    it('rounds its cards and pills, with soft shadows only', () => {
        expect(rule(NOT_FOUND_CSS, '.nb-sheet').get('border-radius')).toBe('var(--be-radius-card)');
        expect(rule(NOT_FOUND_CSS, '.nb-way').get('border-radius')).toBe('var(--be-radius-card)');
        for (const selector of ['.nb-404__bar', '.nb-404__go', '.nb-404__btn', '.nb-404__chip', '.nb-pill']) {
            expect(rule(NOT_FOUND_CSS, selector).get('border-radius'), selector).toBe('999px');
        }
        // A hard offset shadow is a shadow with no blur on both axes (6px 6px 0).
        for (const [selector, decls] of rules(NOT_FOUND_CSS)) {
            const shadow = decls.get('box-shadow') ?? '';
            expect(shadow, selector).not.toMatch(/-?\d+(\.\d+)?px\s+-?\d+(\.\d+)?px\s+0(px)?\s/);
            expect(shadow, selector).not.toMatch(/\b[1-9]\d*px\s+[1-9]\d*px\s+0\b/);
        }
    });

    it('keeps a berry ring on every link and button it draws, and none on the search field', () => {
        for (const selector of ['.nb-404__go:focus-visible', '.nb-404__btn:focus-visible', '.nb-404__chip:focus-visible']) {
            expect(rule(NOT_FOUND_CSS, selector).get('outline'), selector).toBe('3px solid var(--be-berry)');
        }
        const shared = rules(NOT_FOUND_CSS).find(([s]) => s.includes('.nb-way:focus-visible'));
        expect(shared?.[1].get('outline')).toBe('3px solid var(--be-berry)');
        expect(rule(NOT_FOUND_CSS, '.nb-404__bar:focus-within').get('border-color')).toBe('var(--be-berry)');
    });

    it('drops the sticker look: no oxblood, no tilt, no name badge, no capitals', () => {
        for (const source of [NOT_FOUND_CSS, NOT_FOUND_TSX]) {
            expect(source).not.toMatch(/#7A1C2B/i);
            expect(source).not.toMatch(/--nb-tilt|rotate\(/);
            expect(source).not.toMatch(/nb-badge|NameBadge|name-badge/);
            expect(source).not.toMatch(/nb-sticker/);
        }
        expect(NOT_FOUND_CSS).not.toMatch(/text-transform:\s*uppercase/);
    });

    it('stops its motion when reduced motion is asked for', () => {
        const reduced = NOT_FOUND_CSS.slice(NOT_FOUND_CSS.indexOf('@media (prefers-reduced-motion: reduce)'));
        expect(reduced.length).toBeLessThan(NOT_FOUND_CSS.length);
        for (const selector of ['.nb-404__chip', '.nb-404__btn', '.nb-way', '.nb-404__go']) {
            expect(reduced).toContain(selector);
        }
        expect(reduced).toMatch(/transition:\s*none/);
        expect(reduced).toMatch(/transform:\s*none !important/);
    });
});
