import { NextRequest, NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth/require-api-admin';
import { loadReviewAdminFigures } from '@/lib/reviews/clicks';

export async function GET(request: NextRequest) {
  const authError = await requireApiAdmin(request);
  if (authError) return authError;
  const rawDays = Number(request.nextUrl.searchParams.get('days') ?? '30');
  const days = Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 90 ? Math.round(rawDays) : 30;
  const figures = await loadReviewAdminFigures(days);
  return NextResponse.json(figures, { headers: { 'Cache-Control': 'private, no-store' } });
}
