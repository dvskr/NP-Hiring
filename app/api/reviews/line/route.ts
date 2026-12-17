import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { rateLimit } from '@/lib/rate-limit';
import { reviewLineView } from '@/lib/reviews/clicks';
import { isTeamMember } from '@/lib/reviews/config';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

async function viewerIsTeam(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    if (isTeamMember({ email: user.email })) return true;
    const profile = await prisma.userProfile.findUnique({ where: { supabaseId: user.id }, select: { role: true } });
    return isTeamMember({ role: profile?.role });
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'review-line', { limit: 60, windowSeconds: 60 });
  if (limited) return limited;
  const team = await viewerIsTeam();
  const L1 = team ? null : reviewLineView('L1');
  const L2 = team ? null : reviewLineView('L2');
  return NextResponse.json({ L1, L2 }, { headers: { 'Cache-Control': 'private, no-store' } });
}
