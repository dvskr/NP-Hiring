/**
 * P1 #2 — how lib/blog.ts SERVES the license-guide series.
 *
 * The generator is a fallback for 'np-license-<state>' slugs with no DB
 * row, which is what makes the all-or-nothing gate safe. But a fallback
 * that ignores DB state entirely takes editorial control away:
 *
 *   - getPostBySlug() filters on status='published'. An unpublished row
 *     therefore misses, and the pre-fix code fell straight through to the
 *     generator — so "unpublish" was a silent no-op on all 51 license
 *     slugs. On a YMYL series, a page you cannot take down is the whole
 *     problem: the Massachusetts/New York misclassification was live copy
 *     asserting a collaborative-agreement requirement, and the only
 *     containment lever (unpublish) did nothing.
 *   - getAllPublishedSlugs() feeds the sitemap. If it keeps advertising a
 *     slug getPostBySlug() now 404s, the takedown trades one defect for
 *     another.
 *
 * These tests exercise the real functions against a fake supabase client,
 * so they fail if either rule is refactored away.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

type Row = { slug: string; status: string; [k: string]: unknown };

const db: { rows: Row[] } = { rows: [] };

/**
 * Minimal supabase-js query-builder stand-in: chainable filters, awaitable
 * for list queries, .single()/.maybeSingle() for row queries.
 */
function makeQuery() {
    const eqs: Array<[string, unknown]> = [];
    const neqs: Array<[string, unknown]> = [];
    let likeCol: string | null = null;
    let likePrefix = '';
    const ins: Array<[string, unknown[]]> = [];

    const matched = (): Row[] =>
        db.rows.filter(
            (r) =>
                eqs.every(([c, v]) => r[c] === v) &&
                neqs.every(([c, v]) => r[c] !== v) &&
                ins.every(([c, vs]) => vs.includes(r[c])) &&
                (likeCol === null || String(r[likeCol] ?? '').startsWith(likePrefix)),
        );

    const q: Record<string, unknown> = {
        select: () => q,
        order: () => q,
        range: () => q,
        limit: () => q,
        eq: (c: string, v: unknown) => { eqs.push([c, v]); return q; },
        neq: (c: string, v: unknown) => { neqs.push([c, v]); return q; },
        in: (c: string, vs: unknown[]) => { ins.push([c, vs]); return q; },
        like: (c: string, pattern: string) => {
            likeCol = c;
            likePrefix = pattern.replace(/%$/, '');
            return q;
        },
        single: async () => {
            const rows = matched();
            return rows.length === 1
                ? { data: rows[0], error: null }
                : { data: null, error: { message: 'no rows returned' } };
        },
        maybeSingle: async () => ({ data: matched()[0] ?? null, error: null }),
        // Awaiting the builder itself resolves the list form.
        then: (resolve: (v: unknown) => void) => resolve({ data: matched(), error: null }),
    };
    return q;
}

vi.mock('@supabase/supabase-js', () => ({
    createClient: () => ({ from: () => makeQuery() }),
}));

import { getPostBySlug, getAllPublishedSlugs, isSupersededLicenseGuideRow } from '@/lib/blog';
import {
    getAllLicenseGuideSlugs,
    getLicenseGuideFactRows,
    getLicenseGuideReviewedAt,
    LICENSE_GUIDE_REVIEWED_AT,
    LICENSE_GUIDE_STATES,
} from '@/lib/blog-license-guides';
import { getAllMdxPosts } from '@/lib/blog-mdx-posts';
import { LICENSE_GUIDE_SERIES_PUBLISHED } from '@/config/niche/content-map';

const SLUG = 'np-license-new-mexico';

beforeEach(() => {
    db.rows = [];
});

