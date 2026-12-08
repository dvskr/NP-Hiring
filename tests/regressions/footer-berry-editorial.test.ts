/**
 * The footer in Berry Editorial (the owner's pick, 2026-12-07; the approved
 * artboard's last section): a plum band with cream text, a giant "NP Hiring"
 * wordmark in Young Serif, the link columns, the legal row and the bottom
 * bar with NP's logo mark. Pins, static source guards plus maths:
 *   1. The band is plum #3A1626 with rounded top corners, and its muted text
 *      and its focus ring clear WCAG on it.
 *   2. The giant wordmark shows whole at every width from 320 to 1900 pixels
 *      (owner rule, from 390 at first): its width at its CSS size fits the
 *      band's content box.
 *   3. Hover and focus live in a static stylesheet, never in mouse handlers,
 *      except on the clay social icons, which keep their markup and style.
 *   4. The bottom bar shows the logo mark on a cream circle.
 */
import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { brand } from '@/config/brand';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('next/link', () => ({
    default: ({ href, children, ...rest }: { href: string; children?: unknown }) =>
        createElement('a', { href, ...rest }, children as never),
}));

import Footer, { FOOTER_LEGAL_TEXT } from '@/components/Footer';

const ROOT = process.cwd();
const SRC = fs.readFileSync(path.join(ROOT, 'components/Footer.tsx'), 'utf8').replace(/\r\n/g, '\n');

const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function luminance(hex: string): number {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => channel(v / 255));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
}

const PLUM = '#3A1626';

/** A static stylesheet string declared in Footer.tsx. */
function sheet(name: string): string {
    const start = SRC.indexOf(`const ${name} = \``);
    expect(start, name).toBeGreaterThan(-1);
    const body = SRC.slice(start + `const ${name} = \``.length);
    return body.slice(0, body.indexOf('`'));
}
const FOOTER_CSS = sheet('FOOTER_CSS');

/** Body of the rule whose selector list is exactly `selector`. */
function cssRule(src: string, selector: string): string {
    const start = src.indexOf(`${selector} {`);
    expect(start, `rule ${selector}`).toBeGreaterThanOrEqual(0);
    return src.slice(start + selector.length + 2, src.indexOf('}', start));
}

/** A CSS clamp(min, preferred vw, max) in pixels at a window width. */
function clampPx(min: number, vw: number, max: number, width: number): number {
    return Math.min(max, Math.max(min, (vw / 100) * width));
}

