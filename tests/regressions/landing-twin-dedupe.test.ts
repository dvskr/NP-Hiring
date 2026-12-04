/**
 * Rank audit 2026-12-04, B15: of two near-twin landings that share 70 percent
 * or more of the smaller one's postings, only the larger indexes. The named
 * pairs only; the verdict is the cron's stored one, which the sitemap and the
 * link lists already read, and the twin pages' robots agree with it.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const findMany = vi.fn();
vi.mock('@/lib/prisma', () => ({ prisma: { pseoStats: { findMany: (...a: unknown[]) => findMany(...a) } } }));
vi.mock('next/cache', () => ({ unstable_cache: <T extends (...a: never[]) => unknown>(fn: T) => fn }));

import { LANDING_TWIN_PAIRS, LANDING_TWIN_SLUGS, landingTwinsToClose, type LandingTwinCandidate } from '@/lib/pseo/landing-twins';
import { twinAwareLandingRobots } from '@/lib/pseo/landing-verdicts';
import { ALL_CATEGORY_SLUGS } from '@/lib/pseo/taxonomy-registry';

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);
const cand = (slug: string, jobIds: string[], passes = true): LandingTwinCandidate => ({ slug, jobIds, postings: jobIds.length, passes });

describe('landingTwinsToClose', () => {
    it('closes the smaller twin when the overlap reaches 0.7 of the smaller set', () => {
        const big = ids('j', 100);
        const small = [...big.slice(0, 56), ...ids('x', 24)]; // 56 of 80 shared
        expect([...landingTwinsToClose([cand('new-grad', big), cand('entry-level', small)])]).toEqual(['entry-level']);
        expect([...landingTwinsToClose([cand('entry-level', big), cand('new-grad', small)])]).toEqual(['new-grad']);
    });

    it('keeps both when the overlap stays below 0.7', () => {
        const big = ids('j', 100);
        const small = [...big.slice(0, 55), ...ids('x', 25)]; // 55 of 80
        expect(landingTwinsToClose([cand('hospital', big), cand('inpatient', small)]).size).toBe(0);
    });

    it('closes the same page on a tie, by slug order', () => {
        const same = ids('j', 10);
        expect([...landingTwinsToClose([cand('va', same), cand('veterans', same)])]).toEqual(['veterans']);
        expect([...landingTwinsToClose([cand('veterans', same), cand('va', same)])]).toEqual(['veterans']);
    });

    it('leaves a pair alone when a half is missing or already closed, and ignores non-twin slugs', () => {
        const same = ids('j', 10);
        expect(landingTwinsToClose([cand('contract', same)]).size).toBe(0);
        expect(landingTwinsToClose([cand('contract', same), cand('1099', same, false)]).size).toBe(0);
        expect(landingTwinsToClose([cand('remote', same), cand('telehealth', same)]).size).toBe(0);
    });

    it('names five pairs of real landings', () => {
        expect(LANDING_TWIN_PAIRS).toHaveLength(5);
        for (const slug of LANDING_TWIN_SLUGS) expect(ALL_CATEGORY_SLUGS).toContain(slug);
    });
});

describe('twinAwareLandingRobots', () => {
    const facts = { distinctPostings: 12, distinctEmployers: 6 };
    beforeEach(() => { findMany.mockReset(); });

    it('noindexes a twin the cron closed, and keeps following', async () => {
        findMany.mockResolvedValue([{ categorySlug: 'entry-level', totalJobs: 12, distinctEmployers: 6 }]);
        expect(await twinAwareLandingRobots('entry-level', facts, 1)).toEqual({ index: false, follow: true });
        expect(await twinAwareLandingRobots('new-grad', facts, 1)).toEqual({ index: true, follow: true });
    });

    it('never reads the database for a landing that is no twin', async () => {
        expect(await twinAwareLandingRobots('remote', facts, 1)).toEqual({ index: true, follow: true });
        expect(findMany).not.toHaveBeenCalled();
    });

    it('stays as the listing floor decides when the verdicts cannot be read', async () => {
        findMany.mockImplementation(async () => { throw new Error('pool'); });
        expect(await twinAwareLandingRobots('inpatient', facts, 1)).toEqual({ index: true, follow: true });
        expect(await twinAwareLandingRobots('inpatient', { distinctPostings: 2, distinctEmployers: 1 }, 1)).toEqual({ index: false, follow: true });
    });
});

describe('wiring', () => {
    it('every twin page reads its robots through twinAwareLandingRobots', () => {
        for (const slug of LANDING_TWIN_SLUGS) {
            const src = fs.readFileSync(path.join(process.cwd(), 'app/jobs', slug, 'page.tsx'), 'utf8');
            expect(src, slug).toContain('twinAwareLandingRobots(SLUG, facts, page)');
        }
    });

    it('the cron holds twin rows until the pass is computed', () => {
        const src = fs.readFileSync(path.join(process.cwd(), 'app/api/cron/aggregate-pseo/route.ts'), 'utf8');
        expect(src).toContain('resolveLandingTwins(twinDrafts)');
    });
});
