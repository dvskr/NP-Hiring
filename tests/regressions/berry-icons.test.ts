/**
 * The site's own "ink and wash" icon family (Berry Editorial, 2026-12-07).
 *
 * Every drawing sits on a 64 by 64 grid: one soft wash shape first, then the
 * object in plum ink line, with its fills named by class. The colours live in
 * app/globals.css (the .bi rules and their --bi-* variables), so the element
 * holding an icon can re-theme it.
 *
 * components/berry/BerryIcon.tsx looks a drawing up by name, so it holds the
 * whole family: a client component that imported it would ship every drawing
 * to the browser. Client components use BerryIconSvg with the one drawing
 * they need.
 *
 * Pins:
 *  1. No 'use client' file imports BerryIcon.
 *  2. Names and drawings match one to one: every exported drawing has exactly
 *     one name, and no two names draw the same picture.
 *  3. Every icon renders on the 64 grid, starts with its one wash shape, and
 *     uses only the classes app/globals.css styles, with no colour of its own.
 *  4. An icon beside words is hidden from screen readers; one standing alone
 *     carries its title.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import BerryIcon, { BERRY_ICON_NAMES, type BerryIconName } from '@/components/berry/BerryIcon';
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import * as core from '@/components/berry/icons/core';
import * as tools from '@/components/berry/icons/tools';
import * as general from '@/components/berry/icons/general';

const ROOT = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : walk(full);
    return /\.(ts|tsx)$/.test(e.name) ? [full] : [];
  });
}

const byName = (name: BerryIconName): string => renderToStaticMarkup(React.createElement(BerryIcon, { name }));

describe('Berry icon family', () => {
  it('no client component imports the lookup that holds every drawing', () => {
    const offenders = ['app', 'components']
      .flatMap((d) => walk(path.join(ROOT, d)))
      .filter((f) => {
        const src = fs.readFileSync(f, 'utf8');
        return /^\s*['"]use client['"]/m.test(src) && /from ['"][^'"]*\/BerryIcon['"]/.test(src);
      })
      .map((f) => path.relative(ROOT, f).split(path.sep).join('/'));
    expect(offenders, 'use BerryIconSvg with the one drawing the component needs').toEqual([]);
  }, 30_000);

  it('names and drawings match one to one', () => {
    const drawings = [core, tools, general].flatMap((set) => Object.values(set));
    expect(BERRY_ICON_NAMES).toHaveLength(drawings.length);
    expect(new Set(BERRY_ICON_NAMES).size).toBe(BERRY_ICON_NAMES.length);
    const named = new Set(BERRY_ICON_NAMES.map(byName));
    expect(named.size, 'two names draw the same picture').toBe(BERRY_ICON_NAMES.length);
    const unreached = drawings
      .map((d) => renderToStaticMarkup(React.createElement(BerryIconSvg, null, d)))
      .filter((markup) => !named.has(markup));
    expect(unreached, 'a drawing that no name reaches').toEqual([]);
  });

  it('every icon is drawn on the 64 grid from its one wash, in styled classes only', () => {
    const styled = new Set([...read('app/globals.css').matchAll(/^\.bi \.(bi-[a-z0-9]+) \{/gm)].map((m) => m[1]));
    expect(styled.size).toBeGreaterThanOrEqual(10);
    const problems = BERRY_ICON_NAMES.flatMap((name) => {
      const svg = byName(name);
      const found: string[] = [];
      if (!/^<svg class="bi" width="64" height="64" viewBox="0 0 64 64"[^>]*aria-hidden="true"/.test(svg)) {
        found.push(`${name}: not a hidden svg on the 64 grid`);
      }
      const first = /^<svg[^>]*>(<[a-z]+[^>]*>)/.exec(svg)?.[1] ?? '';
      if (!first.includes('class="bi-w"')) found.push(`${name}: does not start with its wash shape`);
      if ((svg.match(/class="bi-w"/g) ?? []).length !== 1) found.push(`${name}: not exactly one wash shape`);
      for (const [, classes] of svg.matchAll(/class="([^"]+)"/g)) {
        for (const one of classes.split(' ')) {
          if (one !== 'bi' && !styled.has(one)) found.push(`${name}: class ${one} has no rule in app/globals.css`);
        }
      }
      if (/(fill|stroke)="(?!none")[^"]*"|style="/.test(svg)) found.push(`${name}: carries a colour of its own`);
      return found;
    });
    expect(problems).toEqual([]);
  });

  it('an icon standing alone carries its title, and one beside words is hidden', () => {
    const alone = renderToStaticMarkup(React.createElement(BerryIcon, { name: 'bell', title: 'Job alerts' }));
    expect(alone).toContain('role="img"');
    expect(alone).toContain('<title>Job alerts</title>');
    expect(alone).not.toContain('aria-hidden');
    expect(byName('bell')).toContain('aria-hidden="true"');
    expect(byName('bell')).not.toContain('<title>');
  });
});