describe('the plum band', () => {
    it('is plum with cream text and rounded top corners', () => {
        expect(SRC).toContain("backgroundColor: '#3A1626',");
        expect(SRC).toContain("color: '#FFF8F2',");
        expect(SRC).toMatch(/borderRadius: 'clamp\(\d+px, [\d.]+vw, 48px\) clamp\(\d+px, [\d.]+vw, 48px\) 0 0'/);
        expect(SRC).not.toMatch(/#1c1917/i);
    });

    it('muted text, column headings and the wordmark clear AA on plum', () => {
        expect(FOOTER_LEGAL_TEXT).toBe('#E7CFD9');
        expect(contrast(FOOTER_LEGAL_TEXT, PLUM)).toBeGreaterThanOrEqual(4.5);
        for (const rule of ['.footer-link', '.footer-legal-link']) {
            expect(cssRule(FOOTER_CSS, rule), rule).toContain('color: #E7CFD9;');
        }
        expect(contrast('#FFF8F2', PLUM)).toBeGreaterThanOrEqual(4.5);
        expect(cssRule(FOOTER_CSS, '.footer-wordmark')).toContain('color: #F6C9DA;');
        expect(contrast('#F6C9DA', PLUM)).toBeGreaterThanOrEqual(4.5);
    });

    it('keyboard focus paints a 3px pink outline that shows on plum (the berry ring does not)', () => {
        const focus = cssRule(FOOTER_CSS, '.site-footer summary:focus-visible');
        expect(focus).toContain('outline: 3px solid #F6C9DA;');
        expect(focus).toContain('box-shadow: none;');
        expect(contrast('#F6C9DA', PLUM)).toBeGreaterThanOrEqual(3);
        expect(contrast('#B8185F', PLUM)).toBeLessThan(3);
        expect(SRC).toContain('className="site-footer"');
    });

    it('clears the phone bottom bar, so the copyright line is never under it', () => {
        expect(SRC).toContain("paddingBottom: 'calc(24px + var(--bottom-nav-h, 0px))',");
    });
});

describe('the giant wordmark', () => {
    /**
     * "NP Hiring" in Young Serif: 5.166em of advance widths (the font's hmtx
     * table), less 9 x 0.025em of tracking, is 4.941em. Rounded up.
     */
    const WORDMARK_EM = 4.95;

    it('is the board name, decorative, one line, in Young Serif at its one weight', () => {
        expect(brand.name).toBe('NP Hiring');
        expect(SRC).toContain('<p aria-hidden="true" className="footer-wordmark">{brand.name}</p>');
        const rule = cssRule(FOOTER_CSS, '.footer-wordmark');
        expect(rule).toContain('white-space: nowrap;');
        expect(rule).toContain('font-weight: 400;');
        expect(rule).toContain('letter-spacing: -0.025em;');
        expect(rule).toContain('font-family: var(--font-lora)');
        expect(rule).not.toMatch(/overflow|text-overflow/);
    });

    /**
     * Its smallest size is 60px or 17vw, whichever is less: at 60px the word
     * is 297px wide, wider than the band's 280px content box on a 320px
     * phone, where its last letter was cut off. From 353px up it is 60px as
     * before (tests/e2e/footer-narrow.spec.ts checks it in a browser).
     */
    it('shows whole at every width from 320 to 1900 pixels', () => {
        const size = cssRule(FOOTER_CSS, '.footer-wordmark').match(/font-size: clamp\(min\((\d+)px, ([\d.]+)vw\), ([\d.]+)vw, (\d+)px\);/);
        expect(size, 'font-size clamp').not.toBeNull();
        const [floorPx, floorVw, fVw, fMax] = size!.slice(1).map(Number);
        const side = SRC.match(/paddingLeft: 'clamp\((\d+)px, ([\d.]+)vw, (\d+)px\)',\n\s*paddingRight: 'clamp\(\1px, \2vw, \3px\)',/);
        expect(side, 'the band sides').not.toBeNull();
        const [sMin, sVw, sMax] = side!.slice(1, 4).map(Number);
        const column = SRC.match(/maxWidth: '(\d+)px',\n\s*margin: '0 auto',/);
        expect(column, 'the inner column').not.toBeNull();
        const maxColumn = Number(column![1]);

        for (let width = 320; width <= 1900; width += 1) {
            const content = Math.min(maxColumn, width - 2 * clampPx(sMin, sVw, sMax, width));
            const floor = Math.min(floorPx, (floorVw / 100) * width);
            const word = WORDMARK_EM * clampPx(floor, fVw, fMax, width);
            expect(word, `at ${width}px: ${word.toFixed(0)} in ${content.toFixed(0)}`).toBeLessThanOrEqual(content);
        }
    });

    it('keeps its 60px size on every phone from 353 pixels up', () => {
        const size = cssRule(FOOTER_CSS, '.footer-wordmark').match(/font-size: clamp\(min\((\d+)px, ([\d.]+)vw\), ([\d.]+)vw, (\d+)px\);/);
        expect(size, 'font-size clamp').not.toBeNull();
        const [floorPx, floorVw] = size!.slice(1, 3).map(Number);
        expect(floorPx).toBe(60);
        expect((floorVw / 100) * 353).toBeGreaterThanOrEqual(60);
    });
});

describe('links and states', () => {
    it('the stylesheets are static strings', () => {
        expect(FOOTER_CSS).not.toContain('${');
        expect(sheet('FOOTER_FOLD_CSS')).not.toContain('${');
    });

    it('hover lives in the stylesheet: the only mouse handlers are the clay social icons\' own', () => {
        expect(SRC.match(/onMouseEnter=/g)).toHaveLength(1);
        expect(SRC.match(/onMouseLeave=/g)).toHaveLength(1);
        // Hover brightens the muted links to white; nothing is underlined
        // (owner, 2026-12-09: do not underline anything).
        const hover = cssRule(FOOTER_CSS, '.footer-link:hover,\n.footer-legal-link:hover,\n.footer-brand:hover');
        expect(hover).toContain('color: #FFFFFF;');
        expect(hover).not.toMatch(/underline/);
        expect(cssRule(FOOTER_CSS, '.footer-link')).toContain('color: #E7CFD9;');
        expect(cssRule(FOOTER_CSS, '.footer-legal-link')).toContain('color: #E7CFD9;');
        expect(FOOTER_CSS).not.toMatch(/text-decoration:\s*underline/);
    });

    it('the clay social icons keep their pebble shapes, gradient and shadow', () => {
        expect(SRC).toContain("shape: '61% 39% 45% 55% / 40% 62% 38% 60%'");
        expect(SRC).toContain("shape: '50% 50% 60% 40% / 55% 45% 52% 48%'");
        expect(SRC).toContain('background: `linear-gradient(145deg, ${s.color}cc, ${s.color}88)`,');
        expect(SRC).toContain("boxShadow: 'inset 3px 3px 6px rgba(255,255,255,0.45), inset -2px -2px 4px rgba(0,0,0,0.06), 0 4px 10px rgba(0,0,0,0.08)',");
    });

    it('every column and legal link carries its class, and the legal row keeps its eight entries', () => {
        const html = renderToStaticMarkup(createElement(Footer));
        const legal = /<nav class="footer-legal-row" aria-label="Legal"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1] ?? '';
        const entries = [...legal.matchAll(/<(a|button)\b[^>]*class="footer-legal-link"[^>]*>([^<]+)</g)].map((m) => m[2]);
        expect(entries).toEqual(['Privacy', 'Terms', 'Security', 'Accessibility', 'Sub-processors', 'Data Request', 'Do Not Sell or Share', 'Cookie Settings']);
        const columnLinks = [...html.matchAll(/<details class="footer-fold"[\s\S]*?<\/details>/g)].flatMap((m) => [...m[0].matchAll(/<a\b[^>]*>/g)].map((a) => a[0]));
        expect(columnLinks.length).toBeGreaterThan(20);
        for (const tag of columnLinks) {
            expect(tag).toContain('class="footer-link"');
            expect(tag).not.toContain('style=');
        }
    });
});

