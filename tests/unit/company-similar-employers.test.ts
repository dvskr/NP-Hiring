/**
 * app/companies/[slug]/similar-employers.ts: the Similar Employers module of
 * a company profile, read once for every profile with the same dominant
 * category and state.
 *
 * Each profile render used to run one query for it, a relation filter plus a
 * relation count, which carried the board's whole exclusion list twice and
 * counted the live jobs of every company. The shared read may not change a
 * card, so it is set here beside that query, with and without a data cache,
 * for profiles of one fixture. The where clauses run for real against it
 * (tests/helpers/fake-prisma-where.ts); the data cache is a stand-in that
 * stores JSON, as Next.js does. All fixtures are fictional.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Row } from '../helpers/fake-prisma-where';

// The exclusion list is evaluated row by row, in JavaScript, many times over.
vi.setConfig({ testTimeout: 60_000 });

const board = vi.hoisted(() => ({ jobs: [] as Record<string, unknown>[], companies: [] as Record<string, unknown>[] }));
const dataCache = vi.hoisted(() => ({ on: false, entries: new Map<string, string>() }));

vi.mock('next/cache', () => ({
    unstable_cache: <A extends unknown[], R>(read: (...args: A) => Promise<R>, keyParts: string[]) =>
        async (...args: A): Promise<R> => {
            if (!dataCache.on) throw new Error('Invariant: incrementalCache missing in unstable_cache async function read(){}');
            const key = JSON.stringify([keyParts, args]);
            if (!dataCache.entries.has(key)) dataCache.entries.set(key, JSON.stringify(await read(...args)));
            return JSON.parse(dataCache.entries.get(key) as string) as R;
        },
}));

vi.mock('@/lib/prisma', async () => {
    const { matchesWhere } = await import('../helpers/fake-prisma-where');
    type Args = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    /** The fixture's jobs that satisfy a where, counted per company. */
    const countByCompany = (where: unknown): Map<unknown, number> => {
        const counts = new Map<unknown, number>();
        for (const job of board.jobs) {
            if (matchesWhere('job', job, where, { jobs: board.jobs })) counts.set(job.companyId, (counts.get(job.companyId) ?? 0) + 1);
        }
        return counts;
    };
    return {
        prisma: {
            company: {
                findMany: vi.fn(async ({ where, select, take }: Args) => {
                    const matched = countByCompany(where.jobs.some);
                    const counted = select._count ? countByCompany(select._count.select.jobs.where) : new Map<unknown, number>();
                    return board.companies
                        .filter((company) => company.id !== where.id?.not && matched.has(company.id))
                        // The only order the query asks for.
                        .sort((a, b) => Number(b.jobCount) - Number(a.jobCount))
                        .slice(0, take)
                        .map((company) => Object.fromEntries(Object.keys(select).map((field) => [
                            field,
                            field === '_count' ? { jobs: counted.get(company.id) ?? 0 } : company[field],
                        ])));
                }),
            },
            job: {
                groupBy: vi.fn(async ({ where }: Args) =>
                    [...countByCompany(where)].map(([companyId, total]) => ({ companyId, _count: { _all: total } }))),
            },
        },
    };
});

import { prisma } from '@/lib/prisma';
import { activeIndexableJobWhere } from '@/lib/active-job-filter';
import { categoryPredicateWhere, type CategoryTag } from '@/lib/pseo/category-tagger';
import { STATE_CODES } from '@/lib/pseo/setting-state-config';
import {
    MAX_SIMILAR_EMPLOYERS,
    SIMILAR_EMPLOYER_CANDIDATE_POOL,
    readSimilarEmployerCandidates,
    selectSimilarEmployers,
    similarEmployerCandidates,
} from '@/app/companies/[slug]/similar-employers';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = prisma as any;

// ─── The board ───────────────────────────────────────────────────────────────

let seq = 0;

function posting(companyId: string, over: Row = {}): Row {
    seq += 1;
    return {
        id: `job-${seq}`,
        companyId,
        title: 'Nurse Practitioner',
        employer: `Fixture ${companyId}`,
        description: 'Outpatient care.',
        professionClass: 'np_eligible',
        categoryTags: ['primary-care'],
        state: 'Texas',
        stateCode: 'TX',
        isPublished: true,
        shadowedByJobId: null,
        healthConsecutiveMissing: 0,
        expiresAt: null,
        ...over,
    };
}

