/**
 * Two shared pieces left behind by the Berry Editorial page passes
 * (2026-12-08), flagged by the salary, compare and trust builders:
 *
 *   1. CopyCitation (/press, /salary-guide, /reports/np-pay, the licensure
 *      checker) still had the grey Tailwind look: a grey box, a grey icon that
 *      turned emerald, and nothing a screen reader heard after a copy. A
 *      refused clipboard only logged to the console. It is now a white sheet
 *      with a hairline edge, a round berry button with a focus ring, and a
 *      live note; a refused clipboard selects the citation for the reader.
 *   2. Breadcrumbs (40 pages) used slate greys and a pink-400 hover that read
 *      2.5:1 on cream. Links and chevrons are now plum muted, the current
 *      crumb ink, the hover berry.
 *
 * Colours are read from the palette tokens in app/globals.css, so a token
 * change that breaks contrast fails here.
 */
import { describe, expect, it } from 'vitest';
import { readCode } from '../helpers/source';

const TOKENS = new Map(
    [...readCode('app/globals.css').matchAll(/--(be-[a-z-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => [`var(--${m[1]})`, m[2]]),
);

/** A palette token as #RRGGBB. */
function hex(token: string): string {
    const value = TOKENS.get(token);
    expect(value, `${token} is a palette token`).toMatch(/^#[0-9A-Fa-f]{6}$/);
    return value!;
}

/** WCAG contrast of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
    const lum = (c: string) => {
        const [r, g, bl] = [1, 3, 5]
            .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
            .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

/** The declarations of the first rule whose selector is exactly `selector`. */
function rule(sheet: string, selector: string): Map<string, string> {
    const found = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => m[1].trim() === selector);
    expect(found, `a rule for ${selector}`).toBeDefined();
    const decls = new Map<string, string>();
    for (const part of found![2].split(';')) {
        const at = part.indexOf(':');
        if (at > 0) decls.set(part.slice(0, at).trim(), part.slice(at + 1).replace(/\s+/g, ' ').trim());
    }
    return decls;
}

/** The grounds a breadcrumb or a citation sits on across the Berry pages. */
const LIGHT_GROUNDS = ['var(--be-cream)', 'var(--be-paper)', 'var(--be-blush)', 'var(--be-apricot)', 'var(--be-leaf-tint)'];

describe('CopyCitation in Berry Editorial', () => {
    const tsx = readCode('components/CopyCitation.tsx');
    const css = readCode('components/copy-citation.css');

    it('draws from its own sheet, with no grey or emerald Tailwind look left', () => {
        expect(tsx).toContain("import './copy-citation.css';");
        expect(tsx).not.toMatch(/\b(?:bg|text|border)-(?:gray|emerald|slate)-\d{2,3}\b|animate-fade-in-up/);
        expect(rule(css, '.cc').get('border')).toBe('1px solid var(--be-hairline)');
        expect(rule(css, '.cc').get('background')).toBe('var(--be-paper)');
    });

    it('is a real button with a name and a focus ring, and says what happened', () => {
        expect(tsx).toMatch(/<button\s+type="button"\s+onClick=\{handleCopy\}\s+className="cc__btn"\s+aria-label="Copy citation"/);
        const ring = rule(css, '.cc__btn:focus-visible');
        expect(ring.get('outline')).toBe('3px solid var(--be-berry)');
        expect(rule(css, '.cc__btn').get('width')).toBe('44px');
        expect(rule(css, '.cc__btn').get('height')).toBe('44px');
        // The note is always in the page, so a screen reader hears it change.
        expect(tsx).toMatch(/<p className="cc__note" role="status">\s*\{NOTES\[state\]\}\s*<\/p>/);
    });

    it('selects the citation for the reader when the clipboard is refused', () => {
        const handler = tsx.slice(tsx.indexOf('const handleCopy'), tsx.indexOf('return ('));
        expect(handler).toMatch(/catch \{\s*selectText\(\);\s*setState\('manual'\);/);
        expect(handler).not.toContain('console.');
        expect(tsx).toContain('range.selectNodeContents(node);');
    });

    it('keeps its words and its button readable', () => {
        const paper = hex('var(--be-paper)');
        expect(contrast(hex(rule(css, '.cc__text').get('color')!), paper)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(hex(rule(css, '.cc__note').get('color')!), paper)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(hex(rule(css, '.cc[data-state="manual"] .cc__note').get('color')!), paper)).toBeGreaterThanOrEqual(4.5);
        // The icon is a graphic: 3:1 against its own round ground.
        const btn = rule(css, '.cc__btn');
        expect(contrast(hex(btn.get('color')!), hex(btn.get('background')!))).toBeGreaterThanOrEqual(3);
        const hover = rule(css, '.cc__btn:hover');
        expect(contrast(hex(hover.get('color')!), hex(hover.get('background')!))).toBeGreaterThanOrEqual(3);
        const copied = rule(css, '.cc[data-state="copied"] .cc__btn');
        expect(contrast(hex(copied.get('color')!), hex(copied.get('background')!))).toBeGreaterThanOrEqual(3);
    });

    it('rests its fade under reduced motion and leaves the button out of print', () => {
        const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
        expect(reduced).toMatch(/\.cc__btn \{\s*transition: none;/);
        expect(css.slice(css.indexOf('@media print'))).toMatch(/\.cc__btn \{\s*display: none;/);
    });
});

describe('Breadcrumbs in the Berry palette', () => {
    const tsx = readCode('components/Breadcrumbs.tsx');

    it('drops the slate greys and the pink-400 hover', () => {
        expect(tsx).not.toMatch(/--text-(?:primary|secondary|tertiary)|#F472B6/i);
        expect(tsx.match(/style=\{\{ color: 'var\(--be-muted\)' \}\}/g)).toHaveLength(2);
        expect(tsx).toContain("style={{ color: 'var(--be-ink)' }}");
        expect(tsx).toMatch(/\.bc-link:hover \{\s*color: var\(--be-berry\) !important;/);
    });

    it('reads at 4.5:1 or more on every light ground, at rest and on hover', () => {
        for (const ground of LIGHT_GROUNDS) {
            for (const ink of ['var(--be-muted)', 'var(--be-ink)', 'var(--be-berry)']) {
                expect(contrast(hex(ink), hex(ground)), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
            }
        }
    });
});
