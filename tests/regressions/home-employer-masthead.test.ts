/**
 * The homepage employer strip is the owner's pick "C. Masthead" (2026-12-09):
 * on the blush band with no box, a centred label ("N roles from teams like
 * these", the figure in berry), then one sliding rail of employer names set
 * large in the site's serif, each with its open roles raised in berry and a
 * solid berry leaf between two names.
 *
 * Since 2026-12-17 a pause key sits between the label and the rail: it stops
 * the moving names for the visit and names the track it controls.
 *
 * Pinned here:
 *   1. the structure: the label, the pause key, then a track of two passes of
 *      the same names, a leaf before every name, and nothing of the sticker
 *      look;
 *   2. the figure: the live total, with a thousands separator and a plus;
 *   3. the links: each goes where buildEmployerChips said, and a keyboard or
 *      screen reader meets each employer once (the echo pass and any repeat
 *      of a short list are hidden and out of the tab order);
 *   4. the motion: a seamless slide at the mock-up's slow pace, paused under
 *      the pointer, on keyboard focus and by the pause key, still under
 *      reduced motion;
 *   5. the layout: nothing scrolls sideways, and a focus ring fits the track.
 */
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/lib/site-stats', () => ({ getSiteStats: vi.fn() }));

import { prisma } from '@/lib/prisma';
import { getSiteStats } from '@/lib/site-stats';
import ClayDoughStrip, { MASTHEAD_CSS, MIN_RAIL_NAMES, type EmployerChip } from '@/components/ClayDoughStrip';
import EmployerTrustSection, { employerStripFigure } from '@/components/EmployerTrustSection';

type Mock = ReturnType<typeof vi.fn>;
const m = (fn: unknown) => fn as Mock;

const CHIPS: EmployerChip[] = [
    { name: 'Ash Clinic', count: 1204, href: '/companies/ash-clinic' },
    { name: 'Birch Health', count: 9, href: '/companies/birch-health' },
    { name: 'Cedar Care', count: 1, href: '/jobs?q=Cedar%20Care' },
];

const render = (employers: EmployerChip[], jobCountDisplay?: string) =>
    renderToStaticMarkup(createElement(ClayDoughStrip, { employers, jobCountDisplay }));

/** Every <a> start tag, in document order. */
const anchors = (html: string) => [...html.matchAll(/<a\b[^>]*>/g)].map(([tag]) => tag);
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const href = (tag: string) => attr(tag, 'href');

/** The rail's passes in order: whether each is hidden whole, and its links. */
function passes(html: string) {
    return html
        .split('<div class="emh-pass"')
        .slice(1)
        .map((chunk) => ({ hidden: chunk.startsWith(' aria-hidden="true"'), links: anchors(chunk) }));
}

/* Reading the stylesheet. */

/** The text inside the braces of the block that opens at `header`. */
function blockAfter(css: string, header: string): string {
    const open = css.indexOf('{', css.indexOf(header));
    expect(css.indexOf(header), header).toBeGreaterThanOrEqual(0);
    let depth = 1;
    let i = open + 1;
    for (; depth > 0 && i < css.length; i++) {
        if (css[i] === '{') depth++;
        else if (css[i] === '}') depth--;
    }
    return css.slice(open + 1, i - 1);
}

const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The declarations of the first rule whose selector list ends in exactly
 * `selector`: it opens a line or follows a comma, so `.emh-nm` never finds
 * the descendant `.emh-item:hover .emh-nm`.
 */
function ruleIn(css: string, selector: string): string {
    const found = css.match(new RegExp(`(?:^[ \\t]*|,\\s*)${escapeRe(selector)}\\s*\\{([^}]*)\\}`, 'm'));
    expect(found, `rule ${selector}`).not.toBeNull();
    return found![1];
}

/** A declaration's first number, as in `height: 80px` or `padding: 10px 2px`. */
function num(declarations: string, property: string): number {
    const found = declarations.match(new RegExp(`(?:^|[\\s;{])${escapeRe(property)}:\\s*(-?[\\d.]+)`));
    expect(found, property).not.toBeNull();
    return Number(found![1]);
}

