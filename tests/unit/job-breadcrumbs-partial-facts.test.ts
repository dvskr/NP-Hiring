/**
 * app/jobs/[slug]/job-breadcrumbs.ts when the facts behind a crumb verdict
 * are partial (2026-12-11).
 *
 * The crumb verdicts read the listing facts directly and keep each verdict a
 * day in the place cache. A rows query lost under a full database pool left
 * no employers and no recent postings, so the verdict said the target page
 * does not index, and the place cache then kept that state, city or metro
 * crumb off the job pages there for a day. Partial facts now make the verdict
 * fail: the render leaves that crumb out, the memo forgets the lookup, the
 * place cache stores nothing, and an older verdict it holds stays.
 *
 * The place cache is a stand-in with the behaviour of Next's unstable_cache
 * inside a render (as in tests/unit/listing-facts-partial-cache.test.ts). The
 * listing facts loader is the real one over the global Prisma mock from
 * tests/setup.ts, and every state hub section builder renders, as in
 * tests/unit/job-detail-breadcrumbs.test.ts. All fixtures are fictional.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock, type MockInstance } from 'vitest';

const placeCache = vi.hoisted(() => ({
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
    const key = JSON.stringify([keyParts, args]);
    const run = (): Promise<R> => read(...args).then(
      (value) => {
        placeCache.entries.set(key, { body: JSON.stringify(value), storedAt: Date.now() });
        return value;
      },
      (error: unknown) => {
        placeCache.failures.push(error);
        throw error;
      },
    );
    const entry = placeCache.entries.get(key);
    if (!entry) return run();
    if (Date.now() - entry.storedAt > options.revalidate * 1000) {
      placeCache.refreshes.push(run().catch(() => undefined));
    }
    return JSON.parse(entry.body) as R;
  },
}));

vi.mock('@/lib/salary-analytics', () => ({
  getGatedBenchmark: vi.fn(),
  getPublishableSalaryGuideStates: vi.fn(),
}));

vi.mock('@/lib/pseo/listing-narrative', async (importOriginal) => {
  const rendered = () => 'rendered';
  return {
    ...(await importOriginal<typeof import('@/lib/pseo/listing-narrative')>()),
    buildHubEmployersSentence: rendered,
    buildHubCitiesSentences: rendered,
    buildHubCategoriesSentence: rendered,
    buildHubWorkModeSentence: rendered,
    buildHubSettingsSentence: rendered,
    buildHubRecencySentence: rendered,
  };
});

import { prisma } from '@/lib/prisma';
import { getGatedBenchmark, getPublishableSalaryGuideStates } from '@/lib/salary-analytics';
import { PartialListingFactsError, type ListingFactRow } from '@/lib/pseo/listing-facts';
import { JOB_PAGE_PLACE_CACHE_SECONDS } from '@/app/jobs/[slug]/place-cache';
import {
  buildJobBreadcrumbs,
  clearJobCrumbMemo,
  resolveLocalCrumb,
  resolveStateCrumb,
  type JobCrumb,
} from '@/app/jobs/[slug]/job-breadcrumbs';

const count = prisma.job.count as unknown as Mock;
const findMany = prisma.job.findMany as unknown as Mock;
const companyFindMany = prisma.company.findMany as unknown as Mock;
const benchmark = getGatedBenchmark as unknown as Mock;
const publishableStates = getPublishableSalaryGuideStates as unknown as Mock;

const T0 = new Date('2026-12-11T09:00:00Z');
const POOL_TIMEOUT = 'timeout exceeded when trying to connect';
/** Past the place cache's day, and so past the memo's minutes as well. */
const PAST_THE_WINDOW_MS = 2 * JOB_PAGE_PLACE_CACHE_SECONDS * 1000;
const BEACHWOOD_JOB = { city: 'Beachwood', state: 'Ohio', stateCode: 'OH' };

type Scope = 'state' | 'city';

const CRUMB: Record<Scope, JobCrumb> = {
  state: { label: 'Ohio', href: '/jobs/state/ohio' },
  city: { label: 'Beachwood', href: '/jobs/city/beachwood-oh' },
};
const OTHER: Record<Scope, Scope> = { state: 'city', city: 'state' };
/** Where the place cache keeps each verdict: its key parts, then the verdict's arguments. */
const PLACE_KEY: Record<Scope, string> = {
  state: JSON.stringify([['job-page-state-crumb'], ['OH']]),
  city: JSON.stringify([['job-page-local-crumb'], ['Beachwood', 'OH']]),
};
const VERDICT: Record<Scope, () => Promise<JobCrumb | null>> = {
  state: () => resolveStateCrumb('OH'),
  city: () => resolveLocalCrumb('Beachwood', 'OH'),
};
const OMITTED_LOG: Record<Scope, string> = { state: 'state hub gate failed', city: 'city gate failed' };

function row(employer: string, title: string): ListingFactRow {
  return {
    employer,
    title,
    companyId: null,
    city: 'Beachwood',
    state: 'Ohio',
    stateCode: 'OH',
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
  };
}

/** Six recent postings from three employers: every target page indexes on them. */
const ROWS: ListingFactRow[] = [
  row('Sunrise Clinic', 'Nurse Practitioner'),
  row('Sunrise Clinic', 'Family Nurse Practitioner'),
  row('Moon Health', 'Nurse Practitioner'),
  row('Moon Health', 'Adult Nurse Practitioner'),
  row('Cedar Wellness', 'Nurse Practitioner'),
  row('Cedar Wellness', 'Primary Care Nurse Practitioner'),
];

