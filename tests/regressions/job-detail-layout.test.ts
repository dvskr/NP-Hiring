import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

/**
 * The job page's layout: from 1024px the action row (Apply, Save, Message
 * Employer) is drawn right under the title card and stays in view while the
 * description scrolls; the right column carries the employer card and the
 * helper cards. The row is placed by app/jobs/[slug]/job-detail-layout.css,
 * so these tests hold the page's markup and that stylesheet together.
 */

const read = (rel: string): string => readFileSync(path.resolve(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n');
const PAGE = read('app/jobs/[slug]/page.tsx');
const CSS = read('app/jobs/[slug]/job-detail-layout.css').replace(/\/\*[\s\S]*?\*\//g, '');

/** Every top-level block of the stylesheet, as its prelude and its body. */
function blocks(src: string): { prelude: string; body: string }[] {
  const out: { prelude: string; body: string }[] = [];
  let depth = 0;
  let prelude = '';
  let start = 0;
  for (let i = 0; i < src.length; i += 1) {
    if (src[i] === '{') {
      if (depth === 0) start = i + 1;
      depth += 1;
    } else if (src[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        out.push({ prelude: prelude.trim(), body: src.slice(start, i) });
        prelude = '';
      }
    } else if (depth === 0) {
      prelude += src[i];
    }
  }
  return out;
}

const BLOCKS = blocks(CSS);
const block = (prelude: string): string => BLOCKS.filter((b) => b.prelude === prelude).map((b) => b.body).join('\n');
const DESKTOP = block('@media (min-width: 1024px)');

describe('job page layout: the action row sits under the title card from 1024px', () => {
  it('the page loads the layout stylesheet', () => {
    expect(PAGE).toMatch(/^import '\.\/job-detail-layout\.css';$/m);
  });

  it('every class the stylesheet hangs on is drawn by the page', () => {
    for (const name of [
      'job-detail-shell',
      'job-detail-grid',
      'job-detail-main',
      'job-detail-hero-card',
      'job-detail-posted',
      'job-detail-actions',
      'job-detail-actions-bar',
      'job-detail-share',
      'job-detail-rail',
    ]) {
      expect(PAGE, name).toMatch(new RegExp(`className="(?:[^"]* )?${name}(?: [^"]*)?"`));
      expect(CSS, name).toContain(`.${name}`);
    }
  });

  it('the action row is the last child of the main column, ahead of the right column', () => {
    const footerInfo = PAGE.indexOf('{/* Footer Info');
    const actions = PAGE.indexOf('<div className="job-detail-actions hidden lg:block"');
    const sidebar = PAGE.indexOf('<AnimatedContainer animation="slide-in-right"');
    const rail = PAGE.indexOf('<div className="job-detail-rail mt-6 lg:mt-0"');
    expect(footerInfo).toBeGreaterThan(-1);
    expect(actions).toBeGreaterThan(footerInfo);
    expect(sidebar).toBeGreaterThan(actions);
    expect(rail).toBeGreaterThan(sidebar);
    // The main column closes between the row and the right column.
    expect(PAGE.slice(actions, sidebar)).toMatch(/<\/div>\n {10}<\/div>\n\n {10}\{\/\* Sidebar/);

    // One copy of each control at a given size: this row from 1024px, the
    // bottom apply bar below it.
    const row = PAGE.slice(actions, sidebar);
    expect(row.match(/<ApplyButton\b/g)).toHaveLength(1);
    expect(row.match(/<SaveJobButton\b/g)).toHaveLength(1);
    expect(row.match(/<ShareButtons\b/g)).toHaveLength(1);
    expect(row).toContain('<div className="job-detail-actions-bar">');
    expect(row).toContain('<div className="job-detail-share pt-3"');
  });

  it('from 1024px the row is drawn second and stays under the 100px header', () => {
    expect(DESKTOP).toMatch(/\.job-detail-main \{\s*display: flex;\s*flex-direction: column;\s*\}/);
    expect(DESKTOP).toMatch(/\.job-detail-main > \* \{\s*order: 4;\s*\}/);
    expect(DESKTOP).toMatch(/\.job-detail-main > \.job-detail-hero-card \{\s*order: 0;\s*\}/);
    expect(DESKTOP).toMatch(/\.job-detail-actions \{\s*display: contents;\s*\}/);
    expect(DESKTOP).toMatch(/\.job-detail-actions > \.job-detail-actions-bar \{\s*order: 2;\s*position: sticky;\s*top: 100px;/);
    expect(DESKTOP).toMatch(/\.job-detail-actions > \.job-detail-share \{\s*order: 3;/);
    // The fixed header band is 100px tall; its spacer in the page flow says so.
    expect(read('components/Header.tsx')).toContain('<div style={{ height: 100 }} />');
  });

  it('sticky can engage: html and body stop being scroll containers while a job page is open', () => {
    // globals.css gives both overflow-x: hidden, which disables position: sticky.
    expect(DESKTOP).toMatch(
      /html:has\(\.job-detail-main\),\s*html:has\(\.job-detail-main\) body \{\s*overflow-x: clip;\s*overflow-y: visible;\s*\}/,
    );
  });

  it('the Apply control keeps a real box, so the hidden copy still ignores ?apply=1', () => {
    // ApplyButton tells its two copies apart by getClientRects(), and an
    // element with display: contents has none.
    for (const rule of CSS.match(/[^{}]+\{[^{}]*display: contents;[^{}]*\}/g) ?? []) {
      expect(rule.slice(0, rule.indexOf('{')).trim()).toBe('.job-detail-actions');
    }
  });

  it('below 1024px it only pairs up the helper cards, from 768px', () => {
    const preludes = BLOCKS.map((b) => b.prelude);
    expect(preludes).toContain('@media (min-width: 768px) and (max-width: 1023.98px)');
    for (const prelude of preludes) {
      if (!prelude.startsWith('@media')) {
        expect(prelude).toBe('.job-detail-posted');
        continue;
      }
      const from = /\(min-width: (\d+)px\)/.exec(prelude);
      expect(from, prelude).not.toBeNull();
      expect(Number(from![1]), prelude).toBeGreaterThanOrEqual(768);
    }
    const tablet = block('@media (min-width: 768px) and (max-width: 1023.98px)');
    expect(tablet.match(/[^{}]+\{/g)?.every((selector) => selector.includes('.job-detail-rail'))).toBe(true);
  });

  it('the posted date is drawn once, with the facts in the title card', () => {
    expect(PAGE.match(/\{freshness\}/g)).toHaveLength(1);
    const hero = PAGE.slice(PAGE.indexOf('<div className="job-detail-hero-card">'), PAGE.indexOf('{/* Description Section */}'));
    expect(hero).toContain('<span className="job-detail-posted text-sm" style={{ color: \'var(--text-tertiary)\' }}>{freshness}</span>');
  });
});
