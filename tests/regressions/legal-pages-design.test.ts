/**
 * The legal and policy pages' one reading style (design pass, 2026-12-08).
 *
 * /privacy, /terms, /accessibility, /security, /sub-processors, /do-not-sell
 * and /data-request left their clay card and painted hero picture for
 * components/legal/LegalKit.tsx: a hero with the page's own icon on its own
 * mat (its one picture; 2026-12-09: the three small shapes beside it were
 * dropped), a white reading band with an index beside a column of about 70
 * characters, and an end band on a tint.
 *
 * These pins take over from the ones that held the old look:
 *   - tests/regressions/phone-layout.test.ts: the card's phone padding (the
 *     column now sits in the band box, which has no card padding to give back);
 *   - tests/regressions/phone-restructure.test.ts: the hero grid's one column
 *     where its picture is left out (the mat is left out at the same width,
 *     and the words grow into the whole row).
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { brand } from '@/config/brand';

vi.mock('next/link', () => ({
    default: ({ href, children, prefetch, ...rest }: { href: string; children?: unknown; prefetch?: boolean }) => {
        // A real <a> takes no prefetch attribute.
        void prefetch;
        return createElement('a', { href, ...rest }, children as never);
    },
}));

import AccessibilityPage from '@/app/accessibility/page';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

const PAGES = [
    'app/privacy/page.tsx',
    'app/terms/page.tsx',
    'app/accessibility/page.tsx',
    'app/security/page.tsx',
    'app/sub-processors/page.tsx',
    'app/do-not-sell/page.tsx',
    'app/data-request/page.tsx',
] as const;

const kit = read('components/legal/LegalKit.tsx');
const css = kit.slice(kit.indexOf('const LEGAL_CSS = `'));

/** The body of the rule whose selector list is exactly `selector`. */
function rule(selector: string): string {
    const at = css.indexOf(`\n${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
}

/** The page's hero: its icon (a BerryIcon name or a BerryIconSvg drawing) and its mat. */
function hero(rel: string): { icon: string | undefined; mat: string | undefined } {
    const src = read(rel);
    const at = src.indexOf('<LegalHero ');
    const tag = src.slice(at, src.indexOf('\n', at));
    return {
        icon: /<BerryIcon name="([a-z-]+)"/.exec(tag)?.[1] ?? /\}>\{(\w+)\}<\/BerryIconSvg>/.exec(tag)?.[1],
        mat: /\bmat="([a-z-]+)"/.exec(tag)?.[1],
    };
}

/** The "On this page" entries: each `{ id: '…', title: '…' }` of the page's *_SECTIONS list. */
function indexEntries(src: string): { id: string; title: string }[] {
    const list = /const \w+_SECTIONS\b[^=]*= \[([\s\S]*?)\n\];/.exec(src)?.[1] ?? '';
    const entries = [...list.matchAll(/\{ id: '([^']+)', title: (['"])(.+?)\2 \}/g)].map((m) => ({ id: m[1], title: m[3] }));
    expect(entries.length, 'every entry of the list is read').toBe((list.match(/\{ id: /g) ?? []).length);
    return entries;
}

/** JSX text as it reads: tags dropped, entities decoded, whitespace collapsed. */
function words(jsx: string): string {
    return jsx
        .replace(/<[^<>]*>/g, ' ')
        .replace(/&apos;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ');
}

describe('legal pages: one reading style', () => {
    it.each(PAGES)('%s leads with the kit hero: its own icon on a mat, no painted picture', (rel) => {
        const src = read(rel);
        expect(src).toContain("from '@/components/legal/LegalKit'");
        expect(src).toMatch(/<LegalHero icon=\{<BerryIcon(?:Svg)? /);
        expect(src).toMatch(/<h1 className="lg-h1/);
        expect(src).not.toContain("from 'next/image'");
        expect(src).not.toContain('page-card');
    });

    it.each(PAGES.filter((rel) => /className="lg-index[ "]/.test(read(rel))))(
        '%s: every "On this page" entry jumps to the heading it names',
        (rel) => {
            const src = read(rel);
            const entries = indexEntries(src);
            expect(entries.length, rel).toBeGreaterThanOrEqual(3);
            expect(src).toMatch(/_SECTIONS\.map\(\(s\) => \(/);
            for (const { id, title } of entries) {
                // The anchor is a heading's id, a section's id, or the end band's titleId.
                const at = src.search(new RegExp(`\\b(?:id|titleId)="${id}"`));
                expect(at, `${rel}: #${id}`).toBeGreaterThan(-1);
                expect(words(src.slice(at, at + 600)), `${rel}: #${id}`).toContain(title);
            }
        },
    );

    it('lists every sub-processor in the index, each jumping to its own entry', () => {
        const src = read('app/sub-processors/page.tsx');
        // The index entry and the vendor's section take the same anchor, made from the name.
        expect(src).toMatch(/SUB_PROCESSORS\.map\(\(sp\) => \(\s*<li key=\{sp\.name\}>\s*<a href=\{`#\$\{vendorId\(sp\.name\)\}`\}/);
        expect(src).toContain('<section key={sp.name} id={vendorId(sp.name)} className="lg-vendor">');
        expect(src).toContain(".toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')");
        // ...and no two vendors share one.
        const list = src.slice(src.indexOf('export const SUB_PROCESSORS'), src.indexOf('\n];', src.indexOf('export const SUB_PROCESSORS')));
        const names = [...list.matchAll(/^ {8}name: '([^']+)',$/gm)].map((m) => m[1]);
        expect(names.length).toBe((list.match(/^ {4}\{$/gm) ?? []).length);
        const ids = names.map((n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''));
        expect(new Set(ids).size).toBe(names.length);
    });

    it('gives every page an icon and a mat of its own', () => {
        const heroes = PAGES.map(hero);
        for (const [i, h] of heroes.entries()) {
            expect(h.icon, PAGES[i]).toBeTruthy();
            expect(h.mat, PAGES[i]).toBeTruthy();
        }
        expect(new Set(heroes.map((h) => h.icon)).size).toBe(PAGES.length);
        expect(new Set(heroes.map((h) => h.mat)).size).toBe(PAGES.length);
    });

    it('leaves the icon mat out on a phone, where the words then take the whole row', () => {
        const globals = read('app/globals.css');
        expect(/@media \(max-width: (\d+)px\) \{\s*\[data-phone-hide\]/.exec(globals)?.[1]).toBe('760');
        expect(kit).toContain('<div className={MAT_CLASS[shape]} data-mat={mat} data-phone-hide="" aria-hidden="true">');
        expect(rule('.lg-hero-inner')).toMatch(/flex-wrap:\s*wrap/);
        expect(rule('.lg-hero-copy')).toMatch(/flex:\s*1 1 \d+px/);
    });

    it('draws one picture beside the hero words, and keeps every icon at 72 pixels or less', () => {
        // Owner, 2026-12-09: the round, dot and leaf that stood beside the mat
        // crowded the words, and the icons were too big.
        expect(kit).not.toMatch(/lg-(?:wall|round|dot|leaf)\b/);
        const heroJsx = kit.slice(kit.indexOf('export function LegalHero'), kit.indexOf('export function IndexLabel'));
        expect([...heroJsx.matchAll(/aria-hidden="true"/g)].length).toBe(1);
        // The mat is at most its clamp's top width, the drawing a share of it.
        const matMax = Number(/\n\s*width:\s*clamp\(\d+px, [\d.]+vw, (\d+)px\);/.exec(rule('.lg-mat'))?.[1]);
        const share = Number(/width:\s*(\d+)%/.exec(rule('.lg-mat .bi'))?.[1]);
        expect(matMax).toBeGreaterThan(0);
        expect(share).toBeGreaterThan(0);
        expect((matMax * share) / 100).toBeLessThanOrEqual(72);
        expect(rule('.lg-end-mat .bi')).toMatch(/width:\s*56px;\s*height:\s*56px;/);
        for (const rel of PAGES) {
            const src = read(rel);
            for (const tag of ['<LegalHero ', '<LegalEnd ']) {
                const at = src.indexOf(tag);
                if (at < 0) continue;
                expect(src.slice(at, src.indexOf('\n', at)), `${rel} ${tag}`).toMatch(tag === '<LegalHero ' ? /size=\{72\}/ : /size=\{56\}/);
            }
        }
    });

    it('marks a link in running words by colour and weight, never an underline', () => {
        // Colour alone does not tell a link from its words (WCAG 1.4.1).
        const link = rule('.lg-summary a:not([class]), .lg-prose a:not([class]), .lg-end-body a:not([class])');
        expect(link).toContain('color: #B8185F;');
        expect(link).toMatch(/font-weight:\s*600;/);
        expect(link).toMatch(/text-decoration:\s*none;/);
        expect(css).not.toMatch(/text-decoration(?:-line)?:\s*underline|text-underline-offset|text-decoration-thickness/);
    });

    it('sets every band in the band box and the reading column at about 70 characters', () => {
        for (const band of ['.lg-read', '.lg-end']) {
            expect(rule(band), band).toMatch(/padding:\s*var\(--be-band-pad-y\) var\(--be-band-gutter\)/);
        }
        for (const inner of ['.lg-hero-inner', '.lg-read-inner', '.lg-end-inner']) {
            expect(rule(inner), inner).toMatch(/max-width:\s*var\(--be-band-max\)/);
        }
        expect(rule('.lg-read-inner')).toMatch(/grid-template-columns:\s*minmax\(0, 37em\)/);
        expect(rule('.lg-read-inner')).toMatch(/font-size:\s*17px/);
    });

    it('keeps its styles in one static string', () => {
        expect(css).not.toContain('${');
        expect(kit).toContain('<style>{LEGAL_CSS}</style>');
    });

    it('plays its one entrance only for those who allow motion, nothing cycles, and print stays still', () => {
        expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.lg-mat \{ animation:/);
        expect(css).not.toMatch(/infinite/);
        expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^@]*transition: none/);
        expect(css).toMatch(/@media print \{[^@]*animation: none/);
    });

    it('restyles the two forms without touching what they do or send', () => {
        const request = read('app/data-request/page.tsx');
        expect(request).toContain('<form onSubmit={onSubmit} className="lg-form">');
        expect(request).toContain("fetch('/api/data-request', {");
        for (const name of ['email', 'fullName', 'type', 'jurisdiction', 'description']) {
            expect(request, name).toContain(`name="${name}"`);
        }
        expect(request).toContain('readOnly={!!authEmail}');
        expect(request).toContain('disabled={submitting}');
        const optOut = read('app/do-not-sell/page.tsx');
        expect(optOut).toContain('onClick={handleOptOut}');
        expect(optOut).toMatch(/denyAllConsent\(\);\s*updateConsentByCategories\(ALL_DENIED\);\s*await setConsentCategories\(ALL_DENIED\);\s*setOptedOut\(true\);/);
    });

    it('stays safe for the client form pages: it never imports the whole icon family', () => {
        expect(kit).not.toMatch(/^\s*['"]use client['"]/m);
        expect(kit).not.toMatch(/from '@\/components\/berry\/BerryIcon'/);
    });
});

/**
 * Fix round 2 (2026-12-08 night): where the pages meet the header and the
 * footer, the date chip that wraps on a phone, and the security end band.
 */
describe('legal pages: under the header, over the footer', () => {
    it('starts every legal hero right under the header, as /privacy does', () => {
        // components/MainContent.tsx pads every route but its BARE_ROUTES by
        // 64px, so /security, /accessibility, /sub-processors, /do-not-sell and
        // /data-request started 64px lower than /privacy and /terms.
        const main = read('components/MainContent.tsx');
        const bare = [...(/const BARE_ROUTES = \[([^\]]*)\]/.exec(main)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
        const reading = PAGES.filter((rel) => read(rel).includes('<LegalHero '));
        expect(reading.length).toBe(PAGES.length);
        for (const rel of reading) {
            const route = rel.replace(/^app/, '').replace(/\/page\.tsx$/, '');
            expect(bare.some((r) => route.startsWith(r)), route).toBe(true);
        }
    });

    it("runs the end band under the footer's rounded corners, and ends every page that draws it", () => {
        // The footer rises by the pull (components/Footer.tsx) and the band pads
        // its foot by the same, so the corners sit on the band's tint and the
        // footer covers only padding.
        const pull = /--site-footer-pull:\s*-(\d+)px;/.exec(rule(':root:has(.lg-end)'))?.[1];
        expect(pull).toMatch(/^\d+$/);
        expect(rule('.lg-end')).toContain(`padding: var(--be-band-pad-y) var(--be-band-gutter) calc(var(--be-band-pad-y) + ${pull}px);`);
        // Print sets the band's padding to 12px, so the footer goes back below it.
        expect(css).toMatch(/@media print \{[^@]*:root:has\(\.lg-end\) \{ --site-footer-pull: 0px; \}/);
        // The pull is safe only while nothing follows the band.
        const ending = PAGES.filter((rel) => read(rel).includes('<LegalEnd '));
        expect(ending.length).toBeGreaterThanOrEqual(6);
        for (const rel of ending) expect(read(rel), rel).toMatch(/<\/LegalEnd>\s*<\/>\s*\);\s*\}\s*$/);
    });

    it('draws the date as a pill on one line and as a block with soft corners once it wraps', () => {
        const date = rule('.lg-date');
        const px = (prop: string) => Number(new RegExp(`\\n\\s*${prop}:\\s*([\\d.]+)px;`).exec(date)?.[1]);
        const radius = px('border-radius');
        const minHeight = px('min-height');
        const padY = Number(/\n\s*padding:\s*([\d.]+)px [\d.]+px;/.exec(date)?.[1]);
        const border = Number(/\n\s*border:\s*([\d.]+)px solid/.exec(date)?.[1]);
        const line = Number(/\n\s*line-height:\s*([\d.]+);/.exec(date)?.[1]) * px('font-size');
        for (const value of [radius, minHeight, padY, border, line]) expect(value).toBeGreaterThan(0);
        // One line (border box: border, padding, one line) fits the minimum
        // height, and the radius is half of it: a pill.
        expect(2 * border + 2 * padY + line).toBeLessThanOrEqual(minHeight);
        expect(2 * radius).toBe(minHeight);
        // Two lines (the accessibility date at 390px) leave straight sides at
        // least as long as a corner: a block, not a stretched pill.
        expect(2 * border + 2 * padY + 2 * line - 2 * radius).toBeGreaterThanOrEqual(radius);
    });

    it('runs a reading band that ends its page under the footer too, where nothing follows it', () => {
        // /data-request has no end band: its white reading band is the last one,
        // and the footer's corners showed the cream page ground beside it.
        const pull = /--site-footer-pull:\s*-(\d+)px;/.exec(rule(':root:has(.lg-read--end)'))?.[1];
        expect(pull).toMatch(/^\d+$/);
        expect(rule('.lg-read--end')).toContain(`padding-bottom: calc(var(--be-band-pad-y) + ${pull}px);`);
        expect(css).toMatch(/@media print \{[^@]*:root:has\(\.lg-read--end\) \{ --site-footer-pull: 0px; \}/);
        const ending = PAGES.filter((rel) => read(rel).includes('lg-read--end'));
        expect(ending).toEqual(['app/data-request/page.tsx']);
        for (const rel of ending) {
            const src = read(rel);
            const open = 'className="lg-read lg-read--end"';
            const at = src.indexOf(open);
            expect(at, rel).toBeGreaterThan(-1);
            // Read from the end of the band's own opening tag: no band opens after it.
            const after = src.slice(at + open.length);
            expect(src, rel).not.toContain('<LegalEnd ');
            expect(after, rel).not.toMatch(/className="lg-(?:read|end)[ "]/);
        }
    });

    it('names each address once in the accessibility end band', () => {
        // Every public address is support@ (config/brand.ts): the band asked for
        // reports at it and then offered it again as the place to escalate to.
        const html = renderToStaticMarkup(createElement(AccessibilityPage) as ReactElement);
        const start = html.indexOf('id="report-a-barrier"');
        const end = html.indexOf('id="standards-and-related-policies"');
        expect(start).toBeGreaterThan(-1);
        expect(end).toBeGreaterThan(start);
        const shown = [...html.slice(start, end).matchAll(/href="mailto:([^"]+)"/g)].map((m) => m[1]);
        expect(shown.length).toBeGreaterThan(0);
        expect(new Set(shown).size).toBe(shown.length);
    });

    it('names each address once in the security end band', () => {
        // Every public address is support@ (config/brand.ts). The band gave it in
        // its first sentence, then again for privacy questions and for security
        // reports: one address three times.
        const src = read('app/security/page.tsx');
        const band = src.slice(src.indexOf('<LegalEnd '), src.indexOf('</LegalEnd>'));
        const shown = [...band.matchAll(/(?<!\$)\{brand\.email\.(\w+)\}/g)].map(
            (m) => brand.email[m[1] as keyof typeof brand.email],
        );
        expect(shown.length).toBeGreaterThan(0);
        expect(new Set(shown).size).toBe(shown.length);
    });
});
