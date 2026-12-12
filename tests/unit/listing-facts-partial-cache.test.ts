/**
 * lib/pseo/listing-facts.ts through the shared data cache when a section
 * query fails (2026-12-11).
 *
 * Cache refreshes of the facts ran against a full database pool, lost the
 * rows, the benchmark or the company lookup, and still counted as a success:
 * empty sections, no benchmark or no company links replaced the last full
 * copy in the data cache for an hour. The cached read now fails instead, so
 * the data cache keeps the copy it has, and a read with no copy renders the
 * partial facts as before, from the one computation, without storing them.
 * Partial facts are marked `partial`; full ones never carry the mark.
 *
 * The data cache here is a stand-in with the behaviour of Next's
 * unstable_cache inside a render (next/dist/server/web/spec-extension/
 * unstable-cache.js): a fresh entry is answered as it is; an old one is
 * answered too and refreshed behind the answer, and a failed refresh leaves
 * it in place; with no entry the read runs inline, its value is stored as
 * JSON, and its error reaches the caller with nothing stored. Prisma is the
 * global mock from tests/setup.ts. All fixtures are fictional.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock, type MockInstance } from 'vitest';
import type { Prisma } from '@prisma/client';

const dataCache = vi.hoisted(() => ({
    on: true,
    entries: new Map<string, { body: string; storedAt: number }>(),
    /** Every error a read run by the cache ended with, in order. */
    failures: [] as unknown[],
    /** Refreshes started behind an answer from an old entry. */
    refreshes: [] as Array<Promise<unknown>>,
}));

vi.mock('next/cache', () => ({
    unstable_cache: <A extends unknown[], R>(
        read: (...args: A) => Promise<R>,
        keyParts: string[],
        options: { revalidate: number },
    ) => async (...args: A): Promise<R> => {
        if (!dataCache.on) throw new Error('Invariant: incrementalCache missing in unstable_cache async function read(){}');
        const key = JSON.stringify([keyParts, args]);
        const run = (): Promise<R> => read(...args).then(
            (value) => {
                dataCache.entries.set(key, { body: JSON.stringify(value), storedAt: Date.now() });
                return value;
            },
            (error: unknown) => {
                dataCache.failures.push(error);
                throw error;
            },
        );
        const entry = dataCache.entries.get(key);
        if (!entry) return run();
        if (Date.now() - entry.storedAt > options.revalidate * 1000) {
            dataCache.refreshes.push(run().catch(() => undefined));
        }
        return JSON.parse(entry.body) as R;
    },
}));

vi.mock('@/lib/salary-analytics', () => ({ getGatedBenchmark: vi.fn() }));

import { prisma } from '@/lib/prisma';
import { getGatedBenchmark } from '@/lib/salary-analytics';
import type { BenchmarkRow } from '@/components/tools/benchmark-model';
import {
    LISTING_FACTS_CACHE_SECONDS,
    PartialListingFactsError,
    getListingFacts,
    getListingFactsDirect,
    type ListingFactRow,
    type ListingFacts,
} from '@/lib/pseo/listing-facts';

const count = prisma.job.count as unknown as Mock;
const findMany = prisma.job.findMany as unknown as Mock;
const companyFindMany = prisma.company.findMany as unknown as Mock;
const benchmark = getGatedBenchmark as unknown as Mock;

const T0 = new Date('2026-12-11T09:00:00Z');
const POOL_TIMEOUT = 'timeout exceeded when trying to connect';
const BUCKET: Prisma.JobWhereInput = { state: 'Texas' };
const FIGURE: BenchmarkRow = { scope: 'Texas', tier: 'median', median: 125_000, p25: null, p75: null, postings: 9, employers: 6 };
/** Past any entry's window: the read's own and the most the data cache adds to it. */
const PAST_THE_WINDOW_MS = 2 * LISTING_FACTS_CACHE_SECONDS * 1000;
const SUNRISE = { id: 'co-sunrise', name: 'Sunrise Clinic', normalizedName: 'sunrise' };
const SUNRISE_PATH = '/companies/sunrise-clinic';

type Section = 'rows' | 'benchmark' | 'companies';

function row(overrides: Partial<ListingFactRow> = {}): ListingFactRow {
    return {
        employer: 'Sunrise Clinic',
        title: 'Nurse Practitioner',
        companyId: null,
        city: 'Austin',
        state: 'Texas',
        stateCode: 'TX',
        isRemote: false,
        isHybrid: false,
        jobType: null,
        setting: null,
        categoryTags: [],
        originalPostedAt: null,
        createdAt: new Date('2026-12-01T10:00:00Z'),
        newGradFriendly: false,
        salaryIsEstimated: false,
        normalizedMinSalary: null,
        ...overrides,
    };
}

