/**
 * Site audit crawl of 2026-11-29: most broken internal links on the board
 * were job pages linking other job pages that already answered 410, and job
 * pages linking city pages that answered 404.
 *
 *   - jobLinkTargetWhere (app/jobs/[slug]/link-scope-cache.ts) is what a job
 *     page may link from its "Similar jobs" feed and its named link sections:
 *     live by the rule middleware.ts answers a job URL with (published,
 *     inside its run, not a repeated dead link, passing the profession
 *     quarantine), never a free copy of a live paid post, and still inside its
 *     run when the page's cached copy runs out.
 *   - readCityJobCount (app/jobs/[slug]/place-cache.ts) counts what the city
 *     page gates its render on, so the job page links the city page only when
 *     that page renders.
 *
 * Both run against fixture rows through the in-memory where evaluator, so the
 * assertions are about which rows pass, not about how the clauses are spelled.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prisma } from '@/lib/prisma';
import { matchesWhere, type Row } from '../helpers/fake-prisma-where';
import { readCode } from '../helpers/source';
import { LINK_SCOPE_TAKE, jobLinkTargetWhere, linkScopeWhere, readLinkScopeIds } from '@/app/jobs/[slug]/link-scope-cache';
import { JOB_PAGE_PLACE_CACHE_SECONDS, readCityJobCount } from '@/app/jobs/[slug]/place-cache';
import { canonicalBucketWhere } from '@/lib/canonical-counts';
import { DEAD_LINK_MISS_THRESHOLD } from '@/lib/dead-link-threshold';
import { passesListingQuarantine } from '@/lib/pseo/listing-gates-edge';

const NOW = new Date('2026-12-04T12:00:00Z');
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WINDOW_MS = JOB_PAGE_PLACE_CACHE_SECONDS * 1000;

function job(id: string, overrides: Row = {}): Row {
    return {
        id,
        title: 'Family Nurse Practitioner',
        employer: 'Acme Clinics',
        professionClass: 'np_eligible',
        isPublished: true,
        shadowedByJobId: null,
        healthConsecutiveMissing: 0,
        expiresAt: new Date(NOW.getTime() + 30 * DAY),
        city: 'Austin',
        state: 'Texas',
        stateCode: 'TX',
        mode: 'In-Person',
        newGradFriendly: false,
        createdAt: NOW,
        ...overrides,
    };
}

const ROWS: Row[] = [
    job('live'),
    job('no-expiry', { expiresAt: null }),
    job('expires-after-window', { expiresAt: new Date(NOW.getTime() + WINDOW_MS + HOUR) }),
    // The page would be served from cache past this job's last day.
    job('expires-inside-window', { expiresAt: new Date(NOW.getTime() + 6 * HOUR) }),
    // Past its date, not yet unpublished by cleanup: middleware already answers 410.
    job('date-expired', { expiresAt: new Date(NOW.getTime() - HOUR) }),
    job('unpublished', { isPublished: false }),
    job('dead-link', { healthConsecutiveMissing: DEAD_LINK_MISS_THRESHOLD }),
    job('paid-copy', { shadowedByJobId: 'live' }),
    job('quarantined', { title: 'Certified Registered Nurse Anesthetist', professionClass: 'aprn_crna' }),
];

const tables = { jobs: ROWS };
const passing = (where: unknown, rows: Row[] = ROWS) =>
    rows.filter((row) => matchesWhere('job', row, where, tables)).map((row) => row.id);

/** middleware.ts's job 410 gate, as it rules on a row at time `at`. */
function middlewareServesLive(row: Row, at: Date): boolean {
    const expiresAt = row.expiresAt as Date | null;
    if (!row.isPublished) return false;
    if (expiresAt && expiresAt.getTime() < at.getTime()) return false;
    if ((row.healthConsecutiveMissing as number) >= DEAD_LINK_MISS_THRESHOLD) return false;
    return passesListingQuarantine({
        title: row.title as string,
        employer: row.employer as string,
        profession_class: row.professionClass as string,
    }) === true;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = prisma as any;

beforeEach(() => vi.clearAllMocks());

describe('the jobs a job page links', () => {
    it('the fixture job passes the board quarantine (guards the rest of this file)', () => {
        expect(middlewareServesLive(job('probe'), NOW)).toBe(true);
    });

    it('are live and stay live for as long as the linking page is served from cache', () => {
        expect(passing(jobLinkTargetWhere({}, NOW))).toEqual(['live', 'no-expiry', 'expires-after-window']);
    });

    it('never include a job the 410 gate answers gone at any moment of the page window', () => {
        const accepted = ROWS.filter((row) => matchesWhere('job', row, jobLinkTargetWhere({}, NOW), tables));
        expect(accepted.length).toBeGreaterThan(0);
        for (const row of accepted) {
            for (const at of [NOW, new Date(NOW.getTime() + WINDOW_MS / 2), new Date(NOW.getTime() + WINDOW_MS)]) {
                expect(middlewareServesLive(row, at), `${row.id} at ${at.toISOString()}`).toBe(true);
            }
        }
    });

    it('keep the caller\'s own clause, whatever it is', () => {
        const otherState = job('other-state', { state: 'Ohio' });
        const rows = [...ROWS, otherState];
        expect(passing(jobLinkTargetWhere(linkScopeWhere('state', 'texas'), NOW), rows))
            .toEqual(['live', 'no-expiry', 'expires-after-window']);
        expect(passing(jobLinkTargetWhere({ id: { in: ['live', 'date-expired', 'paid-copy'] } }, NOW)))
            .toEqual(['live']);
        // A caller's own AND survives next to the window clause.
        expect(passing(jobLinkTargetWhere({ AND: [{ expiresAt: null }] }, NOW))).toEqual(['no-expiry']);
    });

    it('the scope ids come from the same rule, newest first, ids only', async () => {
        db.job.findMany.mockImplementation(async (args: { where: unknown; take?: number }) =>
            ROWS.filter((row) => matchesWhere('job', row, args.where, tables))
                .slice(0, args.take)
                .map((row) => ({ id: row.id })));
        vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
        try {
            expect(await readLinkScopeIds('state', 'TEXAS')).toEqual(['live', 'no-expiry', 'expires-after-window']);
        } finally {
            vi.useRealTimers();
        }
        const query = db.job.findMany.mock.calls[0][0];
        expect(query.select).toEqual({ id: true });
        expect(query.take).toBe(LINK_SCOPE_TAKE);
        expect(query.orderBy).toEqual({ createdAt: 'desc' });
    });

    it('the job page reads its picked rows through the same rule', () => {
        const page = readCode('app/jobs/[slug]/page.tsx');
        const start = page.indexOf('async function getJobLinkLists(');
        const body = page.slice(start, page.indexOf('\n}\n', start));
        expect(body).toMatch(/prisma\.job\.findMany\(\{\s*where:\s*jobLinkTargetWhere\(\{\s*id:\s*\{\s*in:\s*wanted\s*\}\s*\}\)\s*\}\)/);
    });
});

describe('the job page\'s city link count', () => {
    const cityBucket = {
        city: { equals: 'Austin', mode: 'insensitive' as const },
        OR: [{ state: 'Texas' }, { stateCode: 'TX' }],
    };

    it('counts exactly what the city page gates its render on', async () => {
        const rows = [
            ...ROWS,
            job('lower-case-city', { city: 'austin' }),
            job('code-only-state', { state: 'TX' }),
            job('other-state', { state: 'Ohio', stateCode: 'OH' }),
            job('other-city', { city: 'Dallas' }),
        ];
        const cityPageTotal = passing(canonicalBucketWhere(cityBucket, NOW), rows).length;
        db.job.count.mockImplementation(async (args: { where: unknown }) =>
            rows.filter((row) => matchesWhere('job', row, args.where, { jobs: rows })).length);
        vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
        try {
            expect(await readCityJobCount('Austin', 'Texas', 'TX')).toBe(cityPageTotal);
        } finally {
            vi.useRealTimers();
        }
        // The date-expired row that cleanup had not yet unpublished is not
        // counted: the city page's own floor never counted it either.
        const counted = passing(db.job.count.mock.calls[0][0].where, rows);
        expect(counted).not.toContain('date-expired');
        expect(counted).not.toContain('paid-copy');
        expect(counted).toEqual(expect.arrayContaining(['live', 'lower-case-city', 'code-only-state']));
    });
});
