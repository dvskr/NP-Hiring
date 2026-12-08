/**
 * /job-alerts after the Berry Editorial enhancement pass (2026-12-08). The
 * page drew the shared category hero in teal and a form in the old "warm
 * diorama" look (inline styles, inset clay shadows, grey teal labels, capitals
 * over the preview, emoji in the digest choice). It now has a hero of its own
 * and a Berry form band, styled from app/job-alerts/alerts.css. These pins
 * hold the new look:
 *   1. the hero opens with its own H1 in Young Serif 400, with only the
 *      breadcrumb before it (no eyebrow, no badge), and it renders outside
 *      the form's Suspense boundary, so the server's HTML carries it;
 *   2. the hero's wall stands its shapes in cells of their own beside a true
 *      arch, is decoration only, and is left off phones;
 *   3. headings are Young Serif 400, the card and the pills are round, and
 *      every link, button and field the page draws keeps a berry focus ring;
 *   4. none of the old look survives, and the field edges and placeholders
 *      keep their contrast;
 *   5. motion stops under prefers-reduced-motion and in print.
 *
 * /job-alerts/manage had the same old look (a teal-grey ground, clay inset
 * shadows, a shimmer, red and amber pills, a paused card faded to 60%). It
 * now has a title band and a blush list band, styled from alerts.css and its
 * own manage.css; the second describe block pins it the same way.
 */
import { describe, expect, it } from 'vitest';
import { readCode } from '../helpers/source';

const PAGE = 'app/job-alerts/page.tsx';
const SHEET = 'app/job-alerts/alerts.css';
const MANAGE = 'app/job-alerts/manage/page.tsx';
const MANAGE_SHEET = 'app/job-alerts/manage/manage.css';

