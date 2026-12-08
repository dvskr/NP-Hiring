/**
 * /job-alerts after the Berry Editorial enhancement pass (2026-12-08). The
 * page drew the shared category hero in teal and a form in the old "warm
 * diorama" look (inline styles, inset clay shadows, grey teal labels, capitals
 * over the preview, emoji in the digest choice). It now has a hero of its own
 * and a Berry form band, styled from app/job-alerts/alerts.css (shared with
 * the manage page and the letter) and app/job-alerts/alerts-hero.css (the
 * hero, which only this page draws). These pins hold the new look:
 *   1. the hero opens with its own H1 in Young Serif 400 at the site's hero
 *      size, with only the breadcrumb before it (no eyebrow, no badge), and
 *      it renders outside the form's Suspense boundary, so the server's HTML
 *      carries it;
 *   2. the hero's one arch, a true 4:5 arch holding the bell, stands alone,
 *      is decoration only and is left off phones (2026-12-09: the round, dot
 *      and petal beside it were dropped so the words get the room);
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
 *
 * The alert unsubscribe and confirmed pages, /email-preferences and
 * /unsubscribe were grey cards with tailwind greys, pinks and reds. Each now
 * answers with one letter (app/job-alerts/Letter.tsx and letter.css): a white
 * card on a blush band, a small true arch with the state's drawing beside the
 * heading, full width pills. The third describe block pins the letter, and
 * the blocks after it pin each page that draws it.
 */
import { describe, expect, it } from 'vitest';
import { readCode } from '../helpers/source';

