/**
 * Workday's browser check (2026-12-16).
 *
 * Some Workday servers answer the importer's job search with HTTP 429 and a
 * "Security Check: Enable JavaScript and cookies" page, on every run and for
 * every search word. Real visitors pass that check, so the postings still work
 * for them, and the importer does not try to get past it. A 429 that outlasts
 * the adapter's usual two retries marks the employer WALLED for the run (its
 * postings are held until their own expiry, see
 * tests/lib/source-presence-walled.test.ts), and a marker in Redis keeps the
 * importer from asking it again for 24 hours. A 403, a 5xx and the rest stay
 * "unreadable"; a 404 still means the board is gone.
 *
 * No network: fetch is stubbed throughout. Redis is an in-memory fake, except
 * in the time limit test, where the real client meets the stubbed fetch. The
 * adapter's pauses (between pages and words, and before each retry of a 429)
 * are skipped with fake timers; the real client's own time limit
 * (AbortSignal.timeout) still runs in real time.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
    const store = new Map<string, { value: unknown; ex?: number }>();
    const state = { failing: false, realClient: false };
    const guard = () => {
        if (state.failing) throw new Error('ERR max requests limit exceeded');
    };
    class FakeRedis {
        async exists(...keys: string[]) {
            guard();
            return keys.filter((key) => store.has(key)).length;
        }
        async set(key: string, value: unknown, opts?: { ex?: number }) {
            guard();
            store.set(key, { value, ex: opts?.ex });
            return 'OK';
        }
    }
    return { store, state, FakeRedis };
});

// The in-memory store, or the real client for the time limit test.
vi.mock('@upstash/redis', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@upstash/redis')>();
    return {
        Redis: function Redis(config: ConstructorParameters<typeof actual.Redis>[0]) {
            return fake.state.realClient ? new actual.Redis(config) : new fake.FakeRedis();
        },
    };
});
vi.mock('@/lib/aggregators/tenants/workday', () => ({
    WORKDAY_TENANTS: [
        { name: 'Acme Health', slug: 'acme', instance: 5, site: 'careers' },
        { name: 'Beta Clinic', slug: 'beta', instance: 12, site: 'jobs' },
    ],
}));
// Two search words, so a case can wall the employer on the second one. The
// title pre-screen is the adapter's own.
vi.mock('@/lib/aggregators/search-terms/workday', async (importOriginal) => {
    const original = await importOriginal<typeof import('@/lib/aggregators/search-terms/workday')>();
    return { ...original, WORKDAY_SEARCH_TERMS: ['Nurse Practitioner', 'APRN'] };
});

const FIRST_WORD = 'Nurse Practitioner';
const SECOND_WORD = 'APRN';
// This board's namespace (lib/redis-key.ts) in front of the marker name.
const ACME_MARKER = 'nphiring:workday-walled:acme';
const BETA_MARKER = 'nphiring:workday-walled:beta';
const DAY_SECONDS = 24 * 60 * 60;
// Requests one walled search costs: the search and the adapter's two retries
// of a 429 (fetchWithRateLimitRetry in lib/aggregators/workday.ts).
const WALLED_SEARCH_REQUESTS = 3;
const WALL_PAGE = '<html><title>Security Check</title><body>Enable JavaScript and cookies to continue</body></html>';
/** Time limit of each case, with room for a busy machine. */
const RUN_TIMEOUT_MS = 30_000;
/** How far the fake clock moves per step while a run is waiting. */
const PAUSE_STEP_MS = 250;

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function employerOf(url: unknown): string {
    return new URL(String(url)).hostname.split('.')[0];
}

/** Acme answers its searches with `acmeStatus`; Beta always lists one nurse practitioner posting. */
async function workdayAnswer(url: string, init: RequestInit | undefined, acmeStatus: number): Promise<Response> {
    const slug = employerOf(url);
    if (init?.method !== 'POST') return jsonResponse({ jobPostingInfo: { jobDescription: 'Full description' } });
    if (slug === 'acme' && acmeStatus === 429) return new Response(WALL_PAGE, { status: 429 });
    if (slug === 'acme' && acmeStatus !== 200) return jsonResponse({}, acmeStatus);
    return jsonResponse({
        total: 1,
        jobPostings: [{
            title: 'Nurse Practitioner',
            externalPath: `/job/Remote/Nurse-Practitioner_${slug}_1`,
            locationsText: 'Remote',
            postedOn: 'Posted 3 Days Ago',
            bulletFields: [],
            subtitles: [],
        }],
    });
}

