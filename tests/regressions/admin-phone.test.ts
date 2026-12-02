/**
 * The admin panel on a phone. The owner, 2026-12-01, with a picture of the Job
 * Reports cards: "in admin panel again text is not aligned in cards". The job
 * title sat in a narrow column, one or two words a line, because the date and
 * the status keep their width on the same row. The same shape was on most
 * admin pages: rows that keep words and a pill or a button side by side,
 * fixed columns, tables with nothing to scroll in.
 *   - app/admin/admin-phone.css is loaded once, by the admin layout, changes
 *     nothing on a screen wider than 760 pixels, and outranks the pages'
 *     inline styles
 *   - every class the pages use has a rule there, and no rule is for a class
 *     that is gone
 *   - a report card reads title, employer, date with status, reason, reporter,
 *     each from the left edge, and a long address stays inside the card
 *   - on every admin page: a row that pushes its ends apart wraps, stacks or
 *     lets its words break; a row of three or more controls wraps, scrolls or
 *     stacks; a grid of fixed columns shrinks to the screen; a table scrolls
 *     inside its own box or lets its words break
 * The pages are read as syntax trees, so the checks see what a row is, not how
 * its line is spelled, and a new admin page is held to them too.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

/** The page's useState values in its order; effects do not run in a static render. */
const seeded = vi.hoisted(() => ({ values: [] as unknown[], index: 0 }));

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  const useState = (initial: unknown) => {
    const i = seeded.index++;
    const value = i < seeded.values.length ? seeded.values[i] : typeof initial === 'function' ? (initial as () => unknown)() : initial;
    return [value, () => undefined];
  };
  return { ...actual, useState, default: { ...actual, useState } };
});

import AnalyticsPage from '@/app/admin/analytics/page';
import { blankComments, readCode, sourceFilesUnder } from '../helpers/source';

const ROOT = path.resolve(__dirname, '../../');
const PHONE_CSS = 'app/admin/admin-phone.css';
const PHONE = '@media (max-width: 760px)';

// ── the stylesheet ──

interface Rule {
  selectors: string[];
  body: Map<string, string>;
}

/** `text` cut at each `separator` that is not inside brackets. */
function cut(text: string, separator: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let buf = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth -= 1;
    if (ch === separator && depth === 0) {
      out.push(buf);
      buf = '';
    } else buf += ch;
  }
  out.push(buf);
  return out.map((part) => part.trim()).filter(Boolean);
}

/** The prelude and the text of every top-level block. */
function blocks(css: string): { prelude: string; inner: string }[] {
  const out: { prelude: string; inner: string }[] = [];
  let depth = 0;
  let buf = '';
  let prelude = '';
  for (const ch of css) {
    if (ch === '{') {
      depth += 1;
      if (depth === 1) {
        prelude = buf.trim();
        buf = '';
        continue;
      }
    }
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        out.push({ prelude, inner: buf });
        buf = '';
        continue;
      }
    }
    buf += ch;
  }
  return out;
}

function rulesIn(css: string): Rule[] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selectors: cut(m[1], ',').map((s) => s.replace(/\s+/g, ' ')),
    body: new Map(cut(m[2], ';').map((d) => {
      const at = d.indexOf(':');
      return [d.slice(0, at).trim(), d.slice(at + 1).trim()] as const;
    })),
  }));
}

const css = fs.existsSync(path.join(ROOT, PHONE_CSS)) ? readCode(PHONE_CSS) : '';
const rules = blocks(css).filter((b) => b.prelude === PHONE).flatMap((b) => rulesIn(b.inner));
const cssClasses = new Set([...css.matchAll(/\.(adm-[a-z0-9-]+)/g)].map((m) => m[1]));

/** What the phone rules say about `selector`, all of them together. */
function phoneStyle(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rule of rules) {
    if (!rule.selectors.includes(selector)) continue;
    for (const [name, value] of rule.body) out[name] = value.replace(/\s*!important$/, '');
  }
  return out;
}

// ── the pages, as trees ──

