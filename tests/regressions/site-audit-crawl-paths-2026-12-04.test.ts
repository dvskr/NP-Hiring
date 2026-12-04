/**
 * Site audit crawl of 2026-11-29, the crawl-path findings that were still
 * true on the code that shipped after it:
 *
 *   1. Page 2 of a state hub, a category x state page or a category x city
 *      page linked "Previous" as ?page=1, which 301s to the bare URL.
 *   2. /about linked /employers, a permanent redirect to /for-employers.
 *   3. A category landing's "Explore by location" grid linked category x city
 *      and category x state pages from stats rows the target page itself no
 *      longer trusts (outside PSEO_STATS_MAX_AGE_HOURS).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { prisma } from '@/lib/prisma';
import { readCode, sourceFilesUnder } from '../helpers/source';
import { matchesWhere, type Row } from '../helpers/fake-prisma-where';
import { listingPagePath } from '@/lib/pseo/listing-pagination';
import { MIN_JOBS_FOR_CATEGORY_CITY, PSEO_STATS_MAX_AGE_MS } from '@/lib/pseo/render-gate';
import CategoryLocationsExplore from '@/components/seo/CategoryLocationsExplore';

vi.mock('@/lib/prisma', () => ({
    prisma: { pseoStats: { findMany: vi.fn() } },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = prisma as any;

beforeEach(() => vi.clearAllMocks());

const TREE = sourceFilesUnder(['app', 'components', 'lib']);

describe('1. pagination never links ?page=1', () => {
    it('page 1 is the bare listing URL', () => {
        expect(listingPagePath('/jobs/state/texas', 1)).toBe('/jobs/state/texas');
        expect(listingPagePath('/jobs/state/texas', 2)).toBe('/jobs/state/texas?page=2');
    });

    it('no page builds its own ?page= link: every one goes through listingPagePath', () => {
        expect(TREE.length).toBeGreaterThan(500);
        const offenders = TREE.filter((file) => /href=\{`[^`]*[?&]page=\$\{/.test(readCode(file)));
        expect(offenders).toEqual([]);
    });
});

describe('2. internal links never point at a permanent redirect', () => {
    const config = fs.readFileSync(path.join(process.cwd(), 'next.config.ts'), 'utf8');
    const redirects = config.slice(config.indexOf('async redirects()'));
    const staticSources = [...redirects.matchAll(/source:\s*'(\/[a-z0-9/-]+)'/g)].map((m) => m[1]);

    it('reads the static redirect sources from next.config.ts', () => {
        expect(staticSources).toEqual(expect.arrayContaining(['/employers', '/register', '/alerts', '/states']));
    });

    it('no page or component links one', () => {
        const offenders: string[] = [];
        for (const file of TREE.filter((f) => f.startsWith('app/') || f.startsWith('components/'))) {
            const src = readCode(file);
            for (const source of staticSources) {
                const escaped = source.replace(/[/-]/g, (c) => `\\${c}`);
                const link = new RegExp(`href(?:=\\{?|:\\s*)(['"\`])${escaped}(?:[?#][^'"\`]*)?\\1`);
                if (link.test(src)) offenders.push(`${file} -> ${source}`);
            }
        }
        expect(offenders).toEqual([]);
    });
});

describe('3. the category landing\'s location grid', () => {
    const NOW = Date.parse('2026-12-04T12:00:00Z');
    const fresh = new Date(NOW - 2 * 3_600_000);
    const stale = new Date(NOW - PSEO_STATS_MAX_AGE_MS - 3_600_000);
    const ROWS: Row[] = [
        { type: 'category-city', categorySlug: 'family-practice', locationSlug: 'austin-tx', totalJobs: 7, updatedAt: fresh },
        { type: 'category-city', categorySlug: 'family-practice', locationSlug: 'dallas-tx', totalJobs: MIN_JOBS_FOR_CATEGORY_CITY, updatedAt: stale },
        { type: 'setting-state', categorySlug: 'family-practice', locationSlug: 'texas', totalJobs: 12, updatedAt: fresh },
        { type: 'setting-state', categorySlug: 'family-practice', locationSlug: 'ohio', totalJobs: 4, updatedAt: stale },
    ];

    function hrefsOf(node: unknown, out: string[] = []): string[] {
        if (Array.isArray(node)) {
            for (const child of node) hrefsOf(child, out);
        } else if (React.isValidElement(node)) {
            const props = node.props as { href?: unknown; children?: unknown };
            if (typeof props.href === 'string') out.push(props.href);
            hrefsOf(props.children, out);
        }
        return out;
    }

    it('links only rows inside the freshness window the target pages trust', async () => {
        db.pseoStats.findMany.mockImplementation(async (args: { where: unknown; take?: number }) =>
            ROWS.filter((row) => matchesWhere('job', row, args.where, { jobs: [] })).slice(0, args.take));
        vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
        let tree: unknown;
        try {
            tree = await CategoryLocationsExplore({ categorySlug: 'family-practice', categoryLabel: 'Family Practice' });
        } finally {
            vi.useRealTimers();
        }
        const hrefs = hrefsOf(tree);
        expect(hrefs).toContain('/jobs/family-practice/city/austin-tx');
        expect(hrefs).toContain('/jobs/family-practice/texas');
        expect(hrefs).not.toContain('/jobs/family-practice/city/dallas-tx');
        expect(hrefs).not.toContain('/jobs/family-practice/ohio');
        expect(db.pseoStats.findMany).toHaveBeenCalledTimes(2);
        for (const call of db.pseoStats.findMany.mock.calls) {
            expect(call[0].where.updatedAt.gte.getTime()).toBe(NOW - PSEO_STATS_MAX_AGE_MS);
        }
    });
});
