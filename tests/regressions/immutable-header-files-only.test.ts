/**
 * The year long cache header is for files, never for a page.
 *
 * next.config.ts sends "Cache-Control: public, max-age=31536000, immutable" to
 * pictures and fonts. Its source used to be '/:all*(svg|jpg|png|webp|ico|woff2)',
 * which asks for no dot, so it also matched every page whose address ends in
 * those letters: the New Mexico and Puerto Rico pages end in "ico".
 */
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

const IMMUTABLE = 'public, max-age=31536000, immutable';

/** The matcher Next reads header sources with. It is bundled without usable types. */
const { pathToRegexp } = createRequire(import.meta.url)('next/dist/compiled/path-to-regexp') as {
  pathToRegexp: (source: string, keys: unknown[], options: Record<string, unknown>) => RegExp;
};

/** The `source` patterns of the header rules that carry the immutable value. */
function immutableSources(): string[] {
  const config = fs.readFileSync(path.resolve(__dirname, '../../next.config.ts'), 'utf8');
  const rules = config.split(/(?=source: ')/).filter((rule) => rule.startsWith("source: '") && rule.includes(IMMUTABLE));
  return rules
    .map((rule) => /^source: '([^']+)'/.exec(rule)?.[1] ?? '')
    // The config spells a backslash twice inside its string literal.
    .map((source) => source.replace(/\\\\/g, '\\'))
    .filter((source) => source.includes('woff2'));
}

const matches = (source: string, address: string): boolean =>
  pathToRegexp(source, [], { strict: true, sensitive: false, delimiter: '/' }).test(address);

describe('the immutable cache header', () => {
  it('has one rule for pictures and fonts', () => {
    expect(immutableSources()).toHaveLength(1);
  });

  it.each(['/favicon.ico', '/images/hero.webp', '/a/b/c.d.png', '/fonts/x.woff2', '/states/new-mexico.webp', '/logo.svg', '/photo.jpg'])(
    'covers the file %s',
    (address) => {
      expect(matches(immutableSources()[0], address)).toBe(true);
    },
  );

  it.each(['/jobs/state/new-mexico', '/salary-guide/new-mexico', '/jobs/state/puerto-rico', '/companies/medico', '/companies/acme-svg', '/jobs/state/texas', '/'])(
    'leaves the page %s alone',
    (address) => {
      expect(matches(immutableSources()[0], address)).toBe(false);
    },
  );
});