function company(id: string, jobCount: number, postings: Row[]): { company: Row; jobs: Row[] } {
    return {
        company: { id, name: `Fixture ${id}`, normalizedName: `fixture-${id}`, logoUrl: id.endsWith('3') ? `https://images.example/${id}.png` : null, jobCount },
        jobs: postings,
    };
}

const PAST = new Date('2026-01-01T00:00:00Z');

function seed(): void {
    const parts = [
        // Forty Texas employers: more than the candidate window holds, with a
        // live count that does not follow the lifetime one it is ordered by.
        ...Array.from({ length: 40 }, (_, i) => {
            const id = `tx${String(i).padStart(2, '0')}`;
            return company(id, 1_000 - i, Array.from({ length: 1 + ((i * 7) % 5) }, () => posting(id)));
        }),
        // Ohio employers, one of them matched by its state code alone.
        ...['oh1', 'oh2', 'oh3'].map((id, i) => company(id, 50 - i, [
            posting(id, { state: i === 1 ? null : 'Ohio', stateCode: 'OH', categoryTags: ['oncology'] }),
        ])),
        // Same specialty, other states.
        company('mn1', 30, [posting('mn1', { state: 'Minnesota', stateCode: 'MN', categoryTags: ['oncology'] })]),
        company('wy1', 20, [posting('wy1', { state: 'Wyoming', stateCode: 'WY', categoryTags: [], title: 'Oncology Nurse Practitioner' })]),
        // Nothing live in common: expired, unpublished, or another role.
        company('gone1', 2_000, [posting('gone1', { expiresAt: PAST })]),
        company('gone2', 1_900, [posting('gone2', { isPublished: false })]),
        company('gone3', 1_800, [posting('gone3', { title: 'Podiatrist', professionClass: null })]),
        // A live Texas posting beside an expired one: the card counts one.
        company('half', 1_700, [posting('half'), posting('half', { expiresAt: PAST })]),
    ];
    board.companies = parts.map((part) => part.company);
    board.jobs = parts.flatMap((part) => part.jobs);
}

/** The profiles whose cards are compared: category and state as the page derives them. */
const PROFILES: ReadonlyArray<readonly [string, CategoryTag | null, string | null]> = [
    ['tx00', 'primary-care', 'Texas'],
    ['tx17', 'primary-care', 'Texas'],
    ['tx39', 'primary-care', 'Texas'],
    ['half', 'primary-care', 'Texas'],
    ['oh1', 'oncology', 'Ohio'],
    ['oh2', 'oncology', 'Ohio'],
    ['mn1', 'oncology', 'Minnesota'],
    ['wy1', 'oncology', null],
    ['oh3', null, 'Ohio'],
];

interface Card { name: unknown; normalizedName: unknown; logoUrl: unknown; activeJobs: unknown }

/** The one query the profile page ran for its cards, and the ranking it did in memory. */
async function cardsOfTheOneQuery(ownId: string, category: CategoryTag | null, stateName: string | null): Promise<Card[]> {
    const now = new Date();
    const rows = await db.company.findMany({
        where: {
            id: { not: ownId },
            jobs: {
                some: {
                    AND: [activeIndexableJobWhere(now), {
                        OR: [
                            ...(category ? [categoryPredicateWhere(category)] : []),
                            ...(stateName ? [{ state: stateName }, { stateCode: STATE_CODES[stateName] }] : []),
                        ],
                    }],
                },
            },
        },
        select: {
            name: true,
            normalizedName: true,
            logoUrl: true,
            _count: { select: { jobs: { where: activeIndexableJobWhere(now) } } },
        },
        orderBy: { jobCount: 'desc' },
        take: 30,
    });
    return rows
        .sort((a: Row, b: Row) => (b._count as { jobs: number }).jobs - (a._count as { jobs: number }).jobs
            || String(a.name).localeCompare(String(b.name)))
        .slice(0, 6)
        .map((row: Row) => ({
            name: row.name, normalizedName: row.normalizedName, logoUrl: row.logoUrl, activeJobs: (row._count as { jobs: number }).jobs,
        }));
}

