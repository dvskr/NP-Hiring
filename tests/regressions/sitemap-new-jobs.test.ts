/**
 * The new-jobs sitemap (/api/sitemaps/jobs-new, 2026-12-16) and the job
 * sitemap's database-failure answer.
 *
 * Why: a posting here lives days to weeks, and Google was reaching most new
 * ones too late (one day of the request log: Googlebot fetched 196 job pages,
 * 132 already closed and only 64 live). The new-jobs file lists only the
 * postings first listed in the last NEW_JOBS_WINDOW_HOURS, newest first, under
 * the same rules as the job batches, and the index lists it while it has a job
 * to offer. A failed database read in either job sitemap answers 503 with
 * Retry-After and no-store instead of an unhandled 500.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
    prisma: { job: { findMany: vi.fn(), count: vi.fn(), aggregate: vi.fn() }, $queryRaw: vi.fn() },
}));

import { prisma } from '@/lib/prisma';
import { brand } from '@/config/brand';
import {
    NEW_JOBS_SITEMAP_LIMIT,
    NEW_JOBS_WINDOW_HOURS,
    newJobsWhere,
    readNewJobsSitemap,
} from '@/app/api/sitemaps/job-batches';
import { GET as newJobsGET } from '@/app/api/sitemaps/jobs-new/route';
import { GET as jobsBatchGET } from '@/app/api/sitemaps/jobs/[batch]/route';
import { readCode } from '../helpers/source';

const BASE = process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl;
const findMany = vi.mocked(prisma.job.findMany);
const count = vi.mocked(prisma.job.count);

const DESCRIPTION = 'Provide primary care to adult and pediatric patients in a busy outpatient clinic, '
    + 'including assessment, diagnosis, treatment planning and patient education, with a supportive team '
    + 'of physicians, nurses and medical assistants. Collaborate on care plans and document every visit.';

interface FakeJob {
    id: string;
    title: string;
    slug: string | null;
    contentChangedAt: Date | null;
    createdAt: Date;
}

const NEWEST: FakeJob = {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Family Nurse Practitioner',
    slug: 'family-nurse-practitioner-11111111-1111-4111-8111-111111111111',
    contentChangedAt: null,
    createdAt: new Date('2026-12-15T20:00:00.000Z'),
};
const NO_SLUG: FakeJob = {
    id: '22222222-2222-4222-8222-222222222222',
    title: 'Pediatric NP (Inpatient)',
    slug: null,
    contentChangedAt: new Date('2026-12-15T09:00:00.000Z'),
    createdAt: new Date('2026-12-14T08:00:00.000Z'),
};

/** A Prisma double: the sitemap read, or the stub screen's description read. */
function serve(jobs: readonly FakeJob[]): void {
    findMany.mockImplementation((async (args: { select?: Record<string, boolean>; where?: { id?: { in?: string[] } } }) => {
        if (args.select?.description) {
            const wanted = new Set(args.where?.id?.in ?? []);
            return jobs.filter((j) => wanted.has(j.id)).map((j) => ({ id: j.id, title: j.title, description: DESCRIPTION }));
        }
        return jobs.map((j) => ({ ...j }));
    }) as never);
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('which jobs the new-jobs sitemap reads', () => {
    it('the window is a few days, and the file stays far below the sitemap URL cap', () => {
        expect(NEW_JOBS_WINDOW_HOURS).toBeGreaterThanOrEqual(24);
        expect(NEW_JOBS_WINDOW_HOURS).toBeLessThanOrEqual(7 * 24);
        expect(NEW_JOBS_SITEMAP_LIMIT).toBeLessThanOrEqual(50_000);
    });

    it('narrows the caller\'s filter to jobs first listed inside the window', () => {
        const now = new Date('2026-12-16T00:00:00.000Z');
        const base = { isPublished: true };
        expect(newJobsWhere(base, now)).toEqual({
            AND: [base, { createdAt: { gte: new Date(now.getTime() - NEW_JOBS_WINDOW_HOURS * 3_600_000) } }],
        });
    });

    it('reads newest first, capped, and keeps the active-job filter it was given', async () => {
        serve([NEWEST, NO_SLUG]);
        const where = { isPublished: true, healthConsecutiveMissing: { lt: 5 } };
        const now = new Date('2026-12-16T00:00:00.000Z');
        const rows = await readNewJobsSitemap(where, now);

        expect(rows.map((r) => r.id)).toEqual([NEWEST.id, NO_SLUG.id]);
        const args = findMany.mock.calls[0][0] as { where: unknown; orderBy: unknown; take: number; select: Record<string, boolean> };
        expect(args.where).toEqual(newJobsWhere(where, now));
        expect(args.orderBy).toEqual([{ createdAt: 'desc' }]);
        expect(args.take).toBe(NEW_JOBS_SITEMAP_LIMIT);
        expect(args.select.description).toBeUndefined();
    });
});

describe('GET /api/sitemaps/jobs-new', () => {
    it('lists each job at its canonical URL with its content date', async () => {
        serve([NEWEST, NO_SLUG]);
        const res = await newJobsGET();
        const xml = await res.text();

        expect(res.status).toBe(200);
        expect(res.headers.get('content-type')).toBe('application/xml');
        expect(xml).toContain(`<loc>${BASE}/jobs/${NEWEST.slug}</loc>`);
        // No stored slug: the page's own fallback, slugify(title, id).
        expect(xml).toContain(`<loc>${BASE}/jobs/pediatric-np-inpatient-${NO_SLUG.id}</loc>`);
        expect(xml).toContain('<lastmod>2026-12-15');
        expect(xml.indexOf(NEWEST.id)).toBeLessThan(xml.indexOf(NO_SLUG.id));
    });

    it('a failed database read answers 503 with Retry-After and no-store', async () => {
        findMany.mockRejectedValue(new Error('pool timeout'));
        const res = await newJobsGET();
        expect(res.status).toBe(503);
        expect(res.headers.get('retry-after')).toBe('300');
        expect(res.headers.get('cache-control')).toBe('no-store');
    });

    it('is read per request, never baked at build time', () => {
        expect(readCode('app/api/sitemaps/jobs-new/route.ts')).toMatch(/export const dynamic = 'force-dynamic'/);
    });
});

describe('GET /api/sitemaps/jobs/[batch] when the database fails', () => {
    it('answers 503 with Retry-After and no-store, not an unhandled 500', async () => {
        count.mockRejectedValue(new Error('pool timeout'));
        const res = await jobsBatchGET(new Request(`${BASE}/api/sitemaps/jobs/0`), { params: Promise.resolve({ batch: '0' }) });
        expect(res.status).toBe(503);
        expect(res.headers.get('retry-after')).toBe('300');
        expect(res.headers.get('cache-control')).toBe('no-store');
    });
});

describe('the sitemap index lists the new-jobs sitemap', () => {
    it('only while it has a job to offer, dated by the newest one', () => {
        const src = readCode('app/api/sitemaps/index/route.ts');
        expect(src).toMatch(/latestJobContentDate\(newJobsWhere\(activeJobWhere\)\)/);
        expect(src).toMatch(/if \(newJobsLastmod\) \{\s*sitemaps\.push\(sitemapEntry\(`\$\{BASE_URL\}\/api\/sitemaps\/jobs-new`, newJobsLastmod\)\);/);
    });
});
