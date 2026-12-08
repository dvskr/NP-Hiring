/**
 * Every picture path written out in the code exists in public/.
 *
 * Pictures are retired in passes (2026-12-07 the old home page steps,
 * 2026-12-08 62 files the Berry Editorial pages stopped using). A page that
 * still names a retired file would ship a broken image with no build error,
 * because next/image and <img> take any string. This scans every quoted
 * "/images/..." or "/illustrations/..." path in app, components, lib and
 * config and fails on any that is missing. Paths built at run time (a
 * template with ${...}) are not literal and are left to their own tests.
 *
 * lib/pseo/category-art-ground.ts is skipped: it is generated from the files
 * that exist (scripts/sample-art-ground.mjs), so it cannot name a missing one
 * unless it is stale, and its own coverage test covers that.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCode, sourceFilesUnder } from '../helpers/source';

const ROOT = path.resolve(__dirname, '../../');
const LITERAL = /['"`](\/(?:images|illustrations)\/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g|svg|avif|gif))['"`]/g;
const GENERATED = new Set(['lib/pseo/category-art-ground.ts']);

const REFERENCES = sourceFilesUnder(['app', 'components', 'lib', 'config'])
    .filter((file) => /\.tsx?$/.test(file) && !GENERATED.has(file))
    .flatMap((file) => [...readCode(file).matchAll(LITERAL)].map((m) => ({ file, picture: m[1] })));

describe('picture paths in the code', () => {
    it('are found (the scan is not vacuous)', () => {
        expect(REFERENCES.length).toBeGreaterThan(100);
    });

    it('each name a file that exists in public/', () => {
        const missing = REFERENCES
            .filter(({ picture }) => !fs.existsSync(path.join(ROOT, 'public', picture)))
            .map(({ file, picture }) => `${file}: ${picture}`);
        expect(missing, `pictures named in code but missing from public/:\n${missing.join('\n')}`).toEqual([]);
    });
});
