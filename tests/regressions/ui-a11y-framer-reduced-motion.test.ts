/**
 * Regression guard for B60 (framer-motion half) — JS-driven entrance
 * animations must honor prefers-reduced-motion.
 *
 * The global gate at the end of app/globals.css switches CSS animations off,
 * but framer-motion writes inline transform/opacity styles from JS, which CSS
 * cannot reach. The mounted framer components (FeaturedJobs on / and
 * /for-job-seekers, EmployerHowItWorks on / and /for-employers, TopStatesList
 * on /) previously ran their y/x entrance variants regardless of the user's
 * motion preference.
 *
 * The first fix used framer's useReducedMotion() hook and `initial={false}`,
 * which drew the parts at rest in the browser. The hook answers null on the
 * server, though, so the server drew them hidden, and a reduced motion
 * browser's first render did not match that HTML: a hydration mismatch on
 * the style attribute (2026-12-08, A6). Now every entrance starts
 * `initial="hidden"` on both sides; each component's own stylesheet holds
 * the parts at rest with !important under the preference and in print, from
 * the first paint; and once the hook knows the preference, `animate` settles
 * them at once. tests/regressions/reduced-motion-hydration-parity.test.ts
 * renders them; these static pins keep the wiring from being silently
 * stripped in a future redesign.
 *
 * (components/HomepageHero.tsx also uses framer variants, through
 * getHeroVariants(reduceMotion); its role line fades in CSS, and a local
 * reduced-motion block stops it on "NP". components/Header.tsx and its phone menu use no
 * animation library at all since the phone restructure of 2026-11-27: the
 * menu drops in with CSS that reduced motion turns off, pinned in
 * tests/regressions/p10-header-nav-a11y.test.ts.)
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { readCode } from '../helpers/source';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const GATED_COMPONENTS = [
    'components/FeaturedJobs.tsx',
    'components/TopStatesList.tsx',
    'components/EmployerHowItWorks.tsx',
];

describe('B60 — framer-motion components honor prefers-reduced-motion', () => {
    it.each(GATED_COMPONENTS)('%s imports useReducedMotion from framer-motion', (rel) => {
        const src = read(rel);
        expect(src).toMatch(/import \{[^}]*useReducedMotion[^}]*\} from 'framer-motion'/);
        expect(src).toContain('const reduceMotion = useReducedMotion()');
    });

    it.each(GATED_COMPONENTS)('%s starts every entrance hidden on both sides and settles it under reduced motion', (rel) => {
        const src = readCode(rel);
        // `initial` never reads the preference, which the server cannot know:
        // every entrance prop is the same string on server and browser.
        expect(src).not.toMatch(/initial=\{\{/);
        const initials = src.match(/\binitial=(\{[^}]*\}|"[^"]*")/g) ?? [];
        expect(initials.length).toBeGreaterThan(0);
        for (const one of initials) expect(one).toBe('initial="hidden"');
        // Once the preference is known, reduced motion settles every entrance…
        const animates = src.match(/\banimate=\{[^}]*\}/g) ?? [];
        expect(animates.length).toBe(initials.length);
        for (const one of animates) expect(one).toMatch(/^animate=\{(reduceMotion \? 'visible' : undefined|settle)\}$/);
        // …and until then the component's stylesheet holds the parts at rest
        // from the first paint (only !important beats framer's inline style).
        expect(src).toMatch(/@media print, \(prefers-reduced-motion: reduce\) \{\s*[^{}]+\{\s*opacity: 1 !important;\s*transform: none !important;\s*\}\s*\}/);
    });

    it('TopStatesList calls the hook before its early return (rules of hooks)', () => {
        const src = read('components/TopStatesList.tsx');
        const hookIdx = src.indexOf('useReducedMotion()');
        const earlyReturnIdx = src.indexOf('if (!states.length) return null');
        expect(hookIdx).toBeGreaterThan(-1);
        expect(earlyReturnIdx).toBeGreaterThan(-1);
        expect(hookIdx).toBeLessThan(earlyReturnIdx);
    });

    it('EmployerHowItWorks runs no endless motion, and gates its hover motion', () => {
        const src = read('components/EmployerHowItWorks.tsx');
        // The Berry Editorial band (2026-12-07) dropped the pulsing step dot,
        // so nothing in the band loops…
        expect(src).not.toMatch(/infinite/);
        expect(src).not.toContain('@keyframes');
        // …and the component-scoped stylesheet stills every transition it
        // owns: the button's lift, the stage picture and words swapping in,
        // the step tabs, the timer bar behind the step in turn, the numbers.
        expect(src).toMatch(
            /@media \(prefers-reduced-motion: reduce\) \{\s*\.ehw-cta, \.ehw-arrow, \.ehw-pic, \.ehw-text, \.ehw-tab, \.ehw-tab::before, \.ehw-num \{ transition: none; \}\s*\.ehw-cta:hover, \.ehw-cta:active, \.ehw-cta:hover \.ehw-arrow \{ transform: none; \}\s*\}/,
        );
    });

    it('EmployerHowItWorks steps take turns by themselves only when motion is allowed', () => {
        const src = read('components/EmployerHowItWorks.tsx');
        // `=== false`, not `!reduceMotion`: the hook answers null until it
        // knows the preference, and an unknown preference must not start
        // the turns. Out of view, under a pointer or focus, or once a person
        // has picked a step, they stop as well.
        expect(src).toContain('const isTimed = hasStage && reduceMotion === false && isInView && !isHeld && !hasPicked;');
        // The timer bar behind the step in turn runs exactly one turn long.
        expect(src).toContain('const CYCLE_MS = 4600;');
        expect(src).toContain('transition: transform 4.6s linear;');
    });

    it('TopStatesList moves through its states by itself only when motion is allowed', () => {
        const src = read('components/TopStatesList.tsx');
        // The same null rule; it also waits while out of view or held.
        expect(src).toContain('if (reduceMotion !== false || !isInView || isHeld || total < 2) return undefined;');
    });
});
