/**
 * 2026-12-01: two pool bursts after the city page fix.
 *
 *  - 2026-11-29, 09:15 UTC: about a hundred job pages a minute. Each cache
 *    miss read its employer, city, state, work-mode and new-grad lists (five
 *    queries, three of them case-insensitive scans), and the first job page
 *    of each state read every posted-pay row on the board for the state
 *    crumb's salary-guide check.
 *  - 2026-11-30, 19:17 UTC, just after a deploy: the state hubs and the
 *    specialty pages in each state re-rendered within a minute, each
 *    recounting its scope (a count, up to 2,000 rows and the pay pool).
 *
 * The job page's scope lists and the board-wide salary-guide states now come
 * from the shared data cache for the job page's own day, and listing facts
 * are shared for an hour across the pages of a scope. A page's cache window
 * is the shortest one in its tree (tests/regressions/job-page-isr-window.test.ts),
 * so every page reading the hourly facts must itself be hourly or shorter.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

vi.mock('@/lib/prisma', () => ({ prisma: { job: { findMany: vi.fn() } } }));

import { prisma } from '@/lib/prisma';
import { JOB_PAGE_PLACE_CACHE_SECONDS } from '@/app/jobs/[slug]/place-cache';
import { LINK_SCOPE_TAKE, linkScopeValue, readLinkScopeIds } from '@/app/jobs/[slug]/link-scope-cache';
import { LISTING_FACTS_CACHE_SECONDS, emptyListingFacts, reviveListingFacts } from '@/lib/pseo/listing-facts';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function pageWindow(rel: string): number {
    const match = read(rel).match(/^export const revalidate = (\d+);/m);
    expect(match, `${rel} exports a numeric revalidate`).not.toBeNull();
    return Number(match![1]);
}

function appFiles(): string[] {
    return fs.readdirSync(path.join(ROOT, 'app'), { recursive: true, encoding: 'utf8' })
        .filter((file) => /\.(tsx|ts)$/.test(file))
        .map((file) => `app/${file.replace(/\\/g, '/')}`);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = prisma as any;

beforeEach(() => vi.clearAllMocks());

describe('the job page link lists', () => {
    it('read each scope through a cache that lasts the job page\'s whole window', () => {
        expect(JOB_PAGE_PLACE_CACHE_SECONDS).toBeGreaterThanOrEqual(pageWindow('app/jobs/[slug]/page.tsx'));
        expect(read('app/jobs/[slug]/link-scope-cache.ts')).toMatch(
            /sharedCachedRead\(\s*readLinkScopeIds,\s*\['job-page-link-scope-ids', 'v1'\],\s*JOB_PAGE_PLACE_CACHE_SECONDS,\s*\)/,
        );
    });

    it('run no per-scope query of their own in the page, only one read of the picked rows by id', () => {
        const page = read('app/jobs/[slug]/page.tsx');
        const start = page.indexOf('async function getJobLinkLists(');
        const body = page.slice(start, page.indexOf('\n}\n', start));
        expect(body.match(/prisma\.job\.findMany\(/g) ?? []).toHaveLength(1);
        expect(body).not.toContain("mode: 'insensitive'");
        expect(body).toContain('linkScopeIds(scope, linkScopeValue(scope, value))');
    });

    it('keep one id more than the largest list, for the job being rendered', () => {
        expect(LINK_SCOPE_TAKE).toBe(6);
    });

    it('share one cache entry for every spelling of a case-insensitive scope', () => {
        expect(linkScopeValue('city', ' Austin ')).toBe('austin');
        expect(linkScopeValue('state', 'TEXAS')).toBe('texas');
        expect(linkScopeValue('mode', 'Remote')).toBe('remote');
        expect(linkScopeValue('employer', 'LifeStance Health')).toBe('LifeStance Health');
        expect(linkScopeValue('new-grad', 'anything')).toBe('');
    });

    it('read a scope\'s newest published ids, ids only', async () => {
        db.job.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
        expect(await readLinkScopeIds('state', 'texas')).toEqual(['a', 'b']);
        const query = db.job.findMany.mock.calls[0][0];
        expect(query.select).toEqual({ id: true });
        expect(query.take).toBe(LINK_SCOPE_TAKE);
        expect(query.orderBy).toEqual({ createdAt: 'desc' });
        expect(query.where.shadowedByJobId).toBeNull();
        expect(query.where.isPublished).toBe(true);
        expect(query.where.state).toEqual({ equals: 'texas', mode: 'insensitive' });
    });
});

describe('the job page state crumb', () => {
    it('reads the salary-guide states once a day for the whole board, not inside each state\'s verdict', () => {
        const crumbs = read('app/jobs/[slug]/job-breadcrumbs.ts');
        expect(crumbs).toMatch(
            /sharedCachedRead\(\s*readPublishableSalaryStates,\s*\['job-page-publishable-salary-states', 'v1'\],\s*JOB_PAGE_PLACE_CACHE_SECONDS,\s*\)/,
        );
        const start = crumbs.indexOf('export async function resolveStateCrumb(');
        const body = crumbs.slice(start, crumbs.indexOf('\n}\n', start));
        expect(body).toContain('publishableSalaryStatesDaily()');
        expect(body).not.toContain('getPublishableSalaryGuideStates()');
    });
});

describe('the shared listing facts', () => {
    it('are cached no shorter than any page that reads them through getListingFacts', () => {
        const readers = appFiles().filter((file) => /\bgetListingFacts\(/.test(read(file)));
        expect(readers.length).toBeGreaterThan(10);
        for (const file of readers) {
            if (!/^export const revalidate = \d+;/m.test(read(file))) continue;
            expect(LISTING_FACTS_CACHE_SECONDS, file).toBeGreaterThanOrEqual(pageWindow(file));
        }
    });

    it('are skipped by the daily readers, whose window an hourly entry would shorten', () => {
        for (const file of [
            'app/jobs/[slug]/job-breadcrumbs.ts',
            'app/salary-guide/[state]/page.tsx',
            'app/salary-guide/specialty/[specialty]/page.tsx',
        ]) {
            const text = read(file);
            expect(text, file).not.toMatch(/\bgetListingFacts\(/);
            expect(text, file).toMatch(/\bgetListingFactsDirect\(/);
        }
    });

    it('go through the data cache under their own name and version', () => {
        expect(read('lib/pseo/listing-facts.ts')).toMatch(
            /sharedCachedRead\(\s*readSharedListingFacts,\s*\['listing-facts', 'v1'\],\s*LISTING_FACTS_CACHE_SECONDS,\s*\)/,
        );
    });

    it('come back from the cache with their dates as dates', () => {
        const computedAt = new Date('2026-11-30T19:17:00Z');
        const newest = new Date('2026-11-29T08:00:00Z');
        const facts = emptyListingFacts(computedAt);
        const stored = JSON.parse(JSON.stringify({ ...facts, recency: { ...facts.recency, newestPostedAt: newest } }));
        const revived = reviveListingFacts(stored);
        expect(revived.computedAt).toBeInstanceOf(Date);
        expect(revived.computedAt.getTime()).toBe(computedAt.getTime());
        expect(revived.recency.newestPostedAt).toBeInstanceOf(Date);
        expect(revived.recency.newestPostedAt!.getTime()).toBe(newest.getTime());
        expect(reviveListingFacts(JSON.parse(JSON.stringify(facts))).recency.newestPostedAt).toBeNull();
    });
});
