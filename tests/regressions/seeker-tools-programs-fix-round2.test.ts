/**
 * Fix round 2 (2026-12-08) on /for-job-seekers, /tools/licensure-checker,
 * /for-programs, /post-job, the job alert letters and /ai-apps:
 *
 *   1. R-N1: "How We Compare" on a phone. The phone rules give the three mark
 *      columns 16 percent each, narrower than a "Limited" pill at 390, and the
 *      fixed table let the pills run past the card's edge. On a phone the
 *      table sizes its columns by what they hold; under 480 the pill is smaller.
 *   2. R-N2: the multi-state planner wears Berry tokens: no indigo, slate or
 *      Tailwind tier colours, and each tier's words read at 4.5:1 or better on
 *      a tint of its own.
 *   3. R-N3: the licensure checker's page shell: Berry grounds that never
 *      repeat side by side, the site's band gutter, no slate and no gradient.
 *   4. A4: the /for-programs install heading and FAQ questions read in ink.
 *   5. H-N4: the embed snippet wraps inside its box; Copy copies all of it.
 *   6. H-N2, F-N1: the resting "Saved" pill reads at 4.5:1 or better.
 *   7. F-N2: a letter's paragraph never ends on one lone word.
 *   8. AI-N1: the /ai-apps connect cards stand equally tall, each URL bar at
 *      its card's foot.
 */
import { describe, expect, it } from 'vitest';
import { readCode } from '../helpers/source';

interface CssRule {
  readonly selectors: readonly string[];
  readonly body: string;
  readonly within: readonly string[];
}

/** Flat rules with the at-rules around each one (comments already blanked). */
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
    const prelude = css.slice(start, i).replace(/\s+/g, ' ').trim();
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

const topRule = (rules: readonly CssRule[], selector: string): CssRule | undefined =>
  rules.find((r) => r.within.length === 0 && r.selectors.includes(selector));

const ruleWithin = (rules: readonly CssRule[], selector: string, atRule: RegExp): CssRule | undefined =>
  rules.find((r) => r.selectors.includes(selector) && r.within.some((w) => atRule.test(w)));

