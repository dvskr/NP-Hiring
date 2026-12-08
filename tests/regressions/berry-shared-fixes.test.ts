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