interface Jsx {
  where: string;
  tag: string;
  classes: string[];
  /** The inline style, constants of the same file followed. */
  style: Record<string, string>;
  above: Jsx[];
  /** The tags drawn directly inside, a list drawn from .map() counted as three. */
  inside: string[];
}

function readJsx(file: string): Jsx[] {
  const source = ts.createSourceFile(file, fs.readFileSync(path.join(ROOT, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const constants = new Map<string, ts.Expression>();
  const collect = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) constants.set(node.name.text, node.initializer);
    ts.forEachChild(node, collect);
  };
  collect(source);

  const objectOf = (node: ts.Expression | undefined, deep = 0): ts.ObjectLiteralExpression | null => {
    if (!node || deep > 4) return null;
    if (ts.isObjectLiteralExpression(node)) return node;
    if (ts.isAsExpression(node) || ts.isParenthesizedExpression(node)) return objectOf(node.expression, deep + 1);
    if (ts.isIdentifier(node)) return objectOf(constants.get(node.text), deep + 1);
    if (ts.isPropertyAccessExpression(node)) {
      const owner = objectOf(node.expression, deep + 1);
      const prop = owner?.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(source) === node.name.text);
      return prop && ts.isPropertyAssignment(prop) ? objectOf(prop.initializer, deep + 1) : null;
    }
    return null;
  };
  const styleOf = (node: ts.Expression | undefined): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const p of objectOf(node)?.properties ?? []) {
      if (ts.isSpreadAssignment(p)) Object.assign(out, styleOf(p.expression));
      else if (ts.isPropertyAssignment(p)) {
        const value = p.initializer;
        out[p.name.getText(source)] = ts.isStringLiteralLike(value) ? value.text : value.getText(source);
      }
    }
    return out;
  };
  const wordsIn = (node: ts.Node): string[] => {
    const out: string[] = [];
    const visit = (n: ts.Node) => {
      if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n)) out.push(...n.text.split(/\s+/).filter(Boolean));
      ts.forEachChild(n, visit);
    };
    visit(node);
    return out;
  };
  /** The tags a JSX child draws at this level: itself, or what its expression gives (a .map() draws several). */
  const drawn = (node: ts.Node): string[] => {
    if (ts.isJsxElement(node)) return [node.openingElement.tagName.getText(source)];
    if (ts.isJsxSelfClosingElement(node)) return [node.tagName.getText(source)];
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'map') {
      const each = node.arguments.flatMap(drawn);
      return [...each, ...each, ...each];
    }
    const out: string[] = [];
    ts.forEachChild(node, (child) => {
      out.push(...drawn(child));
    });
    return out;
  };

  const all: Jsx[] = [];
  const read = (opening: ts.JsxOpeningLikeElement, above: Jsx[], children: readonly ts.JsxChild[]): Jsx => {
    const attribute = (name: string) =>
      opening.attributes.properties.find((a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText(source) === name)?.initializer;
    const style = attribute('style');
    const className = attribute('className');
    const line = source.getLineAndCharacterOfPosition(opening.getStart(source)).line + 1;
    return {
      where: `${file}:${line}`,
      tag: opening.tagName.getText(source),
      classes: className ? wordsIn(className) : [],
      style: style && ts.isJsxExpression(style) ? styleOf(style.expression) : {},
      above,
      inside: children.flatMap(drawn),
    };
  };
  const visit = (node: ts.Node, above: Jsx[]) => {
    let inside = above;
    if (ts.isJsxElement(node)) {
      const element = read(node.openingElement, above, node.children);
      all.push(element);
      inside = [...above, element];
    } else if (ts.isJsxSelfClosingElement(node)) all.push(read(node, above, []));
    ts.forEachChild(node, (child) => visit(child, inside));
  };
  visit(source, []);
  return all;
}

const jsx = sourceFilesUnder(['app/admin']).filter((file) => file.endsWith('.tsx')).flatMap(readJsx);
const pageClasses = new Set(jsx.flatMap((el) => el.classes).filter((name) => name.startsWith('adm-')));
const phoneClasses = (el: Jsx) => el.classes.filter((name) => name.startsWith('adm-'));
const anyPhone = (el: Jsx, says: (style: Record<string, string>, name: string) => boolean) =>
  phoneClasses(el).some((name) => says(phoneStyle(`.${name}`), name));
