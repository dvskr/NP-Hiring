import { NextRequest, NextResponse } from 'next/server';
import { areScheduledCampaignsApproved } from '@/lib/email/broadcast-frame';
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
  // The brake comes first: a campaign is mail to real people (lib/outbound-kill-switch.ts).
  if (isOutboundPaused()) {
    return NextResponse.json({ ok: true, skipped: true, reason: 'outbound_paused', job: 'email-campaigns', sent: 0 });
  }
  if (!areScheduledCampaignsApproved()) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: 'scheduled_campaigns_on_hold',
      sent: 0,
    });
  }
  return NextResponse.json({ ok: true, skipped: false, sent: 0 });
}