describe('the bottom bar', () => {
    it("shows NP's logo mark on a cream circle, decorative beside the board's name", () => {
        const html = renderToStaticMarkup(createElement(Footer));
        const brandLink = /<a href="\/" class="footer-brand">([\s\S]*?)<\/a>/.exec(html)?.[1] ?? '';
        expect(brandLink).toMatch(/<img[^>]*alt=""/);
        expect(brandLink).toContain('logo-mark.png');
        expect(brandLink).toContain('NP Hiring');
        expect(SRC).toMatch(/width: 42,\s*height: 42,\s*borderRadius: '50%',\s*backgroundColor: '#FFF8F2',/);
    });

    /**
     * The legal line wraps on a narrow phone. The separator and the address
     * once sat in the markup with nothing between them, so "LLC", the dot and
     * the whole address were one unbreakable run, 317px wide: on a 320px
     * phone the ZIP code was cut off, and a screen reader (the dot is hidden
     * from it) read "LLC30". tests/e2e/footer-narrow.spec.ts checks the line
     * in a browser.
     */
    it('the legal line can break after the dot and after the street, and reads its words apart', () => {
        const html = renderToStaticMarkup(createElement(Footer));
        const line = /<div class="footer-bar-right"[^>]*><p[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[1] ?? '';
        const { entityName, addressLine, addressCity, addressRegion, addressPostalCode } = brand.legal;
        expect(line).toMatch(/<span class="footer-address-sep" aria-hidden="true"[^>]*>·<\/span>\s+<span/);
        expect(line).toContain(`<span style="white-space:nowrap">${addressLine},</span> <span style="white-space:nowrap">${addressCity}, ${addressRegion} ${addressPostalCode}</span>`);
        const spoken = line
            .replace(/<span[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/span>/g, '')
            .replace(/<[^>]+>/g, '')
            .replace(/\s+/g, ' ')
            .trim();
        expect(spoken).toContain(`operated by ${entityName} ${addressLine}, ${addressCity}, ${addressRegion} ${addressPostalCode}`);
    });
});
