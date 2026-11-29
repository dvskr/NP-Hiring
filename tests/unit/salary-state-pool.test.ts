/**
 * lib/salary-state-pool.ts: one state's posted pay, read once for every page
 * that prints a figure from it (Sentry NP-HIRING-6).
 *
 * Every city page used to run the salary engine's pool query for its own
 * city. The shared rows may not change a single published figure, so each
 * test here sets the shared read, with and without a data cache, beside the
 * query it replaced, over one set of postings. The where clauses run for real
 * against the fixture (tests/helpers/fake-prisma-where.ts); the data cache is
 * a stand-in that stores JSON, as Next.js does. All fixtures are fictional.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Row } from '../helpers/fake-prisma-where';

// The exclusion list is evaluated row by row, in JavaScript, many times over.
vi.setConfig({ testTimeout: 60_000 });

const tables = vi.hoisted(() => ({ jobs: [] as Record<string, unknown>[] }));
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
    const { fakeModel } = await import('../helpers/fake-prisma-where');
    return { prisma: { job: { findMany: vi.fn(fakeModel('job', tables).findMany) } } };
});

import { prisma } from '@/lib/prisma';
import { canonicalBucketWhere } from '@/lib/canonical-counts';
import { DEAD_LINK_MISS_THRESHOLD } from '@/lib/dead-link-threshold';
import { getGatedBenchmark, getPublishableSalaryGuideStates } from '@/lib/salary-analytics';
import {
    getCityPayBenchmark,
    getStatePayBenchmark,
    publishableSalaryStateNames,
    readStateSalaryRows,
} from '@/lib/salary-state-pool';
import type { Prisma } from '@prisma/client';
import type { BenchmarkRow } from '@/components/tools/benchmark-model';

const findMany = vi.mocked(prisma.job.findMany);

// ─── The postings ────────────────────────────────────────────────────────────

let seq = 0;

/** One live, employer-stated, full-year NP posting in Austin, Texas. */
function posting(over: Row = {}): Row {
    seq += 1;
    return {
        id: `job-${seq}`,
        title: 'Family Nurse Practitioner',
        professionClass: 'np_eligible',
        employer: `Fixture Clinic ${seq}`,
        city: 'Austin',
        state: 'Texas',
        stateCode: 'TX',
        isPublished: true,
        shadowedByJobId: null,
        healthConsecutiveMissing: 0,
        expiresAt: null,
        salaryIsEstimated: false,
        salaryConfidence: 0.95,
        salaryPeriod: 'yearly',
        normalizedMinSalary: 110_000,
        normalizedMaxSalary: 130_000,
        ...over,
    };
}

/** One posting per employer, each employer's range 4,000 above the one before. */
function employers(n: number, over: Row = {}): Row[] {
    return Array.from({ length: n }, (_, i) =>
        posting({ normalizedMinSalary: 100_000 + i * 4_000, normalizedMaxSalary: 120_000 + i * 4_000, ...over }));
}

const PAST = new Date('2026-01-01T00:00:00Z');

/** Pay that would move every median it reached, on rows no figure may count. */
const HIGH_PAY: Row = { normalizedMinSalary: 300_000, normalizedMaxSalary: 340_000 };
const UNCOUNTED: Row[] = [
    posting({ ...HIGH_PAY, isPublished: false }),
    posting({ ...HIGH_PAY, expiresAt: PAST }),
    posting({ ...HIGH_PAY, healthConsecutiveMissing: DEAD_LINK_MISS_THRESHOLD }),
    posting({ ...HIGH_PAY, shadowedByJobId: 'job-1' }),
    posting({ ...HIGH_PAY, salaryIsEstimated: true }),
    posting({ ...HIGH_PAY, salaryConfidence: 0.7 }),
    posting({ ...HIGH_PAY, salaryPeriod: 'hourly' }),
    posting({ ...HIGH_PAY, normalizedMaxSalary: null }),
    posting({ ...HIGH_PAY, title: 'CRNA', professionClass: 'aprn_crna' }),
    posting({ ...HIGH_PAY, title: 'Certified Registered Nurse Anesthetist', professionClass: null }),
    posting({ ...HIGH_PAY, title: 'Podiatrist', professionClass: null }),
];