async function cards(ownId: string, category: CategoryTag | null, stateName: string | null): Promise<Card[]> {
    return selectSimilarEmployers(await similarEmployerCandidates(category, stateName), ownId)
        .map(({ name, normalizedName, logoUrl, activeJobs }) => ({ name, normalizedName, logoUrl, activeJobs }));
}

beforeEach(() => {
    dataCache.on = false;
    dataCache.entries.clear();
    seed();
    db.company.findMany.mockClear();
    db.job.groupBy.mockClear();
});

// ─── The cards ───────────────────────────────────────────────────────────────

describe('the similar employers of a profile', () => {
    it.each(PROFILES)('%s: the cards of the one query it replaced, cached or not', async (ownId, category, stateName) => {
        const expected = await cardsOfTheOneQuery(ownId, category, stateName);

        expect(await cards(ownId, category, stateName), 'without a data cache').toEqual(expected);
        dataCache.on = true;
        expect(await cards(ownId, category, stateName), 'read into the cache').toEqual(expected);
        expect(await cards(ownId, category, stateName), 'from the cache').toEqual(expected);
    });

    it('covers a full module, a short one and the window edge, so the comparison above is not empty against empty', async () => {
        const counts = await Promise.all(PROFILES.map(async (profile) => (await cardsOfTheOneQuery(...profile)).length));
        expect(counts).toEqual([6, 6, 6, 6, 4, 4, 4, 4, 2]);
        // tx39 is behind the window, tx00 inside it: both are left out of their own cards.
        for (const ownId of ['tx00', 'tx39']) {
            expect((await cards(ownId, 'primary-care', 'Texas')).map((card) => card.normalizedName)).not.toContain(`fixture-${ownId}`);
        }
    });

    it('counts live postings only, and never lists a company without one', async () => {
        const candidates = await readSimilarEmployerCandidates('primary-care', 'Texas');
        expect(candidates.find((row) => row.id === 'half')?.activeJobs).toBe(1);
        expect(candidates.map((row) => row.id).filter((id) => id.startsWith('gone'))).toEqual([]);
        expect(candidates.every((row) => row.activeJobs > 0)).toBe(true);
    });

    it('is empty, and asks nothing, when a profile has neither signal', async () => {
        expect(await cards('tx00', null, null)).toEqual([]);
        expect(db.company.findMany).not.toHaveBeenCalled();
    });
});

// ─── The read ────────────────────────────────────────────────────────────────

describe('the shared candidates', () => {
    it('are read once for every profile with the same category and state', async () => {
        dataCache.on = true;
        for (const [ownId, category, stateName] of PROFILES) await cards(ownId, category, stateName);
        // Texas primary care, Ohio oncology, Minnesota oncology, oncology anywhere, anything in Ohio.
        expect(db.company.findMany).toHaveBeenCalledTimes(5);
    });

    it('count the live postings of the candidates alone, not of every company', async () => {
        await readSimilarEmployerCandidates('primary-care', 'Texas');
        const [companies] = db.company.findMany.mock.calls[0];
        expect(companies.take).toBe(SIMILAR_EMPLOYER_CANDIDATE_POOL + 1);
        expect(companies.select).not.toHaveProperty('_count');
        const [counted] = db.job.groupBy.mock.calls[0];
        expect(counted.where.companyId.in).toHaveLength(SIMILAR_EMPLOYER_CANDIDATE_POOL + 1);
        // The expiry pair of the live predicate is still its own top-level OR.
        expect(counted.where.OR).toEqual([{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }]);
    });

    it('come back from the cache as they went in', async () => {
        const rows = await readSimilarEmployerCandidates('oncology', 'Ohio');
        expect(rows.length).toBeGreaterThan(0);
        expect(JSON.parse(JSON.stringify(rows))).toEqual(rows);
    });

    it('pass a failed read on and do not keep it', async () => {
        dataCache.on = true;
        db.company.findMany.mockRejectedValueOnce(new Error('timeout exceeded when trying to connect'));
        await expect(cards('oh1', 'oncology', 'Ohio')).rejects.toThrow('timeout exceeded');
        expect(await cards('oh1', 'oncology', 'Ohio')).toHaveLength(4);
    });

    it('hold more companies than the module shows', () => {
        expect(SIMILAR_EMPLOYER_CANDIDATE_POOL).toBeGreaterThan(MAX_SIMILAR_EMPLOYERS);
    });
});