function workday(acmeStatus: number): void {
    fetchMock.mockImplementation((url: string, init?: RequestInit) => workdayAnswer(url, init, acmeStatus));
}

/** The search word and offset of a Workday search request, or null for any other request. */
function searchOf(init: RequestInit | undefined): { searchText: string; offset: number } | null {
    return init?.method === 'POST' ? (JSON.parse(String(init.body)) as { searchText: string; offset: number }) : null;
}

/** A request that never answers: only its own abort signal ends it. */
function hangUntilAborted(init: RequestInit | undefined): Promise<Response> {
    return new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) return;
        if (signal.aborted) reject(signal.reason);
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
}

function callsTo(slug: string): Array<[unknown, RequestInit | undefined]> {
    return fetchMock.mock.calls.filter(([url]) => employerOf(url) === slug) as Array<[unknown, RequestInit | undefined]>;
}

function requestsTo(slug: string): number {
    return callsTo(slug).length;
}

/**
 * Waits for `work` while moving the fake clock on, so the adapter's pauses
 * pass at once. Each step yields to the real event loop, so real waits (the
 * real Redis client's time limit) still end in their own time.
 */
async function withPausesSkipped<T>(work: Promise<T>): Promise<T> {
    let done = false;
    work.then(() => { done = true; }, () => { done = true; });
    while (!done) await vi.advanceTimersByTimeAsync(PAUSE_STEP_MS);
    return work;
}

/**
 * One import run, with a fresh module so the Redis settings of the test are
 * read. The reports are sets, as the ingest keeps them: an employer failing
 * on two search words is one unreadable employer.
 */
async function importRun() {
    vi.resetModules();
    const { fetchWorkdayJobs } = await import('@/lib/aggregators/workday');
    const walled = new Set<string>();
    const unavailable = new Set<string>();
    const jobs = await withPausesSkipped(fetchWorkdayJobs({
        onWalled: (prefix) => walled.add(prefix),
        onUnavailable: (prefix) => unavailable.add(prefix),
    }));
    return {
        jobs,
        walled: [...walled],
        unavailable: [...unavailable],
        employers: [...new Set(jobs.map((j) => j.company))],
    };
}

const fetchMock = vi.fn();
beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    fake.store.clear();
    fake.state.failing = false;
    fake.state.realClient = false;
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example.test');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test-token');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('a Workday search answered HTTP 429 walls the employer', () => {
    it('reports the employer walled, not just unavailable, and still reads the others', async () => {
        workday(429);
        const run = await importRun();

        expect(run.walled).toEqual(['workday-acme-']);
        expect(run.unavailable).toEqual(['workday-acme-']);
        expect(run.employers).toEqual(['Beta Clinic']);
    }, RUN_TIMEOUT_MS);

    it('asks nothing more of the walled employer this run: no other page, word or detail', async () => {
        workday(429);
        await importRun();

        // Only the walled search itself, with its retries: the first word's first page.
        expect(requestsTo('acme')).toBe(WALLED_SEARCH_REQUESTS);
        expect(callsTo('acme').map(([, init]) => searchOf(init))).toEqual(
            Array(WALLED_SEARCH_REQUESTS).fill(expect.objectContaining({ searchText: FIRST_WORD, offset: 0 })),
        );
        expect(requestsTo('beta')).toBeGreaterThan(1);
    }, RUN_TIMEOUT_MS);

    it('sets the marker for the walled employer only, with a 24 hour time to live', async () => {
        workday(429);
        await importRun();

        expect(fake.store.get(ACME_MARKER)?.ex).toBe(DAY_SECONDS);
        expect(fake.store.has(BETA_MARKER)).toBe(false);
    }, RUN_TIMEOUT_MS);

    it('a 429 on a later search word keeps the postings read before it, and still walls the employer', async () => {
        fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
            if (employerOf(url) === 'acme' && searchOf(init)?.searchText === SECOND_WORD) {
                return new Response(WALL_PAGE, { status: 429 });
            }
            return workdayAnswer(url, init, 200);
        });
        const run = await importRun();

        expect(run.jobs.map((j) => j.externalId).sort()).toEqual([
            'workday-acme-Nurse-Practitioner_acme_1',
            'workday-beta-Nurse-Practitioner_beta_1',
        ]);
        expect(run.walled).toEqual(['workday-acme-']);
        expect(fake.store.get(ACME_MARKER)?.ex).toBe(DAY_SECONDS);
        // The first word's page and its posting's detail, then the walled
        // second word with its retries: nothing after.
        expect(requestsTo('acme')).toBe(2 + WALLED_SEARCH_REQUESTS);
        const lastToAcme = callsTo('acme').at(-1);
        expect(searchOf(lastToAcme?.[1])?.searchText).toBe(SECOND_WORD);
    }, RUN_TIMEOUT_MS);
});

