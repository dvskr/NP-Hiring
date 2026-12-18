/**
 * /for-employers in Berry Editorial. The owner's pick of 2026-12-07 drew the
 * page in its own fe- classes (app/for-employers/for-employers.css, which the
 * page no longer loads). The native Berry Editorial redesign of 2026-12-16,
 * which the owner kept, draws it with the shared employer system
 * (components/employer/marketing/berry-editorial.css, np-ed- classes), the
 * hero in app/for-employers/hero.tsx. These pins hold the same rules on that
 * markup:
 *   1. the hero opens with the page's only H1 in Young Serif 400, and no
 *      eyebrow sits above it (owner's rule);
 *   2. the hero picture sits in a true arch, whose 999px top corners clamp to
 *      half the arch's width, with nothing laid over it, and is the hero's
 *      only picture;
 *   3. every section heading is Young Serif 400, the buttons are pills and
 *      the sheets the page sets its parts on are round;
 *   4. every link and button the page draws keeps a berry focus ring: the
 *      site's ring, which the employer system never overrides;
 *   5. none of the sticker look survives: no oxblood, no hard offset shadow,
 *      no graph paper, no rotation, and capitals only on the small eyebrow
 *      labels the redesign sets in spaced capitals;
 *   6. motion stops under prefers-reduced-motion.
 * /for-job-seekers keeps its own pins in berry-seeker-page.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { readCode } from '../helpers/source';

const PAGE = 'app/for-employers/page.tsx';
const HERO = 'app/for-employers/hero.tsx';
const PACKAGE = 'app/for-employers/package.tsx';
const SHEET = 'components/employer/marketing/berry-editorial.css';
/** The page's own sheets on top of the shared system. */
const PAGE_SHEETS = ['app/for-employers/page-parts.css', 'app/for-employers/package-chip.css'] as const;
const HERO_OPEN = '<section aria-labelledby="employer-hero-title" className="np-ed np-ed-hero">';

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

/** How many blocks are open at `index`: 0 is outside every rule and every @layer. */
function depthAt(src: string, index: number): number {
    const before = src.slice(0, index);
    return (before.match(/\{/g) ?? []).length - (before.match(/\}/g) ?? []).length;
}

