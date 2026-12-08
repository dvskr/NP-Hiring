/**
 * /for-employers and /for-job-seekers in Berry Editorial (owner's pick,
 * 2026-12-07). Under design A both pages drew the sticker look: oxblood
 * outlines, hard offset shadows, square corners, graph paper and capitals.
 * These pins hold the new look:
 *   1. the hero opens with the page's own H1 in Young Serif 400, and no
 *      eyebrow sits above it (owner's rule);
 *   2. the hero picture sits in its frame with nothing laid over it, and is
 *      the hero's only picture: the 32px frame, or (the employer page,
 *      2026-12-08) a true arch, whose top corners are half the width tall
 *      for the frame's own proportions;
 *   3. every section heading is Young Serif 400, cards and pills are round,
 *      and every link and button the page draws keeps a berry focus ring;
 *   4. none of the sticker look survives: no oxblood, no hard offset shadow,
 *      no graph paper, no capitals;
 *   5. motion stops under prefers-reduced-motion.
 */
import { describe, expect, it } from 'vitest';
import { readCode } from '../helpers/source';

interface LandingPage {
    readonly page: string;
    /** The page's stylesheets, the one with the shared pieces first. */
    readonly sheets: readonly string[];
    /** The class prefix the page's stylesheets use. */
    readonly p: string;
    /** The hero frame's shape: the 32px frame, or a true arch. */
    readonly frame: 'radius' | 'arch';
}

const PAGES: readonly LandingPage[] = [
    { page: 'app/for-employers/page.tsx', sheets: ['app/for-employers/for-employers.css'], p: 'fe', frame: 'arch' },
    // /for-job-seekers moved to the true arch hero (2026-12-08): the same pins, with the arch, in berry-seeker-page.test.ts.
];

/** Every rule as [selector, declarations], whitespace in values collapsed. */
const rules = (sheet: string): Array<[string, Map<string, string>]> =>
    [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => {
        const decls = new Map<string, string>();
        for (const part of m[2].split(';')) {
            const at = part.indexOf(':');
            if (at > 0) decls.set(part.slice(0, at).trim(), part.slice(at + 1).replace(/\s+/g, ' ').trim());
        }
        return [m[1].trim(), decls];
    });

/** The first (base) rule whose selector is exactly `selector`. */
function rule(sheet: string, selector: string): Map<string, string> {
    const found = rules(sheet).filter(([s]) => s === selector);
    expect(found.length, `a rule for ${selector}`).toBeGreaterThan(0);
    return found[0][1];
}

