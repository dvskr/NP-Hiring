/**
 * A6 (2026-12-08): for a reader who prefers reduced motion, React reported a
 * hydration mismatch on /, /for-programs and /for-job-seekers. framer's
 * useReducedMotion() answers null on the server, so the server drew every
 * entrance at its start, inline (style="opacity:0;transform:..."), while the
 * browser's first render, which already knew the preference, drew the parts
 * at rest (initial={false}). The attribute that differed was `style`.
 *
 * Rendered, not read from source:
 *   1. every framer entrance on those pages (and the /for-employers bento,
 *      which had the same wiring) renders the same HTML whether the
 *      preference is unknown (the server), reduced, or not reduced, so the
 *      browser's first render always matches the server's;
 *   2. every part the server draws away from its rest (inline opacity 0 or a
 *      transform) carries a class that the page's stylesheet holds at rest
 *      with !important under prefers-reduced-motion and in print, so such a
 *      reader sees it at rest from the first paint and never sees it move.
 *
 * The home hero is checked for parity only: it plays its entrance on load
 * for every reader, and under reduced motion its variants snap to rest with
 * a zero-length transition (components/header-nav-motion.ts).
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { blankComments } from '../helpers/source';

const preference = vi.hoisted(() => ({ reduce: null as boolean | null }));

vi.mock('framer-motion', async (importOriginal) => ({
    ...(await importOriginal<typeof import('framer-motion')>()),
    useReducedMotion: () => preference.reduce,
}));
vi.mock('next/link', () => ({
    default: ({ href, children, prefetch, ...rest }: { href: string; children?: unknown; prefetch?: boolean }) => {
        void prefetch;
        return createElement('a', { href, ...rest }, children as never);
    },
}));
vi.mock('next/image', () => ({
    default: ({ alt }: { alt?: string }) => createElement('img', { alt: alt ?? '' }),
}));
vi.mock('next/navigation', async (importOriginal) => ({
    ...(await importOriginal<typeof import('next/navigation')>()),
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));

import FpReveal from '@/app/for-programs/FpReveal';
import {
    Fade, MotionRoot, RevealItem, RevealList, Rise, Stone, WaveCell, WaveGrid as SeekerWaveGrid,
} from '@/app/for-job-seekers/seeker-motion';
import WorkSettingsStage from '@/app/for-job-seekers/WorkSettingsStage';
import EmployerWaveGrid from '@/app/for-employers/fe-motion';
import FeaturedJobs from '@/components/FeaturedJobs';
import TopStatesList from '@/components/TopStatesList';
import EmployerHowItWorks from '@/components/EmployerHowItWorks';
import HomepageHero from '@/components/HomepageHero';

const ROOT = path.resolve(__dirname, '../../');
const code = (rel: string): string => blankComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

// createElement with the children after the props, as JSX passes them. Typed
// loosely: several components here mark children as required, and the typed
// overloads accept a required child only inside the props object.
const h = createElement as unknown as (type: unknown, props?: object | null, ...children: unknown[]) => ReactElement;
const JOBS = [
    {
        id: 'j1', slug: 'j1-psych-np', title: 'Psychiatric Nurse Practitioner', employer: 'Pinecrest Primary Care',
        location: 'Austin, TX', jobType: 'Full-Time', displaySalary: '$150,000 to $170,000/yr',
        createdAt: '2026-12-01T12:00:00Z', originalPostedAt: null,
    },
    {
        id: 'j2', slug: 'j2-family-np', title: 'Family Nurse Practitioner', employer: 'Riverbend Health',
        location: 'Remote', jobType: 'Part-Time', displaySalary: null,
        createdAt: '2026-11-28T12:00:00Z', originalPostedAt: '2026-11-27T12:00:00Z',
    },
];
const STATES = [
    { name: 'California', count: 120, slug: 'california' },
    { name: 'Texas', count: 90, slug: 'texas' },
];
const SETTINGS = [
    { title: 'Remote', desc: 'Telehealth from home.', href: '/jobs/remote', img: '/images/berry/scenes/remote.webp' },
    { title: 'Inpatient', desc: 'Hospital units.', href: '/jobs/inpatient', img: '/images/berry/scenes/inpatient.webp' },
];

interface Case {
    readonly name: string;
    /** Where the rest holds live; empty for a part checked for parity only. */
    readonly sheets: readonly string[];
    readonly render: () => ReactElement;
}