describe('license-guide fallback vs editorial control', () => {
    it('serves the generated guide when the DB has no row', async () => {
        expect(LICENSE_GUIDE_SERIES_PUBLISHED).toBe(true);
        const post = await getPostBySlug(SLUG);
        expect(post).toBeTruthy();
        expect(post!.slug).toBe(SLUG);
        expect(post!.title).toContain('New Mexico');
    });

    it('respects an unpublished DB row instead of resurrecting the generated guide', async () => {
        db.rows = [{ slug: SLUG, status: 'draft', id: 'row-1', title: 'taken down' }];
        const post = await getPostBySlug(SLUG);
        expect(post, 'unpublish must actually unpublish a license guide').toBeNull();
    });

    it('a published DB row still overrides the generator (editorial edits win)', async () => {
        db.rows = [{
            slug: SLUG,
            status: 'published',
            id: 'row-1',
            title: 'Editorially rewritten New Mexico guide',
            content: 'db copy',
        }];
        const post = await getPostBySlug(SLUG);
        expect(post!.title).toBe('Editorially rewritten New Mexico guide');
    });

    /**
     * 2026-09 practice-authority pass: a mirror synced before the series
     * review (the sync stamps reviewed_at with the guide's review date)
     * would keep serving the tier-derived physician claims the pass removed
     * until someone reruns the sync against production. A row dated before
     * the review is superseded; one dated on or after it still wins.
     *
     * The review date is the guide's own (getLicenseGuideReviewedAt): the
     * series date LICENSE_GUIDE_REVIEWED_AT, or the later date its licensing
     * facts were checked. New Mexico's facts were checked after the
     * September series review, which moved its guide's date with them; the
     * answer-first pass moved the series date to 2026-12-03, after every
     * facts check so far, so the guide now carries the series date. Either
     * way a mirror synced before the guide's own date is superseded (the
     * later-facts branch is pinned with injected facts in
     * license-guide-facts.test.ts).
     */
    const NM_REVIEWED_AT = getLicenseGuideReviewedAt('new-mexico');

    it('New Mexico\'s review date is the later of the series review and its facts check', () => {
        expect(Date.parse(NM_REVIEWED_AT)).toBeGreaterThanOrEqual(Date.parse(LICENSE_GUIDE_REVIEWED_AT));
        const latestCheck = getLicenseGuideFactRows('NM').map(({ fact }) => fact.checkedOn).sort().at(-1);
        expect(latestCheck).toBeDefined();
        const latestIso = `${latestCheck}T00:00:00.000Z`;
        expect(NM_REVIEWED_AT).toBe(latestIso > LICENSE_GUIDE_REVIEWED_AT ? latestIso : LICENSE_GUIDE_REVIEWED_AT);
    });

    it('a published row reviewed before the series review is superseded by the generated guide', async () => {
        db.rows = [{
            slug: SLUG,
            status: 'published',
            id: 'row-1',
            title: 'Stale mirror',
            content: 'No collaborative or supervising physician is required in New Mexico.',
            reviewed_at: '2026-07-29T00:00:00+00:00',
        }];
        const post = await getPostBySlug(SLUG);
        expect(post!.id).toBe('license-guide-new-mexico');
        expect(post!.reviewed_at).toBe(NM_REVIEWED_AT);
        expect(post!.content).not.toContain('No collaborative or supervising physician is required');
    });

    it('a published row synced a day before the guide\'s own review date is superseded too', async () => {
        db.rows = [{
            slug: SLUG,
            status: 'published',
            id: 'row-1',
            title: 'Mirror from before the review',
            content: 'db copy',
            reviewed_at: new Date(Date.parse(NM_REVIEWED_AT) - 86_400_000).toISOString(),
        }];
        const post = await getPostBySlug(SLUG);
        expect(post!.id).toBe('license-guide-new-mexico');
        expect(post!.reviewed_at).toBe(NM_REVIEWED_AT);
    });

    it('a published row reviewed on or after the guide\'s review still wins', async () => {
        for (const reviewedAt of [NM_REVIEWED_AT, new Date(Date.parse(NM_REVIEWED_AT) + 86_400_000).toISOString()]) {
            db.rows = [{
                slug: SLUG,
                status: 'published',
                id: 'row-1',
                title: 'Reviewed edit',
                content: 'db copy',
                reviewed_at: reviewedAt,
            }];
            expect((await getPostBySlug(SLUG))!.title, reviewedAt).toBe('Reviewed edit');
        }
    });

    it('supersession applies to license-guide slugs only', () => {
        expect(isSupersededLicenseGuideRow({ slug: SLUG, reviewed_at: '2026-07-29T00:00:00Z' })).toBe(true);
        expect(isSupersededLicenseGuideRow({ slug: SLUG, reviewed_at: null })).toBe(false);
        expect(isSupersededLicenseGuideRow({ slug: SLUG, reviewed_at: 'not a date' })).toBe(false);
        expect(isSupersededLicenseGuideRow({ slug: 'np-salary-guide', reviewed_at: '2020-01-01T00:00:00Z' })).toBe(false);
    });

    // Authored content/blog/*.mdx guides (np-salary-guide among them) now
    // have their own code fallback, pinned by
    // tests/regressions/p10-blog-mdx-fallback.test.ts. A slug with neither a
    // license match nor an .mdx file still gets nothing.
    it('slugs with no license match and no .mdx file get no fallback', async () => {
        expect(await getPostBySlug('no-such-authored-post')).toBeNull();
    });
});

describe('slug listing (sitemap + listings)', () => {
    it('lists all 51 generated slugs (plus the .mdx guides) when the DB is empty', async () => {
        const slugs = (await getAllPublishedSlugs()).map((r) => r.slug);
        const license = slugs.filter((s) => s.startsWith('np-license-'));
        expect(license).toHaveLength(LICENSE_GUIDE_STATES.length);
        expect(new Set(license)).toEqual(new Set(getAllLicenseGuideSlugs()));
        expect(slugs).toHaveLength(LICENSE_GUIDE_STATES.length + getAllMdxPosts().length);
    });

    it('does not list a license guide that was unpublished', async () => {
        db.rows = [{ slug: SLUG, status: 'draft', id: 'row-1', updated_at: 'x' }];
        const slugs = (await getAllPublishedSlugs()).map((r) => r.slug);
        expect(slugs).not.toContain(SLUG);
        expect(slugs).toHaveLength(LICENSE_GUIDE_STATES.length - 1 + getAllMdxPosts().length);
    });

    it('does not double-list a guide that was synced into the DB', async () => {
        db.rows = [{ slug: SLUG, status: 'published', id: 'row-1', updated_at: '2026-07-29' }];
        const slugs = (await getAllPublishedSlugs()).map((r) => r.slug);
        expect(slugs.filter((s) => s === SLUG)).toHaveLength(1);
        expect(slugs).toHaveLength(LICENSE_GUIDE_STATES.length + getAllMdxPosts().length);
    });
});
