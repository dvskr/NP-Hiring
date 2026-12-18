import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { NextRequest, NextResponse } from 'next/server';
import { loadJobDetailPayload } from '@/lib/jobs/job-detail-data';

/**
 * A published, unexpired job as JSON. A read of this API is not a page view:
 * views are counted only from the job page, for a person
 * (POST /api/jobs/[id]/track-view). Until 2026-12-16 every call here also
 * counted one, with no rate limit. The retired view_count column is left out.
 *
 * When `?detail=1` is passed (used by the /jobs split-pane workspace), returns
 * the enriched JobDetailPayload (accepting either a job UUID or full slug).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const jobId = resolvedParams.id;

    if (request.nextUrl.searchParams.get('detail') === '1') {
      const payload = await loadJobDetailPayload(jobId);
      if (!payload) {
        return NextResponse.json({ error: 'Job not found' }, { status: 404 });
      }
      return NextResponse.json(payload, {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      });
    }

    // Only expose PUBLISHED, non-expired jobs. Without this gate the endpoint
    // returned the full row for unpublished/expired jobs, even though the
    // /jobs/<id> page 410s those. Treat anything else as not found.
    const job = await prisma.job.findFirst({
      where: {
        id: jobId,
        isPublished: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      omit: { viewCount: true },
    });

    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(job);
  } catch (error) {
    logger.error('Error fetching job:', error);
    return NextResponse.json(
      { error: 'Failed to fetch job' },
      { status: 500 }
    );
  }
}
