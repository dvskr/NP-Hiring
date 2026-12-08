/**
 * Small shared fixes from the Berry Editorial pass (2026-12-08):
 *
 *   1. /data-request sent readers to "/privacy#11", a section number the
 *      policy never carried as an id, so the link landed at the top of the
 *      page. It now names the rights section. This pins every literal link
 *      into /privacy or /terms to an id the page really has.
 *   2. CategoryFAQAccordion (state, city and category pages) kept the pre-Berry
 *      slate and pink colours. Its colours are now the palette tokens; its
 *      soft shadows are kept.
 *   3. The report pages draw Berry heroes made to start right under the
 *      header, but /reports was not a bare route, so components/MainContent.tsx
 *      added its 64px spacer above them. /reports is now bare, like
 *      /salary-guide.
 *   4. A specialty guide's hero scene is square and covers an arch two cells
 *      wide and the whole wall tall, so it is drawn as wide as the wall. Its
 *      sizes asked for the arch's width (380px on a 580px wall), so the
 *      browser fetched a picture about a third too small and it read soft.
 *   5. Under reduced motion the home hero's first rotating word still ran a
 *      zero-length animation: its :first-child rule names its own animation
 *      and outranks the plain selector the reduced-motion block listed.
 *   6. On /salary-guide the side pay tables were wider than their cards from
 *      1024px to 1280px and scrolled sideways in a region a keyboard could
 *      not reach. Inside a card the names and heads now wrap, and the scroll
 *      region is named and focusable for large text sizes.
 *   7. The "Other sources" links on /salary-guide differed from the sentence
 *      around them by colour alone; they are underlined.
 *   8. The site's two global field rules (INPUT STANDARDIZATION and INPUT
 *      COLORS in app/globals.css) weigh more than the one class a Berry field
 *      styles itself with, so the contact, legal, alerts and guide forms
 *      showed grey boxes typed in slate. Both rules skip a field that carries
 *      be-input.
 *   9. Below 768px the main column padded its foot for the phone's bottom
 *      bar although the site footer clears that bar itself, so a cream strip
 *      sat between every page's last band and the footer. The column drops
 *      that padding when the footer follows it.
 *  10. The trust pages' last band runs under the footer's rounded corners at
 *      every width, as the home page's does, not from 768px up only.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCode, sourceFilesUnder } from '../helpers/source';

const ROOT = path.resolve(__dirname, '../../');
const LEGAL_LINK = /["'`]\/(privacy|terms)#([A-Za-z0-9_-]+)["'`]/g;

describe('links into a legal page section', () => {
    const links = sourceFilesUnder(['app', 'components', 'lib'])
        .filter((file) => /\.tsx?$/.test(file))
        .flatMap((file) => [...readCode(file).matchAll(LEGAL_LINK)].map((m) => ({ file, page: m[1], id: m[2] })));

    it('are found (the scan is not vacuous)', () => {
        expect(links.some(({ file }) => file === 'app/data-request/page.tsx')).toBe(true);
    });

    it('each name an id the page carries', () => {
        const missing = links.filter(({ page, id }) => {
            const source = fs.readFileSync(path.join(ROOT, 'app', page, 'page.tsx'), 'utf8');
            return !source.includes(`id="${id}"`);
        });
        expect(missing.map(({ file, page, id }) => `${file}: /${page}#${id}`)).toEqual([]);
    });
});

describe('CategoryFAQAccordion in the Berry palette', () => {
    const tsx = readCode('components/CategoryFAQAccordion.tsx');

    it('takes its colours from the palette tokens', () => {
        expect(tsx).not.toMatch(/#1A2E35|#5A4A42|#BE185D|#FDF2F8/i);
        expect(tsx).toContain('color: var(--be-ink);');
        expect(tsx).toContain('.cfaq-body .faq-answer { font-size: 14px; color: var(--be-muted);');
        expect(tsx).toContain('.cfaq-q:focus-visible { outline: 3px solid var(--be-berry);');
        expect(tsx).toContain('.cfaq-item[open] .cfaq-chevron { background: var(--be-berry); color: var(--be-paper);');
    });
});

describe('the report pages start right under the header', () => {
    it('are a bare route, and each draws the Berry report hero', () => {
        const main = readCode('components/MainContent.tsx');
        const bare = [...(/const BARE_ROUTES = \[([^\]]*)\]/.exec(main)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
        expect(bare).toContain('/reports');
        for (const page of ['app/reports/np-pay/page.tsx', 'app/reports/pay-transparency/page.tsx', 'app/reports/state-of-np-hiring-2026/page.tsx']) {
            expect(readCode(page), page).toContain('<section className="rpx-hero">');
        }
        expect(readCode('app/reports/page.tsx')).toMatch(/className="rpx-hero"/);
    });
});

describe("the specialty guide's hero scene", () => {
    it('asks for the width it is drawn at: the wall the arch fills from top to bottom', () => {
        const css = readCode('app/salary-guide/specialty/specialty-berry.css');
        const wall = (pattern: RegExp) => {
            const width = pattern.exec(css)?.[1];
            expect(width, String(pattern)).toMatch(/^\d+$/);
            return width;
        };
        const base = wall(/\.spx-wall \{[^}]*max-width: (\d+)px/);
        const tablet = wall(/@media \(max-width: 1023px\) \{[^@]*?\.spx-wall \{[^}]*max-width: (\d+)px/);
        const phone = wall(/@media \(max-width: 760px\) \{[^@]*?\.spx-wall \{[^}]*max-width: (\d+)px/);
        // The arch runs the wall's full height and covers it, so a square
        // scene is as wide as the wall (whose aspect ratio is 1 / 1).
        expect(css).toMatch(/\.spx-wall \{[^}]*aspect-ratio: 1 \/ 1;/);
        expect(css).toMatch(/\.spx-arch \{\s*grid-area: 1 \/ 1 \/ 4 \/ 3;/);
        expect(css).toMatch(/\.spx-arch img \{ object-fit: cover;/);

        const page = readCode('app/salary-guide/specialty/[specialty]/page.tsx');
        const arch = page.slice(page.indexOf('<div className="spx-arch">'));
        const sizes = /sizes="([^"]+)"/.exec(arch)?.[1] ?? '';
        expect(sizes).toContain(`(max-width: 760px) ${phone}px`);
        expect(sizes).toContain(`(max-width: 1023px) ${tablet}px`);
        expect(sizes.endsWith(`, ${base}px`)).toBe(true);
    });
});

interface CssRule {
    selectors: string[];
    body: string;
    /** The at-rule preludes around the rule, outermost first. */
    within: string[];
}