const BASE = MASTHEAD_CSS.slice(0, MASTHEAD_CSS.indexOf('@media'));
const PHONE = blockAfter(MASTHEAD_CSS, '@media (max-width: 760px)');
const REDUCED = blockAfter(MASTHEAD_CSS, '@media (prefers-reduced-motion: reduce)');
const rule = (selector: string) => ruleIn(BASE, selector);
const phoneRule = (selector: string) => ruleIn(PHONE, selector);

describe('the employer masthead: structure', () => {
    it('sets the label, then a track of two passes, on the blush band with no box', () => {
        const html = render(CHIPS, '2,300+');
        expect(html).toContain('<section class="emh" aria-label="Employers currently hiring">');
        expect(html).toContain('<p class="emh-label"><span class="emh-num">2,300+</span> roles from teams like these</p>');
        expect(html).toMatch(/<div id="emh-employer-rail" class="emh-track"><div class="emh-lane" style="--emh-names:\d+"><div class="emh-pass">/);
        expect(passes(html)).toHaveLength(2);
        // The pause key sits between the label and the track, and names the track it stops.
        const label = html.indexOf('<p class="emh-label">');
        const key = html.indexOf('class="eds-pause"');
        const track = html.indexOf('class="emh-track"');
        expect(label).toBeGreaterThanOrEqual(0);
        expect(key).toBeGreaterThan(label);
        expect(track).toBeGreaterThan(key);
        expect(html.slice(key, track)).toContain('aria-controls="emh-employer-rail"');
        // The band is the only surface: blush, with no frame, border, corner or shadow.
        const band = rule('.emh');
        expect(band).toMatch(/background: #FBE3EC;/);
        expect(band).not.toMatch(/border|radius|shadow/);
        expect(html).not.toContain('emp-band');
    });

    it('puts a solid berry leaf, hidden from assistive tech, before every name', () => {
        const html = render(CHIPS, '2,300+');
        const leaves = html.match(/<span class="emh-sep" aria-hidden="true"><svg aria-hidden="true"/g) ?? [];
        expect(leaves).toHaveLength(anchors(html).length);
        expect(html).toContain('fill="currentColor"');
        expect(rule('.emh-sep')).toMatch(/color: #B8185F;/);
    });

    it('sets each name large in the site serif, its count small, berry and raised to the top of the line', () => {
        expect(render(CHIPS, '2,300+')).toContain('<span class="emh-nm">Ash Clinic</span> <span class="emh-ct">1,204</span>');
        expect(rule('.emh-nm')).toMatch(/font-family: var\(--font-heading\);/);
        expect(num(rule('.emh-nm'), 'font-size')).toBe(40);
        expect(num(phoneRule('.emh-nm'), 'font-size')).toBe(30);
        expect(rule('.emh-item')).toMatch(/align-items: flex-start;/);
        expect(rule('.emh-ct')).toMatch(/color: #B8185F;/);
        expect(num(rule('.emh-ct'), 'font-size')).toBe(15);
    });

    it('says "Teams hiring NPs right now" when there is no figure, and draws nothing for no employers', () => {
        expect(render(CHIPS)).toContain('<p class="emh-label">Teams hiring NPs right now</p>');
        expect(render([], '2,300+')).toBe('');
    });

    it('keeps nothing of the sticker look: no tilt, lift, offset shadow, graph paper, capitals, border or underline', () => {
        expect(MASTHEAD_CSS).not.toMatch(/rotate|translateY|scale\(/);
        expect(MASTHEAD_CSS).not.toMatch(/box-shadow:\s*-?\d+px\s+-?\d+px\s+0/);
        expect(MASTHEAD_CSS).not.toMatch(/#7A1C2B|background-size|text-transform|underline/i);
        expect(MASTHEAD_CSS).not.toMatch(/\bborder(-(top|right|bottom|left|width|style|color))?:/);
    });
});

describe('the employer masthead: the figure in the label', () => {
    it('is the live total with a thousands separator, rounded down to the hundred with a plus past a thousand', () => {
        expect(employerStripFigure(12_345)).toBe('12,300+');
        expect(employerStripFigure(2_350)).toBe('2,300+');
        expect(employerStripFigure(1_001)).toBe('1,000+');
        expect(employerStripFigure(1_000)).toBe('1,000');
        expect(employerStripFigure(638)).toBe('638');
    });

    it('comes from the site stats, above the employers with the most live jobs, each linked where the builder says', async () => {
        m(getSiteStats).mockResolvedValue({ totalJobs: 2_350, totalCompanies: 40, totalSubscribers: 0 });
        m(prisma.job.groupBy).mockResolvedValue([
            { companyId: 'ash', _count: { companyId: 7 } },
            { companyId: 'cedar', _count: { companyId: 2 } },
        ]);
        m(prisma.company.findMany).mockResolvedValue([
            { id: 'ash', name: 'Ash Clinic', normalizedName: 'ash clinic' },
            { id: 'cedar', name: 'Cedar Care', normalizedName: 'cedar care' },
        ]);
        const html = renderToStaticMarkup(await EmployerTrustSection());
        expect(html).toContain('<span class="emh-num">2,300+</span> roles from teams like these');
        const reachable = passes(html)[0].links.filter((tag) => attr(tag, 'tabindex') !== '-1');
        // A profile at its index gate, a keyword search below it.
        expect(reachable.map(href)).toEqual(['/companies/ash-clinic', '/jobs?q=Cedar%20Care']);
        expect(reachable.map((tag) => attr(tag, 'aria-label'))).toEqual(['Ash Clinic, 7 open roles', 'Cedar Care, 2 open roles']);
    });
});

describe('the employer masthead: links', () => {
    it('reach each employer once, in order, where the builder said; every echo is hidden and out of the tab order', () => {
        const [first, echo] = passes(render(CHIPS, '2,300+'));
        expect(first.hidden).toBe(false);
        expect(echo.hidden).toBe(true);
        const reachable = first.links.filter((tag) => attr(tag, 'tabindex') !== '-1');
        expect(reachable.map(href)).toEqual(CHIPS.map((chip) => chip.href));
        expect(reachable.map((tag) => attr(tag, 'aria-label'))).toEqual([
            'Ash Clinic, 1,204 open roles',
            'Birch Health, 9 open roles',
            'Cedar Care, 1 open role',
        ]);
        expect(reachable.some((tag) => tag.includes('aria-hidden'))).toBe(false);
        // The reachable names lead the first pass; everything after them repeats.
        expect(first.links.slice(0, CHIPS.length)).toEqual(reachable);
        const echoes = [...first.links.slice(CHIPS.length), ...echo.links];
        expect(echoes.length).toBeGreaterThan(0);
        for (const tag of echoes) {
            expect(attr(tag, 'tabindex')).toBe('-1');
            expect(attr(tag, 'aria-hidden')).toBe('true');
        }
    });

    it('repeat a short list whole until a pass is long enough to loop without a gap', () => {
        const html = render(CHIPS, '2,300+');
        const [first, echo] = passes(html);
        expect(first.links.length).toBeGreaterThanOrEqual(MIN_RAIL_NAMES);
        expect(first.links.length % CHIPS.length).toBe(0);
        expect(first.links.map(href)).toEqual(first.links.map((_, i) => CHIPS[i % CHIPS.length].href));
        expect(echo.links.map(href)).toEqual(first.links.map(href));
        expect(html).toContain(`style="--emh-names:${first.links.length}"`);
    });

    it('carry a long list once a pass, every name reachable', () => {
        const many = Array.from({ length: 25 }, (_, i) => ({ name: `Employer ${i + 1}`, count: 40 - i, href: `/companies/employer-${i + 1}` }));
        const html = render(many, '9,900+');
        const [first] = passes(html);
        expect(first.links).toHaveLength(25);
        expect(first.links.every((tag) => attr(tag, 'tabindex') === undefined)).toBe(true);
        expect(html).toContain('style="--emh-names:25"');
    });

    it('show each employer once, whatever its case or outer spaces', () => {
        const html = render([...CHIPS, { name: ' ash CLINIC ', count: 2, href: '/jobs?q=ash' }], '2,300+');
        expect(html).not.toContain('href="/jobs?q=ash"');
    });
});

describe('the employer masthead: motion', () => {
    it('slides by exactly one pass, so the second takes the first one\'s place without a seam', () => {
        expect(MASTHEAD_CSS).toMatch(/@keyframes emh-slide \{\s*from \{ transform: translateX\(0\); \}\s*to \{ transform: translateX\(-50%\); \}\s*\}/);
        expect(rule('.emh-lane')).toMatch(/animation: emh-slide 90s linear infinite;/);
    });

    it('keeps the mock-ups\' slow pace for any number of names (five names in 90s, or 60s on a phone)', () => {
        expect(rule('.emh-lane')).toContain('animation-duration: calc(var(--emh-names, 5) * 18s);');
        expect(phoneRule('.emh-lane')).toContain('animation-duration: calc(var(--emh-names, 5) * 12s);');
    });

    it('pauses while the pointer is on the rail or one of its links has keyboard focus', () => {
        expect(rule('.emh-track:focus-within .emh-lane')).toMatch(/animation-play-state: paused;/);
        expect(BASE).toMatch(/\.emh-track:hover \.emh-lane,\s*\.emh-track:focus-within \.emh-lane \{/);
    });

    it('pauses while the pause key is pressed', () => {
        expect(BASE).toMatch(/\.emh:has\(\.eds-pause\[aria-pressed='true'\]\) \.emh-lane,\s*\.emh-track:hover \.emh-lane,/);
    });

    it('stands still under reduced motion', () => {
        expect(ruleIn(REDUCED, '.emh-lane')).toMatch(/animation: none;/);
        // The reduced-motion block comes last, so no later rule starts the rail again.
        expect(MASTHEAD_CSS.lastIndexOf('@media')).toBe(MASTHEAD_CSS.indexOf('@media (prefers-reduced-motion: reduce)'));
    });
});

describe('the employer masthead: layout', () => {
    it('never scrolls the page sideways: the rail is laid out of flow and clipped by its track', () => {
        expect(rule('.emh-track')).toMatch(/position: relative;/);
        expect(rule('.emh-track')).toMatch(/overflow: hidden;/);
        expect(rule('.emh-lane')).toMatch(/position: absolute;/);
        // The label is the one other line, and it wraps on a narrow phone.
        expect(rule('.emh-label')).not.toMatch(/nowrap|width/);
        expect(MASTHEAD_CSS).not.toMatch(/100vw|margin:\s*-|min-width/);
    });

    it('fades both ends of the rail into the band, wide on a computer and narrow on a phone', () => {
        expect(rule('.emh-track')).toContain('mask-image: linear-gradient(to right, transparent 0, #000 110px, #000 calc(100% - 110px), transparent 100%);');
        expect(phoneRule('.emh-track')).toContain('mask-image: linear-gradient(to right, transparent 0, #000 20px, #000 calc(100% - 20px), transparent 100%);');
    });

    it('leaves room in the track for a link\'s whole focus ring, on a computer and on a phone', () => {
        const focus = rule('.emh-item:focus-visible');
        expect(focus).toMatch(/outline: 3px solid #B8185F;/);
        // The site's global focus ring is a box shadow; the rail draws its own.
        expect(focus).toMatch(/box-shadow: none;/);
        const ring = num(focus, 'outline-offset') + num(focus, 'outline');
        const lineHeight = num(rule('.emh-nm'), 'line-height');
        const sizes = [
            { track: rule('.emh-track'), name: rule('.emh-nm'), item: rule('.emh-item') },
            { track: phoneRule('.emh-track'), name: phoneRule('.emh-nm'), item: phoneRule('.emh-item') },
        ];
        for (const { track, name, item } of sizes) {
            const itemHeight = num(name, 'font-size') * lineHeight + 2 * num(item, 'padding');
            expect((num(track, 'height') - itemHeight) / 2).toBeGreaterThanOrEqual(ring);
        }
    });
});