/** The palette's hex values, read from the tokens in app/globals.css. */
const TOKENS = new Map(
    [...readCode('app/globals.css').matchAll(/--(be-[a-z-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => [`var(--${m[1]})`, m[2]]),
);
/** A colour as #RRGGBB: a palette token resolved, or a hex kept as it is. */
function hex(value: string | undefined): string {
    const resolved = value && (TOKENS.get(value) ?? value);
    expect(resolved ?? '', `${value} is a palette token or a #RRGGBB colour`).toMatch(/^#[0-9A-Fa-f]{6}$/);
    return resolved!;
}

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

/** A grid-area as [rowStart, colStart, rowEnd, colEnd]. */
function area(value: string | undefined): number[] {
    expect(value, 'a grid-area of four lines').toMatch(/^\d+ \/ \d+ \/ \d+ \/ \d+$/);
    return value!.split('/').map((n) => Number(n.trim()));
}

/** WCAG contrast of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
    const lum = (hex: string) => {
        const [r, g, bl] = [1, 3, 5]
            .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
            .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

describe('/job-alerts in Berry Editorial (enhancement pass)', () => {
    const tsx = readCode(PAGE);
    const css = readCode(SHEET);

    it('opens with its own H1 in Young Serif 400, with only the breadcrumb before it', () => {
        expect(tsx).not.toContain('<CategoryHero');
        const hero = tsx.indexOf('<section className="ja-hero"');
        const h1 = tsx.indexOf('<h1 ');
        expect(hero).toBeGreaterThan(-1);
        expect(h1).toBeGreaterThan(hero);
        expect(tsx.match(/<h1 /g)).toHaveLength(1);
        const before = tsx.slice(hero, h1);
        expect(before).toContain('<nav aria-label="Breadcrumb"');
        expect(before).not.toMatch(/eyebrow|badge|<p[ >]|<img|<Image/i);
        expect(before).toContain('aria-current="page"');
        const decls = rule(css, '.ja-h1');
        expect(decls.get('font-family')).toBe('var(--font-heading)');
        expect(decls.get('font-weight')).toBe('400');
    });

    it('renders the hero outside the form\'s Suspense boundary', () => {
        const page = tsx.slice(tsx.indexOf('export default function JobAlertsPage'));
        expect(page.indexOf('<AlertsHero />')).toBeGreaterThan(-1);
        expect(page.indexOf('<AlertsHero />')).toBeLessThan(page.indexOf('<Suspense'));
        const hero = tsx.slice(tsx.indexOf('function AlertsHero'), tsx.indexOf('function LoadingFallback'));
        expect(hero).not.toMatch(/useSearchParams|useState|useEffect/);
    });

    it('stands the wall\'s shapes in cells of their own beside a true arch, as decoration', () => {
        expect(tsx).toMatch(/className="ja-wall" aria-hidden="true" data-phone-hide=""/);
        const arch = rule(css, '.ja-wall__arch');
        // Two of the wall's three columns wide and all three rows tall:
        // 50 x width / height = 32.9% (SHARED rule 4).
        expect(arch.get('border-radius')).toBe('50% 50% 30px 30px / 32.9% 32.9% 30px 30px');
        expect(arch.get('overflow')).toBe('hidden');
        const [r1, c1, r2, c2] = area(arch.get('grid-area'));
        for (const shape of ['.ja-wall__round', '.ja-wall__dot', '.ja-wall__petal']) {
            const [s1, d1, s2, d2] = area(rule(css, shape).get('grid-area'));
            const overlaps = s1 < r2 && r1 < s2 && d1 < c2 && c1 < d2;
            expect(overlaps, `${shape} shares the arch's cells`).toBe(false);
        }
    });

    it('sets its headings in Young Serif 400 and rounds its card and pills', () => {
        const h2 = rule(css, '.ja-h2');
        expect(h2.get('font-family')).toBe('var(--font-heading)');
        expect(h2.get('font-weight')).toBe('400');
        expect(tsx).toMatch(/<h2 [^>]*className="ja-h2\b/);
        expect(tsx).not.toMatch(/<h2 (?![^>]*className="ja-h2\b)/);
        expect(rule(css, '.ja-h3').get('font-family')).toBe('var(--font-heading)');
        expect(rule(css, '.ja-card').get('border-radius')).toBe('var(--be-radius-card)');
        expect(rule(css, '.ja-btn').get('border-radius')).toBe('999px');
        expect(rule(css, '.ja-btn--berry').get('box-shadow')).toBe('var(--be-shadow-button)');
        expect(rule(css, '.ja-pill').get('border-radius')).toBe('999px');
        expect(rule(css, '.ja-digest__opt').get('border-radius')).toBe('999px');
    });

    it('keeps a berry focus ring on every link, button and field it draws', () => {
        const ringed = rules(css)
            .filter(([s, d]) => s.includes(':focus-visible') && d.get('outline') === '3px solid var(--be-berry)')
            .map(([s]) => s)
            .join(',');
        for (const name of [
            '.ja-btn:focus-visible', '.ja-link:focus-visible', '.ja-row-link:focus-visible', '.ja-back:focus-visible',
            '.ja-pill:focus-visible', '.ja-crumbs a:focus-visible', '.ja-digest__opt:focus-visible',
            '.ja-input:focus-visible', '.ja-check__input:focus-visible + .ja-check__box',
        ]) {
            expect(ringed, name).toContain(name);
        }
        // The real checkbox stays in the form, under its label, over the drawn box.
        expect(tsx).toMatch(/<label htmlFor="alert-new-grad" className="ja-check">\s*<input\s+id="alert-new-grad"\s+type="checkbox"/);
    });

    it('drops the old look, and keeps its fields and placeholders readable', () => {
        expect(tsx).not.toMatch(/style=\{\{/);
        expect(tsx).not.toMatch(/<style[ >]/);
        expect(`${tsx}\n${css}`).not.toMatch(/uppercase|#1A2E35|#6B7F8A|#B0C4BC|#8A9BA6|#EF4444|#1b9688|clay/i);
        expect(tsx).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
        expect(tsx).not.toMatch(/>\s*Popular\b/);
        // A hard offset shadow is a shadow with no blur on both axes (6px 6px 0).
        for (const [selector, decls] of rules(css)) {
            expect(decls.get('box-shadow') ?? '', selector).not.toMatch(/\b[1-9]\d*px\s+[1-9]\d*px\s+0\b/);
        }
        // A field's edge needs 3:1 against the white card; a placeholder is text.
        const edge = rule(css, '.ja-page').get('--ja-edge') ?? '';
        expect(contrast(edge, '#FFFFFF'), edge).toBeGreaterThanOrEqual(3);
        const placeholder = rule(css, '.ja-input::placeholder').get('color') ?? '';
        expect(contrast(placeholder, '#FFFFFF'), placeholder).toBeGreaterThanOrEqual(4.5);
    });

    it('stops its motion when reduced motion is asked for, and in print', () => {
        const at = css.indexOf('@media (prefers-reduced-motion: reduce)');
        expect(at).toBeGreaterThan(-1);
        const reduced = css.slice(at, css.indexOf('@media print'));
        expect(reduced).toMatch(/transition:\s*none/);
        const moving = rules(css.slice(0, at)).filter(([, d]) => /transform|rotate|translate|stroke-dashoffset/.test(d.get('transition') ?? ''));
        expect(moving.length).toBeGreaterThan(0);
        for (const [selector] of moving) {
            for (const one of selector.split(',').map((s) => s.trim())) expect(reduced, one).toContain(one);
        }
        for (const [selector, decls] of rules(css.slice(0, at))) {
            if (!decls.get('animation')) continue;
            for (const one of selector.split(',').map((s) => s.trim())) expect(reduced, one).toContain(one);
        }
        // The bell only ever swings where motion is welcome, and prints still.
        expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.ja-wall__bell \{\s*animation: ja-bell-ring/);
        expect(css.slice(css.indexOf('@media print'))).toMatch(/\.ja-wall__bell \{\s*animation: none;/);
    });
});

describe('/job-alerts/manage in Berry Editorial (enhancement pass)', () => {
    const tsx = readCode(MANAGE);
    const css = readCode(MANAGE_SHEET);
    const base = readCode(SHEET);

    it('opens with its own H1 in Young Serif 400, drawn outside the list\'s Suspense boundary', () => {
        expect(tsx).toContain("import '../alerts.css';");
        expect(tsx).toContain("import './manage.css';");
        expect(tsx.match(/<h1 /g)).toHaveLength(1);
        const head = tsx.slice(tsx.indexOf('function ManageHeader'), tsx.indexOf('function SkeletonList'));
        expect(head).toContain('<section className="jm-head"');
        expect(head).toMatch(/<h1 id="jm-heading" className="ja-h1 jm-h1">Manage Job <em>Alerts<\/em><\/h1>/);
        expect(head.slice(head.indexOf('<section'), head.indexOf('<h1 '))).not.toMatch(/eyebrow|badge|<p[ >]|<img|<Image/i);
        expect(head).not.toMatch(/useSearchParams|useState|useEffect/);
        const page = tsx.slice(tsx.indexOf('export default function ManageAlertsPage'));
        expect(page.indexOf('<ManageHeader />')).toBeGreaterThan(-1);
        expect(page.indexOf('<ManageHeader />')).toBeLessThan(page.indexOf('<Suspense'));
        expect(rule(base, '.ja-h1').get('font-family')).toBe('var(--font-heading)');
    });

    it('stands the bell in a true arch, as decoration a phone leaves out', () => {
        expect(tsx).toMatch(/className="jm-head__arch" aria-hidden="true" data-phone-hide=""/);
        const arch = rule(css, '.jm-head__arch');
        const [w, h] = (arch.get('aspect-ratio') ?? '').split('/').map((n) => Number(n.trim()));
        const v = Math.round((50 * w / h) * 10) / 10;
        expect(arch.get('border-radius')).toBe(`50% 50% 24px 24px / ${v}% ${v}% 24px 24px`);
        expect(tsx).toMatch(/className="jm-card__mat" aria-hidden="true" data-phone-hide=""/);
    });

    it('keeps every card, cadence, status and count the journeys read', () => {
        // tests/e2e/journeys/messaging-alerts.spec.ts finds these by class,
        // role and text; the restyle keeps each of them.
        expect(tsx).toMatch(/<li\s+key=\{alert\.id\}\s+className="alert-card ja-card jm-card"/);
        expect(tsx).toContain("{alert.isActive ? '● Active' : '⏸ Paused'}");
        expect(tsx).toMatch(/\{activeCount\} active alert\{activeCount !== 1 \? 's' : ''\}\s*\{userEmail && <span> · \{userEmail\}<\/span>\}/);
        expect(tsx).toMatch(/role="group" aria-labelledby="new-alert-frequency-label"/);
        expect(tsx).toMatch(/<span id="new-alert-frequency-label" className="ja-label">\s*Frequency\s*<\/span>/);
        // The card's cadence says which one is chosen, not only by colour.
        expect(tsx).toMatch(/aria-pressed=\{alert\.frequency === f\}\s+className="jm-freq__opt"/);
        // The phone layout's hooks stay where they were (app/phone-layout.css).
        expect(tsx).toContain('className="ja-form form-cols"');
        expect(tsx.match(/clay-create-btn/g)).toHaveLength(4);
        expect(tsx).toContain('className="alerts-digest ja-digest"');
    });

    it('sets a paused alert aside without fading its words', () => {
        expect(tsx).toContain("data-paused={isWithdrawn ? '' : undefined}");
        expect(tsx).not.toMatch(/opacity:\s*isWithdrawn/);
        for (const [selector, decls] of rules(css)) {
            if (selector.includes('[data-paused]') && !selector.includes('__mat')) {
                expect(decls.has('opacity'), selector).toBe(false);
            }
        }
    });

    it('rounds its cards and pills and keeps a berry focus ring on each control it adds', () => {
        expect(rule(base, '.ja-card').get('border-radius')).toBe('var(--be-radius-card)');
        expect(rule(css, '.jm-freq').get('border-radius')).toBe('999px');
        expect(rule(css, '.jm-freq__opt').get('border-radius')).toBe('999px');
        expect(rule(css, '.jm-act').get('border-radius')).toBe('999px');
        const ringed = rules(css)
            .filter(([s, d]) => s.includes(':focus-visible') && d.get('outline') === '3px solid var(--be-berry)')
            .map(([s]) => s)
            .join(',');
        for (const name of ['.jm-freq__opt:focus-visible', '.jm-act:focus-visible']) expect(ringed, name).toContain(name);
        // Its fields are the shared ones, ringed in alerts.css.
        expect(tsx.match(/className="ja-input( ja-select)?"/g)).toHaveLength(6);
        expect(tsx).toMatch(/<label htmlFor="new-alert-new-grad" className="ja-check">\s*<input\s+id="new-alert-new-grad"\s+type="checkbox"/);
    });

    it('drops the old look and keeps every word on its ground readable', () => {
        expect(tsx).not.toMatch(/style=\{\{/);
        expect(tsx).not.toMatch(/<style[ >]/);
        expect(tsx).not.toMatch(/cardBase|cardRecessed|clayInput|skel-shimmer|alert-action-btn/);
        expect(`${tsx}\n${css}`).not.toMatch(/uppercase|#F0F5F2|#1A2E35|#6B7F8A|#8A9BA6|#DC2626|#059669|#D97706|#EDF5F0|#D5E8E0|linear-gradient/i);
        expect(tsx).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
        for (const [selector, decls] of rules(css)) {
            expect(decls.get('box-shadow') ?? '', selector).not.toMatch(/\b[1-9]\d*px\s+[1-9]\d*px\s+0\b/);
        }
        const pairs: Array<[string, string, string]> = [
            ['.jm-status--on', 'color', 'var(--be-leaf-tint)'],
            ['.jm-status--off', 'color', 'var(--be-paper)'],
            ['.jm-meta__tag', 'color', 'var(--be-paper)'],
            ['.jm-meta__tag', 'color', 'var(--be-cream)'],
            ['.jm-meta__tag--sent', 'color', 'var(--be-paper)'],
            ['.jm-meta__tag--sent', 'color', 'var(--be-cream)'],
            ['.jm-act--delete', 'color', 'var(--be-paper)'],
            ['.jm-act--yes', 'color', 'var(--be-berry-hover)'],
            ['.jm-freq__opt[aria-pressed="true"]', 'color', 'var(--be-berry)'],
            ['.jm-bar__count span', 'color', 'var(--be-blush)'],
            ['.jm-create__note', 'color', 'var(--be-paper)'],
        ];
        for (const [selector, prop, ground] of pairs) {
            const ratio = contrast(hex(rule(css, selector).get(prop)), hex(ground));
            expect(ratio, `${selector} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
    });

    it('stops its motion when reduced motion is asked for, and in print', () => {
        const at = css.indexOf('@media (prefers-reduced-motion: reduce)');
        expect(at).toBeGreaterThan(-1);
        const reduced = css.slice(at, css.indexOf('@media print'));
        const moving = rules(css.slice(0, at)).filter(([, d]) => /transform|rotate|translate/.test(d.get('transition') ?? ''));
        expect(moving.length).toBeGreaterThan(0);
        for (const [selector] of moving) {
            for (const one of selector.split(',').map((s) => s.trim())) expect(reduced, one).toContain(one);
        }
        for (const [selector, decls] of rules(css.slice(0, at))) {
            if (decls.get('transform') && /:hover/.test(selector)) expect(reduced, selector).toContain(selector);
            if (!decls.get('animation')) continue;
            for (const one of selector.split(',').map((s) => s.trim())) expect(reduced, one).toContain(one);
        }
        expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.jm-head__bell \{\s*animation: ja-bell-ring/);
        expect(base).toContain('@keyframes ja-bell-ring');
        expect(css.slice(css.indexOf('@media print'))).toMatch(/\.jm-head__bell \{\s*animation: none;/);
    });
});