/** WCAG 2.x relative luminance of a #RRGGBB colour. */
function luminance(hex: string): number {
  const value = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(value.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function last<T>(items: readonly T[]): T | undefined {
  return items[items.length - 1];
}

describe('R-N1: "How We Compare" fits its card on a phone', () => {
  const rules = cssRules(readCode('app/for-job-seekers/seeker-sections.css'));

  it('sizes the columns by what they hold on a phone, so no pill runs past the card', () => {
    expect(ruleWithin(rules, '.sk-table', /max-width:\s*760px/)?.body).toMatch(/table-layout:\s*auto/);
  });

  it('sets a smaller "Limited" pill on a narrow phone', () => {
    const size = (body: string | undefined) => Number(body?.match(/font-size:\s*([\d.]+)px/)?.[1]);
    const base = size(topRule(rules, '.sk-limited')?.body);
    const narrow = size(ruleWithin(rules, '.sk-limited', /max-width:\s*480px/)?.body);
    expect(narrow).toBeGreaterThan(0);
    expect(narrow).toBeLessThan(base);
  });
});

describe('R-N2: the multi-state planner wears Berry tokens', () => {
  const src = readCode('components/tools/MultiStatePlanner.tsx');

  it('carries no indigo, slate or Tailwind tier colour', () => {
    const flat = src.toUpperCase().replace(/\s+/g, '');
    const offPalette = [
      '#4338CA', '#3730A3', '#EEF2FF', '99,102,241', '#94A3B8', '#64748B', '#CBD5E1', '#F1F5F9',
      '#F8FAFC', '#334155', '#1A2E35', '#D1FAE5', '#047857', '#FEF3C7', '#B45309', '#FEE2E2',
      '#B91C1C', 'LINEAR-GRADIENT',
    ];
    for (const colour of offPalette) expect(flat, colour).not.toContain(colour);
  });

  it('gives each tier a tint of its own, its words at 4.5:1 or better on it', () => {
    const constants = new Map(
      [...src.matchAll(/const\s+([A-Z][A-Z0-9_]*)\s*=\s*'(#[0-9A-Fa-f]{6})'/g)].map((m) => [m[1], m[2]] as const),
    );
    const value = (token: string) => (token.startsWith("'") ? token.slice(1, -1) : constants.get(token) ?? token);
    const from = src.indexOf('const AUTHORITY_META');
    expect(from).toBeGreaterThan(-1);
    const tints = new Set<string>();
    for (const tier of ['full', 'reduced', 'restricted']) {
      const at = src.indexOf(`${tier}: {`, from);
      const body = src.slice(at, src.indexOf('}', at));
      const colour = value(body.match(/\bcolor:\s*('[^']+'|[A-Z][A-Z0-9_]*)/)?.[1] ?? '');
      const tint = value(body.match(/\bbg:\s*('[^']+'|[A-Z][A-Z0-9_]*)/)?.[1] ?? '');
      expect(contrast(colour, tint), tier).toBeGreaterThanOrEqual(4.5);
      tints.add(tint.toUpperCase());
    }
    expect(tints.size).toBe(3);
  });
});

describe('R-N3: the licensure checker page shell in Berry Editorial', () => {
  const page = readCode('app/tools/licensure-checker/page.tsx');
  const css = readCode('app/tools/licensure-checker/licensure-page.css');
  const rules = cssRules(css);

  it('carries no slate title, grey-blue ground or gradient', () => {
    for (const old of ['#1A2E35', '#EEF1F6', '#E9ECF3', 'linear-gradient', 'TOOL_HERO_BG', 'TOOL_PANEL_BG']) {
      expect(page, old).not.toContain(old);
    }
    expect(css).not.toMatch(/gradient\(/);
  });

  it('colours its shell from the Berry palette only', () => {
    const berry = new Set([
      '#FFF8F2', '#FFFFFF', '#3A1626', '#4E3440', '#6B4655', '#B8185F', '#9C134F',
      '#FBE3EC', '#F0C6D6', '#DCEFE3', '#FFDCC6', '#23704E', '#EADBD3',
    ]);
    const used = [...css.matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0].toUpperCase());
    expect(used.length).toBeGreaterThan(0);
    for (const hex of used) expect(berry.has(hex), hex).toBe(true);
  });

  it("pads every band by the site's gutter", () => {
    expect(topRule(rules, '.lcx-band')?.body).toMatch(/padding:[^;]*var\(--be-band-gutter\)/);
    expect(page).not.toMatch(/padding:\s*'[^']*\b20px/);
  });

  it('never sets two neighbouring bands on one ground', () => {
    const grounds = [...page.matchAll(/<section className="lcx-band (lcx-g-[a-z]+)/g)].map((m) => m[1]);
    expect(grounds.length).toBeGreaterThanOrEqual(5);
    grounds.forEach((ground, i) => {
      if (i > 0) expect(ground, `band ${i + 1}`).not.toBe(grounds[i - 1]);
    });
  });
});

describe('A4: the /for-programs install heading and FAQ questions read in ink', () => {
  const src = readCode('app/for-programs/page.tsx');

  it('sets the install heading in ink', () => {
    const at = src.indexOf('Not sure how to install it?');
    expect(at).toBeGreaterThan(-1);
    const colours = [...src.slice(Math.max(0, at - 400), at).matchAll(/\bcolor:\s*'([^']+)'/g)].map((m) => m[1]);
    expect(last(colours)).toBe('var(--be-ink)');
  });

  it('sets every FAQ question in ink', () => {
    const at = src.indexOf('className="fp-faq__q');
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, src.indexOf('}}', at))).toMatch(/\bcolor:\s*'var\(--be-ink\)'/);
  });
});

describe('H-N4: the /for-programs embed snippet shows whole', () => {
  const src = readCode('components/ProgramEmbedBuilder.tsx');

  it('wraps the snippet inside its box instead of running past its edge', () => {
    const at = src.indexOf('{embedSnippet}');
    expect(at).toBeGreaterThan(-1);
    const style = src.slice(src.lastIndexOf('<code', at), at);
    expect(style).toMatch(/whiteSpace:\s*'pre-wrap'/);
    expect(style).toMatch(/overflowWrap:\s*'anywhere'/);
    expect(style).not.toMatch(/nowrap/);
  });

  it('still copies the whole snippet', () => {
    expect(src).toMatch(/clipboard\.writeText\(\s*embedSnippet\s*\)/);
  });
});

describe('H-N2, F-N1: the resting "Saved" pill on /post-job is readable', () => {
  const src = readCode('app/post-job/page.tsx');
  const indicator = src.slice(src.indexOf('function SavedIndicator'));
  /** The last hex in a status ternary chain is its resting (idle) value. */
  const resting = (name: string) =>
    last([...(indicator.match(new RegExp(`const ${name} =([\\s\\S]*?);`))?.[1] ?? '').matchAll(/'(#[0-9A-Fa-f]{6})'/g)].map((m) => m[1]));

  it('reads at 4.5:1 or better', () => {
    const colour = resting('color');
    const ground = resting('bg');
    expect(colour).toBeDefined();
    expect(ground).toBeDefined();
    expect(contrast(colour ?? '', ground ?? '')).toBeGreaterThanOrEqual(4.5);
  });
});

describe("F-N2: a letter's paragraph never ends on one lone word", () => {
  const rules = cssRules(readCode('app/job-alerts/letter.css'));

  it('evens the last lines of the body and the footnote', () => {
    expect(topRule(rules, '.jl-body')?.body).toMatch(/text-wrap:\s*pretty/);
    expect(topRule(rules, '.jl-foot')?.body).toMatch(/text-wrap:\s*pretty/);
  });
});

describe('AI-N1: the /ai-apps connect cards stand equally tall', () => {
  const src = readCode('app/ai-apps/page.tsx');
  const from = src.indexOf('const AI_APPS_CSS = `');
  const rules = cssRules(src.slice(src.indexOf('`', from) + 1, src.indexOf('`;', from)));

  it('stretches both cards to the row and sets each URL bar at its foot', () => {
    expect(topRule(rules, '.ai-connect')?.body).not.toMatch(/align-items:\s*(start|flex-start)/);
    const card = topRule(rules, '.ai-card')?.body ?? '';
    expect(card).toMatch(/display:\s*flex/);
    expect(card).toMatch(/flex-direction:\s*column/);
    expect(topRule(rules, '.ai-card > p:last-child')?.body).toMatch(/margin-top:\s*auto/);
  });

  it("keeps each URL bar in its card's last paragraph", () => {
    const cards = src
      .split('className="ai-card')
      .slice(1)
      .map((chunk) => chunk.slice(0, chunk.indexOf('</section>')).trimEnd());
    expect(cards.length).toBeGreaterThanOrEqual(2);
    for (const card of cards) {
      expect(card).toMatch(/<p>\s*<code className="ai-url">\{endpoint\}<\/code>\s*<\/p>$/);
    }
  });
});
