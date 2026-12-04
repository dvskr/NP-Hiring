/**
 * Rank audit 2026-12-04, B19 (small fixes):
 *   - the /compare hub's title renders absolute, so the brand appears once;
 *   - the blog hub is named "NP Career Articles", no longer sharing the
 *     guides store's name ("NP Career Guides", /guides);
 *   - the FPA guide prints the same day as its sitemap lastmod.
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { brand } from '@/config/brand';
import { readCode } from '../helpers/source';
import { renderedTitle, SERP_TITLE_MAX, TITLE_PAGE_PART_MAX } from '@/lib/pseo/category-metadata';
import { PAGE_CONTENT_DATES } from '@/app/api/sitemaps/lastmod';

vi.mock('@/lib/blog', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/blog')>();
    return {
        ...actual,
        getAllPublishedSlugs: vi.fn(async () => [
            { slug: 'np-salary-guide', updated_at: '2026-11-01T00:00:00.000Z' },
            { slug: 'np-license-texas', updated_at: '2026-11-01T00:00:00.000Z' },
        ]),
    };
});

const NP = brand.niche.short;
const ROOT = process.cwd();

/** How many times `needle` occurs in `text`. */
const occurrences = (text: string, needle: string) => text.split(needle).length - 1;

describe('/compare hub title', () => {
    it('renders absolute, within 60 characters, naming the brand once', async () => {
        const { metadata } = await import('@/app/compare/page');
        expect(metadata.title).toEqual({ absolute: `${brand.name} vs Other ${NP} Job Boards: Side by Side` });
        const title = renderedTitle(metadata.title as { absolute: string });
        expect(title.length).toBeLessThanOrEqual(SERP_TITLE_MAX);
        expect(occurrences(title, brand.name)).toBe(1);
    }, 120_000);
});

describe('blog hub name', () => {
    it('the title reads "NP Career Articles" within the page-part budget', async () => {
        const { generateMetadata } = await import('@/app/blog/page');
        const meta = await generateMetadata({ searchParams: Promise.resolve({}) });
        expect(meta.title).toBe(`${NP} Career Articles: Licensure, Pay, Job Search`);
        expect(String(meta.title).length).toBeLessThanOrEqual(TITLE_PAGE_PART_MAX);
        expect(String(meta.description)).toMatch(/^1 NP career article and 1 state licensure guide /);
    }, 120_000);

    it('never names itself after the guides store', () => {
        const hub = readCode('app/blog/page.tsx');
        expect(hub).toContain(`{NP} Career Articles`);
        expect(hub).not.toMatch(/Career Guides/);
        // The store keeps its own name in the footer.
        expect(readCode('components/Footer.tsx')).toMatch(/Career Guides`, href: '\/guides'/);
    });
});

describe('FPA guide date', () => {
    it('prints the same day as its sitemap lastmod', () => {
        const page = fs.readFileSync(path.join(ROOT, 'app/resources/fpa-guide/page.tsx'), 'utf8');
        const printed = page.match(/const LAST_REVIEWED = '(\d{4}-\d{2}-\d{2})'/);
        expect(printed, 'LAST_REVIEWED literal').not.toBeNull();
        expect(PAGE_CONTENT_DATES['/resources/fpa-guide']).toBe(printed![1]);
        // The visible line and Article.dateModified both read the constant.
        expect(page).toContain('Last Updated: {new Date(`${LAST_REVIEWED}T00:00:00Z`)');
        expect(page).toMatch(/dateModified:\s*LAST_REVIEWED/);
    });
});
