/**
 * P10 a11y-cookie regressions (re-verification round 1 survivors).
 *
 * 1. axe color-contrast: the exact nodes that still failed on home, /jobs
 *    (site chrome), the 1099 tool, /salary-guide and /login now use colours
 *    that clear WCAG 1.4.3 AA on their measured grounds.
 * 2. /login show-password toggle is a 44x44 tap target.
 * 3. Loading skeleton pulse stops under prefers-reduced-motion.
 * 4. Cookie banner does not come back on its own after a choice.
 * 5. Cookie banner sits on top of the mobile BottomNav, not over it.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import {
    BANNER_REVEAL_DELAY_MS,
    CONSENT_SWITCH_TAP_TARGET_PX,
    initialBannerDecision,
    shouldRevealBanner,
} from '@/components/CookieConsent';
import {
    BOTTOM_NAV_FALLBACK_HEIGHT,
    BOTTOM_NAV_HEIGHT_VAR,
    bottomNavHeightValue,
} from '@/components/BottomNav';
import { eyeBtnStyle, EYE_BTN_TAP_TARGET_PX, inputWithRightIcon } from '@/components/auth/authTokens';
import { ALL_DENIED, ALL_GRANTED, ANALYTICS_ONLY } from '@/lib/consent';

const read = (rel: string) => readFileSync(path.resolve(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n');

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
const AA = 4.5;
const AA_LARGE = 3;

/** Body of the first CSS rule whose selector line matches. */
function cssRule(src: string, selector: string): string {
    const start = src.indexOf(`${selector} {`);
    expect(start, `rule ${selector}`).toBeGreaterThanOrEqual(0);
    return src.slice(start, src.indexOf('}', start));
}
function ruleColor(src: string, selector: string): string {
    const m = cssRule(src, selector).match(/\bcolor:\s*(#[0-9a-fA-F]{6})/);
    expect(m, `${selector} colour`).not.toBeNull();
    return m![1];
}

describe('P10 a11y-cookie: colour contrast on the axe-flagged nodes', () => {
    it('home: the employer masthead words on the blush band', () => {
        // The masthead (2026-12-09) sets every word straight on the band,
        // with no tag under it: the label, its berry figure, each employer
        // name (plum at rest, berry under the pointer or keyboard focus) and
        // each small berry count.
        const strip = read('components/ClayDoughStrip.tsx');
        const band = cssRule(strip, '.emh').match(/background:\s*(#[0-9a-fA-F]{6})/);
        expect(band, '.emh ground').not.toBeNull();
        expect(band![1]).toBe('#FBE3EC');
        for (const selector of ['.emh-label', '.emh-num', '.emh-nm', '.emh-ct', '.emh-item:focus-visible .emh-nm']) {
            expect(contrast(ruleColor(strip, selector), band![1]), `${selector} on blush`).toBeGreaterThanOrEqual(AA);
        }
    });

    it('home: tool tile chip and description on every tile ground', () => {
        // Berry Editorial (2026-12-07): the tiles lost their "Open" label (an
        // arrow in a circle, hidden from screen readers, took its place), so
        // the small words left are each tile's chip and description: on
        // white, blush and leaf tint tiles, and on the one leaf green tile.
        const page = read('app/page.tsx');
        const desc = ruleColor(page, '.tool-tile__desc');
        for (const ground of ['#FFFFFF', '#FFF8F2', '#FBE3EC', '#DCEFE3']) {
            expect(contrast(desc, ground), `description on ${ground}`).toBeGreaterThanOrEqual(AA);
        }
        const chip = ruleColor(page, '.tool-tile__chip');
        for (const ground of ['#FFF8F2', '#FFFFFF']) {
            expect(contrast(chip, ground), `chip on ${ground}`).toBeGreaterThanOrEqual(AA);
        }
        const leafTile = '#23704E';
        expect(contrast(ruleColor(page, '.ftools-cell:nth-child(6) .tool-tile__desc'), leafTile)).toBeGreaterThanOrEqual(AA);
        expect(contrast(ruleColor(page, '.ftools-cell:nth-child(6) .tool-tile__chip'), leafTile)).toBeGreaterThanOrEqual(AA);
    });

    it('site chrome: active desktop nav pill on the Berry Editorial nav bar', () => {
        const c = ruleColor(read('components/Header.tsx'), '.nav-pill-floating[aria-current="page"]');
        // #FBE3EC is the current-page blush on the white bar (Berry Editorial,
        // 2026-12-07; was the rgba(190,24,93,0.12) tint over the #FCEEF0 bar,
        // measured #F5D4DE).
        expect(contrast(c, '#FBE3EC')).toBeGreaterThanOrEqual(AA);
    });

    it('1099 tool: hints, suffixes, muted figures and footnotes no longer use #94A3B8 (2.56:1)', () => {
        const src = read('components/tools/TakeHomeCalculator.tsx');
        expect(src).not.toMatch(/#94A3B8/i);
        // Every field hint renders through one element; the filing-status
        // hint that used to be pinned here was removed (owner call, 2026-10-12).
        // Since the Receipt and Ruler kit (2026-12-09) the hint wears the
        // Berry muted ink, which still clears AA on white.
        expect(src).toMatch(/<p id=\{hintId\} style=\{\{ fontSize: '11\.5px', color: '#6F6168'/);
        expect(contrast('#6F6168', '#FFFFFF')).toBeGreaterThanOrEqual(AA);
    });

    it('/salary-guide: key numbers, headline figures, provenance, captions and the calculator clear AA', () => {
        const src = read('app/salary-guide/page.tsx');
        expect(src).not.toMatch(/#94A3B8/i);
        expect(src).not.toMatch(/#8A7A72/i);
        expect(src).not.toMatch(/#F59E0B|#8B5CF6|#3B82F6|#EF4444/i);
        // Berry Editorial (2026-12-08): the key numbers (white band) and the
        // headline figures (cream hero) are drawn by the page's stylesheets,
        // full opacity, and every pair is measured here from the rule itself.
        expect(src).toContain('<span className="sgx-key-label">{s.label}</span>');
        expect(src).toContain('<span className="slr-fig-label">{s.label}</span>');
        const shared = read('app/salary-guide/salary-berry.css');
        const hub = read('app/salary-guide/salary-guide.css');
        const onCream: [string, string, number][] = [
            ['.slr-fig-label', shared, AA],
            ['.slr-fig-value', shared, AA_LARGE],
            ['.slr-fig:first-child .slr-fig-value', shared, AA_LARGE],
            ['.sgx-reviewed', hub, AA],
            ['.sgx-byline > p', hub, AA],
        ];
        for (const [selector, css, floor] of onCream) {
            expect(contrast(ruleColor(css, selector), '#FFF8F2'), `${selector} on cream`).toBeGreaterThanOrEqual(floor);
        }
        const onWhite: [string, string, number][] = [
            ['.sgx-key-label', hub, AA],
            ['.sgx-key-value', hub, AA_LARGE],
            ['.slr-table caption', shared, AA],
            ['.sgx-answer-note', hub, AA],
        ];
        for (const [selector, css, floor] of onWhite) {
            expect(contrast(ruleColor(css, selector), '#FFFFFF'), `${selector} on white`).toBeGreaterThanOrEqual(floor);
        }
        // Every provenance line sits on white in the AA muted plum (or the
        // slate and pink it replaced, should either return).
        const provenanceColours = [...src.matchAll(/<SalaryProvenance[\s\S]*?color: '(#[0-9A-Fa-f]{6})'/g)].map((m) => m[1]);
        expect(provenanceColours.length).toBeGreaterThan(0);
        for (const colour of provenanceColours) {
            expect(['#64748B', '#831843', '#6B4655']).toContain(colour);
            expect(contrast(colour, '#FFFFFF'), `provenance ${colour}`).toBeGreaterThanOrEqual(AA);
        }
        // The calculator's answer panel is blush: the footnote (once a 2.6 to
        // 1 grey) and a factor that takes pay away (once a failing red).
        const calculator = read('components/SalaryCalculator.tsx');
        expect(calculator).not.toMatch(/#94A3B8|#EF4444/i);
        for (const selector of ['.sgx-calc-foot', '.sgx-calc-down', '.sgx-calc-up', '.sgx-calc-range', '.sgx-calc-kicker']) {
            expect(contrast(ruleColor(calculator, selector), '#FBE3EC'), `${selector} on blush`).toBeGreaterThanOrEqual(AA);
        }
        expect(contrast(ruleColor(calculator, '.sgx-calc-label'), '#FFFFFF')).toBeGreaterThanOrEqual(AA);
    });

    it('/salary-guide: PDF form submit button white text clears AA', () => {
        const src = read('components/SalaryGuideForm.tsx');
        expect(src).toContain("background: '#047857',");
        expect(contrast('#FFFFFF', '#047857')).toBeGreaterThanOrEqual(AA);
    });

    it('/login: helper copy, role toggle, divider and legal line clear AA', () => {
        const login = read('components/auth/LoginContent.tsx');
        expect(login).not.toMatch(/#94A3B0|#6B7F8A/i);
        const layout = read('components/auth/AuthLayout.tsx');
        expect(layout).not.toMatch(/#9CA3AF/i);
        // Berry Editorial (2026-12-07): the switch, the "or" rule and the legal
        // line are drawn by the auth pages' stylesheet, on the white form card,
        // in the --be-* tokens of app/globals.css. The switch is a cream pill;
        // the chosen role is a white pill with berry words; a role under the
        // pointer is plum on blush.
        const tokens = read('app/globals.css');
        const auth = read('components/auth/auth-pages.css');
        const token = (name: string) => tokens.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))![1];
        expect(cssRule(auth, '.nb-auth__card')).toMatch(/background:\s*var\(--be-paper\)/);
        expect(cssRule(auth, '.nb-roles')).toMatch(/background:\s*var\(--be-cream\)/);
        expect(cssRule(auth, '.nb-role')).toMatch(/\bcolor:\s*var\(--be-muted\)/);
        expect(cssRule(auth, ".nb-role[aria-pressed='true']")).toMatch(/background:\s*var\(--be-paper\)/);
        expect(cssRule(auth, ".nb-role[aria-pressed='true']")).toMatch(/\bcolor:\s*var\(--be-berry\)/);
        expect(cssRule(auth, ".nb-role[aria-pressed='false']:hover")).toMatch(/background:\s*var\(--be-blush\)/);
        expect(cssRule(auth, ".nb-role[aria-pressed='false']:hover")).toMatch(/\bcolor:\s*var\(--be-ink\)/);
        expect(cssRule(auth, '.nb-or')).toMatch(/\bcolor:\s*var\(--be-muted\)/);
        expect(contrast(token('be-paper'), '#FFFFFF')).toBe(1);
        expect(contrast(token('be-muted'), token('be-cream'))).toBeGreaterThanOrEqual(AA);
        expect(contrast(token('be-muted'), token('be-paper'))).toBeGreaterThanOrEqual(AA);
        expect(contrast(token('be-berry'), token('be-paper'))).toBeGreaterThanOrEqual(AA);
        expect(contrast(token('be-ink'), token('be-blush'))).toBeGreaterThanOrEqual(AA);
        expect(layout).toContain('className="nb-legal"');
        expect(contrast(ruleColor(auth, '.nb-legal'), '#FFFFFF')).toBeGreaterThanOrEqual(AA);
        expect(Number(cssRule(auth, '.nb-legal').match(/font-size:\s*([\d.]+)px/)![1])).toBeGreaterThanOrEqual(12);
    });

    it('/jobs cards: viewed cards are no longer dimmed with opacity', () => {
        expect(read('components/JobCard.tsx')).not.toMatch(/opacity: viewed \?/);
    });
});

describe('P10 a11y-cookie: /login show-password tap target', () => {
    it('the shared eye toggle is 44x44 and fits inside the reserved input padding', () => {
        expect(EYE_BTN_TAP_TARGET_PX).toBeGreaterThanOrEqual(44);
        expect(eyeBtnStyle.width).toBe(`${EYE_BTN_TAP_TARGET_PX}px`);
        expect(eyeBtnStyle.height).toBe(`${EYE_BTN_TAP_TARGET_PX}px`);
        expect(eyeBtnStyle.right).toBe(0);
        expect(eyeBtnStyle.padding).toBe(0);
        expect(eyeBtnStyle.justifyContent).toBe('center');
        expect(parseInt(String(inputWithRightIcon.paddingRight), 10)).toBeGreaterThanOrEqual(EYE_BTN_TAP_TARGET_PX);
    });
});

describe('P10 a11y-cookie: reduced motion', () => {
    it('the global reduced-motion block stops animate-pulse', () => {
        const css = read('app/globals.css');
        const block = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce) {'));
        expect(block).toMatch(/\.animate-shimmer,\s*\.animate-pulse\s*\{\s*animation: none;/);
    });

    it('HeaderAuth skeleton only pulses when motion is allowed', () => {
        const src = read('components/auth/HeaderAuth.tsx');
        expect(src).toContain('motion-safe:animate-pulse');
        expect(src).not.toMatch(/"[^"]*(?<!:)\banimate-pulse/);
    });
});

describe('P10 a11y-cookie: consent banner does not return after a choice', () => {
    it('decision tree priority: privacy signal, prior cookie, implied region, strict region', () => {
        expect(initialBannerDecision({ privacySignal: true, initialConsent: ALL_GRANTED, region: 'strict' })).toBe('deny-all');
        expect(initialBannerDecision({ privacySignal: false, initialConsent: ALL_DENIED, region: 'strict' })).toBe('none');
        expect(initialBannerDecision({ privacySignal: false, initialConsent: null, region: 'implied' })).toBe('analytics-only');
        expect(initialBannerDecision({ privacySignal: false, initialConsent: null, region: 'strict' })).toBe('show-banner');
        expect(BANNER_REVEAL_DELAY_MS).toBe(1500);
    });

    it('the delayed reveal is suppressed once any choice is recorded on this page view', () => {
        expect(shouldRevealBanner(null)).toBe(true);
        for (const c of [ALL_DENIED, ALL_GRANTED, ANALYTICS_ONLY]) expect(shouldRevealBanner(c)).toBe(false);
    });

    it('a recorded choice never re-runs the decision tree (root cause: savedCats in the effect deps)', () => {
        const src = read('components/CookieConsent.tsx');
        expect(src).not.toMatch(/\[evaluate, savedCats\]/);
        const evaluate = src.slice(src.indexOf('const evaluate = useCallback('), src.indexOf('const arm = setTimeout(evaluate, 0)'));
        expect(evaluate).toMatch(/\}, \[initialConsent\]\);/);
        expect(evaluate).toContain('if (!shouldRevealBanner(savedCatsRef.current)) return;');
        expect(evaluate).toContain('if (revealTimerRef.current) clearTimeout(revealTimerRef.current);');
        // The arming effect (and its reopen listener) depends on evaluate alone.
        const armEffect = src.slice(src.indexOf('const arm = setTimeout(evaluate, 0)'));
        expect(armEffect).toMatch(/window\.removeEventListener\(CONSENT_REOPEN_EVENT, onReopen\);\s*\};\s*\}, \[evaluate\]\);/);
        expect(armEffect.slice(0, armEffect.indexOf('}, [evaluate]);'))).toContain('const saved = savedCatsRef.current;');
        // Pending reveal is cancelled on unmount.
        expect(src).toMatch(/useEffect\(\(\) => \(\) => \{\s*if \(revealTimerRef\.current\) clearTimeout\(revealTimerRef\.current\);\s*\}, \[\]\);/);
    });
});

describe('P10 a11y-cookie: banner vs mobile BottomNav', () => {
    it('Customize switches are 44x44 hit areas around the unchanged 36x20 track', () => {
        expect(CONSENT_SWITCH_TAP_TARGET_PX).toBeGreaterThanOrEqual(44);
        const src = read('components/CookieConsent.tsx');
        const toggle = src.slice(src.indexOf('function ConsentToggle('));
        expect(toggle).toMatch(/width: CONSENT_SWITCH_TAP_TARGET_PX,\s*height: CONSENT_SWITCH_TAP_TARGET_PX,/);
        expect(toggle).toMatch(/width: 36,\s*height: 20,/);
    });

    it('BottomNav publishes a rounded-up measured height, 0px when hidden', () => {
        expect(BOTTOM_NAV_HEIGHT_VAR).toBe('--bottom-nav-h');
        expect(bottomNavHeightValue(81.5)).toBe('82px');
        expect(bottomNavHeightValue(0)).toBe('0px');
        expect(bottomNavHeightValue(Number.NaN)).toBe('0px');
        const src = read('components/BottomNav.tsx');
        expect(src).toContain('ref={navRef}');
        expect(src).toContain('root.style.setProperty(BOTTOM_NAV_HEIGHT_VAR, bottomNavHeightValue(nav.getBoundingClientRect().height));');
        // The e2e locator for the nav keeps working.
        expect(src).toContain('className="md:hidden fixed bottom-0 inset-x-0 z-50 shadow-lg"');
    });

    it('below md the banner bottom is the nav height (fallback covers the measured 81.5px)', () => {
        const css = read('app/globals.css');
        expect(css).toContain(
            `@media (max-width: 767.98px) {\n  .cookie-consent-banner {\n    bottom: var(${BOTTOM_NAV_HEIGHT_VAR}, ${BOTTOM_NAV_FALLBACK_HEIGHT});\n  }\n}`,
        );
        expect(parseInt(BOTTOM_NAV_FALLBACK_HEIGHT.replace('calc(', ''), 10)).toBeGreaterThanOrEqual(82);
        const src = read('components/CookieConsent.tsx');
        expect(src).not.toMatch(/calc\(64px\+env\(safe-area-inset-bottom\)\)/);
        expect(src).toContain('className="cookie-consent-banner fixed left-0 right-0 bottom-0 z-[9990] p-4 focus:outline-none"');
    });
});
