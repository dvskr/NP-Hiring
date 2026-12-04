/**
 * Rank audit 2026-12-04, B5: /jobs/full-time/city/{slug} is the city page
 * twice, so it answers a 308 to the city's local page (the metro page for a
 * curated metro) and full-time leaves the city-eligible categories, which
 * stops the cities sitemap and the explore cards emitting it.
 */
import { describe, it, expect } from 'vitest';
import { fullTimeCityRedirectTarget } from '@/lib/pseo/full-time-city-redirect';
import { CITY_ELIGIBLE_CATEGORY_SLUGS, ALL_CATEGORY_SLUGS } from '@/lib/pseo/taxonomy-registry';
import { getAllMetroSlugs } from '@/lib/metro-data';
import { CITIES } from '@/lib/pseo/city-data/cities';
import { localJobsPath } from '@/lib/city-link-path';
import fs from 'node:fs';
import path from 'node:path';

describe('fullTimeCityRedirectTarget', () => {
    it('sends a curated metro to its metro page', () => {
        const metro = getAllMetroSlugs()[0];
        expect(fullTimeCityRedirectTarget(`/jobs/full-time/city/${metro}`)).toBe(`/jobs/metro/${metro}`);
    });

    it('sends every other known city to its city page, the same target internal links use', () => {
        const metros = new Set(getAllMetroSlugs());
        const plain = CITIES.find((c) => !metros.has(c.slug));
        expect(plain).toBeDefined();
        expect(fullTimeCityRedirectTarget(`/jobs/full-time/city/${plain!.slug}`)).toBe(`/jobs/city/${plain!.slug}`);
        for (const city of CITIES.slice(0, 40)) {
            expect(fullTimeCityRedirectTarget(`/jobs/full-time/city/${city.slug}`), city.slug).toBe(localJobsPath(city.slug));
        }
    });

    it('leaves every other path and an unknown city alone', () => {
        expect(fullTimeCityRedirectTarget('/jobs/full-time')).toBeNull();
        expect(fullTimeCityRedirectTarget('/jobs/full-time/texas')).toBeNull();
        expect(fullTimeCityRedirectTarget('/jobs/part-time/city/houston-tx')).toBeNull();
        expect(fullTimeCityRedirectTarget('/jobs/full-time/city/no-such-city-zz')).toBeNull();
    });
});

describe('full-time leaves the city-eligible categories', () => {
    it('every other category stays eligible', () => {
        expect(CITY_ELIGIBLE_CATEGORY_SLUGS).not.toContain('full-time');
        expect(CITY_ELIGIBLE_CATEGORY_SLUGS.length).toBe(ALL_CATEGORY_SLUGS.length - 1);
        expect(CITY_ELIGIBLE_CATEGORY_SLUGS).toContain('part-time');
    });

    it('middleware answers the redirect with a 308 before the structural 410s', () => {
        const code = fs.readFileSync(path.join(process.cwd(), 'middleware.ts'), 'utf8');
        const redirectAt = code.indexOf('fullTimeCityRedirectTarget(pathname)');
        expect(redirectAt).toBeGreaterThan(-1);
        expect(code.slice(redirectAt, redirectAt + 400)).toContain('NextResponse.redirect(url, 308)');
        expect(redirectAt).toBeLessThan(code.indexOf('No metro landing page exists'));
    });
});

describe('B18: the highest-paying-specialties post folds into the specialty salary hub', () => {
    it('answers a permanent redirect to the hub, and no code-served post remains', () => {
        const config = fs.readFileSync(path.join(process.cwd(), 'next.config.ts'), 'utf8');
        expect(config).toMatch(/source: '\/blog\/highest-paying-np-specialties',\s+destination: '\/salary-guide\/specialty',\s+permanent: true/);
        expect(fs.existsSync(path.join(process.cwd(), 'content/blog/highest-paying-np-specialties.mdx'))).toBe(false);
    });

    it('no blog post links the folded URL, which now redirects', () => {
        const dir = path.join(process.cwd(), 'content/blog');
        const linking = fs.readdirSync(dir)
            .filter((file) => /\.mdx?$/.test(file))
            .filter((file) => fs.readFileSync(path.join(dir, file), 'utf8').includes('/blog/highest-paying-np-specialties'));
        expect(linking).toEqual([]);
    });

    it('the hub carries the structure of a premium the post held', () => {
        const hub = fs.readFileSync(path.join(process.cwd(), 'app/salary-guide/specialty/page.tsx'), 'utf8');
        expect(hub).toContain('Four things create a specialty premium');
        expect(hub).toContain('leaves out CRNAs');
        expect(hub).toContain('nurse-anesthetists-nurse-midwives-and-nurse-practitioners.htm');
    });
});
