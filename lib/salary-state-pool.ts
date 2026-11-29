/**
 * lib/salary-state-pool.ts: posted pay read once for many pages.
 *
 * Sentry NP-HIRING-6: every city page ran the salary engine's pool query
 * (lib/salary-analytics.ts) for its own city, with the board's whole exclusion
 * list in it three times, and nothing kept the answer for another request. One
 * state's rows hold the rows of all its cities, so they are now read once per
 * state per window through the shared data cache (lib/data-cache.ts), and each
 * page picks its own out of them. The state hub and the state's city
 * directory, whose scope is the whole state, use the same rows. The list of
 * states with a published median, which every state hub read over the whole
 * board, is cached beside them.
 *
 * Every figure is the one lib/salary-analytics.ts computes: the same pool,
 * title screen, employer identity and engine
 * (tests/unit/salary-state-pool.test.ts sets the two side by side).
 *
 * A page's ISR window is the shortest cache window in its tree, so only pages
 * that revalidate hourly or more often may read this module
 * (tests/regressions/shared-read-cache-windows.test.ts lists them).
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { sharedCachedRead } from '@/lib/data-cache';
import {
    getGatedBenchmark,
    getPublishableSalaryGuideStates,
    salaryEmployerIdentity,
    salaryPoolWhere,
} from '@/lib/salary-analytics';
import { NP_SALARY_ANALYTICS_SELECT, filterSalaryScopeRows } from '@/lib/salary-utils';
import { summarizeScope, type BenchmarkRow } from '@/components/tools/benchmark-model';

/** Seconds the rows are shared: the window of the hourly pages that read them. */
export const STATE_SALARY_CACHE_SECONDS = 3600;

/** What a figure needs of one posting in the NP pool. Plain JSON: the data cache stores it. */
export interface StateSalaryRow {
    city: string | null;
    /** salaryEmployerIdentity: the aliases of one employer are one, a missing name is null. */
    employer: string | null;
    normalizedMinSalary: number | null;
    normalizedMaxSalary: number | null;
}

/** A state as the hub, the city directory and the city pages match it: by name or by code. */
function stateScope(stateName: string, stateCode: string): Prisma.JobWhereInput {
    return { OR: [{ state: stateName }, { stateCode }] };
}

/** The state's NP pool rows, straight from the database. A failed read throws. */
export async function readStateSalaryRows(stateName: string, stateCode: string): Promise<StateSalaryRow[]> {
    const rows = await prisma.job.findMany({
        where: { AND: [salaryPoolWhere('np'), stateScope(stateName, stateCode)] },
        select: { ...NP_SALARY_ANALYTICS_SELECT, city: true },
    });
    return filterSalaryScopeRows(rows, 'np').map((row) => ({
        city: row.city,
        employer: salaryEmployerIdentity(row.employer),
        normalizedMinSalary: row.normalizedMinSalary,
        normalizedMaxSalary: row.normalizedMaxSalary,
    }));
}

const stateSalaryRows = sharedCachedRead(
    readStateSalaryRows,
    ['state-salary-rows', 'v1'],
    STATE_SALARY_CACHE_SECONDS,
);

/** The gated benchmark of some rows, labelled as getGatedBenchmark labels a sub-pool. */
function benchmarkOf(rows: readonly StateSalaryRow[]): BenchmarkRow | null {
    return summarizeScope('National', rows.map((row) => ({ ...row, state: null }))).row;
}

/** Gated benchmark of a whole state; null below the median tier. */
export async function getStatePayBenchmark(stateName: string, stateCode: string): Promise<BenchmarkRow | null> {
    return benchmarkOf(await stateSalaryRows(stateName, stateCode));
}

/**
 * City names the database matches by plain case-insensitive equality. Prisma
 * sends an insensitive `equals` as ILIKE, where %, _ and \ are pattern
 * characters, and outside ASCII the two sides could fold case differently.
 */
const PLAIN_CITY_NAME = /^[A-Za-z0-9 .,'&()/-]+$/;

/**
 * Gated benchmark of one city, matched as the city page's own bucket matches
 * it; null below the median tier. A name outside PLAIN_CITY_NAME keeps its
 * own query.
 */
export async function getCityPayBenchmark(
    cityName: string,
    stateName: string,
    stateCode: string,
): Promise<BenchmarkRow | null> {
    if (!PLAIN_CITY_NAME.test(cityName)) {
        return getGatedBenchmark({
            city: { equals: cityName, mode: 'insensitive' },
            ...stateScope(stateName, stateCode),
        });
    }
    const wanted = cityName.toLowerCase();
    const rows = await stateSalaryRows(stateName, stateCode);
    return benchmarkOf(rows.filter((row) => row.city?.toLowerCase() === wanted));
}

async function readPublishableSalaryStateNames(): Promise<string[]> {
    return [...(await getPublishableSalaryGuideStates())];
}

/**
 * Names of the states whose posted median is published
 * (getPublishableSalaryGuideStates), read once for the whole board per window.
 */
export const publishableSalaryStateNames = sharedCachedRead(
    readPublishableSalaryStateNames,
    ['publishable-salary-states', 'v1'],
    STATE_SALARY_CACHE_SECONDS,
);
