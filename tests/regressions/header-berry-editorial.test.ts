/**
 * Berry Editorial (the owner's pick, 2026-12-07): the site header, its auth
 * pills, the phone menu and the account menu move from the soft blush and
 * oxblood palette (owner decision 5, 2026-09-29) to the approved artboard's
 * first section. Pins, all static source guards plus WCAG maths:
 *   1. The bar: a white pill (radius 999) with the full #EADBD3 hairline and
 *      the artboard's soft plum shadow at rest, on a cream strip; NP's logo
 *      mark and the board's name in plum and berry. No oxblood, old blush,
 *      mint, or neumorphic white inset highlight anywhere in the chrome.
 *   2. Desktop nav links: plum #3A1626 text, hover berry #B8185F on the blush
 *      #FBE3EC, current page #9C134F on the blush, a visible 3px berry
 *      :focus-visible outline, and AA contrast for every state.
 *   3. The phone menu (components/PhoneMenu.tsx, its look in
 *      components/phone-menu.ts; the phone restructure of 2026-11-27): the
 *      round button is cream with the hairline, the card is white paper with
 *      the hairline and a plum shadow, rows plum, the current row berry on
 *      blush, labels in normal case, Post a Job the berry pill with its
 *      keycap edge, all at AA.
 *   4. Log in (a quiet cream pill with the hairline) and Sign up (the berry
 *      pill with the 3px #7E0F40 keycap edge, lifting on hover and pressing
 *      down on click) are styled by a hoisted stylesheet with a focus-visible
 *      outline, never by inline styles or mouse handlers (an inline
 *      box-shadow erased the focus ring, and the old primary check never
 *      matched, leaving Sign up pale after a hover).
 *   5. The employer Post Job CTA is the same berry pill, by the same rules.
 *   6. The account menu (components/auth/UserMenu.tsx) is white paper with
 *      plum text, its old mint and neumorphic look gone, at AA.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PHONE_MENU_CSS } from '@/components/phone-menu';

const ROOT = process.cwd();
const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

const HEADER = read('components/Header.tsx');
const AUTH = read('components/auth/HeaderAuth.tsx');
const PHONE_MENU = read('components/PhoneMenu.tsx');
const USER_MENU = read('components/auth/UserMenu.tsx');
/** The phone menu's stylesheet, line endings normalized like the sources above. */
const MENU_CSS = PHONE_MENU_CSS.replace(/\r\n/g, '\n');

// ── WCAG 2.x contrast ────────────────────────────────────────────────────────