describe('the other answers keep their meaning', () => {
    it.each([403, 500])('a %i reports the employer unavailable only, and sets no marker', async (status) => {
        workday(status);
        const run = await importRun();

        expect(run.walled).toEqual([]);
        expect(run.unavailable).toEqual(['workday-acme-']);
        expect(fake.store.size).toBe(0);
    }, RUN_TIMEOUT_MS);

    it.each([404, 410])('a %i reports neither: the board is gone', async (status) => {
        workday(status);
        const run = await importRun();

        expect(run.walled).toEqual([]);
        expect(run.unavailable).toEqual([]);
        expect(fake.store.size).toBe(0);
    }, RUN_TIMEOUT_MS);
});

describe('a walled employer is asked once a day', () => {
    it('while its marker is set, no request is made to it and it is reported walled', async () => {
        workday(200);
        fake.store.set(ACME_MARKER, { value: '2026-12-16T09:00:00.000Z', ex: DAY_SECONDS });
        const run = await importRun();

        expect(requestsTo('acme')).toBe(0);
        expect(run.walled).toEqual(['workday-acme-']);
        expect(run.unavailable).toEqual(['workday-acme-']);
        expect(run.employers).toEqual(['Beta Clinic']);
    }, RUN_TIMEOUT_MS);

    it('once the marker has expired, the next run reads the employer again', async () => {
        workday(200);
        const run = await importRun();

        expect(run.walled).toEqual([]);
        expect(run.unavailable).toEqual([]);
        expect(run.employers.sort()).toEqual(['Acme Health', 'Beta Clinic']);
    }, RUN_TIMEOUT_MS);
});

describe('without a working Redis the check fails open', () => {
    it('Redis not configured: every employer is read, and a 429 still walls its employer for the run', async () => {
        vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
        vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
        workday(200);
        expect((await importRun()).employers.sort()).toEqual(['Acme Health', 'Beta Clinic']);

        fetchMock.mockReset();
        workday(429);
        const walledRun = await importRun();
        expect(walledRun.walled).toEqual(['workday-acme-']);
        expect(walledRun.employers).toEqual(['Beta Clinic']);
        expect(fake.store.size).toBe(0);
    }, RUN_TIMEOUT_MS);

    it('Redis throwing: every employer is read, and a 429 still walls its employer for the run', async () => {
        fake.state.failing = true;
        workday(200);
        expect((await importRun()).employers.sort()).toEqual(['Acme Health', 'Beta Clinic']);

        fetchMock.mockReset();
        workday(429);
        const walledRun = await importRun();
        expect(walledRun.walled).toEqual(['workday-acme-']);
        expect(walledRun.employers).toEqual(['Beta Clinic']);
    }, RUN_TIMEOUT_MS);

    it('Redis not answering (the real client): its time limit ends the wait, and the run goes on as above', async () => {
        fake.state.realClient = true;
        const answer = (acmeStatus: number) => fetchMock.mockImplementation((url: string, init?: RequestInit) =>
            employerOf(url) === 'redis' ? hangUntilAborted(init) : workdayAnswer(url, init, acmeStatus));

        answer(200);
        expect((await importRun()).employers.sort()).toEqual(['Acme Health', 'Beta Clinic']);
        expect(requestsTo('redis')).toBeGreaterThan(0);

        fetchMock.mockReset();
        answer(429);
        const walledRun = await importRun();
        expect(walledRun.walled).toEqual(['workday-acme-']);
        expect(walledRun.employers).toEqual(['Beta Clinic']);
    }, 60_000);
});
