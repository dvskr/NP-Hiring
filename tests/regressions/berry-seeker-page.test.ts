/**
 * /for-job-seekers after the Berry Editorial enhancement pass (2026-12-08).
 * tests/regressions/berry-landing-pages.test.ts held this page to the first
 * Berry look, whose hero picture sat in a 32px frame; the hero now follows
 * the home page's: words left, and one true arch right holding the lifted
 * remote scene. These pins hold the new look with the same strength, and add
 * the motion the pass brought:
 *   1. the hero opens with the page's own H1 in Young Serif 400 at the site's
 *      hero size, and no eyebrow sits above it (owner's rule);
 *   2. the hero's one picture stands alone in a true 4:5 arch, the home
 *      page's, asked for at its painted width and at quality 90, with no
 *      shape beside it and no pen line under the H1 (2026-12-09: the wall's
 *      round, dot and petal were dropped so the words get the room);
 *   3. every section heading is Young Serif 400, cards and pills are round,
 *      and every link and button the page draws keeps a berry focus ring;
 *   4. none of the sticker look survives: no oxblood, no hard offset shadow,
 *      no graph paper, no capitals;
 *   5. motion stops under prefers-reduced-motion, in CSS and in framer: every
 *      entrance rests from the first paint under the preference (held in
 *      CSS, settled once it is known), the stage walks by itself only
 *      when motion is allowed, a picture's frame only fades, and print shows
 *      everything at rest;
 *   6. the page keeps its phone hooks and has one berry band at most.
 */
import { describe, expect, it } from 'vitest';
import { readCode } from '../helpers/source';

const PAGE = 'app/for-job-seekers/page.tsx';
const MAIN = 'app/for-job-seekers/for-job-seekers.css';
const SECTIONS = 'app/for-job-seekers/seeker-sections.css';
const MOTION = 'app/for-job-seekers/seeker-motion.tsx';
const STAGE = 'app/for-job-seekers/WorkSettingsStage.tsx';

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