const PAGE = 'app/job-alerts/page.tsx';
const SHEET = 'app/job-alerts/alerts.css';
const HERO_SHEET = 'app/job-alerts/alerts-hero.css';
const MANAGE ='app/job-alerts/manage/page.tsx';
const MANAGE_SHEET = 'app/job-alerts/manage/manage.css';
const LETTER = 'app/job-alerts/Letter.tsx';
const LETTER_SHEET = 'app/job-alerts/letter.css';
const ALERT_UNSUB = 'app/job-alerts/unsubscribe/page.tsx';
const ALERT_CONFIRMED = 'app/job-alerts/confirmed/page.tsx';
const EMAIL_PREFS = 'app/email-preferences/page.tsx';
const UNSUB = 'app/unsubscribe/page.tsx';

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
    const heroCss = readCode(HERO_SHEET);
    const both = `${css}\n${heroCss}`;

    it('loads the hero\'s sheet after the shared one, and only on this page', () => {
        // The hero's rules must come after the shared sheet's, so its own
        // reduced-motion block is the one that wins (same specificity).
        const shared = tsx.indexOf("import './alerts.css';");
        expect(shared).toBeGreaterThan(-1);
        expect(tsx.indexOf("import './alerts-hero.css';")).toBeGreaterThan(shared);
        for (const other of [MANAGE, LETTER]) expect(readCode(other), other).not.toContain('alerts-hero.css');
        // The bell's keyframes stay shared: the manage page's bell rings with them.
        expect(css).toContain('@keyframes ja-bell-ring');
        expect(heroCss).not.toContain('@keyframes');
    });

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
        expect(decls.get('font-size')).toBe('var(--be-hero-h1)');
    });

    it('renders the hero outside the form\'s Suspense boundary', () => {
        const page = tsx.slice(tsx.indexOf('export default function JobAlertsPage'));
        expect(page.indexOf('<AlertsHero />')).toBeGreaterThan(-1);
        expect(page.indexOf('<AlertsHero />')).toBeLessThan(page.indexOf('<Suspense'));
        const hero = tsx.slice(tsx.indexOf('function AlertsHero'), tsx.indexOf('function LoadingFallback'));
        expect(hero).not.toMatch(/useSearchParams|useState|useEffect/);
    });

    it('stands the bell alone in a true arch, as decoration a phone leaves out', () => {
        expect(tsx).toMatch(/className="ja-hero__arch" aria-hidden="true" data-phone-hide=""/);
        const arch = rule(heroCss, '.ja-hero__arch');
        // A true arch, 4:5: 50 x width / height = 40% (SHARED rule 4), as wide
        // as the home page's (.hw-arch).
        const [w, h] = (arch.get('aspect-ratio') ?? '').split('/').map((n) => Number(n.trim()));
        expect([w, h]).toEqual([4, 5]);
        expect(arch.get('border-radius')).toBe('50% 50% 30px 30px / 40% 40% 30px 30px');
        expect(arch.get('overflow')).toBe('hidden');
        expect(arch.get('width')).toBe('var(--be-arch-w)');
        // The arch holds the hero's one drawing, the bell; nothing stands beside it.
        const hero = tsx.slice(tsx.indexOf('function AlertsHero'), tsx.indexOf('function LoadingFallback'));
        expect(hero.match(/<BerryIconSvg\b/g)).toHaveLength(1);
        expect(hero).toMatch(/<span className="ja-hero__bell">\s*<BerryIconSvg size=\{120\}>\{bell\}<\/BerryIconSvg>\s*<\/span>/);
        for (const source of [tsx, both]) expect(source).not.toMatch(/ja-wall/);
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
        const ringed = rules(both)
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
        expect(`${tsx}\n${both}`).not.toMatch(/uppercase|#1A2E35|#6B7F8A|#B0C4BC|#8A9BA6|#EF4444|#1b9688|clay/i);
        expect(tsx).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
        expect(tsx).not.toMatch(/>\s*Popular\b/);
        // A hard offset shadow is a shadow with no blur on both axes (6px 6px 0).
        for (const [selector, decls] of rules(both)) {
            expect(decls.get('box-shadow') ?? '', selector).not.toMatch(/\b[1-9]\d*px\s+[1-9]\d*px\s+0\b/);
        }
        // A field's edge needs 3:1 against the white card; a placeholder is text.
        const edge = rule(css, '.ja-page').get('--ja-edge') ?? '';
        expect(contrast(edge, '#FFFFFF'), edge).toBeGreaterThanOrEqual(3);
        const placeholder = rule(css, '.ja-input::placeholder').get('color') ?? '';
        expect(contrast(placeholder, '#FFFFFF'), placeholder).toBeGreaterThanOrEqual(4.5);
        // Every field carries be-input, so the site-wide field rules in
        // app/globals.css (a grey-green box, a slate text colour) leave it to
        // alerts.css, which sets its own ink (fix pass, 2026-12-08).
        expect(tsx.match(/className="ja-input( ja-select)? be-input"/g)).toHaveLength(7);
        expect(tsx).not.toMatch(/className="ja-input( ja-select)?"/);
        expect(rule(css, '.ja-input').get('color')).toBe('var(--be-ink)');
    });

    it('stops its motion when reduced motion is asked for, and in print', () => {
        // Each sheet rests its own motion, in a reduced block after the rules
        // it calms (a later rule of the same weight wins).
        let movingCount = 0;
        for (const [name, sheet] of [[SHEET, css], [HERO_SHEET, heroCss]] as const) {
            const at = sheet.indexOf('@media (prefers-reduced-motion: reduce)');
            expect(at, name).toBeGreaterThan(-1);
            const reduced = sheet.slice(at, sheet.indexOf('@media print'));
            expect(reduced, name).toMatch(/transition:\s*none|animation:\s*none/);
            const before = rules(sheet.slice(0, at));
            const moving = before.filter(([, d]) => /transform|rotate|translate|stroke-dashoffset/.test(d.get('transition') ?? ''));
            movingCount += moving.length;
            for (const [selector] of moving) {
                for (const one of selector.split(',').map((s) => s.trim())) expect(reduced, `${name}: ${one}`).toContain(one);
            }
            for (const [selector, decls] of before) {
                if (!decls.get('animation')) continue;
                for (const one of selector.split(',').map((s) => s.trim())) expect(reduced, `${name}: ${one}`).toContain(one);
            }
        }
        expect(movingCount).toBeGreaterThan(0);
        // The breadcrumb's fade rests too, after the rule that sets it.
        const crumbs = heroCss.indexOf('.ja-crumbs a {');
        expect(crumbs).toBeGreaterThan(-1);
        expect(heroCss.indexOf('@media (prefers-reduced-motion: reduce)')).toBeGreaterThan(crumbs);
        expect(heroCss.slice(heroCss.indexOf('@media (prefers-reduced-motion: reduce)'))).toMatch(/\.ja-crumbs a \{\s*transition: none;/);
        // The bell only ever swings where motion is welcome, and prints still.
        expect(heroCss).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.ja-hero__bell \{\s*animation: ja-bell-ring/);
        expect(heroCss.slice(heroCss.indexOf('@media print'))).toMatch(/\.ja-hero__bell \{\s*animation: none;/);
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

    it('asks a signed out reader to sign in, in a card of its own that returns here', () => {
        // The sentence the journey reads stays word for word, now the heading
        // of a white card (no new words), with a way to the login page that
        // brings the reader back (fix pass, 2026-12-08).
        expect(tsx).toContain("const SIGN_IN_HREF = '/login?redirectTo=/job-alerts/manage';");
        const card = tsx.slice(tsx.indexOf('{!loading && needsSignIn && ('), tsx.indexOf('{!loading && alerts.length === 0'));
        expect(card).toContain('<section className="ja-card jm-empty" aria-labelledby="jm-signin-title">');
        expect(card).toContain('<h2 id="jm-signin-title" className="jm-signin__title">Please sign in to manage your alerts.</h2>');
        expect(card.match(/<h2\b/g)).toHaveLength(1);
        expect(card).toMatch(/<Link href=\{SIGN_IN_HREF\} className="ja-btn ja-btn--berry">/);
        // Signed out there is nothing to count, a new alert needs the address
        // signing in gives, and the list is not empty but unknown.
        expect(tsx).toMatch(/\{!needsSignIn && \(\s*<div className="jm-bar">/);
        expect(tsx).toContain('{!loading && alerts.length === 0 && !error && !needsSignIn && (');
        expect(tsx).not.toContain("setError('Please sign in to manage your alerts.')");
        const text = hex(rule(css, '.jm-signin__title').get('color'));
        expect(contrast(text, hex('var(--be-paper)'))).toBeGreaterThanOrEqual(4.5);
    });

    it('runs its blush band down to the footer', () => {
        // The page is as tall as the main column's minimum (min-h-screen on
        // the alert routes), the band takes what the title leaves, and the
        // footer rises over its foot as it does on the home page.
        expect(tsx).toContain('<div className="ja-page jm-page">');
        const page = rule(css, '.jm-page');
        expect(page.get('display')).toBe('flex');
        expect(page.get('flex-direction')).toBe('column');
        expect(page.get('min-height')).toBe('100vh');
        const band = rule(css, '.jm-page > .ja-band');
        expect(band.get('flex')).toBe('1 0 auto');
        expect(band.get('padding-bottom')).toBe('calc(var(--be-band-pad-y) + 48px)');
        expect(rule(css, ':root:has(.jm-page)').get('--site-footer-pull')).toBe('-48px');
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
        // Its fields are the shared ones, ringed in alerts.css, and each
        // carries be-input so the site-wide field rules leave it alone.
        expect(tsx.match(/className="ja-input( ja-select)? be-input"/g)).toHaveLength(6);
        expect(tsx).not.toMatch(/className="ja-input( ja-select)?"/);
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

/** A literal string as a pattern. */
const escapeRe = (s: string): string => s.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');

/** The old grey card's look: tailwind greys, pinks, reds, greens and ambers, inline styles. */
function expectOldCardGone(source: string): void {
    // bg-gray-50 stays only as the preference rows' journey hook, which
    // letter.css paints cream (.jl-pref.bg-gray-50).
    const tsx = source.replaceAll('className="bg-gray-50 jl-pref"', '');
    expect(tsx).not.toMatch(/style=\{\{/);
    expect(tsx).not.toMatch(/\b(?:bg|text|border|from|to)-(?:gray|pink|red|green|amber|yellow|blue|teal)-\d{2,3}\b/);
    expect(tsx).not.toMatch(/\b(?:min-h-screen|rounded-(?:lg|xl|full)|shadow-(?:sm|md|lg))\b/);
    // Every spinner rests when motion is unwelcome (letter.css .jl-spin).
    expect((tsx.match(/animate-spin/g) ?? []).length).toBe((tsx.match(/animate-spin jl-spin/g) ?? []).length);
}

describe('the alert and email pages\' letter in Berry Editorial (enhancement pass)', () => {
    const tsx = readCode(LETTER);
    const css = readCode(LETTER_SHEET);
    const base = readCode(SHEET);

    it('draws one white card on a blush band, with no state, so server and client pages share it', () => {
        expect(tsx).toContain("import './alerts.css';");
        expect(tsx).toContain("import './letter.css';");
        expect(tsx).not.toMatch(/'use client'|use(?:State|Effect|SearchParams|Router)\b/);
        expect(tsx).toContain("<div className={pulled ? 'ja-page jl-band jl-band--pulled' : 'ja-page jl-band'}>");
        expect(tsx).toMatch(/`ja-card jl-letter \$\{className\}` : 'ja-card jl-letter'/);
        const band = rule(css, '.jl-band');
        expect(band.get('background')).toBe('var(--be-blush)');
        expect(band.get('padding')).toBe('var(--be-band-pad-y) var(--be-band-gutter)');
        expect(rule(base, '.ja-card').get('background')).toBe('var(--be-paper)');
    });

    it('runs its band from under the header down to the footer', () => {
        // As tall as the main column's minimum, so no cream is left above the
        // footer, and the footer rises over its foot as on the home page
        // (fix pass, 2026-12-08).
        const band = rule(css, '.jl-band');
        expect(band.get('min-height')).toBe('100vh');
        expect(band.get('padding-bottom')).toBe('calc(var(--be-band-pad-y) + 48px)');
        expect(rule(css, ':root:has(.jl-band)').get('--site-footer-pull')).toBe('-48px');
        // A route with the main column's default 64px top padding pulls the
        // band up by it; the alert routes have none, so they do not.
        expect(rule(css, '.jl-band--pulled').get('margin-top')).toBe('-64px');
        expect(readCode('components/MainContent.tsx')).toContain("let className = 'pt-16 pb-20 md:pb-0';");
        for (const path of [EMAIL_PREFS, UNSUB]) {
            const page = readCode(path);
            const letters = page.match(/<Letter\b/g) ?? [];
            expect(letters.length, path).toBeGreaterThan(0);
            expect(page.match(/<Letter\s+pulled\s/g), path).toHaveLength(letters.length);
        }
        for (const path of [ALERT_UNSUB, ALERT_CONFIRMED]) expect(readCode(path), path).not.toMatch(/<Letter\s+pulled\b/);
    });

    it('stands the state\'s drawing in a true arch beside the heading, as decoration', () => {
        expect(tsx).toMatch(/<span className=\{`jl-arch jl-arch--\$\{tone\}`\} aria-hidden="true">\s*\{art\}\s*<\/span>\s*\{heading\}/);
        const arch = rule(css, '.jl-arch');
        const [w, h] = (arch.get('aspect-ratio') ?? '').split('/').map((n) => Number(n.trim()));
        const v = Math.round((50 * w / h) * 10) / 10;
        expect(arch.get('border-radius')).toBe(`50% 50% 22px 22px / ${v}% ${v}% 22px 22px`);
        expect(arch.get('--bi-wash')).toBe('#FFFFFF');
        const grounds: Record<string, string> = { blush: 'var(--be-blush)', leaf: 'var(--be-leaf-tint)', apricot: 'var(--be-apricot)' };
        expect(tsx).toContain("export type LetterTone = 'blush' | 'leaf' | 'apricot';");
        for (const [tone, ground] of Object.entries(grounds)) expect(rule(css, `.jl-arch--${tone}`).get('background')).toBe(ground);
    });

    it('sets its headings in Young Serif 400 and its actions as full width pills with focus rings', () => {
        for (const selector of ['.jl-h1', '.jl-letterhead', '.jl-h2']) {
            expect(rule(css, selector).get('font-family'), selector).toBe('var(--font-heading)');
            expect(rule(css, selector).get('font-weight'), selector).toBe('400');
        }
        expect(rule(css, '.jl-actions > .ja-btn').get('width')).toBe('100%');
        expect(rule(base, '.ja-btn').get('border-radius')).toBe('999px');
        expect(rule(base, '.ja-btn').get('min-height')).toBe('52px');
        for (const selector of ['.jl-text-link:focus-visible', '.jl-foot a:focus-visible']) {
            expect(rule(css, selector).get('outline'), selector).toBe('3px solid var(--be-berry)');
            expect(rule(css, selector).get('outline-offset'), selector).toBe('3px');
        }
        // A quiet pill that is waiting neither lifts nor turns berry.
        expect(base).toMatch(/\.ja-btn--quiet:hover:not\(:disabled\) \{/);
        expect(base).not.toMatch(/\.ja-btn--quiet:hover \{/);
        // While an action runs, the quiet way out cannot be followed either.
        expect(rule(css, '.jl-text-link[aria-disabled="true"]').get('pointer-events')).toBe('none');
    });

    it('keeps every word on its ground readable', () => {
        const pairs: Array<[string, string]> = [
            ['.jl-h1', 'var(--be-paper)'],
            ['.jl-h1 em', 'var(--be-paper)'],
            ['.jl-letterhead', 'var(--be-paper)'],
            ['.jl-h2', 'var(--be-paper)'],
            ['.jl-sub', 'var(--be-paper)'],
            ['.jl-body', 'var(--be-paper)'],
            ['.jl-wait', 'var(--be-paper)'],
            ['.jl-error', 'var(--be-paper)'],
            ['.jl-text-link', 'var(--be-paper)'],
            ['.jl-text-link--berry', 'var(--be-paper)'],
            ['.ja-btn.jl-btn--danger', 'var(--be-paper)'],
            ['.jl-foot', 'var(--be-paper)'],
            ['.jl-foot a', 'var(--be-paper)'],
            ['.jl-pref__name', 'var(--be-cream)'],
            ['.jl-pref__mark', 'var(--be-cream)'],
            ['.jl-pref__mark--on', 'var(--be-cream)'],
        ];
        for (const [selector, ground] of pairs) {
            const ratio = contrast(hex(rule(css, selector).get('color')), hex(ground));
            expect(ratio, `${selector} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
        expect(rule(css, '.jl-pref.bg-gray-50').get('background')).toBe('var(--be-cream)');
    });

    it('rests its spinner and its link\'s fade when reduced motion is asked for, and in print', () => {
        const at = css.indexOf('@media (prefers-reduced-motion: reduce)');
        expect(at).toBeGreaterThan(-1);
        const reduced = css.slice(at, css.indexOf('@media print'));
        for (const [selector, decls] of rules(css.slice(0, at))) {
            if (decls.get('transition')) expect(reduced, selector).toMatch(new RegExp(escapeRe(selector) + String.raw` \{\s*transition: none;`));
        }
        expect(reduced).toMatch(/\.jl-spin \{\s*animation: none;/);
        expect(css.slice(css.indexOf('@media print'))).toMatch(/\.jl-spin \{\s*animation: none;/);
    });
});

describe('/job-alerts/unsubscribe in Berry Editorial (enhancement pass)', () => {
    const tsx = readCode(ALERT_UNSUB);

    it('answers every state with the letter: blush to ask, leaf when done, apricot when the link fails', () => {
        expect(tsx).toMatch(/^'use client'/);
        expect(tsx).toContain("import Letter from '../Letter';");
        expect(tsx).not.toMatch(/from '@\/components\/berry\/BerryIcon'/);
        expect(tsx.match(/<h1 /g)).toHaveLength(3);
        expect(tsx.match(/<h1 className="jl-h1">/g)).toHaveLength(3);
        expect(tsx).toMatch(/tone="apricot"\s+art=\{<BerryIconSvg size=\{72\}>\{question\}<\/BerryIconSvg>\}\s+heading=\{<h1 className="jl-h1">Something Went Wrong<\/h1>\}/);
        expect(tsx).toContain('const drawing = { paused: clockHalf, weekly: calendar, deleted: inbox }[outcome];');
        expect(tsx).toMatch(/tone="leaf"\s+art=\{<BerryIconSvg size=\{72\}>\{drawing\}<\/BerryIconSvg>\}\s+heading=\{<h1 className="jl-h1">\{copy\.title\}<\/h1>\}/);
        expect(tsx).toMatch(/tone="blush"\s+art=\{<BerryIconSvg size=\{72\}>\{mail\}<\/BerryIconSvg>\}/);
        // The heading keeps its words; one of them is berry.
        expect(tsx).toContain('{isRunning ? <>Too many <em>emails</em>?</> : <>This alert is already <em>paused</em></>}');
        // Loading and the Suspense fallback wait in the same letter, announced.
        expect(tsx).toMatch(/<p className="jl-wait" role="status">/);
        expect(tsx).toContain('return <WaitLetter label="Loading your alert…" />;');
        expect(tsx).toContain('return <WaitLetter label="Loading..." />;');
    });

    it('keeps each choice a full width pill, the way out a real link, and the footnote\'s token link', () => {
        for (const label of ['Pause this alert', 'Send it weekly instead', 'Delete this alert permanently']) {
            const at = tsx.indexOf(label);
            expect(at, label).toBeGreaterThan(-1);
            const control = tsx.slice(tsx.lastIndexOf('<button', at), at);
            expect(control, label).toMatch(/type="button"/);
            expect(control, label).toMatch(/className="ja-btn ja-btn--(?:berry|quiet)/);
        }
        expect(tsx).toMatch(/className="ja-btn ja-btn--quiet jl-btn--danger"/);
        expect(tsx).toMatch(/<Link\s+href=\{`\/job-alerts\/manage\?token=\$\{encodeURIComponent\(token \?\? ''\)\}`\}\s+className="ja-btn ja-btn--quiet"\s*>\s*Change what it sends me/);
        expect(tsx).toMatch(/<Link\s+href="\/jobs"\s+aria-disabled=\{busy \|\| undefined\}\s+className="jl-text-link"\s*>\s*Never mind, keep everything as-is/);
        expect(tsx).toMatch(/<p className="jl-foot">\s*Pausing and cadence changes only affect this one alert\./);
        expect(tsx).toMatch(/<div role="alert" className="ja-notice ja-notice--error">/);
    });

    it('drops the old grey card', () => {
        expectOldCardGone(tsx);
        expect(tsx).not.toMatch(/AlertTriangle|CheckCircle/);
    });
});

describe('/job-alerts/confirmed in Berry Editorial (enhancement pass)', () => {
    const tsx = readCode(ALERT_CONFIRMED);

    it('answers with the letter: the bell on leaf tint when set, the question on apricot when the link fails', () => {
        expect(tsx).not.toMatch(/'use client'/);
        expect(tsx).toContain("import BerryIcon from '@/components/berry/BerryIcon';");
        expect(tsx).toContain("import Letter from '../Letter';");
        expect(tsx).toContain("tone={ok ? 'leaf' : 'apricot'}");
        expect(tsx).toContain("art={<BerryIcon name={ok ? 'bell' : 'question'} size={72} />}");
        expect(tsx.match(/<h1 /g)).toHaveLength(1);
        expect(tsx).toContain('heading={<h1 className="jl-h1">{headline}</h1>}');
        // The phone layout's hook for the card's padding (app/phone-layout.css).
        expect(tsx).toContain('className="page-card"');
        expect(tsx).toMatch(/<Link href="\/jobs" className="ja-btn ja-btn--berry">\s*Browse \{brand\.niche\.short\} jobs\s*<\/Link>/);
        expect(tsx).toContain('robots: { index: false, follow: false }');
    });

    it('drops the clay card', () => {
        expectOldCardGone(tsx);
        expect(tsx).not.toMatch(/clayCard|linear-gradient|#1A2E35|#4A5568|font-lora|CheckCircle2|AlertCircle/);
    });
});

describe('/email-preferences in Berry Editorial (enhancement pass)', () => {
    const tsx = readCode(EMAIL_PREFS);

    it('answers with the letter: the mail on blush for the settings, the question on apricot for a bad link', () => {
        expect(tsx).toMatch(/^'use client'/);
        expect(tsx).toContain("import Letter from '../job-alerts/Letter';");
        expect(tsx).not.toMatch(/from '@\/components\/berry\/BerryIcon'/);
        expect(tsx.match(/<h1 /g)).toHaveLength(2);
        expect(tsx).toMatch(/tone="apricot"\s+art=\{<BerryIconSvg size=\{72\}>\{question\}<\/BerryIconSvg>\}\s+heading=\{<h1 className="jl-h1">Invalid Link<\/h1>\}/);
        expect(tsx).toMatch(/tone="blush"\s+art=\{<BerryIconSvg size=\{72\}>\{mail\}<\/BerryIconSvg>\}\s+heading=\{\s*<div>\s*<h1 className="jl-h1">Email Preferences<\/h1>\s*<p className="jl-sub">\{preferences\?\.email\}<\/p>/);
        expect(tsx).toMatch(/<p className="jl-wait" role="status">[\s\S]*?Loading your preferences\.\.\./);
        expect(tsx).toMatch(/<Link href="\/#subscribe" className="ja-btn ja-btn--berry">\s*Sign Up for Alerts/);
        expect(tsx).toMatch(/<Link href="\/" className="jl-text-link">\s*Go to Homepage/);
    });

    it('keeps each preference a bg-gray-50 row with exactly one pill, berry to subscribe and quiet to unsubscribe', () => {
        // tests/e2e/journeys/messaging-alerts.spec.ts finds each row by
        // div.bg-gray-50 and its name, then reads its one button.
        const row = tsx.slice(tsx.indexOf('function PrefRow'), tsx.indexOf('function WaitLetter'));
        expect(row).toContain('<div className="bg-gray-50 jl-pref">');
        expect(row.match(/<button/g)).toHaveLength(1);
        expect(row).toContain('type="button"');
        expect(row).toContain("className={on ? 'ja-btn ja-btn--quiet' : 'ja-btn ja-btn--berry'}");
        expect(row).toContain("{on ? 'Unsubscribe' : 'Subscribe'}");
        expect(row).toContain('aria-describedby={id}');
        const rows: Array<[string, string, string]> = [
            ['Weekly Job Alerts', '!!preferences?.isSubscribed', 'handleToggleSubscription'],
            ['Monthly Newsletter', '!!preferences?.newsletterOptIn', 'handleToggleNewsletter'],
            ['Profile Completion Nudges', 'preferences?.preferences?.profileNudge ?? true', "() => handleTogglePreference('profileNudge')"],
            ['Saved Job Reminders', 'preferences?.preferences?.savedJobReminder ?? true', "() => handleTogglePreference('savedJobReminder')"],
        ];
        for (const [name, on, toggle] of rows) {
            const wired = new RegExp(String.raw`name="${escapeRe(name)}"\s+on=\{${escapeRe(on)}\}\s+disabled=\{updating\}\s+onToggle=\{${escapeRe(toggle)}\}`);
            expect(tsx, name).toMatch(wired);
        }
        expect(tsx.match(/<PrefRow\b/g)).toHaveLength(4);
        expect(tsx).toMatch(/\{\(preferences\?\.isSubscribed \|\| preferences\?\.newsletterOptIn\) && \(\s*<div className="jl-actions">\s*<button\s+type="button"\s+onClick=\{handleToggleSubscription\}\s+disabled=\{updating\}\s+className="ja-btn ja-btn--quiet jl-btn--danger"\s*>\s*Unsubscribe from All Emails/);
        expect(tsx).toContain('<div role="status" className="ja-notice ja-notice--ok">');
        expect(tsx).toContain('<div role="alert" className="ja-notice ja-notice--error">');
        expect(tsx).toMatch(/<Link href="\/jobs" className="ja-row-link">\s*Browse Jobs\s*<span className="ja-arrow" aria-hidden="true">/);
    });

    it('drops the old grey card', () => {
        expectOldCardGone(tsx);
        expect(tsx).not.toMatch(/AlertTriangle|text-yellow-500|→/);
    });
});

describe('/unsubscribe in Berry Editorial (enhancement pass)', () => {
    const tsx = readCode(UNSUB);

    it('keeps the brand as its H1, the letterhead beside the arch, and each state as an H2', () => {
        expect(tsx).toMatch(/^'use client'/);
        expect(tsx).toContain("import Letter from '../job-alerts/Letter';");
        expect(tsx).not.toMatch(/from '@\/components\/berry\/BerryIcon'/);
        expect(tsx.match(/<h1 /g)).toHaveLength(2);
        expect(tsx.match(/heading=\{<h1 className="jl-letterhead">\{brand\.name\}<\/h1>\}/g)).toHaveLength(2);
        for (const state of ['Processing your request...', 'Welcome back!', 'You&apos;ve been unsubscribed', 'Something went wrong']) {
            const at = tsx.indexOf(state);
            expect(at, state).toBeGreaterThan(-1);
            expect(tsx.slice(tsx.lastIndexOf('<h2', at), at), state).toMatch(/^<h2 className="jl-h2(?: jl-h2--wait)?">/);
        }
        expect(tsx).toContain("const tone = loading ? 'blush' : resubscribed || success ? 'leaf' : 'apricot';");
        expect(tsx).toContain('const drawing = loading || resubscribed ? mail : success ? inbox : question;');
    });

    it('keeps its controls: a link home in each state, the resubscribe button and the support address', () => {
        // A link holding a button was two controls in one; each is now one link.
        expect(tsx).not.toMatch(/<Link[^>]*>\s*<button/);
        expect(tsx.match(/<Link href="\/" className="ja-btn ja-btn--berry">\s*Return to Homepage\s*<\/Link>/g)).toHaveLength(3);
        expect(tsx).toMatch(/<button\s+type="button"\s+onClick=\{handleResubscribe\}\s+disabled=\{resubscribing\}\s+className="jl-text-link jl-text-link--berry"\s*>/);
        expect(tsx).toContain("'Changed your mind? Resubscribe'");
        expect(tsx).toMatch(/<a\s+href=\{`mailto:\$\{brand\.email\.support\}`\}\s+className="jl-text-link jl-text-link--berry"\s*>\s*Contact support/);
        expect(tsx).toContain('<p role="alert" className="jl-error">{resubscribeError}</p>');
        // p10-alerts-unsubscribe-suppression reads the resubscribe handler up
        // to the first return, so nothing that returns may come before it.
        expect(tsx.indexOf('return (')).toBeGreaterThan(tsx.indexOf('const handleResubscribe'));
    });

    it('waits in the same letter before its search parameters arrive', () => {
        expect(tsx).toContain('<Suspense fallback={<WaitLetter />}>');
        expect(tsx).toMatch(/<p className="jl-wait" role="status">[\s\S]*?Loading\.\.\./);
    });

    it('drops the old grey card', () => {
        expectOldCardGone(tsx);
        expect(tsx).not.toMatch(/CheckCircle|XCircle|bg-white|w-16 h-16/);
    });
});