/** The innermost rules of a style sheet, with the at-rules that hold them. */
function cssRules(css: string): CssRule[] {
    const rules: CssRule[] = [];
    const stack: string[] = [];
    let start = 0;
    for (let i = 0; i < css.length; i += 1) {
        if (css[i] === '}') {
            stack.pop();
            start = i + 1;
            continue;
        }
        if (css[i] !== '{') continue;
        const prelude = css.slice(start, i).trim();
        const close = css.indexOf('}', i);
        const nextOpen = css.indexOf('{', i + 1);
        if (nextOpen !== -1 && nextOpen < close) {
            stack.push(prelude);
            start = i + 1;
            continue;
        }
        rules.push({ selectors: prelude.split(',').map((s) => s.trim()), body: css.slice(i + 1, close), within: [...stack] });
        i = close;
        start = close + 1;
    }
    return rules;
}

describe('the home hero under reduced motion', () => {
    const src = fs.readFileSync(path.join(ROOT, 'components/HomepageHero.tsx'), 'utf8');
    const css = (/const HERO_CSS = `([\s\S]*?)\r?\n`;/.exec(src)?.[1] ?? '').replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = cssRules(css);
    const REDUCE = '@media (prefers-reduced-motion: reduce)';
    const NO_PREFERENCE = '@media (prefers-reduced-motion: no-preference)';

    it('stops every animation the hero names, including rules that name their own', () => {
        const stopped = rules.filter((r) => r.within.includes(REDUCE) && /animation:\s*none/.test(r.body)).flatMap((r) => r.selectors);
        const named = rules.filter(
            (r) =>
                !r.within.some((w) => w.startsWith('@keyframes') || w === REDUCE || w === NO_PREFERENCE) &&
                /animation(-name)?:\s*(?!none)/.test(r.body),
        );
        expect(named.map((r) => r.selectors.join(', '))).toContain('.bh-role-word:first-child');
        expect(named.flatMap((r) => r.selectors).filter((s) => !stopped.includes(s))).toEqual([]);
    });
});