function board(): Row[] {
    return [
        // Austin, Texas: a full-tier city, stored in several spellings and
        // with the state in either column.
        ...employers(8),
        posting({ city: 'AUSTIN', normalizedMinSalary: 134_000, normalizedMaxSalary: 150_000 }),
        posting({ city: 'austin', state: null, professionClass: null, normalizedMinSalary: 138_000, normalizedMaxSalary: 152_000 }),
        posting({ stateCode: null, normalizedMinSalary: 96_000, normalizedMaxSalary: 112_000 }),
        // One employer, three postings, two of them the same range.
        ...[104_000, 104_000, 128_000].map((min) =>
            posting({ employer: 'Fixture Wide Network', normalizedMinSalary: min, normalizedMaxSalary: min + 14_000 })),
        // Two spellings of one employer, and two postings that name none.
        posting({ employer: 'LifeStance', normalizedMinSalary: 121_000, normalizedMaxSalary: 141_000 }),
        posting({ employer: 'LifeStance Health', normalizedMinSalary: 125_000, normalizedMaxSalary: 145_000 }),
        posting({ employer: 'Confidential', normalizedMinSalary: 119_000, normalizedMaxSalary: 139_000 }),
        posting({ employer: 'Confidential', normalizedMinSalary: 119_000, normalizedMaxSalary: 139_000 }),
        // Not the same stored city: a trailing space, and a longer name.
        posting({ ...HIGH_PAY, city: 'Austin ' }),
        posting({ ...HIGH_PAY, city: 'West Austin' }),
        posting({ ...HIGH_PAY, city: null }),
        // Dallas is at the median tier, Waco below it, El Paso has no pay.
        ...employers(6, { city: 'Dallas' }),
        ...employers(3, { city: 'Waco' }),
        posting({ city: 'El Paso', normalizedMinSalary: null, normalizedMaxSalary: null }),
        // Another state's Austin.
        ...employers(5, { city: 'Austin', state: 'Minnesota', stateCode: 'MN' }),
        ...UNCOUNTED,
    ];
}

const CITIES: ReadonlyArray<readonly [string, string, string]> = [
    ['Austin', 'Texas', 'TX'],
    ['Dallas', 'Texas', 'TX'],
    ['Waco', 'Texas', 'TX'],
    ['El Paso', 'Texas', 'TX'],
    ['Nowhere', 'Texas', 'TX'],
    ['Austin', 'Minnesota', 'MN'],
];

/** The city page's bucket (app/jobs/city/[slug]/page.tsx cityBucket). */
function cityBucket(city: string, stateName: string, stateCode: string): Prisma.JobWhereInput {
    return { city: { equals: city, mode: 'insensitive' }, OR: [{ state: stateName }, { stateCode }] };
}

/** The figure before the shared rows: the pool query for the scope itself. */
const ownQuery = (bucket: Prisma.JobWhereInput): Promise<BenchmarkRow | null> => getGatedBenchmark(canonicalBucketWhere(bucket));

beforeEach(() => {
    dataCache.on = false;
    dataCache.entries.clear();
    tables.jobs = board();
    findMany.mockClear();
});

// ─── The figures ─────────────────────────────────────────────────────────────

describe('a city figure from the shared state rows', () => {
    it.each(CITIES)('%s, %s is the figure its own query gave, cached or not', async (city, stateName, stateCode) => {
        const expected = await ownQuery(cityBucket(city, stateName, stateCode));

        expect(await getCityPayBenchmark(city, stateName, stateCode), 'without a data cache').toEqual(expected);
        dataCache.on = true;
        expect(await getCityPayBenchmark(city, stateName, stateCode), 'read into the cache').toEqual(expected);
        expect(await getCityPayBenchmark(city, stateName, stateCode), 'from the cache').toEqual(expected);
    });

    it('covers every tier in the fixture, so the comparison above is not empty against empty', async () => {
        const figures = await Promise.all(CITIES.map(([city, stateName, stateCode]) => ownQuery(cityBucket(city, stateName, stateCode))));
        expect(figures.map((row) => row?.tier ?? null)).toEqual(['full', 'median', null, null, null, 'median']);
        // Eleven named clinics, the wide network, LifeStance once, and two
        // unnamed postings that each stand for an employer of their own.
        expect(figures[0]).toMatchObject({ employers: 15, postings: 18 });
    });

    it('reads a name in any case as the city page does', async () => {
        const expected = await ownQuery(cityBucket('aUsTiN', 'Texas', 'TX'));
        expect(expected?.employers).toBe(15);
        expect(await getCityPayBenchmark('aUsTiN', 'Texas', 'TX')).toEqual(expected);
    });

    it('asks the database about a name it would read as a pattern (ILIKE wildcards, letters outside ASCII)', async () => {
        for (const city of ['New_York', '100%', 'Back\\slash', 'Cañon City']) {
            findMany.mockClear();
            await getCityPayBenchmark(city, 'Texas', 'TX');
            const where = JSON.stringify(findMany.mock.calls[0][0]?.where);
            expect(where, city).toContain(JSON.stringify({ equals: city, mode: 'insensitive' }));
            expect(findMany, city).toHaveBeenCalledTimes(1);
        }
    });
});

