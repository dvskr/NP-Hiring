/**
 * Berry Editorial pictures (2026-12-07). public/images/berry holds what the
 * home page bands show, each lifted off its painted ground into a
 * transparent WebP so it can stand on a ground of the palette:
 *
 *   scenes/   watercolour scenes, 1024px (the hero wall, the openings arch,
 *             the blog lead, the FAQ, the sister band, the states map)
 *   steps/    the eight how-it-works drawings, 720px
 *   islands/  the state islands of the Top states stage, 720px
 *
 * next/image sizes every one of them from its single source, so there are
 * no ladders here.
 *
 * Pins:
 *  1. Every berry picture a source file names is on disk.
 *  2. Nothing on disk is unnamed: scenes and steps appear in source, and the
 *     islands are exactly TopStatesList's STAGE_ISLANDS.
 *  3. Every picture is a transparent WebP within its folder's size cap.
 *  4. Pictures the owner ruled out stay out: no island for a state whose
 *     picture carries a red cross, and no red-cross scene.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(__dirname, '../..');
const BERRY = path.join(ROOT, 'public/images/berry');
const SIZE_CAP: Record<string, number> = { scenes: 1024, steps: 720, islands: 720 };

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full) : [full];
  });
}

const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const toPublic = (file: string) => '/' + path.relative(path.join(ROOT, 'public'), file).split(path.sep).join('/');
const SOURCES = ['app', 'components', 'lib']
  .flatMap((d) => walk(path.join(ROOT, d)))
  .filter((f) => /\.(ts|tsx|css)$/.test(f))
  .map((f) => fs.readFileSync(f, 'utf8'));
const ON_DISK = walk(BERRY).map(toPublic);

/** STAGE_ISLANDS, read from the component so this cannot drift from it. */
function stageIslands(): string[] {
  const body = /const STAGE_ISLANDS = new Set\(\[([\s\S]*?)\]\)/.exec(read('components/TopStatesList.tsx'))![1];
  return [...body.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
}

/** Every berry picture the site can ask for. */
function named(): Set<string> {
  const out = new Set<string>();
  for (const text of SOURCES) {
    for (const m of text.matchAll(/\/images\/berry\/[a-z0-9-]+\/[a-z0-9-]+\.webp/g)) out.add(m[0]);
  }
  // FeaturedJobs builds its four seeker steps from a template.
  expect(read('components/FeaturedJobs.tsx')).toContain('[1, 2, 3, 4].map((n) => `/images/berry/steps/seeker-step${n}-v2.webp`)');
  for (let n = 1; n <= 4; n += 1) out.add(`/images/berry/steps/seeker-step${n}-v2.webp`);
  // TopStatesList builds an island's path from its slug.
  expect(read('components/TopStatesList.tsx')).toContain('`/images/berry/islands/${slug}.webp`');
  for (const slug of stageIslands()) out.add(`/images/berry/islands/${slug}.webp`);
  return out;
}

describe('Berry Editorial pictures', () => {
  it('every berry picture a source file names is on disk', () => {
    const missing = [...named()].filter((p) => !fs.existsSync(path.join(ROOT, 'public', p)));
    expect(missing).toEqual([]);
  });

  it('every berry picture on disk is named by a source file', () => {
    const wanted = named();
    expect(ON_DISK.filter((p) => !wanted.has(p)), 'unreferenced pictures are deploy weight').toEqual([]);
  });

  it('every picture is a transparent WebP within its folder size cap', async () => {
    const perFile = await Promise.all(ON_DISK.map(async (p) => {
      const [, , , folder, name] = p.split('/');
      if (!(folder in SIZE_CAP)) return [`${p}: unknown folder`];
      const found: string[] = [];
      if (!/^[a-z0-9-]+\.webp$/.test(name ?? '')) found.push(`${p}: name is not kebab-case webp`);
      const meta = await sharp(path.join(ROOT, 'public', p)).metadata();
      if (meta.format !== 'webp') found.push(`${p}: ${meta.format}, not webp`);
      if (!meta.hasAlpha) found.push(`${p}: no transparency, so its painted ground would show`);
      const longest = Math.max(meta.width ?? 0, meta.height ?? 0);
      if (longest > SIZE_CAP[folder]) found.push(`${p}: ${meta.width}x${meta.height} exceeds ${SIZE_CAP[folder]}`);
      return found;
    }));
    expect(perFile.flat()).toEqual([]);
  }, 30_000);

  it('keeps the pictures the owner ruled out off the site', () => {
    // These states' pictures carry a red cross emblem.
    const islands = stageIslands();
    for (const slug of ['idaho', 'hawaii', 'maine', 'south-dakota']) {
      expect(islands, slug).not.toContain(slug);
      expect(fs.existsSync(path.join(BERRY, 'islands', `${slug}.webp`)), slug).toBe(false);
    }
    // These scenes carry one too.
    for (const scene of ['locum-tenens', 'bento-hospital-team', 'hospital-team', 'salary-setting']) {
      expect(fs.existsSync(path.join(BERRY, 'scenes', `${scene}.webp`)), scene).toBe(false);
    }
  });
});
