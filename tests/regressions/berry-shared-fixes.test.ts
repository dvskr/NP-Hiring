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
 *   4. A specialty guide's hero scene is square and covers its four by five
 *      arch, so it is drawn at the arch's height. Its sizes once asked for
 *      less (the arch's width, 380px on a 580px wall), so the browser fetched
 *      a picture about a third too small and it read soft. Every hint now
 *      asks for about the height the scene is drawn at, or more.
 *   5. Under reduced motion the home hero's first rotating word still ran a
 *      zero-length animation: its :first-child rule names its own animation
 *      and outranks the plain selector the reduced-motion block listed.
 *   6. On /salary-guide the side pay tables were wider than their cards from
 *      1024px to 1280px and scrolled sideways in a region a keyboard could
 *      not reach. Inside a card the names and heads now wrap, and the scroll
 *      region is named and focusable for large text sizes.
 *   7. The "Other sources" links on /salary-guide differed from the sentence
 *      around them by colour alone. Nothing is underlined (owner,
 *      2026-12-09), so they are set in berry at weight 600: weight and colour
 *      together tell them apart.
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
    it('asks for the size it is drawn at: the height of the four by five arch it covers', () => {
        const css = readCode('app/salary-guide/specialty/specialty-berry.css');
        // The arch is --be-arch-w wide (on a phone, the row's width up to a
        // cap) and four by five, and the square scene covers it, so the scene
        // is drawn at the arch's height: 1.25 times its width.
        expect(css).toMatch(/\.spx-arch \{[^}]*\swidth: var\(--be-arch-w\);/);
        expect(css).toMatch(/\.spx-arch \{[^}]*aspect-ratio: 4 \/ 5;/);
        expect(css).toMatch(/\.spx-arch img \{ object-fit: cover;/);
        const phoneCap = Number(/@media \(max-width: 760px\) \{[^@]*?\.spx-arch \{ width: min\(100%, (\d+)px\); \}/.exec(css)?.[1]);
        expect(phoneCap).toBeGreaterThan(0);
        const token = /--be-arch-w: clamp\((\d+)px, (\d+(?:\.\d+)?)vw, (\d+)px\);/.exec(readCode('app/globals.css'));
        expect(token, '--be-arch-w is no longer clamp(px, vw, px)').not.toBeNull();
        const [archMin, archVw, archMax] = [Number(token![1]), Number(token![2]), Number(token![3])];
        // The hero has 16px sides, so a phone's row is the window less 32px.
        const archWidth = (viewport: number) =>
            viewport <= 760 ? Math.min(viewport - 32, phoneCap) : Math.min(archMax, Math.max(archMin, (archVw * viewport) / 100));

        const page = readCode('app/salary-guide/specialty/[specialty]/page.tsx');
        const arch = page.slice(page.indexOf('<div className="spx-arch">'));
        const image = /<Image[\s\S]*?\/>/.exec(arch)?.[0] ?? '';
        expect(image).toContain('quality={90}');
        const sizes = /sizes="([^"]+)"/.exec(image)?.[1] ?? '';
        // Each entry is "(max-width: Npx) LENGTH", the last a bare LENGTH, in px or vw.
        const entries = sizes.split(',').map((part) => {
            const m = /^(?:\(max-width: (\d+)px\)\s+)?(\d+(?:\.\d+)?)(px|vw)$/.exec(part.trim());
            expect(m, `unreadable sizes entry "${part}"`).not.toBeNull();
            return { upTo: m![1] ? Number(m![1]) : Infinity, value: Number(m![2]), unit: m![3] };
        });
        for (let viewport = 320; viewport <= 2560; viewport += 8) {
            const entry = entries.find((e) => viewport <= e.upTo);
            expect(entry, `no sizes entry covers ${viewport}px`).toBeDefined();
            const asked = entry!.unit === 'vw' ? (entry!.value * viewport) / 100 : entry!.value;
            const drawn = archWidth(viewport) * 1.25;
            // At or about the drawn height: a hint may sit a hair under it,
            // never a whole size step.
            expect(asked, `at ${viewport}px the hint asks ${asked}px for a picture drawn ${drawn}px tall`).toBeGreaterThanOrEqual(drawn * 0.98);
        }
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

    it('set the source links apart from their sentence by weight as well as colour', () => {
        const css = readCode('app/salary-guide/salary-guide.css');
        const sentence = /\.sgx-sources \{[^}]*\scolor: (#[0-9A-Fa-f]{6});/.exec(css)?.[1];
        const link = /\.sgx-sources a \{([^}]*)\}/.exec(css)?.[1] ?? '';
        // The berry link colour, which is not the sentence's colour...
        expect(link).toMatch(/(^|[;\s])color: #B8185F;/);
        expect(sentence, 'the sentence colour is missing').toBeDefined();
        expect(sentence!.toUpperCase()).not.toBe('#B8185F');
        // ...and weight 600 or more, so colour is never the only cue.
        expect(Number(/font-weight: (\d+);/.exec(link)?.[1])).toBeGreaterThanOrEqual(600);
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
