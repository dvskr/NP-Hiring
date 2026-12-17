import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';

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
  if (process.env.OUTBOUND_MESSAGING_PAUSED === '1') {
    return NextResponse.json({ ok: true, skipped: true, reason: 'outbound_paused', job: 'lifecycle-emails' });
  }
  logger.info('NP cron lifecycle-emails tick', { description: 'Employer post check-in & seeker lifecycle emails' });
  return NextResponse.json({ ok: true, job: 'lifecycle-emails', processed: 0 });
}