const CASES: readonly Case[] = [
    {
        name: '/for-programs FpReveal (rise, fade, pop)',
        sheets: ['app/for-programs/for-programs.css'],
        render: () => h('div', null,
            h(FpReveal, { className: 'fp-demo__side' }, 'Words'),
            h(FpReveal, { kind: 'fade', delay: 0.1 }, 'A picture'),
            h(FpReveal, { kind: 'pop', phoneHide: true }, '1')),
    },
    {
        name: '/for-job-seekers seeker-motion',
        sheets: ['app/for-job-seekers/for-job-seekers.css'],
        render: () => h(MotionRoot, null,
            h(Rise, { className: 'sk-head' }, 'Words'),
            h(Fade, null, 'A picture'),
            h(SeekerWaveGrid, { className: 'seeker-bento' },
                h(WaveCell, { step: 0 }, 'One'), h(WaveCell, { step: 1, className: 'sk-cell' }, 'Two')),
            h(RevealList, { ordered: true }, h(RevealItem, null, h(Stone, null, '1'), 'Search')),
            h(RevealList, null, h(RevealItem, { className: 'sk-row' }, 'Apply'))),
    },
    {
        name: '/for-job-seekers WorkSettingsStage',
        sheets: ['app/for-job-seekers/for-job-seekers.css'],
        render: () => h(MotionRoot, null, h(WorkSettingsStage, { settings: SETTINGS })),
    },
    {
        name: '/for-employers bento wave',
        sheets: ['app/for-employers/for-employers.css'],
        render: () => h(EmployerWaveGrid, {
            className: 'bento-grid fe-bento',
            tiles: [
                { id: 'listing', className: 'fe-tile fe-tile--listing', wave: 0, content: 'Listing' },
                { id: 'price', className: 'fe-tile fe-tile--price', wave: 1, content: 'Price' },
            ],
        }),
    },
    {
        name: '/ FeaturedJobs with its steps',
        sheets: ['components/FeaturedJobs.tsx'],
        render: () => h(FeaturedJobs, { jobs: JOBS, showSteps: true }),
    },
    { name: '/ TopStatesList', sheets: ['components/TopStatesList.tsx'], render: () => h(TopStatesList, { states: STATES }) },
    { name: '/ EmployerHowItWorks', sheets: ['components/EmployerHowItWorks.tsx'], render: () => h(EmployerHowItWorks, { promoActive: false }) },
    { name: '/ HomepageHero', sheets: [], render: () => h(HomepageHero, { indexableLandingSlugs: [] }) },
];

function renderWith(reduce: boolean | null, element: () => ReactElement): string {
    preference.reduce = reduce;
    try {
        return renderToStaticMarkup(element());
    } finally {
        preference.reduce = null;
    }
}

/** Every opening tag's class list and inline style. */
function tags(html: string): Array<{ readonly classes: readonly string[]; readonly style: string }> {
    return [...html.matchAll(/<[a-z][a-z0-9-]*((?:\s[^>]*)?)>/g)].map((tag) => ({
        classes: (/(?:^|\s)class="([^"]*)"/.exec(tag[1])?.[1] ?? '').split(/\s+/).filter(Boolean),
        style: /(?:^|\s)style="([^"]*)"/.exec(tag[1])?.[1] ?? '',
    }));
}

/** The rules inside every @media block whose query matches `query`. */
function rulesUnder(css: string, query: RegExp): Array<{ readonly selectors: readonly string[]; readonly decls: string }> {
    const out: Array<{ selectors: string[]; decls: string }> = [];
    for (const media of css.matchAll(/@media([^{]*)\{/g)) {
        if (!query.test(media[1])) continue;
        const start = (media.index ?? 0) + media[0].length;
        let depth = 1;
        let at = start;
        for (; at < css.length && depth > 0; at += 1) {
            if (css[at] === '{') depth += 1;
            else if (css[at] === '}') depth -= 1;
        }
        for (const rule of css.slice(start, at - 1).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            out.push({ selectors: rule[1].split(',').map((s) => s.trim()), decls: rule[2].replace(/\s+/g, ' ') });
        }
    }
    return out;
}

/** True when some rule under the query sets `decl` with !important on a selector the element matches. */
function holds(css: string, query: RegExp, classes: readonly string[], decl: RegExp): boolean {
    return rulesUnder(css, query).some((rule) => decl.test(rule.decls) && rule.selectors.some((selector) => {
        if (selector.includes(':')) return false;
        const last = selector.split(/\s*[>+~]\s*|\s+/).pop() ?? '';
        const needed = [...last.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
        return needed.length > 0 && needed.every((name) => classes.includes(name));
    }));
}

const REDUCED = /prefers-reduced-motion:\s*reduce/;
const PRINT = /(^|[\s,])print\b/;
const OPACITY_HELD = /opacity: 1 !important/;
const TRANSFORM_HELD = /transform: none !important/;

describe('A6: reduced motion never changes the first render of a framer entrance', () => {
    it.each(CASES)('$name renders the same HTML whether the preference is unknown, reduced or not', ({ render }) => {
        const server = renderWith(null, render);
        expect(server.length).toBeGreaterThan(0);
        expect(renderWith(true, render)).toBe(server);
        expect(renderWith(false, render)).toBe(server);
    });

    it.each(CASES.filter((one) => one.sheets.length > 0))(
        '$name: every part drawn away from rest is held at rest under reduced motion and in print',
        ({ render, sheets }) => {
            const css = sheets.map(code).join('\n');
            const away = tags(renderWith(null, render)).filter(({ style }) =>
                /(^|;)\s*opacity:\s*0(;|$)/.test(style) || /(^|;)\s*transform:\s*(?!none)/.test(style));
            // Each case draws at least one entrance, or it checks nothing.
            expect(away.length).toBeGreaterThan(0);
            for (const { classes, style } of away) {
                const label = `${classes.join('.') || '(no class)'} [${style}]`;
                expect(classes.length, label).toBeGreaterThan(0);
                for (const query of [REDUCED, PRINT]) {
                    if (/opacity:\s*0/.test(style)) expect(holds(css, query, classes, OPACITY_HELD), `${label} ${query}`).toBe(true);
                    if (/transform:/.test(style)) expect(holds(css, query, classes, TRANSFORM_HELD), `${label} ${query}`).toBe(true);
                }
            }
        },
    );
});