/** Every query answers: three postings from two employers, one with a company page, and the figure. */
function answerEverything(total = 3): void {
    count.mockResolvedValue(total);
    findMany.mockResolvedValue([
        row({ companyId: SUNRISE.id }),
        row({ city: 'Dallas', companyId: SUNRISE.id }),
        row({ employer: 'Moon Health', title: 'Family Nurse Practitioner' }),
    ]);
    companyFindMany.mockResolvedValue([SUNRISE]);
    benchmark.mockResolvedValue(FIGURE);
}

const QUERY_OF: Record<Section, Mock> = { rows: findMany, benchmark, companies: companyFindMany };

function lose(section: Section): void {
    QUERY_OF[section].mockRejectedValue(new Error(POOL_TIMEOUT));
}

/** How many times each scope query ran: [count, rows, benchmark, company lookup]. */
const queryRuns = (): number[] => [count, findMany, benchmark, companyFindMany].map((query) => query.mock.calls.length);

/** One computation's queries. With its rows lost a scope has no company ids, so no lookup runs. */
const ONE_COMPUTATION: Record<Section, number[]> = { rows: [1, 1, 1, 0], benchmark: [1, 1, 1, 1], companies: [1, 1, 1, 1] };

/** Partial facts keep the count and every section that answered; the lost one is its empty stand-in. */
function expectPartialFacts(section: Section, facts: ListingFacts, total: number): void {
    expect(facts.partial).toBe(true);
    expect(facts.total).toBe(total);
    expect(facts.benchmark).toEqual(section === 'benchmark' ? null : FIGURE);
    if (section === 'rows') {
        expect(facts.topEmployers).toEqual([]);
        expect(facts.cities).toEqual([]);
        expect(facts.workMode.total).toBe(0);
        return;
    }
    expect(facts.distinctEmployers).toBe(2);
    expect(facts.cities.map((city) => city.name)).toEqual(['Austin', 'Dallas']);
    expect(facts.topEmployers).toEqual([
        { name: 'Sunrise Clinic', count: 2, companyPath: section === 'companies' ? null : SUNRISE_PATH },
        { name: 'Moon Health', count: 1, companyPath: null },
    ]);
}

/** The one entry the data cache holds, as stored. */
function onlyStoredEntry(): string {
    expect(dataCache.entries.size).toBe(1);
    return [...dataCache.entries.values()][0].body;
}

async function settleRefreshes(): Promise<void> {
    while (dataCache.refreshes.length > 0) await dataCache.refreshes.shift();
}

const LOGGED: Record<Section, string> = {
    rows: 'row query failed',
    benchmark: 'benchmark query failed',
    companies: 'company lookup failed',
};

let errorLog: MockInstance<typeof console.error>;

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    dataCache.on = true;
    dataCache.entries.clear();
    dataCache.failures.length = 0;
    dataCache.refreshes.length = 0;
    errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    answerEverything();
});

afterEach(() => {
    errorLog.mockRestore();
    vi.useRealTimers();
});

describe('a read that answers in full', () => {
    it('is stored as computed and then served from the cache without the database', async () => {
        const facts = await getListingFacts('test:full', BUCKET);

        expect(facts.total).toBe(3);
        expect(facts.distinctEmployers).toBe(2);
        expect(facts.benchmark).toEqual(FIGURE);
        expect(facts.topEmployers[0].companyPath).toBe(SUNRISE_PATH);
        expect(facts).not.toHaveProperty('partial');
        expect(JSON.parse(onlyStoredEntry())).toEqual(JSON.parse(JSON.stringify(facts)));
        expect(dataCache.failures).toEqual([]);

        expect(await getListingFacts('test:full', BUCKET)).toEqual(facts);
        expect(queryRuns()).toEqual([1, 1, 1, 1]);
        expect(errorLog).not.toHaveBeenCalled();
    });

    it('gives the same facts with the data cache, without one, and through the direct loader', async () => {
        const cached = await getListingFacts('test:same', BUCKET);
        const direct = await getListingFactsDirect('test:same-direct', BUCKET);
        dataCache.on = false;
        expect(await getListingFacts('test:same', BUCKET)).toEqual(cached);
        expect(direct).toEqual(cached);
        expect(direct).not.toHaveProperty('partial');
    });
});