describe('a state figure from the same rows', () => {
    it.each([['Texas', 'TX'], ['Minnesota', 'MN'], ['Wyoming', 'WY']])('%s is the figure its own query gave, cached or not', async (stateName, stateCode) => {
        const expected = await ownQuery({ OR: [{ state: stateName }, { stateCode }] });

        expect(await getStatePayBenchmark(stateName, stateCode), 'without a data cache').toEqual(expected);
        dataCache.on = true;
        expect(await getStatePayBenchmark(stateName, stateCode), 'read into the cache').toEqual(expected);
        expect(await getStatePayBenchmark(stateName, stateCode), 'from the cache').toEqual(expected);
    });

    it('is a figure at all in the fixture', async () => {
        expect(await getStatePayBenchmark('Texas', 'TX')).toMatchObject({ tier: 'full' });
    });
});

// ─── The read ────────────────────────────────────────────────────────────────

describe('the shared rows', () => {
    it('are read once per state, however many of its cities and hubs render', async () => {
        dataCache.on = true;
        for (const [city, stateName, stateCode] of CITIES) await getCityPayBenchmark(city, stateName, stateCode);
        await getStatePayBenchmark('Texas', 'TX');
        await getStatePayBenchmark('Minnesota', 'MN');
        expect(findMany).toHaveBeenCalledTimes(2);
    });

    it('share one query between pages that render at the same moment', async () => {
        await Promise.all(CITIES.map(([city, stateName, stateCode]) => getCityPayBenchmark(city, stateName, stateCode)));
        expect(findMany).toHaveBeenCalledTimes(2);
    });

    it('are plain JSON, four fields a posting, and come back from the cache as they went in', async () => {
        const rows = await readStateSalaryRows('Texas', 'TX');
        expect(rows.length).toBeGreaterThan(20);
        for (const row of rows) {
            expect(Object.keys(row).sort()).toEqual(['city', 'employer', 'normalizedMaxSalary', 'normalizedMinSalary']);
        }
        expect(JSON.parse(JSON.stringify(rows))).toEqual(rows);
    });

    it('carry the exclusion list once: the pool is not wrapped in the listing predicate a second time', async () => {
        await getCityPayBenchmark('Austin', 'Texas', 'TX');
        const shared = JSON.stringify(findMany.mock.calls[0][0]?.where);
        findMany.mockClear();
        await ownQuery(cityBucket('Austin', 'Texas', 'TX'));
        const own = JSON.stringify(findMany.mock.calls[0][0]?.where);
        const titleTests = (where: string): number => where.split('"title":{"contains"').length - 1;
        expect(titleTests(shared)).toBeGreaterThan(0);
        expect(titleTests(own)).toBe(titleTests(shared) * 3);
    });

    it('pass a failed read on and do not keep it', async () => {
        dataCache.on = true;
        findMany.mockRejectedValueOnce(new Error('timeout exceeded when trying to connect'));
        await expect(getCityPayBenchmark('Austin', 'Texas', 'TX')).rejects.toThrow('timeout exceeded');
        expect(await getCityPayBenchmark('Austin', 'Texas', 'TX')).toEqual(await ownQuery(cityBucket('Austin', 'Texas', 'TX')));
    });
});

describe('the states with a published median', () => {
    it('are the ones the engine publishes, cached or not', async () => {
        const expected = [...(await getPublishableSalaryGuideStates())];
        expect(expected).toEqual(['Minnesota', 'Texas']);

        expect(await publishableSalaryStateNames()).toEqual(expected);
        dataCache.on = true;
        expect(await publishableSalaryStateNames()).toEqual(expected);
        expect(await publishableSalaryStateNames()).toEqual(expected);
    });

    it('are read once for the whole board', async () => {
        dataCache.on = true;
        await Promise.all([publishableSalaryStateNames(), publishableSalaryStateNames()]);
        await publishableSalaryStateNames();
        expect(findMany).toHaveBeenCalledTimes(1);
    });
});