function answerEverything(): void {
  count.mockResolvedValue(ROWS.length);
  findMany.mockResolvedValue(ROWS);
  companyFindMany.mockResolvedValue([]);
  benchmark.mockResolvedValue(null);
  publishableStates.mockResolvedValue(new Set(['Ohio']));
}

/** Only the city verdict's bucket names the city. */
const readsCity = (where: unknown): boolean => JSON.stringify(where).includes('Beachwood');

/** The rows query fails for one verdict's scope and answers for the other's. */
function loseRows(scope: Scope): void {
  findMany.mockImplementation(async ({ where }: { where: unknown }) => {
    if (readsCity(where) === (scope === 'city')) throw new Error(POOL_TIMEOUT);
    return ROWS;
  });
}

/** Home, Jobs, the given crumbs, then the unlinked job itself. */
function trail(...crumbs: JobCrumb[]): JobCrumb[] {
  return [{ label: 'Home', href: '/' }, { label: 'Jobs', href: '/jobs' }, ...crumbs, { label: 'Job', href: '' }];
}

/** The verdict the place cache holds for a scope, as stored; undefined when it holds none. */
function storedVerdict(scope: Scope): unknown {
  const entry = placeCache.entries.get(PLACE_KEY[scope]);
  return entry === undefined ? undefined : JSON.parse(entry.body);
}

async function settleRefreshes(): Promise<void> {
  while (placeCache.refreshes.length > 0) await placeCache.refreshes.shift();
}

let errorLog: MockInstance<typeof console.error>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T0);
  placeCache.entries.clear();
  placeCache.failures.length = 0;
  placeCache.refreshes.length = 0;
  clearJobCrumbMemo();
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  answerEverything();
});

afterEach(() => {
  errorLog.mockRestore();
  vi.useRealTimers();
});

describe('crumb verdicts from full facts', () => {
  it('give the state and city crumbs, and the place cache keeps both verdicts', async () => {
    expect(await buildJobBreadcrumbs(BEACHWOOD_JOB, 'Job')).toEqual(trail(CRUMB.state, CRUMB.city));

    expect(storedVerdict('state')).toEqual(CRUMB.state);
    expect(storedVerdict('city')).toEqual(CRUMB.city);
    expect(placeCache.failures).toEqual([]);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('give a metro twin its metro guide crumb', async () => {
    await expect(resolveLocalCrumb('Houston', 'TX')).resolves.toEqual({ label: 'Houston', href: '/jobs/metro/houston-tx' });
  });
});

describe.each<Scope>(['state', 'city'])('when the %s verdict loses its rows query', (scope) => {
  it('the verdict rejects with the partial facts instead of deciding on them', async () => {
    loseRows(scope);

    const verdict = VERDICT[scope]();

    await expect(verdict).rejects.toBeInstanceOf(PartialListingFactsError);
    await expect(verdict).rejects.toMatchObject({ facts: { partial: true, total: ROWS.length, distinctEmployers: 0 } });
  });

  it('the render leaves that crumb out, and the place cache stores no verdict for it', async () => {
    loseRows(scope);

    expect(await buildJobBreadcrumbs(BEACHWOOD_JOB, 'Job')).toEqual(trail(CRUMB[OTHER[scope]]));

    expect(storedVerdict(scope)).toBeUndefined();
    expect(storedVerdict(OTHER[scope])).toEqual(CRUMB[OTHER[scope]]);
    expect(placeCache.failures).toEqual([expect.any(PartialListingFactsError)]);
    expect(errorLog).toHaveBeenCalledWith(expect.stringContaining(OMITTED_LOG[scope]), expect.any(PartialListingFactsError));
  });

  it('the next render, once the rows answer, gives the crumb and the place cache keeps it', async () => {
    loseRows(scope);
    await buildJobBreadcrumbs(BEACHWOOD_JOB, 'Job');

    answerEverything();

    expect(await buildJobBreadcrumbs(BEACHWOOD_JOB, 'Job')).toEqual(trail(CRUMB.state, CRUMB.city));
    expect(storedVerdict(scope)).toEqual(CRUMB[scope]);
  });

  it('an older verdict in the place cache stays, and the render still shows its crumb', async () => {
    await buildJobBreadcrumbs(BEACHWOOD_JOB, 'Job');
    const older = placeCache.entries.get(PLACE_KEY[scope]);
    expect(older).toBeDefined();

    vi.setSystemTime(T0.getTime() + PAST_THE_WINDOW_MS);
    loseRows(scope);
    const crumbs = await buildJobBreadcrumbs(BEACHWOOD_JOB, 'Job');
    await settleRefreshes();

    expect(crumbs).toEqual(trail(CRUMB.state, CRUMB.city));
    expect(placeCache.entries.get(PLACE_KEY[scope])).toBe(older);
    expect(placeCache.failures).toEqual([expect.any(PartialListingFactsError)]);
  });
});

describe('a metro twin whose rows query fails', () => {
  it('rejects too, and the place cache stores no metro verdict', async () => {
    findMany.mockRejectedValue(new Error(POOL_TIMEOUT));

    await expect(resolveLocalCrumb('Houston', 'TX')).rejects.toBeInstanceOf(PartialListingFactsError);
    expect(await buildJobBreadcrumbs({ city: 'Houston', state: 'Texas', stateCode: 'TX' }, 'Job')).toEqual(trail());

    expect(placeCache.entries.has(JSON.stringify([['job-page-local-crumb'], ['Houston', 'TX']]))).toBe(false);
    expect(placeCache.entries.has(JSON.stringify([['job-page-state-crumb'], ['TX']]))).toBe(false);
  });
});