describe('/for-job-seekers in Berry Editorial (enhancement pass)', () => {
    const tsx = readCode(PAGE);
    const main = readCode(MAIN);
    const sections = readCode(SECTIONS);
    const css = `${main}\n${sections}`;

    it('opens with its own H1 in Young Serif 400, with no eyebrow above it', () => {
        const hero = tsx.indexOf('<section className="sk-hero"');
        const h1 = tsx.indexOf('<h1 ');
        expect(hero).toBeGreaterThan(-1);
        expect(h1).toBeGreaterThan(hero);
        expect(tsx.match(/<h1 /g)).toHaveLength(1);
        expect(tsx.slice(hero, h1)).not.toMatch(/eyebrow|<p[ >]|<span[ >]/);
        const decls = rule(main, '.sk-hero__h1');
        expect(decls.get('font-family')).toMatch(/^var\(--font-lora\)/);
        expect(decls.get('font-weight')).toBe('400');
        expect(decls.get('font-size')).toBe('var(--be-hero-h1)');
    });

    it('stands its one hero picture alone in a true arch, with no shape beside it', () => {
        const frame = rule(main, '.sk-hero__frame');
        // A true arch, 4:5: 50 x width / height = 40% (SHARED rule 4), as wide
        // as the home page's (.hw-arch).
        const [w, h] = (frame.get('aspect-ratio') ?? '').split('/').map((n) => Number(n.trim()));
        expect([w, h]).toEqual([4, 5]);
        expect(frame.get('border-radius')).toBe('50% 50% 30px 30px / 40% 40% 30px 30px');
        expect(frame.get('overflow')).toBe('hidden');
        expect(frame.get('width')).toBe('var(--be-arch-w)');
        expect(frame.get('max-width')).toBe('100%');
        // The arch holds the one picture, and a phone leaves it out.
        const open = '<div className="sk-hero__frame" data-phone-hide="">';
        expect(tsx.split(open)).toHaveLength(2);
        const inner = tsx.slice(tsx.indexOf(open) + open.length);
        const picture = inner.slice(0, inner.indexOf('</div>'));
        expect(picture.match(/<[A-Za-z]/g)).toHaveLength(1);
        expect(picture).toContain('priority');
        expect(picture).toContain('quality={HERO_SCENE_QUALITY}');
        expect(tsx).toContain('const HERO_SCENE_QUALITY = 90;');
        // The scene is drawn at 130% of the arch, so it is asked for at up to
        // 40vw (640px at most); a phone, which never shows it, asks for 1px.
        expect(tsx).toContain("const HERO_SCENE_SIZES = '(max-width: 760px) 1px, (max-width: 999px) 400px, (max-width: 1599px) 40vw, 640px';");
        // Nothing else is drawn beside the words: one picture, no icon, no pen line.
        const start = tsx.indexOf('<section className="sk-hero"');
        const hero = tsx.slice(start, tsx.indexOf('</section>', start));
        expect(hero.match(/<Image\b/g)).toHaveLength(1);
        expect(hero).not.toMatch(/<BerryIcon\b|<svg\b/);
        for (const source of [tsx, css]) expect(source).not.toMatch(/sk-wall|sk-squiggle|sk-pop\b|sk-draw\b/);
    });

    it('sets its section headings in Young Serif 400 and rounds its cards and pills', () => {
        const h2 = rule(main, '.sk-h2');
        expect(h2.get('font-family')).toMatch(/^var\(--font-lora\)/);
        expect(h2.get('font-weight')).toBe('400');
        expect(tsx).toMatch(/<h2 [^>]*className="sk-h2"/);
        expect(tsx).not.toMatch(/<h2 (?![^>]*className="\w+-h2")/);
        expect(rule(main, '.sk-card').get('border-radius')).toBe('var(--be-radius-card)');
        expect(rule(main, '.sk-btn').get('border-radius')).toBe('999px');
        expect(rule(main, '.sk-btn--berry').get('box-shadow')).toBe('var(--be-shadow-button)');
    });

    it('keeps a berry focus ring on the links and buttons it draws', () => {
        const ringed = (sheet: string) => rules(sheet)
            .filter(([s, d]) => s.includes(':focus-visible') && d.get('outline') === '3px solid var(--be-berry)')
            .map(([s]) => s)
            .join(',');
        for (const name of ['.sk-btn:focus-visible', '.sk-link:focus-visible', '.sk-search__go:focus-visible']) {
            expect(ringed(main), name).toContain(name);
        }
        for (const name of ['.sk-set__row:focus-visible', '.sk-guide:focus-visible', '.sk-tool:focus-visible']) {
            expect(ringed(sections), name).toContain(name);
        }
    });

    it('drops the sticker look: no oxblood, no hard offset shadow, no graph paper, no capitals', () => {
        for (const source of [tsx, css, readCode(MOTION), readCode(STAGE)]) {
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

    it('stops its CSS motion when reduced motion is asked for, and prints at rest', () => {
        for (const [name, src] of [[MAIN, main], [SECTIONS, sections]] as const) {
            const at = src.indexOf('@media (prefers-reduced-motion: reduce)');
            expect(at, name).toBeGreaterThan(-1);
            const reduced = src.slice(at);
            expect(reduced).toMatch(/transition:\s*none/);
            const moving = rules(src.slice(0, at)).filter(([, d]) => (d.get('transition') ?? '').includes('transform'));
            for (const [selector] of moving) {
                for (const one of selector.split(',').map((s) => s.trim())) expect(reduced, `${name}: ${one}`).toContain(one);
            }
            // Every keyframe animation is switched off in the reduced block too,
            // even where a no-preference query already holds it back.
            for (const [selector, decls] of rules(src.slice(0, at))) {
                if (!decls.get('animation')) continue;
                for (const one of selector.split(',').map((s) => s.trim())) expect(reduced, `${name}: ${one}`).toContain(one);
            }
        }
        // The framer entrances leave inline styles, which only !important beats.
        const print = main.slice(main.indexOf('@media print'));
        expect(print).toMatch(/\.sk-in \{\s*opacity: 1 !important;\s*transform: none !important;\s*\}/);
        expect(sections.slice(sections.indexOf('@media print'))).toMatch(/stroke-dashoffset: 0/);
    });

    it('starts every framer entrance hidden on server and browser alike, and settles it under reduced motion', () => {
        for (const file of [MOTION, STAGE]) {
            const src = readCode(file);
            expect(src, file).toMatch(/import \{[^}]*useReducedMotion[^}]*\} from 'framer-motion'/);
            expect(src, file).toContain('const reduceMotion = useReducedMotion()');
            // `initial` never reads the preference. The server cannot know it
            // and draws every part hidden; a browser that drew a part at rest
            // instead (initial false) would not match that HTML, a hydration
            // mismatch on the style attribute.
            expect(src, file).not.toMatch(/initial=\{\{/);
            const initials = src.match(/\binitial=(\{[^}]*\}|"[^"]*")/g) ?? [];
            expect(initials.length, file).toBeGreaterThan(0);
            for (const one of initials) expect(one, file).toBe('initial="hidden"');
            // Once the preference is known, reduced motion settles every entrance at once.
            const animates = src.match(/\banimate=\{[^}]*\}/g) ?? [];
            expect(animates.length, file).toBe(initials.length);
            for (const one of animates) {
                expect(one, file).toMatch(/^animate=\{(reduceMotion \? 'visible' : undefined|settleAt\(reduceMotion\)|animate)\}$/);
            }
        }
        expect(readCode(MOTION)).toContain('const animate = settleAt(reduceMotion);');
        // Until then the stylesheet holds every sk-in part at rest under the
        // preference, from the first paint; only !important beats the inline style.
        const reduced = main.slice(main.indexOf('@media (prefers-reduced-motion: reduce)'), main.indexOf('@media print'));
        expect(reduced).toMatch(/\.sk-in \{\s*opacity: 1 !important;\s*transform: none !important;\s*\}/);
    });

    it('fades a picture frame without a transform, and walks the stage only when motion is allowed', () => {
        const motion = readCode(MOTION);
        const fade = /const fade = \{([\s\S]*?)\n\};/.exec(motion)?.[1] ?? '';
        expect(fade).toContain('opacity');
        expect(fade).not.toMatch(/\b(x|y|scale|rotate)\s*:/);
        const stage = readCode(STAGE);
        const fadeIn = /const fadeIn = \{([\s\S]*?)\n\};/.exec(stage)?.[1] ?? '';
        expect(fadeIn).toContain('opacity');
        expect(fadeIn).not.toMatch(/\b(x|y|scale|rotate)\s*:/);
        // Null means "not known yet", which must not start the walk.
        expect(stage).toContain('if (reduceMotion !== false || !isInView || isHeld || total < 2) return undefined;');
        expect(stage.indexOf('useReducedMotion()')).toBeLessThan(stage.indexOf('if (total === 0) return null'));
        // Pointing at or tabbing into the rows holds the stage.
        expect(stage).toMatch(/onMouseEnter=\{\(\) => setIsHeld\(true\)\}/);
        expect(stage).toMatch(/onFocus=\{\(\) => setIsHeld\(true\)\}/);
        // The tick drawing arms only when motion is allowed (null: not known
        // yet), and never for a table already on screen.
        expect(motion).toContain("if (!card || reduceMotion !== false || typeof IntersectionObserver === 'undefined') return undefined;");
        expect(motion).toMatch(/if \(isSeen\) observer\.disconnect\(\);\s*else setTicks\('wait'\);/);
    });

    it('keeps its phone hooks, leaves decorations off phones and has one berry band', () => {
        for (const hook of ['seeker-hero-search', 'seeker-bento', 'seeker-compare-table', 'seeker-resource-grid']) {
            expect(tsx, hook).toMatch(new RegExp(`className="[^"]*\\b${hook}\\b`));
        }
        expect(readCode(STAGE)).toMatch(/className="[^"]*\bseeker-types-grid\b/);
        for (const decoration of ['sk-hero__frame', 'sk-bubble', 'sk-cta__shapes', 'sk-tools__spot']) {
            expect(tsx, decoration).toMatch(new RegExp(`className="${decoration}"[^>]*data-phone-hide=""`));
        }
        expect(readCode(STAGE)).toMatch(/className="sk-in sk-set__stage-col"\s+data-phone-hide=""/);
        expect(tsx.match(/sk-band--berry/g)).toHaveLength(1);
    });
});