const childrenOf = (el: Jsx) => jsx.filter((other) => other.above[other.above.length - 1] === el);
// A row is drawn by an inline style or by the Tailwind class of the same name.
const isRow = (el: Jsx) =>
  (el.style.display === 'flex' && el.style.flexDirection !== 'column') || (el.classes.includes('flex') && !el.classes.includes('flex-col'));
const wraps = (el: Jsx) => el.style.flexWrap === 'wrap' || el.classes.includes('flex-wrap');

describe('the admin phone stylesheet', () => {
  it('is loaded once, by the admin layout', () => {
    const loads = sourceFilesUnder(['app', 'components']).filter((file) => {
      const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
      return text.includes('admin-phone.css') && /^import\s+['"][^'"]*admin-phone\.css['"]/m.test(blankComments(text));
    });
    expect(loads).toEqual(['app/admin/layout.tsx']);
  });

  it('changes nothing on a screen wider than 760 pixels', () => {
    const preludes = blocks(css).map((b) => b.prelude);
    expect(preludes.length).toBeGreaterThan(0);
    for (const prelude of preludes) expect(prelude).toBe(PHONE);
  });

  it('outranks the inline styles the pages are drawn with', () => {
    const weak = rules.flatMap((rule) => [...rule.body].filter(([, value]) => !value.endsWith('!important')).map(([name]) => `${rule.selectors.join(', ')} { ${name} }`));
    expect(rules.length).toBeGreaterThan(0);
    expect(weak).toEqual([]);
  });

  it('has a rule for every class the pages use, and none for a class that is gone', () => {
    expect([...pageClasses].filter((name) => !cssClasses.has(name))).toEqual([]);
    expect([...cssClasses].filter((name) => !pageClasses.has(name))).toEqual([]);
  });

  it('gives every button, field and lone link of the pages 40 pixels to tap', () => {
    const tall = rules.filter((rule) => rule.body.get('min-height') === '40px !important').flatMap((rule) => rule.selectors).join(', ');
    for (const part of ['button', 'select', "input:not([type='checkbox'])", '.adm-tap']) expect(tall).toContain(part);
    // The rule reaches the pages through the page area the frame names.
    expect(tall).toMatch(/^\.adm-main :is\(/);
    expect(jsx.filter((el) => el.classes.includes('adm-main')).map((el) => el.where.split(':')[0])).toEqual(['app/admin/_components/AdminSidebar.tsx']);
  });
});

// ── what the pages draw ──

/** The admin frame's own bar (the words "Admin Panel" and the menu button): two short fixed things. */
const FRAME = 'app/admin/_components/AdminSidebar.tsx';

describe('a row that pushes its ends apart', () => {
  const rows = jsx.filter((el) => !el.where.startsWith(FRAME) && (el.style.justifyContent === 'space-between' || el.classes.includes('justify-between')));

  /** Words that start from no width (flex: 1) do not push the other end to the next line: they are squeezed beside it, wrap or not. */
  const squeezable = (el: Jsx): boolean => childrenOf(el).some((child) => /^1(?: 1 0(?:px|%)?)?$/.test(child.style.flex ?? ''));

  /** On a phone the row wraps or stacks, or its words may break while the other end keeps its width. */
  const gives = (el: Jsx): boolean =>
    (wraps(el) && !squeezable(el)) ||
    anyPhone(el, (own, name) => {
      const words = phoneStyle(`.${name} > :first-child`);
      return own['flex-wrap'] === 'wrap' || own['flex-direction'] === 'column' || (words['min-width'] === '0' && words['overflow-wrap'] === 'anywhere');
    });

  it('gives way on a phone, on every admin page', () => {
    expect(rows.length).toBeGreaterThanOrEqual(10);
    expect(rows.filter((el) => !gives(el)).map((el) => el.where)).toEqual([]);
  });
});

describe('a row of three or more controls', () => {
  const CONTROLS = new Set(['button', 'select', 'input', 'a', 'Link']);
  const rows = jsx.filter((el) => !el.where.startsWith(FRAME) && isRow(el) && el.inside.filter((tag) => CONTROLS.has(tag)).length >= 3);

  it('wraps, stacks or scrolls on a phone, on every admin page', () => {
    expect(rows.length).toBeGreaterThanOrEqual(5);
    const stuck = rows.filter(
      (el) =>
        !wraps(el) &&
        // Its box scrolls: the row is as wide as its tabs.
        !el.above.some((up) => up.style.overflowX === 'auto') &&
        !anyPhone(el, (own) => own['flex-wrap'] === 'wrap' || own['flex-direction'] === 'column' || own['overflow-x'] === 'auto'),
    );
    expect(stuck.map((el) => el.where)).toEqual([]);
  });

  it('keeps the words of a tab on one line when it scrolls', () => {
    expect(phoneStyle('.adm-tabs > *')).toMatchObject({ flex: 'none', 'white-space': 'nowrap' });
  });
});

describe('a grid with fixed columns', () => {
  /** The smallest a repeat(auto-fit, minmax(Npx, 1fr)) column gets: one fits a 320 pixel screen inside a card. */
  const FITS = 240;
  const grids = jsx.filter((el) => el.style.gridTemplateColumns);

  const fits = (el: Jsx): boolean => {
    const auto = /^repeat\(auto-(?:fit|fill),\s*minmax\((\d+)px,\s*1fr\)\)$/.exec(el.style.gridTemplateColumns);
    if (auto) return Number(auto[1]) <= FITS;
    return cut(el.style.gridTemplateColumns, ' ').length === 1 && !el.style.gridTemplateColumns.startsWith('repeat(');
  };
  const shrinks = (el: Jsx): boolean => anyPhone(el, (own) => /minmax\(0, 1fr\)/.test(own['grid-template-columns'] ?? ''));

  it('has a phone rule whose columns shrink to the screen, on every admin page', () => {
    expect(grids.length).toBeGreaterThanOrEqual(6);
    expect(grids.filter((el) => !fits(el) && !shrinks(el)).map((el) => `${el.where} ${el.style.gridTemplateColumns}`)).toEqual([]);
  });
});

describe('a table', () => {
  const tables = jsx.filter((el) => el.tag === 'table');
  const scrolls = (el: Jsx): boolean => el.style.overflowX === 'auto' || anyPhone(el, (own) => own['overflow-x'] === 'auto');
  const breaks = (el: Jsx): boolean => anyPhone(el, (own) => own['overflow-wrap'] === 'anywhere');

  it('scrolls sideways inside a box of its own, or lets its words break, on every admin page', () => {
    expect(tables.length).toBeGreaterThanOrEqual(10);
    expect(tables.filter((el) => !breaks(el) && !el.above.some(scrolls)).map((el) => el.where)).toEqual([]);
  });

  it('does not squeeze its words when it scrolls', () => {
    expect(phoneStyle('.adm-scroll :is(th, td)')).toMatchObject({ 'white-space': 'nowrap' });
    // The name column may wrap, but not into a narrow one.
    expect(Number.parseInt(phoneStyle('.adm-main .adm-cell')['min-width'] ?? '', 10)).toBeGreaterThanOrEqual(200);
  });
});

// ── the card in the owner's picture ──

/** A drawn element: its tag, its classes, its inline style and what is directly inside it. */
interface Drawn {
  tag: string;
  classes: string[];
  style: Record<string, string>;
  inside: Drawn[];
  text: string;
}

const VOID_TAGS = new Set(['br', 'hr', 'img', 'input']);

/** React's markup as a tree (it closes every tag and quotes every attribute). */
function treeOf(html: string): Drawn {
  const root: Drawn = { tag: '', classes: [], style: {}, inside: [], text: '' };
  const open = [root];
  for (const [, closes, tag, rest, text] of html.replace(/<!--[^]*?-->/g, '').matchAll(/<(\/?)([a-z][a-z0-9]*)([^>]*)>|([^<]+)/gi)) {
    if (text !== undefined) {
      for (const el of open) el.text += text;
    } else if (closes) {
      open.pop();
    } else {
      const attribute = (name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(rest)?.[1] ?? '';
      const style = attribute('style').split(';').filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()] as const);
      const el: Drawn = { tag, classes: attribute('class').split(/\s+/).filter(Boolean), style: Object.fromEntries(style), inside: [], text: '' };
      open[open.length - 1].inside.push(el);
      if (!VOID_TAGS.has(tag)) open.push(el);
    }
  }
  return root;
}

