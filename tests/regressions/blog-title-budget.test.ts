/**
 * Rank audit 2026-12-04, B1: no blog post's <title> runs past what a results
 * page shows (SERP_TITLE_MAX, 60 characters).
 *
 * app/blog/[slug]/page.tsx generateMetadata passes every title through
 * titleMetadataWithinBudget: a title within the 48-character page part keeps
 * the layout's " | NP Hiring" suffix, a longer one renders absolute, and one
 * past 60 is cut at a clause break. The invariant runs generateMetadata for
 * every code-served slug: each authored content/blog post and each of the
 * 51 license guides (whose ladder titles always fit the page part).
 *
 * The data layer is mocked as in license-guide-noindex-metadata.test.ts:
 * posts come from the code generators, listing and salary reads return their
 * empty shapes.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { brand } from '@/config/brand';
import {
    SERP_TITLE_MAX,
    TITLE_PAGE_PART_MAX,
    fitTitleToSerpBudget,
    renderedTitle,
    titleMetadataWithinBudget,
} from '@/lib/pseo/category-metadata';

vi.mock('@/lib/blog', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/blog')>();
    return {
        ...actual,
        getPostBySlug: vi.fn(async (slug: string) => {
            const license = slug.match(/^np-license-(.+)$/);
            if (license) return (await import('@/lib/blog-license-guides')).getLicenseGuidePost(license[1]);
            return (await import('@/lib/blog-mdx-posts')).getMdxPost(slug);
        }),
        getRelatedPosts: vi.fn(async () => []),
        getAllPublishedSlugs: vi.fn(async () => []),
    };
});

vi.mock('@/lib/pseo/practice-environment', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/pseo/practice-environment')>();
    return { ...actual, isLicenseGuideLive: vi.fn(async () => false) };
});

vi.mock('@/lib/pseo/listing-facts', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/pseo/listing-facts')>();
    return { ...actual, getListingFacts: vi.fn(async () => actual.emptyListingFacts()) };
});

vi.mock('@/lib/salary-analytics', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/salary-analytics')>();
    return { ...actual, getGatedLocationSalary: vi.fn(async () => actual.summarizeGatedSalary([])) };
});

const { generateMetadata } = await import('@/app/blog/[slug]/page');
const { getAllMdxPosts } = await import('@/lib/blog-mdx-posts');
const { getAllLicenseGuideSlugs } = await import('@/lib/blog-license-guides');

/** The <title> a slug renders, from its real generateMetadata. */
async function titleFor(slug: string): Promise<string> {
    const meta = await generateMetadata({ params: Promise.resolve({ slug }) });
    const title = meta.title;
    if (typeof title === 'string') return renderedTitle(title);
    if (title && typeof title === 'object' && 'absolute' in title) return renderedTitle({ absolute: title.absolute });
    throw new Error(`${slug}: unexpected title metadata ${JSON.stringify(title)}`);
}

describe('titleMetadataWithinBudget', () => {
    it('keeps the brand suffix while the title fits the page part', () => {
        const title = 'x'.repeat(TITLE_PAGE_PART_MAX);
        expect(titleMetadataWithinBudget(title)).toBe(title);
        expect(renderedTitle(title)).toBe(`${title} | ${brand.name}`);
        expect(renderedTitle(title).length).toBeLessThanOrEqual(SERP_TITLE_MAX);
    });

    it('renders a 49 to 60 character title absolute, unchanged', () => {
        const title = 'What Is an APRN? Advanced Practice Registered Nurse Roles';
        expect(title.length).toBeGreaterThan(TITLE_PAGE_PART_MAX);
        expect(titleMetadataWithinBudget(title)).toEqual({ absolute: title });
    });

    it('cuts a title past 60 at its last clause break that fits', () => {
        expect(fitTitleToSerpBudget('Can Nurse Practitioners Prescribe Controlled Substances? 2027 Rules'))
            .toBe('Can Nurse Practitioners Prescribe Controlled Substances?');
        expect(fitTitleToSerpBudget('Negotiating a 1099 NP Contract: The Terms to Check Before You Sign'))
            .toBe('Negotiating a 1099 NP Contract');
    });

    it('falls back to a word boundary when no clause break fits', () => {
        const cut = fitTitleToSerpBudget('Nurse Practitioner Continuing Education (CE/CEU) Requirements by State');
        expect(cut.length).toBeLessThanOrEqual(SERP_TITLE_MAX);
        expect('Nurse Practitioner Continuing Education (CE/CEU) Requirements by State'.startsWith(cut)).toBe(true);
        expect(cut).not.toMatch(/[\s,;:(]$/);
    });
});

describe('every code-served blog post renders a <title> within SERP_TITLE_MAX', () => {
    beforeAll(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('authored content/blog posts', async () => {
        const slugs = getAllMdxPosts().map((post) => post.slug);
        // Guards the guard: the loader really found the authored posts.
        expect(slugs.length).toBeGreaterThan(20);
        for (const slug of slugs) {
            const title = await titleFor(slug);
            expect(title.length, `${slug}: ${title}`).toBeLessThanOrEqual(SERP_TITLE_MAX);
            expect(title.trim().length, slug).toBeGreaterThan(15);
        }
    });

    it('license guides keep the brand suffix (their ladder fits the page part)', async () => {
        const slugs = getAllLicenseGuideSlugs();
        expect(slugs).toHaveLength(51);
        for (const slug of slugs) {
            const title = await titleFor(slug);
            expect(title.length, `${slug}: ${title}`).toBeLessThanOrEqual(SERP_TITLE_MAX);
            expect(title.endsWith(` | ${brand.name}`), title).toBe(true);
            expect(title, slug).toContain('APRN');
        }
    });
});