describe('app/for-employers/page.tsx in Berry Editorial', () => {
    const page = readCode(PAGE);
    const hero = readCode(HERO);
    const pkg = readCode(PACKAGE);
    const sheet = readCode(SHEET);
    const pageSheets = PAGE_SHEETS.map((file) => [file, readCode(file)] as const);
    const heroAt = hero.indexOf(HERO_OPEN);
    const heroSection = hero.slice(heroAt, hero.indexOf('</section>', heroAt));

    it('opens with its own H1 in Young Serif 400, with no eyebrow above it', () => {
        expect(page).toContain('<EmployerHero');
        expect(heroAt).toBeGreaterThan(-1);
        const h1 = hero.indexOf('<h1 ');
        expect(h1).toBeGreaterThan(heroAt);
        expect(hero.match(/<h1 /g)).toHaveLength(1);
        for (const [name, src] of [[PAGE, page], [PACKAGE, pkg]] as const) expect(src, name).not.toMatch(/<h1[ >]/);
        expect(hero.slice(heroAt, h1)).not.toMatch(/eyebrow|<p[ >]|<span[ >]/);
        const decls = rule(sheet, '.np-ed-hero-h1');
        expect(decls.get('font-family')).toBe('var(--npe-serif)');
        expect(decls.get('font-weight')).toBe('400');
        // The system's serif is the site's heading face: Young Serif, which
        // app/layout.tsx loads as --font-lora.
        expect(rule(sheet, '.np-ed').get('--npe-serif')).toMatch(/^var\(--font-heading\)/);
        expect(readCode('app/globals.css')).toMatch(/--font-heading:\s*var\(--font-lora\), 'Young Serif'/);
    });

    it('frames its hero picture in a true arch, with nothing laid over it', () => {
        const arch = rule(sheet, '.np-ed-arch');
        // 999px top corners clamp to half the arch's width, a half circle,
        // while the arch is narrower than two of them and tall enough that its
        // width is what clamps them.
        const corners = /^999px 999px (\d+)px \1px$/.exec(arch.get('border-radius') ?? '');
        expect(corners, arch.get('border-radius')).not.toBeNull();
        const widest = Number(/^min\(100%, (\d+)px\)$/.exec(arch.get('width') ?? '')?.[1]);
        expect(widest).toBeGreaterThan(0);
        expect(widest).toBeLessThan(2 * 999);
        const [w, h] = (arch.get('aspect-ratio') ?? '').split('/').map((n) => Number(n.trim()));
        expect(w > 0 && h > 0, 'the arch states its proportions').toBe(true);
        expect(h / w).toBeGreaterThan((999 + Number(corners?.[1])) / (2 * 999));
        expect(arch.get('overflow')).toBe('hidden');
        expect(rule(sheet, '.np-ed-arch-inner').get('overflow')).toBe('hidden');
        // One arch, holding one frame, holding one element: the picture.
        const opens = hero.match(/<div className="np-ed-arch"[^>]*>/g) ?? [];
        expect(opens).toHaveLength(1);
        const inside = hero.slice(hero.indexOf(opens[0]) + opens[0].length).trimStart();
        const frameOpen = '<div className="np-ed-arch-inner">';
        expect(inside.startsWith(frameOpen)).toBe(true);
        const frame = inside.slice(frameOpen.length);
        const frameEnd = frame.indexOf('</div>');
        expect(frame.slice(0, frameEnd).match(/<[A-Za-z]/g)).toHaveLength(1);
        expect(frame.slice(frameEnd + '</div>'.length).trimStart().startsWith('</div>')).toBe(true);
        // That picture is the hero's only one.
        expect(heroSection.match(/<Image\b/g)).toHaveLength(1);
        expect(heroSection).not.toMatch(/<BerryIcon\b|<ClayIcon\b/);
    });

    it('sets its section headings in Young Serif 400, draws its buttons as pills and rounds its sheets', () => {
        const h2 = rule(sheet, '.np-ed-h2');
        expect(h2.get('font-family')).toBe('var(--npe-serif)');
        expect(h2.get('font-weight')).toBe('400');
        expect(page).toMatch(/<h2 [^>]*className="np-ed-h2"/);
        for (const [name, src] of [[PAGE, page], [HERO, hero], [PACKAGE, pkg]] as const) {
            expect(src, name).not.toMatch(/<h2 (?![^>]*className="np-ed-h2")/);
        }
        expect(rule(sheet, '.np-ed-btn').get('border-radius')).toBe('999px');
        // The ledger sheets (the package and the guides), the comparison sheet
        // and the rate folios.
        for (const card of ['.np-ed-broadsheet', '.np-ed-compare-sheet', '.np-ed-rate-folio']) {
            expect(parseInt(rule(sheet, card).get('border-radius') ?? '', 10), card).toBeGreaterThanOrEqual(24);
        }
    });

    it('keeps a berry focus ring on the links and buttons it draws', () => {
        // The employer system draws no focus style of its own, so the site's
        // ring applies on every link and button of the page...
        for (const [selector, decls] of rules(sheet)) {
            expect(selector, selector).not.toContain(':focus');
            expect(decls.has('outline'), selector).toBe(false);
        }
        // ...and cannot cover it: the system's rules sit in a cascade layer,
        // and the ring is an unlayered rule, which wins over any layered
        // box-shadow.
        expect(sheet.trimStart().startsWith('@layer components')).toBe(true);
        const globals = readCode('app/globals.css');
        const ringAt = globals.indexOf('*:focus-visible {');
        expect(ringAt).toBeGreaterThan(-1);
        expect(depthAt(globals, ringAt)).toBe(0);
        expect(rule(globals, '*:focus-visible').get('box-shadow')).toMatch(/0 0 0 4px var\(--color-primary, #BE185D\)$/);
        expect(globals).toMatch(/--color-primary:\s*#BE185D;/);
        // The guide cells sit in a sheet that clips its corners, so each draws
        // its berry ring inside itself.
        const parts = pageSheets[0][1];
        expect(rule(parts, '.fe-guide:focus-visible').get('box-shadow')).toBe('inset 0 0 0 3px var(--npe-berry)');
    });

    it('drops the sticker look: no oxblood, no hard offset shadow, no graph paper, no rotation, capitals only on the eyebrows', () => {
        for (const [name, source] of [[PAGE, page], [HERO, hero], [SHEET, sheet], ...pageSheets] as const) {
            expect(source, name).not.toMatch(/#7A1C2B/i);
            expect(source, name).not.toMatch(/rotate\(/);
        }
        for (const [name, source] of [[PAGE, page], [HERO, hero], ...pageSheets] as const) {
            expect(source, name).not.toMatch(/uppercase/i);
        }
        for (const [name, source] of [[PAGE, page], [HERO, hero]] as const) {
            expect(source, name).not.toMatch(/<style[ >]/);
            expect(source, name).not.toMatch(/backgroundSize|linear-gradient\(rgba/);
        }
        // The redesign sets its small eyebrow labels in spaced capitals, and
        // nothing else.
        const capitals = rules(sheet).filter(([, d]) => d.get('text-transform') === 'uppercase').map(([s]) => s);
        expect(capitals).toEqual(['.np-ed-eyebrow']);
        // A hard offset shadow is a shadow with no blur on both axes (6px 6px 0).
        for (const source of [sheet, ...pageSheets.map(([, src]) => src)]) {
            for (const [selector, decls] of rules(source)) {
                const shadow = decls.get('box-shadow') ?? '';
                expect(shadow, selector).not.toMatch(/\b[1-9]\d*px\s+[1-9]\d*px\s+0\b/);
            }
        }
    });

    it('stops its motion when reduced motion is asked for', () => {
        for (const [name, src] of [[SHEET, sheet], pageSheets[0]] as const) {
            const at = src.indexOf('@media (prefers-reduced-motion: reduce)');
            expect(at, name).toBeGreaterThan(-1);
            const reduced = src.slice(at);
            expect(reduced, name).toMatch(/transition:\s*none/);
            const moving = rules(src.slice(0, at)).filter(([, d]) => (d.get('transition') ?? '').includes('transform'));
            for (const [selector] of moving) {
                for (const one of selector.split(',').map((s) => s.trim())) expect(reduced, `${name}: ${one}`).toContain(one);
            }
        }
        // The guide cells' hover fade stops too.
        const parts = pageSheets[0][1];
        expect(parts.slice(parts.indexOf('@media (prefers-reduced-motion: reduce)'))).toContain('.fe-guide');
    });
});