const everyElement = (el: Drawn): Drawn[] => el.inside.flatMap((child) => [child, ...everyElement(child)]);

/** What a phone draws `el` with: its inline style, then what the phone rules say for its place and its classes. */
function onPhone(el: Drawn, parent?: Drawn): Record<string, string> {
  return Object.assign(
    { ...el.style },
    ...(parent ? parent.classes.map((name) => phoneStyle(`.${name} > *`)) : []),
    ...el.classes.map((name) => phoneStyle(`.${name}`)),
  );
}

describe('a job report card', () => {
  const report = (id: string, isPublished: boolean) => ({
    id, reason: `Reason ${id}`, details: `Details ${id}`, createdAt: '2026-11-28T15:20:00.000Z', reporterEmail: `${id}@example.org`, reporterName: `Reporter ${id}`,
    job: { id: `job-${id}`, title: `Title ${id}`, employer: `Employer ${id}`, isPublished, slug: null },
  });

  /** The Reports tab with two reports loaded: the figures, the loading flag, the tab, the window in days. */
  function reportCards(): Drawn[] {
    seeded.values = [{ reports: [report('one', false), report('two', true)] }, false, 'reports', 30];
    seeded.index = 0;
    const html = renderToStaticMarkup(createElement(AnalyticsPage));
    return everyElement(treeOf(html)).filter((el) => el.classes.includes('adm-report'));
  }

  it('reads title, employer, date with status, reason, reporter, details', () => {
    const cards = reportCards();
    expect(cards).toHaveLength(2);
    const order = (card: Drawn, words: string[]) => words.map((word) => card.text.indexOf(word));
    for (const [i, status] of ['Expired', 'Unpublish'].entries()) {
      const id = ['one', 'two'][i];
      const at = order(cards[i], [`Title ${id}`, `by Employer ${id}`, 'Nov 28, 2026', status, `Reason ${id}`, `Reporter ${id}`, `Details ${id}`]);
      expect(at).not.toContain(-1);
      expect(at).toEqual([...at].sort((a, b) => a - b));
    }
  });

  it('gives the title and the employer a line each on the whole width, then one row of date and status, all from the left edge', () => {
    const cards = reportCards();
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      const [row] = card.inside;
      const [words, side] = row.inside;
      const [title, employer] = words.inside;
      expect(onPhone(row)).toMatchObject({ 'flex-direction': 'column', 'align-items': 'flex-start' });
      // Neither side keeps a width the other would have to make room for.
      for (const part of [words, side]) expect(onPhone(part, row)).toMatchObject({ flex: 'none', 'min-width': '0', 'max-width': '100%', 'text-align': 'left' });
      for (const line of [title, employer]) expect(onPhone(line, words)).toMatchObject({ display: 'block', 'margin-left': '0' });
      expect(title.tag).toBe('a');
      // The date and the status stay side by side.
      expect(onPhone(side, row).display).toBe('flex');
      expect(onPhone(side, row)['flex-direction']).toBeUndefined();
      // On a wide screen the row is what it was.
      expect(row.style).toMatchObject({ display: 'flex', 'justify-content': 'space-between' });
    }
  });

  it('keeps a long address inside the card', () => {
    const cards = reportCards();
    expect(cards).toHaveLength(2);
    for (const card of cards) expect(onPhone(card)['overflow-wrap']).toBe('anywhere');
  });
});
