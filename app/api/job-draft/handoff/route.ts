import { createHash, randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';
import { rateLimit } from '@/lib/rate-limit';
import { redisKey } from '@/lib/redis-key';

const MAX_BODY_BYTES = 200 * 1024;
const HANDOFF_TTL_SECONDS = 48 * 60 * 60;
const NO_STORE = { 'Cache-Control': 'no-store' };

function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

const digestOf = (token: string): string => createHash('sha256').update(token).digest('hex');
/** Where a saved draft waits, under this board's namespace, by the digest of its token. */
const handoffKey = (token: string): string => redisKey(`draft-handoff:v1:${digestOf(token)}`);

export async function POST(request: NextRequest) {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Your post is too long to save.' }, { status: 413, headers: NO_STORE });
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json({ error: 'Could not read your post.' }, { status: 400, headers: NO_STORE });
  }
  if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Your post is too long to save.' }, { status: 413, headers: NO_STORE });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Expected a JSON object.' }, { status: 400, headers: NO_STORE });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Could not parse JSON.' }, { status: 400, headers: NO_STORE });
  }

  const redis = getRedis();

  // Open an existing handoff token for a signed-in employer
  if (typeof body.token === 'string' && Object.keys(body).length === 1) {
    const limited = await rateLimit(request, 'draft-handoff-open', { limit: 20, windowSeconds: 3600 });
    if (limited) return limited;

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in to open your saved post.' }, { status: 401, headers: NO_STORE });
    }
    const profile = await prisma.userProfile.findUnique({
      where: { supabaseId: user.id },
      select: { role: true },
    });
    if (!profile || (profile.role !== 'employer' && profile.role !== 'admin')) {
      return NextResponse.json(
        { error: 'Sign in with an employer account to open this saved post.' },
        { status: 403, headers: NO_STORE },
      );
    }

    if (!redis || !/^[a-f0-9]{64}$/.test(body.token)) {
      return NextResponse.json({ error: 'That saved post has expired.' }, { status: 404, headers: NO_STORE });
    }
    const key = handoffKey(body.token);
    const stored = await redis.get<string | Record<string, unknown>>(key);
    if (!stored) {
      return NextResponse.json({ error: 'That saved post has expired.' }, { status: 404, headers: NO_STORE });
    }
    await redis.del(key).catch(() => {});
    const formData = typeof stored === 'string' ? JSON.parse(stored) : stored;
    return NextResponse.json({ formData }, { headers: NO_STORE });
  }

  // Save a signed-out draft handoff
  const limited = await rateLimit(request, 'draft-handoff-save', { limit: 10, windowSeconds: 3600 });
  if (limited) return limited;

  if (!body.formData || typeof body.formData !== 'object') {
    return NextResponse.json({ error: 'Missing draft formData.' }, { status: 400, headers: NO_STORE });
  }

  const token = randomBytes(32).toString('hex');
  if (redis) {
    const key = handoffKey(token);
    await redis.set(key, JSON.stringify(body.formData), { ex: HANDOFF_TTL_SECONDS });
  }

  return NextResponse.json({ token }, { status: 201, headers: NO_STORE });
}
