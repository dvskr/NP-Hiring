import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limit';
import { recordReviewClick, reviewClickSourceOf } from '@/lib/reviews/clicks';
import { isReviewPlatform, readReviewSettings, reviewLinkFor } from '@/lib/reviews/config';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } as const;
const BOT_UA = /bot|crawler|spider|preview|facebookexternalhit|slackbot|whatsapp|linkedinbot|curl|wget/i;

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const platform = params.get('to');
  if (!isReviewPlatform(platform)) {
    return NextResponse.json({ error: 'That is not a review site we use.' }, { status: 400, headers: HEADERS });
  }
  const link = reviewLinkFor(platform, readReviewSettings());
  if (!link) {
    return NextResponse.json({ error: 'That review link is not available.' }, { status: 404, headers: HEADERS });
  }
  const source = reviewClickSourceOf(params.get('from'));
  const ua = request.headers.get('user-agent') ?? '';
  if (source && !BOT_UA.test(ua)) {
    const limited = await rateLimit(request, 'review-link', { limit: 10, windowSeconds: 60 });
    if (!limited) {
      await recordReviewClick({ platform, source });
    }
  }
  return NextResponse.redirect(link.url, { status: 302, headers: HEADERS });
}
