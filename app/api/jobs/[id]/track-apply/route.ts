import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { CONSENT_COOKIE, parseConsentCookie } from '@/lib/consent';
import { recordSemanticSearchEvent } from '@/lib/ai/semantic-search-experiment';
import { createClient } from '@/lib/supabase/server';
import { classifyUserAgent } from '@/lib/bot-detection';
import { PUBLISHED_LISTING_WHERE } from '@/lib/pseo/listing-where';

/**
 * Counts one apply click (employer dashboards read it as "clicks"), posted
 * by ApplyButton when a signed-in candidate opens Easy Apply or the
 * employer's application.
 *
 * People only, since 2026-12-16:
 *   - a signed-in visitor only. Applying needs an account (owner decision
 *     2026-09), and ApplyButton posts here only once /api/auth/me says the
 *     visitor is signed in; a signed-out request is answered 204 and counts
 *     nothing;
 *   - a live listing only, by the same predicate the job page renders on;
 *   - never a known bot (lib/bot-detection.ts): its click moves no counter,
 *     and a consented row for it is kept with is_bot true.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, 'track-apply', RATE_LIMITS.telemetry);
    if (rateLimitResult) return rateLimitResult;

  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Job ID is required' },
        { status: 400 }
      );
    }

    if (!(await isSignedIn(id))) {
      return new NextResponse(null, { status: 204 });
    }

    const agent = classifyUserAgent(request.headers.get('user-agent'));

    if (agent.isBot) {
      const live = await prisma.job.findFirst({ where: { id, ...PUBLISHED_LISTING_WHERE }, select: { id: true } });
      if (!live) {
        return NextResponse.json({ success: false, reason: 'job_not_found' }, { status: 200 });
      }
    } else {
      // The aggregate counter: job ranking and the employer's figures read
      // it, and it is not personally identifiable.
      const { count } = await prisma.job.updateMany({
        where: { id, ...PUBLISHED_LISTING_WHERE },
        data: { applyClickCount: { increment: 1 } },
      });
      if (count === 0) {
        return NextResponse.json({ success: false, reason: 'job_not_found' }, { status: 200 });
      }

      // B80: semantic-search A/B apply event. Best-effort and internally
      // caught — only tenants that already hold an experiment assignment
      // produce a row, so this is a no-op for everyone outside the test.
      // Not PII-gated: it stores tenant/arm/jobId (the same non-identifying
      // signal as the aggregate counter above), no session/referrer/UA.
      await recordSemanticSearchEvent('apply', id);
    }

    // The detailed per-click record (sessionId, referrer, userAgent)
    // counts as analytics under CPRA "sharing" — only persist it when
    // the user has granted analytics consent. Without consent we keep
    // the aggregate count above, which has no PII signal.
    const consent = parseConsentCookie((await cookies()).get(CONSENT_COOKIE)?.value);
    if (consent?.analytics === true) {
      const job = await prisma.job.findUnique({
        where: { id },
        select: { sourceProvider: true },
      });

      await prisma.applyClick.create({
        data: {
          jobId: id,
          source: job?.sourceProvider || 'unknown',
          sessionId: request.headers.get('x-session-id') || null,
          referrer: request.headers.get('referer') || null,
          userAgent: request.headers.get('user-agent') || null,
          isBot: agent.isBot,
          botReason: agent.isBot ? 'user-agent' : null,
        },
      });
    }

    return NextResponse.json({ success: true, counted: !agent.isBot });
  } catch (error) {
    // H4 fix: previously this returned `{ success: true }` on every failure,
    // including Prisma "record not found" — which permanently dropped the
    // apply-click analytic with a false-positive signal to the caller.
    //
    // New contract: report failure honestly with a 200-status JSON body
    // (so the apply flow on the client doesn't break or surface a scary
    // alert), but the response shape lets the client and observability
    // distinguish a tracked apply from a swallowed one. The redirect to
    // the employer's apply link is the user-visible action and never
    // depended on this response.
    const errCode = (error as { code?: string } | null)?.code ?? null;
    const reason = errCode === 'P2025' ? 'job_not_found' : 'persist_failed';
    logger.error('Error tracking apply click', error, { jobId: (await params).id, reason });
    return NextResponse.json({ success: false, reason }, { status: 200 });
  }
}

/**
 * Whether the request carries a signed-in session, read as /api/auth/me
 * reads it. A session that cannot be read counts as signed out, so the
 * click is not counted, and the failure is logged.
 */
async function isSignedIn(jobId: string): Promise<boolean> {
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    return !error && Boolean(user);
  } catch (error) {
    logger.warn('Apply click not counted: the session could not be read', { jobId }, error);
    return false;
  }
}