describe('the advertised pay tables on /salary-guide', () => {
    it('fit their cards, and a keyboard can reach one that a large text size widens', () => {
        const tsx = readCode('app/salary-guide/advertised-pay-section.tsx');
        expect(tsx).toContain('<h3 id={`${group.id}-title`} className="sgx-pay-title">');
        expect(tsx).toContain('<div className="sgx-pay-scroll" role="region" aria-labelledby={`${group.id}-title`} tabIndex={0}>');
        expect(tsx).not.toContain("overflowX: 'auto'");
        const css = readCode('app/salary-guide/salary-guide.css');
        expect(css).toMatch(
            /\.sgx-pay-card \.slr-table thead th,\s*\.sgx-pay-card \.slr-table tbody th,\s*\.sgx-pay-card \.slr-table \.slr-small \{ white-space: normal; \}/,
        );
        expect(css).toContain('.sgx-pay-scroll { overflow-x: auto; }');
    });

    it('underline the source links, so they do not rely on colour alone', () => {
        expect(readCode('app/salary-guide/salary-guide.css')).toMatch(/\.sgx-sources a \{[^}]*text-decoration: underline;/);
    });
});

describe('a Berry field keeps its own look', () => {
    const rules = cssRules(readCode('app/globals.css')).filter((r) => r.within.length === 0);
    const FIELD = /^(input|textarea|select)\b/;
    const PAINTS = /(^|[;{\s])(color|background(-color)?|border(-color)?|box-shadow)\s*:/;
    // A selector that names a class of its own (outside :not) reaches that
    // class only. The generic field selectors are the ones that catch a Berry
    // field, and each of them outweighs the field's single class.
    const generic = (s: string) => FIELD.test(s) && !s.includes('::') && !/\.[A-Za-z]/.test(s.replace(/:not\([^)]*\)/g, ''));
    const painting = rules.filter((r) => PAINTS.test(r.body)).flatMap((r) => r.selectors.filter(generic));

    it('finds the global field rules (the scan is not vacuous)', () => {
        expect(painting).toContain('textarea:not(.be-input)');
        expect(painting).toContain('input:not([type="checkbox"]):not([type="radio"]):not(.be-input)');
        expect(painting.length).toBeGreaterThanOrEqual(12);
    });

    it('leaves out every field that carries be-input', () => {
        expect(painting.filter((s) => !s.includes(':not(.be-input)'))).toEqual([]);
    });
});

describe("a page's last band meets the footer", () => {
    it('on a phone: the main column drops its foot padding when the site footer follows it', () => {
        const strip = cssRules(readCode('app/globals.css')).find((r) => r.selectors.includes('#main-content:has(~ .site-footer)'));
        expect(strip?.within).toEqual(['@media (max-width: 767.98px)']);
        expect(strip?.body).toMatch(/padding-bottom:\s*0;/);
        expect(readCode('components/MainContent.tsx')).toContain('<main id="main-content"');
        const footer = readCode('components/Footer.tsx');
        expect(footer).toContain('className="site-footer"');
        // The footer clears the phone's bottom bar itself.
        expect(footer).toContain("paddingBottom: 'calc(24px + var(--bottom-nav-h, 0px))'");
    });

    it('on the trust pages: the footer rises over the last band at every width', () => {
        const ts = readCode('components/trust/trust-styles.ts');
        const rules = cssRules(/export const TRUST_BASE_CSS = `([\s\S]*?)`;/.exec(ts)?.[1] ?? '');
        const pull = rules.find((r) => r.selectors.includes(':root:has(.tr-last)'));
        const pad = rules.find((r) => r.selectors.includes('.tr-last'));
        expect(pull?.within).toEqual([]);
        expect(pull?.body).toMatch(/--site-footer-pull:\s*-48px;/);
        expect(pad?.within).toEqual([]);
        expect(pad?.body).toMatch(/padding-bottom:\s*calc\(var\(--be-band-pad-y\) \+ 48px\);/);
    });
});