describe.each(PAGES)('$page in Berry Editorial', ({ page, sheets, p, frame: shape }) => {
    const tsx = readCode(page);
    const css = sheets.map((sheet) => readCode(sheet)).join('\n');
    const main = readCode(sheets[0]);

    it('opens with its own H1 in Young Serif 400, with no eyebrow above it', () => {
        const hero = tsx.indexOf(`<section className="${p}-hero"`);
        const h1 = tsx.indexOf('<h1 ');
        expect(hero).toBeGreaterThan(-1);
        expect(h1).toBeGreaterThan(hero);
        expect(tsx.match(/<h1 /g)).toHaveLength(1);
        expect(tsx.slice(hero, h1)).not.toMatch(/eyebrow|<p[ >]|<span[ >]/);
        const decls = rule(main, `.${p}-hero__h1`);
        expect(decls.get('font-family')).toMatch(/^var\(--font-lora\)/);
        expect(decls.get('font-weight')).toBe('400');
    });

    it('frames its hero picture in its shape, with nothing laid over it', () => {
        const frame = rule(main, `.${p}-hero__frame`);
        const radius = frame.get('border-radius') ?? '';
        if (shape === 'arch') {
            // 50% 50% Rpx Rpx / V% V% Rpx Rpx, where V = 50 x width / height,
            // so the top is a half circle and not a squashed one.
            const arch = /^50% 50% (\d+)px \1px \/ ([\d.]+)% \2% \1px \1px$/.exec(radius);
            expect(arch, radius).not.toBeNull();
            const [w, h] = (frame.get('aspect-ratio') ?? '').split('/').map((n) => Number(n.trim()));
            expect(w > 0 && h > 0, 'the arch states its proportions').toBe(true);
            expect(Number(arch?.[2])).toBeCloseTo((50 * w) / h, 1);
        } else {
            expect(radius).toBe('var(--be-radius-frame)');
        }
        expect(frame.get('overflow')).toBe('hidden');
        // One frame, which may carry attributes (data-phone-hide), holding
        // one element: the picture.
        const opens = tsx.match(new RegExp(`<div className="${p}-hero__frame"[^>]*>`, 'g')) ?? [];
        expect(opens).toHaveLength(1);
        const open = opens[0] ?? '';
        const inner = tsx.slice(tsx.indexOf(open) + open.length);
        expect(inner.slice(0, inner.indexOf('</div>')).match(/<[A-Za-z]/g)).toHaveLength(1);
        // That picture is the hero's only one (2026-12-09: the round window
        // and the petal beside the arch were dropped so the words get the room).
        const heroAt = tsx.indexOf(`<section className="${p}-hero"`);
        const hero = tsx.slice(heroAt, tsx.indexOf('</section>', heroAt));
        expect(hero.match(/<Image\b/g)).toHaveLength(1);
        expect(hero).not.toMatch(/<BerryIcon\b/);
    });

    it('sets its section headings in Young Serif 400 and rounds its cards and pills', () => {
        const h2 = rule(main, `.${p}-h2`);
        expect(h2.get('font-family')).toMatch(/^var\(--font-lora\)/);
        expect(h2.get('font-weight')).toBe('400');
        expect(tsx).toMatch(new RegExp(`<h2 [^>]*className="${p}-h2"`));
        expect(tsx).not.toMatch(/<h2 (?![^>]*className="\w+-h2")/);
        expect(rule(main, `.${p}-card`).get('border-radius')).toBe('var(--be-radius-card)');
        expect(rule(main, `.${p}-btn`).get('border-radius')).toBe('999px');
        expect(rule(main, `.${p}-btn--berry`).get('box-shadow')).toBe('var(--be-shadow-button)');
    });

    it('keeps a berry focus ring on the links and buttons it draws', () => {
        const ringed = rules(main).filter(([s, d]) => s.includes(':focus-visible') && d.get('outline') === '3px solid var(--be-berry)');
        const selectors = ringed.map(([s]) => s).join(',');
        for (const name of [`.${p}-btn:focus-visible`, `.${p}-link:focus-visible`]) {
            expect(selectors, name).toContain(name);
        }
    });

    it('drops the sticker look: no oxblood, no hard offset shadow, no graph paper, no capitals', () => {
        for (const source of [tsx, css]) {
            expect(source).not.toMatch(/#7A1C2B/i);
            expect(source).not.toMatch(/uppercase/i);
            expect(source).not.toMatch(/rotate\(/);
        }
        expect(tsx).not.toMatch(/<style[ >]/);
        expect(tsx).not.toMatch(/backgroundSize|linear-gradient\(rgba/);
        // A hard offset shadow is a shadow with no blur on both axes (6px 6px 0).
        for (const [selector, decls] of rules(css)) {
            const shadow = decls.get('box-shadow') ?? '';
            expect(shadow, selector).not.toMatch(/\b[1-9]\d*px\s+[1-9]\d*px\s+0\b/);
        }
    });

    it('stops its motion when reduced motion is asked for', () => {
        for (const sheet of sheets) {
            const src = readCode(sheet);
            const at = src.indexOf('@media (prefers-reduced-motion: reduce)');
            expect(at, sheet).toBeGreaterThan(-1);
            const reduced = src.slice(at);
            expect(reduced).toMatch(/transition:\s*none/);
            const moving = rules(src.slice(0, at)).filter(([, d]) => (d.get('transition') ?? '').includes('transform'));
            for (const [selector] of moving) {
                const base = selector.split(',').map((s) => s.trim());
                for (const one of base) expect(reduced, `${sheet}: ${one}`).toContain(one);
            }
        }
    });
});
