import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import { createClient } from '@/lib/supabase/server';
import { verifyCsrf } from '@/lib/csrf';
import { sanitizeText } from '@/lib/sanitize';
import { ACCOUNT_HEARD_ABOUT_DETAIL_MAX, parseAccountHeardAbout } from '@/lib/heard-about-account';
import { redisKey } from '@/lib/redis-key';

const EMPLOYER_HEARD_ABOUT_VALUES = new Set([
  'google',
  'ai_assistant',
  'linkedin',
  'colleague',
  'email',
  'our_email',
  'job_board',
  'other',
]);

function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrf(request);
  if (csrfError) return csrfError;

  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const rawSource = typeof body?.source === 'string' ? body.source.trim() : '';
  const source = parseAccountHeardAbout(rawSource) ?? (EMPLOYER_HEARD_ABOUT_VALUES.has(rawSource) ? rawSource : null);
  if (!source) {
    return NextResponse.json({ error: 'Invalid attribution source' }, { status: 400 });
  }
  const detail = typeof body?.detail === 'string'
    ? sanitizeText(body.detail, ACCOUNT_HEARD_ABOUT_DETAIL_MAX)
    : null;

  if (typeof supabase.auth.updateUser === 'function') {
    await supabase.auth.updateUser({
      data: {
        heard_about: source,
        heard_about_detail: detail || null,
        heard_about_at: new Date().toISOString(),
      },
    }).catch(() => {});
  }

  const redis = getRedis();
  if (redis) {
    await redis.hincrby(redisKey('found_us:v1:totals'), source, 1).catch(() => {});
  }

  return NextResponse.json({ ok: true, source });
}
