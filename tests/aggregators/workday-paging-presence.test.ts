/**
 * Workday paging and unreadable tenants (2026-12-16).
 *
 * Bug: Workday reports the result total on the first page only; later pages
 * say `total: 0`. The reader recomputed the total per page, so paging ended
 * after page 2 and a search term never saw past its 40 newest results. Every
 * older posting still open at the employer read as missing, and the presence
 * sweep took it down after three runs (1,552 postings first listed since
 * Nov 1, most of the job pages that ranked in Google in November).
 *
 * And a tenant the reader could not read whole (an HTTP error other than
 * 404/410, a thrown fetch, a 200 with no job list) was never reported, so
 * the presence check counted all of its postings missing too.
 *
 * The search terms are narrowed to one term here so each case pages through
 * a single result list; the paging rules are the reader's own.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/aggregators/search-terms/workday', async (importOriginal) => {
    const original = await importOriginal<typeof import('@/lib/aggregators/search-terms/workday')>();
    return { ...original, WORKDAY_SEARCH_TERMS: ['Nurse Practitioner'] };
});

import { fetchCompanyJobs, workdayExternalIdPrefix } from '@/lib/aggregators/workday';

const TENANT = { slug: 'acmehealth', instance: 5, site: 'Careers', name: 'Acme Health' };
const SEARCH_URL = `https://acmehealth.wd5.myworkdayjobs.com/wday/cxs/acmehealth/Careers/jobs`;

function posting(n: number) {
    return {
        title: `Nurse Practitioner - Clinic ${n}`,
        externalPath: `/job/Columbus-OH/Nurse-Practitioner---Clinic-${n}_R-${1000 + n}`,
        locationsText: 'Columbus, OH',
        postedOn: 'Posted 3 Days Ago',
    };
}

const DETAIL = {
    jobPostingInfo: {
        jobDescription: '<p>Provide primary care to adult patients in a busy outpatient clinic.</p>',
        startDate: '2026-12-01',
        location: 'Columbus, OH',
    },
};

function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/**
 * A Workday tenant with `count` matching postings that answers the way the
 * real API does: `total` on the first page only, 0 on every later page.
 */
function workdayWith(count: number, firstPage?: (offset: number) => Response | Promise<Response> | null) {
    return vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const href = String(url);
        if (href === SEARCH_URL && init?.method === 'POST') {
            const { offset } = JSON.parse(String(init.body)) as { offset: number };
            const override = firstPage?.(offset);
            if (override) return override;
            const page = Array.from({ length: Math.max(0, Math.min(20, count - offset)) }, (_, i) => posting(offset + i));
            return json({ total: offset === 0 ? count : 0, jobPostings: page });
        }
        return json(DETAIL); // a posting's detail
    });
}

beforeEach(() => {
    for (const method of ['log', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('paging uses the first page\'s total', () => {
    it('reads every one of 45 results, not the first 40', async () => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(workdayWith(45) as unknown as typeof fetch);
        const onUnavailable = vi.fn();

        const jobs = await fetchCompanyJobs(TENANT, onUnavailable);

        expect(jobs).toHaveLength(45);
        expect(new Set(jobs.map((j) => j.externalId)).size).toBe(45);
        expect(jobs.every((j) => j.externalId.startsWith(workdayExternalIdPrefix(TENANT.slug)))).toBe(true);
        expect(onUnavailable).not.toHaveBeenCalled();
    }, 30_000);

    it('a term with fewer results than a page reads once and is complete', async () => {
        const fetchMock = workdayWith(7);
        vi.spyOn(globalThis, 'fetch').mockImplementation(fetchMock as unknown as typeof fetch);
        const onUnavailable = vi.fn();

        const jobs = await fetchCompanyJobs(TENANT, onUnavailable);

        expect(jobs).toHaveLength(7);
        const searches = fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST');
        expect(searches).toHaveLength(1);
        expect(onUnavailable).not.toHaveBeenCalled();
    }, 30_000);
});

describe('a tenant read that is not whole is reported, so its postings are not counted missing', () => {
    it('an HTTP 500', async () => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(workdayWith(45, () => json({ error: 'boom' }, 500)) as unknown as typeof fetch);
        const onUnavailable = vi.fn();

        await fetchCompanyJobs(TENANT, onUnavailable);

        expect(onUnavailable).toHaveBeenCalledWith('workday-acmehealth-');
    }, 30_000);

    it('an HTTP 403 on a later page, after some postings were read', async () => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(
            workdayWith(45, (offset) => (offset === 20 ? json({ error: 'denied' }, 403) : null)) as unknown as typeof fetch,
        );
        const onUnavailable = vi.fn();

        const jobs = await fetchCompanyJobs(TENANT, onUnavailable);

        expect(jobs).toHaveLength(20);
        expect(onUnavailable).toHaveBeenCalledWith('workday-acmehealth-');
    }, 30_000);

    it('a thrown fetch', async () => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(
            workdayWith(45, () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch,
        );
        const onUnavailable = vi.fn();

        await fetchCompanyJobs(TENANT, onUnavailable);

        expect(onUnavailable).toHaveBeenCalledWith('workday-acmehealth-');
    }, 30_000);

    it('a 200 with no job list', async () => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(workdayWith(45, () => json({ errorCode: 'X' })) as unknown as typeof fetch);
        const onUnavailable = vi.fn();

        await fetchCompanyJobs(TENANT, onUnavailable);

        expect(onUnavailable).toHaveBeenCalledWith('workday-acmehealth-');
    }, 30_000);

    it('but a 404 means the career site is gone, and is not reported', async () => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(workdayWith(45, () => json({}, 404)) as unknown as typeof fetch);
        const onUnavailable = vi.fn();

        const jobs = await fetchCompanyJobs(TENANT, onUnavailable);

        expect(jobs).toEqual([]);
        expect(onUnavailable).not.toHaveBeenCalled();
    }, 30_000);

    it('and an empty result list is a real "no openings", not reported', async () => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(workdayWith(0) as unknown as typeof fetch);
        const onUnavailable = vi.fn();

        const jobs = await fetchCompanyJobs(TENANT, onUnavailable);

        expect(jobs).toEqual([]);
        expect(onUnavailable).not.toHaveBeenCalled();
    }, 30_000);
});
