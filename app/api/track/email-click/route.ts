import { NextRequest, NextResponse } from 'next/server';
import { brand } from '@/config/brand';
import { isAllowedEmailClickTarget } from '@/lib/email/email-click-allowlist';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  const target = request.nextUrl.searchParams.get('url') ?? '';
  if (!target || !isAllowedEmailClickTarget(target)) {
    return NextResponse.redirect(brand.baseUrl, { status: 302 });
  }
  return NextResponse.redirect(target, {
    status: 302,
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}
