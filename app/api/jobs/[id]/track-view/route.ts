import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { classifyViewBeacon } from '@/lib/bot-detection';
import { PUBLISHED_LISTING_WHERE } from '@/lib/pseo/listing-where';
import { edgeCountry, storedUserAgent } from '@/lib/people-counting';

/**
 * Counts one person's view of a job page (employer dashboards read it as
 * "views").
 *
 * Posted by JobViewTracker once the visitor scrolls, taps or types on the
 * page, with { human: true, via }. Until 2026-12-16 it was posted as the
 * page mounted, and automated browsers that run page scripts were counted
 * as people: most of the views of the day before. Now a view counts
 * only when lib/bot-detection.ts classifyViewBeacon says a person: a browser
 * user agent and the people signal. Anything else is still recorded, as a
 * row with is_bot = true and the reason, to show crawl pressure, and no
 * counter moves. jobs.view_count is no longer written.
 *
 * A row keeps the user agent (512 characters at most) and the edge's
 * two-letter country, to tell crawlers from people. No referrer, session id
 * or IP address.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimitResult = await rateLimit(request, 'track-view', RATE_LIMITS.telemetry);
  if (rateLimitResult) return rateLimitResult;

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ success: false, error: 'Job ID is required' }, { status: 400 });
  }

  const userAgent = request.headers.get('user-agent');
  const verdict = classifyViewBeacon({ userAgent, body: await bodyText(request) });
  const event = { jobId: id, userAgent: storedUserAgent(userAgent), country: edgeCountry(request.headers) };

  try {
    // Only a live listing gets a row or a count, by the same predicate the
    // page renders on.
    if (verdict.isBot) {
      const live = await prisma.job.findFirst({ where: { id, ...PUBLISHED_LISTING_WHERE }, select: { id: true } });
      if (!live) {
        return NextResponse.json({ success: false, reason: 'job_not_found' });
      }
      await prisma.jobViewEvent.create({ data: { ...event, isBot: true, botReason: verdict.reason } });
      return NextResponse.json({ success: true, counted: false });
    }

    const { count } = await prisma.job.updateMany({
      where: { id, ...PUBLISHED_LISTING_WHERE },
      data: { humanViewCount: { increment: 1 } },
    });
    if (count === 0) {
      return NextResponse.json({ success: false, reason: 'job_not_found' });
    }
    await prisma.jobViewEvent.create({ data: { ...event, isBot: false } });
    return NextResponse.json({ success: true, counted: true });
  } catch (error) {
    // Report the failure in the body, as track-apply does: the page never
    // waits on this response.
    logger.error('Error tracking job view', error, { jobId: id });
    return NextResponse.json({ success: false, reason: 'persist_failed' });
  }
}

/** The body as text; an unreadable one reads as no body, so no people signal. */
async function bodyText(request: Request): Promise<string | null> {
  try {
    return await request.text();
  } catch {
    return null;
  }
}
