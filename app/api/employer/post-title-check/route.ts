import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/logger';
import { rateLimit } from '@/lib/rate-limit';
import { verifyCsrf } from '@/lib/csrf';

const DISALLOWED_TITLE_PATTERNS = [
  /^test(?:ing)?\b/i,
  /^asdf/i,
  /^lorem ipsum/i,
  /^(?:job title|sample job|placeholder)$/i,
  /https?:\/\//i,
];

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrf(request);
  if (csrfError) return csrfError;

  const limited = await rateLimit(request, 'employer-post-title-check', { limit: 30, windowSeconds: 60 });
  if (limited) return limited;

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const profile = await prisma.userProfile.findUnique({
      where: { supabaseId: user.id },
      select: { role: true },
    });
    if (!profile || (profile.role !== 'employer' && profile.role !== 'admin')) {
      return NextResponse.json({ error: 'Only employer accounts can post jobs.' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    if (title.length < 4) {
      return NextResponse.json(
        { error: 'Give the job a clear clinical title (at least 4 characters).', field: 'title', code: 'title_too_short' },
        { status: 400 },
      );
    }
    if (title.length > 140) {
      return NextResponse.json(
        { error: 'Keep the job title under 140 characters.', field: 'title', code: 'title_too_long' },
        { status: 400 },
      );
    }
    if (DISALLOWED_TITLE_PATTERNS.some((re) => re.test(title))) {
      return NextResponse.json(
        {
          error: 'This title looks like a placeholder or link and would be hidden from listings. Enter the real role title.',
          field: 'title',
          code: 'title_hidden_from_listings',
        },
        { status: 400 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error('post-title-check failed', error);
    return NextResponse.json({ error: 'Could not check the title right now' }, { status: 500 });
  }
}