type Rgb = [number, number, number];
const hexRgb = (hex: string): Rgb => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (rgb: Rgb) => {
    const [r, g, b] = rgb.map((v) => channel(v / 255));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
function contrast(a: Rgb, b: Rgb): number {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
}
const ratio = (a: string, b: string) => contrast(hexRgb(a), hexRgb(b));
const AA = 4.5;
/** WCAG 1.4.11: a focus indicator against the colours next to it. */
const NON_TEXT = 3;

/** The bar: white paper. */
const BAR = '#FFFFFF';
/** The strip around the bar takes the page's cream ground. */
const PANEL = '#FFF8F2';
const BLUSH = '#FBE3EC';
const PLUM = '#3A1626';
const BERRY = '#B8185F';
const BERRY_HOVER = '#9C134F';
const KEYCAP = '#7E0F40';
const HAIRLINE = '1px solid #EADBD3';
/** The berry pill's lower edge (--be-shadow-button). */
const BUTTON_SHADOW = '0 3px 0 #7E0F40, 0 12px 24px rgba(184,24,95,0.16)';

// ── CSS helpers ──────────────────────────────────────────────────────────────

/** Body of the rule whose selector list is exactly `selector`. */
function cssRule(src: string, selector: string): string {
    const start = src.indexOf(`${selector} {`);
    expect(start, `rule ${selector}`).toBeGreaterThanOrEqual(0);
    return src.slice(start + selector.length + 2, src.indexOf('}', start));
}
function decl(rule: string, property: string): string {
    const m = rule.match(new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+);`));
    expect(m, `${property} in ${rule}`).not.toBeNull();
    return m![1].trim();
}
/** The `outline: 3px solid <hex>` of a focus rule, with its 3px or 2px offset. */
function ring(rule: string): string {
    const m = decl(rule, 'outline').match(/^3px solid (#[0-9A-Fa-f]{6})$/);
    expect(m, 'outline: 3px solid <hex>').not.toBeNull();
    expect(decl(rule, 'outline-offset')).toMatch(/^[23]px$/);
    return m![1];
}

/** The HeaderAuth stylesheet string. */
function authCss(): string {
    const start = AUTH.indexOf('const HEADER_AUTH_CSS = `');
    expect(start, 'HEADER_AUTH_CSS').toBeGreaterThan(-1);
    const body = AUTH.slice(start + 'const HEADER_AUTH_CSS = `'.length);
    return body.slice(0, body.indexOf('`'));
}

/** Header's own <style> block. */
function headerCss(): string {
    const start = HEADER.indexOf('<style>{`');
    expect(start, 'Header <style> block').toBeGreaterThan(-1);
    return HEADER.slice(start, HEADER.indexOf('`}</style>', start));
}

// ── 1. The bar ───────────────────────────────────────────────────────────────

describe('Berry Editorial bar', () => {
    it('is a white pill with the full hairline and the artboard shadow at rest, on the cream strip', () => {
        expect(HEADER).toContain("borderRadius: '999px',");
        expect(HEADER).toContain("backgroundColor: '#FFFFFF',");
        expect(HEADER).toContain("border: '1px solid #EADBD3',");
        expect(HEADER).toMatch(/boxShadow: scrolled\s*\n\s*\? '[^']+'\s*\n\s*: '0 12px 32px rgba\(58,22,38,0\.07\)',/);
        expect(HEADER).toContain("background: 'var(--site-header-strip, var(--be-cream))'");
    });

    it('the scrolled shadow stays in the plum hue with no inset highlight', () => {
        const scrolled = HEADER.match(/boxShadow: scrolled\s*\n\s*\? '([^']+)'/);
        expect(scrolled).not.toBeNull();
        expect(scrolled![1]).toMatch(/^0 \d+px \d+px rgba\(58,22,38,0\.\d+\)$/);
        expect(scrolled![1]).not.toContain('inset');
    });

    it('carries no oxblood, old blush, old ground or mint in the chrome', () => {
        const old = ['#7A1C2B', '#FCEEF0', '#9D174D', '#BE185D', '#831843', '#3D2A2E', '#3D2E24', 'RGBA(122,28,43', 'RGBA(190,24,93', '#F5F0EB'];
        const mint = ['#D5F5F1', '#B9EBD6', '#EDF2EE', '#EDF5F0', '#374151', 'RGBA(213, 232, 224'];
        for (const [file, src] of [['Header.tsx', HEADER], ['HeaderAuth.tsx', AUTH], ['PhoneMenu.tsx', PHONE_MENU], ['phone-menu.ts', MENU_CSS], ['UserMenu.tsx', USER_MENU]] as const) {
            for (const colour of [...old, ...mint]) {
                expect(src.toUpperCase(), `${file} still uses ${colour}`).not.toContain(colour);
            }
        }
    });

    it('has no neumorphic white inset highlights', () => {
        for (const src of [HEADER, AUTH, PHONE_MENU, MENU_CSS, USER_MENU]) {
            expect(src).not.toMatch(/inset[^;'"`]*rgba\(255,\s*255,\s*255/);
            expect(src).not.toMatch(/-\d+px -\d+px \d+px rgba\(255,\s*255,\s*255/);
        }
    });

    it("shows NP's logo mark and the board's name in Young Serif, plum with the accent in berry, at AA on the bar", () => {
        expect(HEADER).toContain('src="/logo-mark.png"');
        expect(fs.existsSync(path.join(ROOT, 'public', 'logo-mark.png'))).toBe(true);
        // The name beside the mark names the link, so the picture is decorative.
        const logo = HEADER.slice(HEADER.indexOf('<Image'), HEADER.indexOf('/>', HEADER.indexOf('<Image')));
        expect(logo).toContain('alt=""');
        expect(HEADER).toMatch(/className="font-heading hdr-word"\s*style=\{\{\s*fontSize: '25px',\s*fontWeight: 400,\s*color: '#3A1626',/);
        expect(HEADER).toContain("<span style={{ color: '#B8185F' }}>{WORDMARK.accent}</span>");
        expect(ratio(PLUM, BAR)).toBeGreaterThanOrEqual(AA);
        expect(ratio(BERRY, BAR)).toBeGreaterThanOrEqual(AA);
    });
});

// ── 2. Desktop nav links ─────────────────────────────────────────────────────

describe('desktop nav links', () => {
    const css = headerCss();
    const base = cssRule(css, '.nav-pill-floating');
    const hover = cssRule(css, '.nav-pill-floating:hover:not([aria-current="page"])');
    const current = cssRule(css, '.nav-pill-floating[aria-current="page"]');
    const focus = cssRule(css, '.nav-pill-floating:focus-visible');

    it('are plum pills that take the blush with berry text on hover and on the page on screen', () => {
        expect(decl(base, 'color')).toBe(PLUM);
        expect(decl(base, 'border-radius')).toBe('999px');
        expect(decl(hover, 'background-color')).toBe(BLUSH);
        expect(decl(hover, 'color')).toBe(BERRY);
        expect(decl(current, 'color')).toBe(BERRY_HOVER);
        expect(decl(current, 'background-color')).toBe(BLUSH);
    });

    it('no link state paints a shadow or border, so nothing competes with the focus outline', () => {
        expect(decl(base, 'box-shadow')).toBe('none');
        expect(hover).not.toMatch(/box-shadow|border-color/);
        expect(current).not.toMatch(/box-shadow|border-color/);
        expect(decl(focus, 'box-shadow')).toBe('none');
    });

    it('every text state clears AA on the bar', () => {
        expect(ratio(decl(base, 'color'), BAR)).toBeGreaterThanOrEqual(AA);
        expect(ratio(decl(hover, 'color'), decl(hover, 'background-color'))).toBeGreaterThanOrEqual(AA);
        expect(ratio(decl(current, 'color'), decl(current, 'background-color'))).toBeGreaterThanOrEqual(AA);
    });

    it('the 3px berry focus outline is visible against the bar and the blush', () => {
        const colour = ring(focus);
        expect(colour).toBe(BERRY);
        expect(ratio(colour, BAR)).toBeGreaterThanOrEqual(NON_TEXT);
        expect(ratio(colour, BLUSH)).toBeGreaterThanOrEqual(NON_TEXT);
    });

    it('hover does not lift the link, and reduced motion drops the press scale', () => {
        expect(hover).not.toContain('transform');
        const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce) {'));
        expect(reduced).toMatch(/\.nav-pill-floating:active,[\s\S]*?\{ transform: none; \}/);
    });

    it('carry no icon: the artboard sets the links as words alone', () => {
        const nav = HEADER.slice(HEADER.indexOf('<nav className="hidden lg:flex'), HEADER.indexOf('</nav>'));
        expect(nav).toContain('{link.label}');
        expect(nav).not.toMatch(/<NavIcon|link\.icon/);
    });
});

// ── 3. The phone menu: its round button and its card ────────────────────────

describe('phone menu button and card', () => {
    const button = cssRule(MENU_CSS, '.phone-menu-button');
    const card = cssRule(MENU_CSS, '.phone-menu-card');
    const row = cssRule(MENU_CSS, '.phone-menu-link');
    const current = cssRule(MENU_CSS, '.phone-menu-link[aria-current="page"]');
    const label = cssRule(MENU_CSS, '.phone-menu-label');
    const chevron = cssRule(MENU_CSS, '.phone-menu-chevron');
    const small = cssRule(MENU_CSS, '.phone-menu-small-link');
    const account = cssRule(MENU_CSS, '.phone-menu-account');
    const groups = cssRule(MENU_CSS, '.phone-menu-card > nav');
    const browse = cssRule(MENU_CSS, '.phone-menu-browse');
    const post = cssRule(MENU_CSS, '.phone-menu-post');
    const create = cssRule(MENU_CSS, '.phone-menu-create');

    it('the round button is cream with the hairline, and no shadow competes with the focus ring', () => {
        expect(decl(button, 'background-color')).toBe(PANEL);
        expect(decl(button, 'border')).toBe(HAIRLINE);
        expect(decl(button, 'color')).toBe(PLUM);
        expect(decl(button, 'border-radius')).toBe('999px');
        expect(button).not.toContain('box-shadow');
        expect(ratio(PLUM, PANEL)).toBeGreaterThanOrEqual(AA);
        // Open, it takes the blush with berry ink, at AA.
        const open = cssRule(MENU_CSS, '.phone-menu-button:hover,\n.phone-menu-button[aria-expanded="true"]');
        expect(ratio(decl(open, 'color'), decl(open, 'background-color'))).toBeGreaterThanOrEqual(AA);
        // Its look is the stylesheet's: no inline style on the button to beat the ring.
        const tag = PHONE_MENU.slice(PHONE_MENU.indexOf('<button'), PHONE_MENU.indexOf('</button>'));
        expect(tag).toContain('className="phone-menu-button"');
        expect(tag).not.toContain('style=');
    });

    it('the card is white paper: radius 24, the full hairline and a plum shadow', () => {
        expect(decl(card, 'background-color')).toBe(BAR);
        expect(decl(card, 'border')).toBe(HAIRLINE);
        expect(decl(card, 'border-radius')).toBe('24px');
        expect(decl(card, 'box-shadow')).toMatch(/^0 \d+px \d+px rgba\(58,22,38,0\.\d+\)$/);
        // No inset highlight in the shadow. The card's sides do clear the
        // phone's safe area insets, so the check reads the shadow, not the
        // whole rule.
        expect(decl(card, 'box-shadow')).not.toContain('inset');
    });

    it('rows are plum and mark the page on screen as the desktop links do, at AA', () => {
        expect(decl(row, 'color')).toBe(PLUM);
        expect(decl(current, 'color')).toBe(BERRY_HOVER);
        expect(decl(current, 'background-color')).toBe(BLUSH);
        expect(ratio(decl(row, 'color'), BAR)).toBeGreaterThanOrEqual(AA);
        expect(ratio(decl(current, 'color'), decl(current, 'background-color'))).toBeGreaterThanOrEqual(AA);
        expect(PHONE_MENU).toContain("aria-current={here ? 'page' : undefined}");
    });

    it('group labels are berry in normal case, and labels, chevrons and small links clear AA on the card', () => {
        expect(decl(label, 'color')).toBe(BERRY);
        expect(label).not.toContain('uppercase');
        for (const [name, rule] of [['label', label], ['chevron', chevron], ['small link', small]] as const) {
            expect(ratio(decl(rule, 'color'), BAR), name).toBeGreaterThanOrEqual(AA);
        }
    });

    it('hairlines part the groups and the account row', () => {
        expect(decl(groups, 'border-top')).toBe(HAIRLINE);
        expect(decl(account, 'border-top')).toBe(HAIRLINE);
    });

    it('Post a Job is the berry pill with its keycap edge, Browse Jobs the plum pill, Create account the quiet cream pill, all at AA', () => {
        expect(decl(post, 'background-color')).toBe(BERRY);
        expect(decl(post, 'box-shadow')).toBe(BUTTON_SHADOW);
        expect(ratio(decl(post, 'color'), decl(post, 'background-color'))).toBeGreaterThanOrEqual(AA);
        expect(ratio('#FFFFFF', decl(cssRule(MENU_CSS, '.phone-menu-post:hover'), 'background-color'))).toBeGreaterThanOrEqual(AA);
        expect(decl(cssRule(MENU_CSS, '.phone-menu-post:active'), 'box-shadow')).toBe(`0 1px 0 ${KEYCAP}`);
        expect(decl(browse, 'background-color')).toBe(PLUM);
        expect(ratio(decl(browse, 'color'), decl(browse, 'background-color'))).toBeGreaterThanOrEqual(AA);
        expect(decl(create, 'background-color')).toBe(PANEL);
        expect(decl(create, 'border')).toBe(HAIRLINE);
        expect(ratio(decl(create, 'color'), PANEL)).toBeGreaterThanOrEqual(AA);
        for (const rule of [cssRule(MENU_CSS, '.phone-menu-cta'), create]) expect(decl(rule, 'border-radius')).toBe('999px');
    });

    it('keyboard focus paints the 3px berry outline, visible on the card and on the cream button', () => {
        const focus = cssRule(MENU_CSS, '.phone-menu-card button:focus-visible');
        const colour = ring(focus);
        expect(MENU_CSS).toContain('.phone-menu-button:focus-visible,');
        for (const bg of [BAR, PANEL, BLUSH]) expect(ratio(colour, bg), bg).toBeGreaterThanOrEqual(NON_TEXT);
        // The berry pill keeps its keycap edge under the ring.
        expect(decl(cssRule(MENU_CSS, '.phone-menu-card .phone-menu-post:focus-visible'), 'box-shadow')).toBe(BUTTON_SHADOW);
    });
});

// ── 4. Log in / Sign up ──────────────────────────────────────────────────────

describe('HeaderAuth pills', () => {
    const css = authCss();
    const signedOut = AUTH.slice(AUTH.lastIndexOf('return ('));

    it('the links carry classes only: no inline style, no mouse handlers', () => {
        expect(signedOut).toContain('<Link href="/login" onClick={onNavigate} className="header-auth-pill header-auth-login">');
        expect(signedOut).toContain('<Link href="/signup" onClick={onNavigate} className="header-auth-pill header-auth-signup">');
        expect(AUTH).not.toMatch(/onMouseEnter|onMouseLeave|style\.boxShadow|style\.backgroundColor/);
        expect(AUTH).not.toContain("'rgb(190,24,93)'");
        expect(signedOut).not.toContain('style={');
    });

    it('the stylesheet is hoisted once and is a static string', () => {
        expect(signedOut).toContain('<style href="header-auth-pills" precedence="default">');
        expect(signedOut).toContain('{HEADER_AUTH_CSS}');
        expect(css).not.toContain('${');
    });

    it('both are 46px pills in Onest 700', () => {
        const pill = cssRule(css, '.header-auth-pill');
        expect(decl(pill, 'border-radius')).toBe('999px');
        expect(decl(pill, 'height')).toBe('46px');
        expect(decl(pill, 'font-weight')).toBe('700');
    });

    it('Log in is a quiet cream pill with plum text and the hairline', () => {
        const login = cssRule(css, '.header-auth-login');
        expect(decl(login, 'color')).toBe(PLUM);
        expect(decl(login, 'background-color')).toBe(PANEL);
        expect(decl(login, 'border')).toBe(HAIRLINE);
        expect(ratio(PLUM, PANEL)).toBeGreaterThanOrEqual(AA);
        const hover = cssRule(css, '.header-auth-login:hover');
        expect(ratio(decl(hover, 'color'), decl(hover, 'background-color'))).toBeGreaterThanOrEqual(AA);
    });

    it('Sign up is the berry pill with white text and the keycap edge; hover lifts it, a click presses it down', () => {
        const signup = cssRule(css, '.header-auth-signup');
        expect(decl(signup, 'color')).toBe('#FFFFFF');
        expect(decl(signup, 'background-color')).toBe(BERRY);
        expect(decl(signup, 'box-shadow')).toBe(BUTTON_SHADOW);
        expect(ratio('#FFFFFF', BERRY)).toBeGreaterThanOrEqual(AA);
        const hover = cssRule(css, '.header-auth-signup:hover');
        expect(decl(hover, 'background-color')).toBe(BERRY_HOVER);
        expect(ratio('#FFFFFF', decl(hover, 'background-color'))).toBeGreaterThanOrEqual(AA);
        expect(decl(cssRule(css, '.header-auth-pill:hover'), 'transform')).toBe('translateY(-2px)');
        const active = cssRule(css, '.header-auth-signup:active');
        expect(decl(active, 'transform')).toBe('translateY(2px)');
        expect(decl(active, 'box-shadow')).toBe(`0 1px 0 ${KEYCAP}`);
    });

    it('keyboard focus paints a 3px berry outline visible on the bar and on the strip, and keeps the keycap edge', () => {
        const colour = ring(cssRule(css, '.header-auth-pill:focus-visible'));
        for (const bg of [BAR, PANEL]) expect(ratio(colour, bg), bg).toBeGreaterThanOrEqual(NON_TEXT);
        expect(decl(cssRule(css, '.header-auth-signup:focus-visible'), 'box-shadow')).toBe(BUTTON_SHADOW);
        expect(decl(cssRule(css, '.header-auth-login:focus-visible'), 'box-shadow')).toBe('none');
    });

    it('motion stops under prefers-reduced-motion', () => {
        const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce) {'));
        expect(reduced).toContain('.header-auth-pill { transition: none; }');
        expect(reduced).toMatch(/\.header-auth-pill:hover,\s*\n\s*\.header-auth-login:active,\s*\n\s*\.header-auth-signup:active \{ transform: none; \}/);
    });

    it('the loading placeholder is a flat blush pill that pulses only when motion is allowed', () => {
        const skeleton = AUTH.slice(AUTH.indexOf('if (loading) {'), AUTH.indexOf('if (user && profile) {'));
        expect(skeleton).toContain('motion-safe:animate-pulse');
        expect(skeleton).toContain('rounded-full');
        expect(skeleton).toContain("backgroundColor: '#FBE3EC',");
        expect(skeleton).not.toContain('boxShadow');
    });
});

// ── 5. Employer Post Job CTA ─────────────────────────────────────────────────

describe('Post Job CTA', () => {
    const cta = HEADER.slice(HEADER.indexOf('function PostJobCTA('));
    const css = headerCss();

    it('is styled by class, so hover never writes over the focus ring', () => {
        // Desktop only since the phone restructure (2026-11-27): on a phone
        // the menu's Post a Job button does its work.
        expect(cta).toContain('className="header-post-job"');
        expect(cta).not.toMatch(/style=|onMouseEnter|onMouseLeave/);
        expect(HEADER).not.toContain('header-post-job--compact');
    });

    it('is the berry pill of Sign up, with its keycap edge and a 3px outline on keyboard focus', () => {
        const rule = cssRule(css, '.header-post-job');
        expect(decl(rule, 'background-color')).toBe(BERRY);
        expect(decl(rule, 'color')).toBe('#FFFFFF');
        expect(decl(rule, 'border-radius')).toBe('999px');
        expect(decl(rule, 'box-shadow')).toBe(BUTTON_SHADOW);
        expect(rule).not.toContain('gradient');
        expect(ratio('#FFFFFF', BERRY)).toBeGreaterThanOrEqual(AA);
        const hover = cssRule(css, '.header-post-job:hover');
        expect(decl(hover, 'background-color')).toBe(BERRY_HOVER);
        expect(ratio('#FFFFFF', decl(hover, 'background-color'))).toBeGreaterThanOrEqual(AA);
        expect(decl(cssRule(css, '.header-post-job:active'), 'box-shadow')).toBe(`0 1px 0 ${KEYCAP}`);
        const focus = cssRule(css, '.header-post-job:focus-visible');
        expect(ring(focus)).toBe(BERRY);
        expect(decl(focus, 'box-shadow')).toBe(BUTTON_SHADOW);
    });
});

// ── 6. The account menu ──────────────────────────────────────────────────────

describe('account menu (UserMenu)', () => {
    it('is white paper with the hairline, in both its desktop and phone forms', () => {
        expect(USER_MENU.match(/backgroundColor: '#FFFFFF',\s*border: '1px solid #EADBD3',\s*borderRadius: '24px',/g)).toHaveLength(2);
    });

    it('its text clears AA on white and on the blush hover, and hover and focus live in the stylesheet', () => {
        for (const colour of [PLUM, '#4E3440', '#6B4655', '#B42318']) {
            expect(USER_MENU, colour).toContain(`'${colour}'`);
            expect(ratio(colour, BAR), colour).toBeGreaterThanOrEqual(AA);
            expect(ratio(colour, BLUSH), colour).toBeGreaterThanOrEqual(AA);
        }
        // The role tag: deep berry on the blush.
        expect(USER_MENU).toContain("background: '#FBE3EC', color: '#9C134F',");
        expect(ratio(BERRY_HOVER, BLUSH)).toBeGreaterThanOrEqual(AA);
        expect(USER_MENU).not.toMatch(/onMouseEnter|onMouseLeave/);
        expect(USER_MENU).toMatch(/\.um-trigger:focus-visible,\s*\n\s*\.um-menu-item:focus-visible \{\s*\n\s*outline: 3px solid #B8185F;/);
    });
});
