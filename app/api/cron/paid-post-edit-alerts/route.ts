import { NextRequest, NextResponse } from 'next/server';
import { drainPaidPostEditAlerts, buildSupportEditAlertSummary } from '@/lib/employer/paid-post-edit-alert';
import { logger } from '@/lib/logger';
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
  // The brake comes before the drain, so paused events stay queued for the
  // run after it is released (lib/outbound-kill-switch.ts).
  if (isOutboundPaused()) {
    return NextResponse.json({ ok: true, skipped: true, reason: 'outbound_paused', job: 'paid-post-edit-alerts', count: 0 });
  }
  const events = await drainPaidPostEditAlerts(50);
  if (events.length === 0) {
    return NextResponse.json({ ok: true, count: 0 });
  }
  const summary = buildSupportEditAlertSummary(events);
  logger.info('paid-post-edit-alerts batch drained', { count: events.length, subject: summary.subject });
  return NextResponse.json({ ok: true, count: events.length, subject: summary.subject });
}
