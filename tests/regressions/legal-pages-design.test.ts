/**
 * The legal and policy pages' one reading style (design pass, 2026-12-08).
 *
 * /privacy, /terms, /accessibility, /security, /sub-processors, /do-not-sell
 * and /data-request left their clay card and painted hero picture for
 * components/legal/LegalKit.tsx: a hero with the page's own icon on its own
 * mat, a white reading band with an index beside a column of about 70
 * characters, and an end band on a tint.
 *
 * These pins take over from the ones that held the old look:
 *   - tests/regressions/phone-layout.test.ts: the card's phone padding (the
 *     column now sits in the band box, which has no card padding to give back);
 *   - tests/regressions/phone-restructure.test.ts: the hero grid's one column
 *     where its picture is left out (the wall is left out at the same width,
 *     and the words grow into the whole row).
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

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

    it('leaves the icon wall out on a phone, where the words then take the whole row', () => {
        const globals = read('app/globals.css');
        expect(/@media \(max-width: (\d+)px\) \{\s*\[data-phone-hide\]/.exec(globals)?.[1]).toBe('760');
        expect(kit).toContain('<div className="lg-wall" data-mat={mat} data-phone-hide="" aria-hidden="true">');
        expect(rule('.lg-hero-inner')).toMatch(/flex-wrap:\s*wrap/);
        expect(rule('.lg-hero-copy')).toMatch(/flex:\s*1 1 \d+px/);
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
