/**
 * No accent bars (owner rule, 2026-12-03): "Do not add any accent bars
 * horizontal or vertical at all". An accent bar is a decorative coloured
 * stripe on one edge of an element: a one-side border wider than a hairline
 * in a brand or accent colour, a solid edge shadow (a "ledge") that draws the
 * same strip, or a thin element painted as a strip (a band across the top of
 * a card, an email or a share image, a line under a header). A callout carries
 * a soft tint instead; a card keeps its full border, radius and shadow.
 *
 * The sweep reads every stylesheet and source file under app/, components/
 * and lib/, emails, share images and the invoice included, and fails on:
 *   - a one-side border (CSS `border-left: 3px solid ...`, JSX
 *     `borderTop: '3px solid ...'`) wider than 1px in an accent colour, or in
 *     transparent (a wide transparent edge exists to be coloured by a state);
 *   - a Tailwind one-side border width (`border-l-4`, `border-t-[3px]`);
 *   - a solid single-axis shadow of 2px or more in an accent colour
 *     (`0 3px 0 <colour>`, `inset 4px 0 0 <colour>`);
 *   - a strip: a CSS rule, an HTML style attribute, a style object or a
 *     Tailwind class list 2 to 6px tall (or wide) with an accent background,
 *     spanning its box rather than sized like a chart bar, a dot or a pill.
 *
 * Not bars, so not flagged: four-side borders, neutral dividers (greys, or a
 * brand tint faint enough to read as grey), table rules, loading spinners,
 * chevron icons drawn with two borders, charts and progress bars.
 *
 * The functional indicators that stay (an active tab, the open conversation,
 * an input's writing line, its focus, link underlines, a chart's marker) are
 * named one by one in KEPT below with the reason and the number of
 * declarations each covers; an entry whose count drifts fails, so the list
 * cannot go stale or grow quietly.
 *
 * The source is read raw, comments included: blanking comments without a
 * string-aware parser would also blank code after an `accept="image/*"`.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const SCAN_ROOTS = ['app', 'components', 'lib'] as const;
const SCANNED_EXTENSION = /\.(css|tsx?|jsx?|mjs)$/;

/** Build output of lib/mcp/widgets/src, which is swept as source. */
const NOT_SWEPT: readonly string[] = ['lib/mcp/widgets/generated/'];

interface Kept {
    readonly file: string;
    /** The CSS rule's selector (CSS hits) or text on the line (JSX hits). */
    readonly selector?: string;
    readonly snippet?: string;
    /** How many flagged declarations this entry covers. */
    readonly count: number;
    readonly why: string;
}