describe.each<Section>(['rows', 'benchmark', 'companies'])('when the %s query fails', (section) => {
    it('a read with no copy renders the partial facts from its one computation and stores nothing', async () => {
        count.mockResolvedValue(7);
        lose(section);

        const facts = await getListingFacts(`test:cold-${section}`, BUCKET);

        // The cached read itself failed, carrying the facts it had built...
        expect(dataCache.entries.size).toBe(0);
        expect(dataCache.failures).toHaveLength(1);
        const failure = dataCache.failures[0];
        expect(failure).toBeInstanceOf(PartialListingFactsError);
        // ...and those are what the page renders: no query ran a second time.
        expect(facts).toEqual((failure as PartialListingFactsError).facts);
        expect(queryRuns()).toEqual(ONE_COMPUTATION[section]);
        // The count and whatever else answered are kept.
        expectPartialFacts(section, facts, 7);
        // Logged once, by the query that failed.
        expect(errorLog).toHaveBeenCalledTimes(1);
        expect(errorLog).toHaveBeenCalledWith(expect.stringContaining(LOGGED[section]), expect.any(Error));
    });

    it('a refresh leaves the last full copy in the cache, and the page is served that copy', async () => {
        const full = await getListingFacts(`test:refresh-${section}`, BUCKET);
        const stored = onlyStoredEntry();

        vi.setSystemTime(T0.getTime() + PAST_THE_WINDOW_MS);
        count.mockResolvedValue(9);
        lose(section);
        const served = await getListingFacts(`test:refresh-${section}`, BUCKET);
        await settleRefreshes();

        expect(served).toEqual(full);
        expect(onlyStoredEntry()).toBe(stored);
        expect(dataCache.failures).toEqual([expect.any(PartialListingFactsError)]);
        expect(errorLog).toHaveBeenCalledTimes(1);
        expect(errorLog).toHaveBeenCalledWith(expect.stringContaining(LOGGED[section]), expect.any(Error));

        // The next refresh that answers in full replaces it.
        answerEverything(9);
        await getListingFacts(`test:refresh-${section}`, BUCKET);
        await settleRefreshes();
        expect((JSON.parse(onlyStoredEntry()) as ListingFacts).total).toBe(9);
        expect(dataCache.failures).toHaveLength(1);
    });

    it('callers that miss together share the one computation and its partial facts', async () => {
        count.mockResolvedValue(7);
        lose(section);

        const [first, second] = await Promise.all([
            getListingFacts(`test:together-${section}`, BUCKET),
            getListingFacts(`test:together-${section}`, BUCKET),
        ]);

        expect(queryRuns()).toEqual(ONE_COMPUTATION[section]);
        expectPartialFacts(section, first, 7);
        expect(second).toEqual(first);
        // One error object, handed unchanged to both callers.
        expect(dataCache.failures).toHaveLength(2);
        expect(dataCache.failures[0]).toBe(dataCache.failures[1]);
        expect(dataCache.entries.size).toBe(0);
    });

    it('with no data cache at all (tests, scripts) the partial facts still come from one computation', async () => {
        dataCache.on = false;
        count.mockResolvedValue(7);
        lose(section);

        const facts = await getListingFacts(`test:uncached-${section}`, BUCKET);

        expectPartialFacts(section, facts, 7);
        expect(queryRuns()).toEqual(ONE_COMPUTATION[section]);
        expect(errorLog).toHaveBeenCalledTimes(1);
    });

    it('the direct loader, which never goes through the data cache, returns its partial facts marked', async () => {
        count.mockResolvedValue(7);
        lose(section);

        const facts = await getListingFactsDirect(`test:direct-${section}`, BUCKET);

        expectPartialFacts(section, facts, 7);
        expect(queryRuns()).toEqual(ONE_COMPUTATION[section]);
        expect(errorLog).toHaveBeenCalledTimes(1);
        expect(dataCache.failures).toEqual([]);
        expect(dataCache.entries.size).toBe(0);
    });
});

describe('a failed count', () => {
    it('still reaches the page as its own error, and nothing is stored', async () => {
        count.mockRejectedValue(new Error('count exploded'));

        await expect(getListingFacts('test:count-fails', BUCKET)).rejects.toThrow('count exploded');
        expect(dataCache.failures).toEqual([expect.objectContaining({ message: 'count exploded' })]);
        expect(dataCache.failures[0]).not.toBeInstanceOf(PartialListingFactsError);
        expect(dataCache.entries.size).toBe(0);
    });
});
