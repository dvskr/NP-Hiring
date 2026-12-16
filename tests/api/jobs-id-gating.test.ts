/**
 * Regression (audit low): GET /api/jobs/[id] used findUnique with no
 * publish/expiry filter, so it returned the full row for unpublished/expired
 * jobs. It must only expose live jobs.
 *
 * And a read of this API is not a page view (2026-12-16): it used to count
 * one on every call, with no rate limit and no people check. Views are
 * counted only by POST /api/jobs/[id]/track-view now, so this route writes
 * nothing, and it leaves the retired view_count out of its answer.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prisma } from '@/lib/prisma';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    job: { findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn() },
    jobViewEvent: { create: vi.fn() },
  },
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

function req(): Request {
  // A person's browser: the route used to count a view for one.
  return new Request('https://example.com/api/jobs/job-1', {
    headers: {
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36',
      referer: 'https://example.com/jobs',
    },
  });
}
const params = Promise.resolve({ id: 'job-1' });

beforeEach(() => vi.clearAllMocks());

describe('GET /api/jobs/[id]: only live jobs', () => {
  it('404s an unpublished/expired job', async () => {
    // findFirst with the publish/expiry gate returns nothing.
    vi.mocked(prisma.job.findFirst).mockResolvedValue(null as never);
    const { GET } = await import('@/app/api/jobs/[id]/route');
    const res = await GET(req() as never, { params } as never);
    expect(res.status).toBe(404);
    // The query must include the publish gate.
    expect(prisma.job.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 'job-1', isPublished: true }) }),
    );
  });

  it('returns a live job', async () => {
    vi.mocked(prisma.job.findFirst).mockResolvedValue({ id: 'job-1', title: 'Nurse Practitioner', isPublished: true } as never);
    const { GET } = await import('@/app/api/jobs/[id]/route');
    const res = await GET(req() as never, { params } as never);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 'job-1', title: 'Nurse Practitioner', isPublished: true });
  });
});

describe('GET /api/jobs/[id]: a read is not a view', () => {
  it('writes nothing for a live job read by a browser', async () => {
    vi.mocked(prisma.job.findFirst).mockResolvedValue({ id: 'job-1', title: 'Nurse Practitioner', isPublished: true } as never);
    const { GET } = await import('@/app/api/jobs/[id]/route');
    await GET(req() as never, { params } as never);
    expect(prisma.job.update).not.toHaveBeenCalled();
    expect(prisma.job.updateMany).not.toHaveBeenCalled();
    expect(prisma.jobViewEvent.create).not.toHaveBeenCalled();
  });

  it('leaves the retired view_count out of the answer', async () => {
    vi.mocked(prisma.job.findFirst).mockResolvedValue({ id: 'job-1' } as never);
    const { GET } = await import('@/app/api/jobs/[id]/route');
    await GET(req() as never, { params } as never);
    expect(prisma.job.findFirst).toHaveBeenCalledWith(expect.objectContaining({ omit: { viewCount: true } }));
  });
});