/** Functional indicators kept on purpose. */
const KEPT: readonly Kept[] = [
    // State: the item the visitor is on.
    { file: 'app/editorial.css', selector: '.ed-toc-item', count: 1, why: 'blog contents list: .ed-toc-active colours this edge for the section in view' },
    { file: 'app/admin/analytics/page.tsx', snippet: 'borderBottom: active ?', count: 1, why: 'admin tabs: underline on the active tab' },
    { file: 'app/admin/outreach/OutreachClient.tsx', snippet: 'borderBottom: active ?', count: 1, why: 'admin tabs: underline on the active tab' },
    { file: 'app/admin/users/page.tsx', snippet: 'borderBottom: active ?', count: 1, why: 'admin tabs: underline on the active tab' },
    { file: 'app/messages/page.tsx', snippet: 'borderLeft: activeConvId === conv.id ?', count: 1, why: 'inbox: marks the open conversation' },
    // Keys: buttons keep their depth edge; cards, callouts and headers do not.
    { file: 'app/compare/comparison-styles.ts', snippet: '0 3px 0 #7E0F40', count: 2, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'app/compare/page.tsx', snippet: '0 3px 0 #7E0F40', count: 2, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'app/scope-of-practice/scope-styles.ts', snippet: '0 3px 0 #7E0F40', count: 1, why: 'cream pill button on the berry band: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'app/companies/companies-styles.ts', snippet: '0 3px 0 #7E0F40', count: 2, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'app/companies/[slug]/profile-styles.ts', snippet: '0 3px 0 #7E0F40', count: 2, why: 'berry pill buttons on the company profile and its claim step: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'app/page.tsx', snippet: '0 3px 0 #7E0F40', count: 2, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'app/salary-guide/salary-berry.css', snippet: '0 3px 0 #7E0F40', count: 2, why: 'berry pill button on the salary guide and report pages: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'components/auth/HeaderAuth.tsx', snippet: '0 3px 0 #7E0F40', count: 2, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'components/EmployerHowItWorks.tsx', snippet: '0 3px 0 #7E0F40', count: 1, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'components/FeaturedJobs.tsx', snippet: '0 3px 0 #7E0F40', count: 1, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'components/Header.tsx', snippet: '0 3px 0 #7E0F40', count: 2, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'components/HomepageHero.tsx', snippet: '0 3px 0 #7E0F40', count: 2, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'components/legal/LegalKit.tsx', snippet: '0 3px 0 #7E0F40', count: 1, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'components/phone-menu.ts', snippet: '0 3px 0 #7E0F40', count: 2, why: 'berry pill button: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'app/faq/faq.css', snippet: '0 3px 0 #7E0F40', count: 1, why: 'cream pill button on the berry band: the keycap depth edge on a key (owner 2026-12-03: keep the keycap edges on buttons)' },
    { file: 'app/blog/[slug]/post.css', snippet: '0 3px 0 #7E0F40', count: 3, why: 'post page: the keycap depth edge on the berry video and subscribe keys and on the cream key on the berry band (owner 2026-12-03: keep the keycap edges on buttons)' },
    // Step progress.
    { file: 'app/post-job/page.tsx', snippet: "flex: 1, height: '2px'", count: 1, why: 'post a job stepper: the line between two steps turns green once the step is done' },
    { file: 'app/jobs/edit/[token]/page.tsx', snippet: "flex: 1, height: '2px'", count: 1, why: 'edit a job stepper: the line between two steps turns green once the step is done' },
    // Charts.
    { file: 'lib/mcp/widgets/src/styles.ts', selector: '.pm-median', count: 1, why: 'pay chart in the AI app widget: the median marker on the range' },
];

// ── Colour ───────────────────────────────────────────────────────────────

type Tone = 'accent' | 'neutral' | 'transparent';

/** Variables that hold rules, ink and grounds rather than an accent. */
const NEUTRAL_VAR = /^var\(--(rule|rule-soft|border-color|border-color-dark|pm-border|ink|ink-2|ink-soft|ink-muted|paper|paper-2|paper-edge|cream[\w-]*|clay|bg-[\w-]+|text-[\w-]+)\)$/;
/** A value named for a rule or line rather than a colour. */
const NEUTRAL_NAME = /border|rule|line|divider|track|neutral|gr[ae]y/i;
/** How colourful a stripe reads over a light ground: (max - min) channel x alpha. */
const ACCENT_CHROMA = 40;

const COLOUR = String.raw`(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|oklch\([^)]*\)|color-mix\((?:[^()]|\([^)]*\))*\)|var\(--[\w-]+\)|\$\{[^}]*\}|[a-zA-Z]+)`;

function chromaTone(r: number, g: number, b: number, alpha: number): Tone {
    return (Math.max(r, g, b) - Math.min(r, g, b)) * alpha >= ACCENT_CHROMA ? 'accent' : 'neutral';
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
    const k = (n: number) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/** The strongest tone among several: one accent makes the whole value an accent. */
function strongest(tones: readonly Tone[]): Tone {
    return tones.includes('accent') ? 'accent' : tones.includes('transparent') ? 'transparent' : 'neutral';
}

function colourTone(raw: string): Tone {
    const c = raw.trim().replace(/\s*!important$/, '').replace(/^(['"`])([\s\S]*)\1$/, '$2').trim();
    let m: RegExpExecArray | null;
    if (/^transparent$/i.test(c)) return 'transparent';
    if (/^(currentColor|inherit|initial|unset|white|black|gr[ae]y|silver|none)$/i.test(c)) return 'neutral';
    if ((m = /^#([0-9a-f]{3,8})$/i.exec(c))) {
        let hex = m[1];
        if (hex.length <= 4) hex = hex.split('').map((x) => x + x).join('');
        const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
        const alpha = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        return chromaTone(r, g, b, alpha);
    }
    if ((m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(c))) {
        const alpha = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        return chromaTone(+m[1], +m[2], +m[3], alpha);
    }
    if ((m = /^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(c))) {
        const alpha = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        const [r, g, b] = hslToRgb(+m[1], +m[2] / 100, +m[3] / 100);
        return chromaTone(r, g, b, alpha);
    }
    if ((m = /^oklch\(\s*[\d.]+%?\s+([\d.]+)/i.exec(c))) return parseFloat(m[1]) >= 0.04 ? 'accent' : 'neutral';
    if (/^var\(--[\w-]+\)$/.test(c)) return NEUTRAL_VAR.test(c) ? 'neutral' : 'accent';
    if ((m = /^(?:repeating-)?(?:linear|radial|conic)-gradient\(([\s\S]*)\)$/i.exec(c))) {
        const stops = [...m[1].matchAll(new RegExp(COLOUR, 'g'))].map((s) => s[1])
            .filter((s) => !/^(to|deg|turn|at|circle|ellipse|closest|farthest|side|corner|left|right|top|bottom|center|in|oklch|srgb)$/i.test(s));
        return strongest(stops.map(colourTone).map((t) => (t === 'transparent' ? 'neutral' : t)));
    }
    if ((m = /^\$\{([\s\S]*)\}$/.exec(c))) return expressionTone(m[1]);
    if ((m = /^color-mix\(\s*in\s+[\w-]+\s*,\s*(.+?)(?:\s+([\d.]+)%)?\s*,\s*(.+?)(?:\s+([\d.]+)%)?\s*\)$/i.exec(c))) {
        const p1 = m[2] === undefined ? (m[4] === undefined ? 50 : 100 - parseFloat(m[4])) : parseFloat(m[2]);
        const p2 = m[4] === undefined ? 100 - p1 : parseFloat(m[4]);
        const strong = (tone: Tone, share: number) => tone === 'accent' && share >= 30;
        return strong(colourTone(m[1]), p1) || strong(colourTone(m[3]), p2) ? 'accent' : 'neutral';
    }
    // A colour word (red, teal) or a code name (og.berry, OXBLOOD, color).
    if (/^[A-Za-z_$][\w$]*(?:\.[\w$]+)*$/.test(c)) return NEUTRAL_NAME.test(c) ? 'neutral' : 'accent';
    return 'neutral';
}

/** A code expression's tone: its string literals when it has any, else its name. */
function expressionTone(expr: string): Tone {
    const literals = expr.match(/'[^']*'|"[^"]*"/g);
    if (literals) return strongest(literals.map((l) => colourTone(l.slice(1, -1))));
    return NEUTRAL_NAME.test(expr) ? 'neutral' : 'accent';
}

// ── Detection ────────────────────────────────────────────────────────────

/** width style colour, e.g. `3px solid #BE185D`. */
const BORDER_VALUE = new RegExp(String.raw`(\d*\.?\d+)(px|rem|em)\s+(?:solid|dashed|dotted|double|groove|ridge|inset|outset)\s+` + COLOUR, 'g');
/** A CSS value runs to `;` or a brace, keeping `${...}` whole. */
const CSS_VALUE = String.raw`((?:\$\{[^}]*\}|[^;{}])*)`;
/** A JSX value runs to `,` `}` or the line end, keeping string and template literals whole. */
const JSX_VALUE = String.raw`((?:` + '`[^`]*`' + String.raw`|'[^']*'|"[^"]*"|[^,}\n'"` + '`' + String.raw`])*)`;
const CSS_ONE_SIDE = new RegExp(String.raw`border-(left|right|top|bottom|inline-start|inline-end|block-start|block-end)(-width)?\s*:\s*` + CSS_VALUE, 'g');
const JSX_ONE_SIDE = new RegExp(String.raw`\bborder(Left|Right|Top|Bottom|InlineStart|InlineEnd|BlockStart|BlockEnd)(Width)?\s*:\s*` + JSX_VALUE, 'g');
const TAILWIND_ONE_SIDE = /(?<![\w-])border-[lrtbsexy]-(\d+|\[\d*\.?\d+px\])(?![\w-])/g;
const CSS_SHADOW = new RegExp(String.raw`box-shadow\s*:\s*` + CSS_VALUE, 'g');
const JSX_SHADOW = new RegExp(String.raw`\bboxShadow\s*:\s*` + JSX_VALUE, 'g');
const TAILWIND_SHADOW = /(?<![\w-])shadow-\[([^\]\s]+)\]/g;
const LEDGE = new RegExp(String.raw`(?<![\w.#-])(inset\s+)?(-?\d*\.?\d+)(?:px)?\s+(-?\d*\.?\d+)(?:px)?\s+0(?:px)?(?:\s+-?\d*\.?\d+(?:px)?)?\s+` + COLOUR, 'g');
const TABLE_SELECTOR = /(^|[\s,>+~(])(th|td|tr|thead|tbody|tfoot|table)(?=$|[\s,.:#[>+~)])/;
/** A 2 to 6px height or width: CSS `height: 4px;`, JS `height: '4px'` or `height: 4`. */
const THIN = /(?<![\w-])(height|width)\s*:\s*(['"`]?)([2-6])(?:px)?\2(?=\s*[;,}"'`\n\r])/g;
/** The class list of an element, in JSX or HTML. */
const CLASS_LIST = /\bclass(?:Name)?\s*=\s*(?:\{\s*`([^`]*)`\s*\}|"([^"]*)"|'([^']*)')/g;
const TAILWIND_CHROMATIC_BG = /^bg-(?!(?:slate|gray|zinc|neutral|stone|white|black|transparent|current|inherit)\b)[a-z]+-\d{2,3}(?:\/\d+)?$|^bg-\[#[0-9a-fA-F]{3,8}\]$/;

interface Hit {
    readonly file: string;
    readonly line: number;
    readonly text: string;
    /** The enclosing CSS rule's selector, for CSS syntax hits. */
    readonly selector?: string;
}

function toPx(n: string, unit: string): number {
    return parseFloat(n) * (unit === 'px' ? 1 : 16);
}

/** Does a border value hold a stripe: wider than 1px, in an accent colour or transparent? */
function isStripe(value: string, widthOnly: boolean): boolean {
    if (widthOnly) {
        const w = /(\d*\.?\d+)(px|rem|em)/.exec(value);
        return w !== null && toPx(w[1], w[2]) > 1;
    }
    for (const m of value.matchAll(BORDER_VALUE)) {
        if (toPx(m[1], m[2]) > 1 && colourTone(m[3]) !== 'neutral') return true;
    }
    return false;
}

/** A solid shadow offset on one axis only, 2px or more, in an accent colour. */
function hasLedge(value: string): boolean {
    for (const m of value.matchAll(LEDGE)) {
        const x = parseFloat(m[2]);
        const y = parseFloat(m[3]);
        if ((x === 0) !== (y === 0) && Math.max(Math.abs(x), Math.abs(y)) >= 2 && colourTone(m[4]) === 'accent') return true;
    }
    return false;
}

/**
 * The CSS rule (or style object) a declaration sits in, when it sits in one.
 * Braces of a template `${...}` inside it are stepped over.
 */
function enclosingRule(src: string, at: number): { selector: string; body: string } | null {
    let open = -1;
    for (let i = at - 1, depth = 0; i >= 0; i--) {
        if (src[i] === '}') depth++;
        else if (src[i] === '{') {
            if (depth > 0) depth--;
            else { open = i; break; }
        }
    }
    if (open < 0 || src[open - 1] === '$') return null;
    let end = src.length;
    for (let i = at, depth = 0; i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}') {
            if (depth > 0) depth--;
            else { end = i; break; }
        }
    }
    const start = Math.max(
        src.lastIndexOf('}', open),
        src.lastIndexOf('{', open - 1),
        src.lastIndexOf(';', open),
        src.lastIndexOf('`', open),
    ) + 1;
    const selector = src.slice(start, open).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\s+/g, ' ').trim();
    return { selector, body: src.slice(open + 1, end) };
}

/** The HTML `style="..."` attribute value a declaration sits in, when it sits in one. */
function enclosingStyleAttribute(src: string, at: number): string | null {
    const open = src.lastIndexOf('style="', at);
    if (open < 0) return null;
    const close = src.indexOf('"', open + 7);
    return close >= at ? src.slice(open + 7, close) : null;
}

/** A border-drawn chevron: two adjacent edges of a small box, rotated. */
function isChevron(body: string): boolean {
    const sides = new Set([...body.matchAll(/border-(left|right|top|bottom)\s*:/g)].map((m) => m[1]));
    return sides.size >= 2 && /rotate\(/.test(body);
}

/** A loading spinner: a round element that spins, within a few lines. */
function isSpinner(lines: readonly string[], index: number): boolean {
    const near = lines.slice(Math.max(0, index - 3), index + 4).join('\n');
    return /animate-spin/.test(lines[index]) || (/\bspin\b/.test(near) && /50%|rounded-full/.test(near));
}

/** A declared value in a style block (CSS or a JS object), as text. */
function declared(block: string, name: 'height' | 'width' | 'radius' | 'opacity'): string | null {
    const css = name === 'radius' ? 'border-radius' : name;
    const js = name === 'radius' ? 'borderRadius' : name;
    const m = new RegExp(String.raw`(?<![\w-])(?:${css}|${js})\s*:\s*([^;,}\n]+)`).exec(block);
    return m ? m[1].replace(/['"`]/g, '').trim() : null;
}

/**
 * The painted background of a style block. A CSS block (a rule or a style
 * attribute) reads its value to the `;`; a JS style object reads its string
 * literals, or the name of the value it refers to.
 */
function backgroundTone(block: string, syntax: 'css' | 'js'): Tone {
    if (syntax === 'css') {
        const css = /(?<![\w-])background(?:-color)?\s*:\s*((?:\$\{[^}]*\}|\([^)]*\)|[^;"'{}\n])+)/.exec(block);
        return css ? colourTone(css[1]) : 'neutral';
    }
    const js = new RegExp(String.raw`\bbackground(?:Color)?\s*:\s*` + JSX_VALUE).exec(block);
    if (!js) return 'neutral';
    const literals = js[1].match(/'[^']*'|"[^"]*"|`[^`]*`/g);
    return literals ? strongest(literals.map(colourTone)) : expressionTone(js[1]);
}

/**
 * A thin strip: an accent background on a block 2 to 6px tall that spans its
 * box (no width of its own), or 2 to 6px wide and taller than a dot. A width
 * or height of its own marks a chart bar or a dot; a full radius, a pill.
 */
function isStripBlock(block: string, axis: 'height' | 'width', syntax: 'css' | 'js'): boolean {
    if (backgroundTone(block, syntax) !== 'accent') return false;
    const opacity = declared(block, 'opacity');
    if (opacity !== null && parseFloat(opacity) < 0.5) return false;
    const radius = declared(block, 'radius');
    if (radius && /50%|\b\d{3,}(?:px)?\b|\b99px/.test(radius)) return false;
    const other = declared(block, axis === 'height' ? 'width' : 'height');
    if (other === null || /^(100%|auto)$/.test(other)) return true;
    const px = /^(\d+(?:\.\d+)?)(px)?$/.exec(other);
    return axis === 'width' && px !== null && parseFloat(px[1]) >= 12;
}

/** Tailwind class lists painted as a strip: a thin height or width, an accent bg, not a pill. */
function isTailwindStrip(classes: string): boolean {
    const tokens = classes.split(/\s+/).map((t) => t.replace(/^[\w-]+:/, ''));
    if (!tokens.some((t) => TAILWIND_CHROMATIC_BG.test(t)) || tokens.includes('rounded-full')) return false;
    const thin = (axis: 'h' | 'w') => tokens.some((t) => new RegExp(`^${axis}-(0\\.5|1|1\\.5|\\[[2-6]px\\])$`).test(t));
    const sized = (axis: 'h' | 'w') => tokens.some((t) => new RegExp(`^${axis}-(?!full$|screen$|auto$)`).test(t));
    return (thin('h') && !sized('w')) || (thin('w') && !sized('h'));
}

function findBars(file: string, src: string): Hit[] {
    const lines = src.split('\n');
    const lineOf = (at: number) => src.slice(0, at).split('\n').length;
    const hits: Hit[] = [];
    const push = (at: number, selector?: string) => {
        const line = lineOf(at);
        if (isSpinner(lines, line - 1)) return;
        hits.push({ file, line, text: lines[line - 1].trim(), selector });
    };

    for (const m of src.matchAll(CSS_ONE_SIDE)) {
        if (!isStripe(m[3], m[2] !== undefined)) continue;
        const rule = enclosingRule(src, m.index);
        if (rule && (TABLE_SELECTOR.test(rule.selector) || isChevron(rule.body))) continue;
        push(m.index, rule?.selector);
    }
    for (const m of src.matchAll(JSX_ONE_SIDE)) {
        if (!isStripe(m[3], m[2] !== undefined)) continue;
        if (/<(th|tr|td|thead|tbody|tfoot)\b/.test(lines[lineOf(m.index) - 1])) continue;
        push(m.index);
    }
    for (const m of src.matchAll(TAILWIND_ONE_SIDE)) {
        const width = m[1].startsWith('[') ? parseFloat(m[1].slice(1)) : Number(m[1]);
        if (width > 1) push(m.index);
    }
    for (const m of src.matchAll(CSS_SHADOW)) {
        if (hasLedge(m[1])) push(m.index, enclosingRule(src, m.index)?.selector);
    }
    for (const m of src.matchAll(JSX_SHADOW)) {
        if (hasLedge(m[1])) push(m.index);
    }
    for (const m of src.matchAll(TAILWIND_SHADOW)) {
        if (hasLedge(m[1].replace(/_/g, ' '))) push(m.index);
    }
    for (const m of src.matchAll(THIN)) {
        const attribute = enclosingStyleAttribute(src, m.index);
        const rule = attribute === null ? enclosingRule(src, m.index) : null;
        const block = attribute ?? rule?.body;
        if (!block) continue;
        const syntax = attribute !== null || block.includes(';') ? 'css' : 'js';
        if (isStripBlock(block, m[1] as 'height' | 'width', syntax)) push(m.index, rule?.selector);
    }
    for (const m of src.matchAll(CLASS_LIST)) {
        if (isTailwindStrip(m[1] ?? m[2] ?? m[3] ?? '')) push(m.index);
    }
    return hits;
}

function sweptFiles(): string[] {
    const out: string[] = [];
    const walk = (dir: string) => {
        for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
            const rel = `${dir}/${entry.name}`;
            if (entry.isDirectory()) {
                if (entry.name !== 'node_modules' && !entry.name.startsWith('.')) walk(rel);
            } else if (SCANNED_EXTENSION.test(entry.name) && !NOT_SWEPT.some((p) => rel === p || rel.startsWith(p))) {
                out.push(rel);
            }
        }
    };
    SCAN_ROOTS.forEach(walk);
    return out;
}

function keptBy(hit: Hit): Kept | undefined {
    return KEPT.find((k) =>
        k.file === hit.file
        && (k.selector === undefined || k.selector === hit.selector)
        && (k.snippet === undefined || hit.text.includes(k.snippet)));
}

// ── The detector itself ──────────────────────────────────────────────────

describe('accent bar detector', () => {
    const one = (src: string, file = 'x.tsx') => findBars(file, src).length;

    it('flags the stripes this rule removed', () => {
        expect(one('.callout { border-left: 4px solid #BE185D; }', 'x.css')).toBe(1);
        expect(one('.card { border-top: 3px solid var(--nb-ox); }', 'x.css')).toBe(1);
        expect(one(".x { border-left: 3px solid var(--accent); }", 'x.css')).toBe(1);
        expect(one("<div style={{ ...clayCard, borderTop: '3px solid #BE185D' }} />")).toBe(1);
        expect(one('<div style={{ borderLeft: `4px solid ${CLAY_ACCENT}` }} />')).toBe(1);
        expect(one("<aside style={{ borderLeft: '3px solid #E86C2C' }} />")).toBe(1);
        expect(one('<div className="border-l-4 border-pink-600 p-4" />')).toBe(1);
        expect(one('<div className="border-t-[3px] border-teal-500" />')).toBe(1);
        expect(one('.btn { box-shadow: 0 3px 0 #7A1C2B; }', 'x.css')).toBe(1);
        expect(one("<div style={{ boxShadow: 'inset 4px 0 0 #0D9488' }} />")).toBe(1);
        expect(one('<div className="shadow-[inset_0_-3px_0_#B9EBD6]" />')).toBe(1);
        expect(one('const t = `<table style="border:1px solid #EEE;border-left:3px solid ${accentColor};">`;', 'x.ts')).toBe(1);
    });

    it('flags strips drawn as their own element', () => {
        expect(one('const c = `<tr><td style="height:4px;background:${color};border-radius:14px 14px 0 0;">&nbsp;</td></tr>`;', 'x.ts')).toBe(1);
        expect(one("<div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '6px', background: og.accentBar }} />")).toBe(1);
        expect(one("const styles = { topBar: { height: 6, backgroundColor: '#DB2777', marginHorizontal: -40 } };", 'x.ts')).toBe(1);
        expect(one(".x::after { content: ''; position: absolute; left: 0; right: 0; bottom: -6px; height: 3px; background: #B9EBD6; }", 'x.css')).toBe(1);
        expect(one('.x { width: 4px; height: 100%; background: linear-gradient(#F472B6, #BE185D); }', 'x.css')).toBe(1);
        expect(one('<div className="h-1 w-full bg-teal-500" />')).toBe(1);
        expect(one('<span className="absolute inset-y-0 left-0 w-1 bg-pink-600" />')).toBe(1);
    });

    it('leaves neutral dividers, full borders, table rules, spinners, chevrons and soft shadows alone', () => {
        expect(one('.row { border-top: 1px solid #BE185D; }', 'x.css')).toBe(0);
        expect(one('.row + .row { border-top: 2px solid rgba(122, 28, 43, 0.25); }', 'x.css')).toBe(0);
        expect(one('.card { border: 3px solid #7A1C2B; box-shadow: 6px 6px 0 #7A1C2B; }', 'x.css')).toBe(0);
        expect(one('.t th { border-bottom: 2px solid #7A1C2B; }', 'x.css')).toBe(0);
        expect(one("<tr style={{ borderBottom: '2px solid var(--border-color)' }}>")).toBe(0);
        expect(one("<div style={{ border: '3px solid #E8ECF0', borderTop: '3px solid #BE185D', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />")).toBe(0);
        expect(one('<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pink-600" />')).toBe(0);
        expect(one('.q::after { border-right: 2px solid #BE185D; border-bottom: 2px solid #BE185D; transform: rotate(45deg); }', 'x.css')).toBe(0);
        expect(one('.b { box-shadow: 0 4px 14px rgba(190,24,93,0.3), inset 0 1px 0 rgba(255,255,255,0.1); }', 'x.css')).toBe(0);
    });

    it('leaves charts, progress bars, dots, pills and hairlines alone', () => {
        expect(one("<div style={{ height: '4px', background: '#E2E8F0', borderRadius: '2px', overflow: 'hidden' }} />")).toBe(0);
        expect(one("<div style={{ width: '64%', height: '100%', background: '#BE185D' }} />")).toBe(0);
        expect(one("<div style={{ flex: 1, height: '6px', background: '#BE185D', width: '38%' }} />")).toBe(0);
        expect(one("<div style={{ height: '6px', background: 'linear-gradient(90deg, #FFE0D3, #F0BFB5)', borderRadius: '999px' }} />")).toBe(0);
        expect(one('.dot { width: 6px; height: 6px; border-radius: 50%; background: #BE185D; }', 'x.css')).toBe(0);
        expect(one('.rule { height: 1px; background: #BE185D; }', 'x.css')).toBe(0);
        expect(one('.line { height: 2px; background: linear-gradient(90deg, transparent, rgba(0,0,0,0.06), transparent); }', 'x.css')).toBe(0);
        expect(one('<div className="h-1 w-24 bg-gray-200 rounded" />')).toBe(0);
        expect(one('<div className="h-1.5 rounded-full bg-pink-600" />')).toBe(0);
    });

    it('reads colours the way they look on a light ground', () => {
        expect(colourTone('#BE185D')).toBe('accent');
        expect(colourTone('#B9EBD6')).toBe('accent');
        expect(colourTone('#E2E8F0')).toBe('neutral');
        expect(colourTone('rgba(0,0,0,0.08)')).toBe('neutral');
        expect(colourTone('rgba(190,24,93,0.2)')).toBe('neutral');
        expect(colourTone('${OXBLOOD}')).toBe('accent');
        expect(colourTone("${aiError ? '#EF4444' : '#BE185D'}")).toBe('accent');
        expect(colourTone('${clayPalette.border}')).toBe('neutral');
        expect(colourTone('og.accentBar')).toBe('accent');
        expect(colourTone("'#DB2777'")).toBe('accent');
        expect(colourTone('linear-gradient(90deg, #F472B6, #BE185D, #DB7558)')).toBe('accent');
        expect(colourTone('linear-gradient(var(--cream-2), transparent, var(--cream-2))')).toBe('neutral');
        expect(colourTone('var(--rule)')).toBe('neutral');
        expect(colourTone('var(--nb-berry)')).toBe('accent');
        expect(colourTone('transparent')).toBe('transparent');
    });
});

// ── The sweep ────────────────────────────────────────────────────────────

describe('no accent bars on the site', () => {
    const hits = sweptFiles().flatMap((file) => findBars(file, fs.readFileSync(path.join(ROOT, file), 'utf8')));

    it('draws no stripe on the edge of a card, callout, button, band, email or share image', () => {
        const unexplained = hits.filter((h) => keptBy(h) === undefined);
        expect(
            unexplained.map((h) => `${h.file}:${h.line}  ${h.text}`),
            'accent bars are not allowed: give a callout a soft tint and keep a card\'s full border, or add a functional indicator to KEPT with its reason',
        ).toEqual([]);
    });

    it('keeps each functional indicator exactly where KEPT says', () => {
        const drift = KEPT
            .map((k) => ({ k, found: hits.filter((h) => keptBy(h) === k).length }))
            .filter(({ k, found }) => found !== k.count)
            .map(({ k, found }) => `${k.file} ${k.selector ?? k.snippet}: expected ${k.count}, found ${found}`);
        expect(drift).toEqual([]);
    });

    it('sweeps the emails, share images and invoice too', () => {
        const swept = new Set(sweptFiles());
        for (const file of [
            'lib/email-templates-v2.ts',
            'lib/utils/render-job-card.ts',
            'app/api/email-preview/v2-templates.ts',
            'app/api/og/og-theme.tsx',
            'lib/job-card-generator.ts',
            'lib/invoice-generator.tsx',
        ]) {
            expect(swept.has(file), file).toBe(true);
        }
        expect(NOT_SWEPT.filter((p) => !fs.existsSync(path.join(ROOT, p)))).toEqual([]);
    });
});
