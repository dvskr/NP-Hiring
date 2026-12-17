import { NextRequest, NextResponse } from 'next/server';
import { readReviewSettings } from '@/lib/reviews/config';
import { isOutboundPaused } from '@/lib/outbound-kill-switch';

export const dynamic = 'force-dynamic';

function isAuthorizedCron(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return req.headers.get('authorization') === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  // The brake comes first: a review ask is mail to real people (lib/outbound-kill-switch.ts).
  if (isOutboundPaused()) {
    return NextResponse.json({ ok: true, skipped: true, reason: 'outbound_paused', job: 'review-asks', sent: 0 });
  }
  const settings = readReviewSettings();
  if (!settings.asksApproved) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: 'review_asks_not_approved',
      sent: 0,
    });
  }
  return NextResponse.json({
    ok: true,
    skipped: false,
    mainSite: settings.mainSiteName,
    sent: 0,
  });
}
