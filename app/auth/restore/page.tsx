import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';
import { safeInternalPath } from '@/lib/auth/safe-redirect';
import AccountRestoreChoice from './AccountRestoreChoice';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Restore your account',
  robots: { index: false, follow: false },
};

export default async function RestoreAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect('/login');
  }

  const params = await searchParams;
  const rawNext = typeof params.next === 'string' ? params.next : undefined;
  const profile = await prisma.userProfile.findUnique({
    where: { supabaseId: user.id },
    select: { role: true, deletedAt: true, purgeAt: true },
  });

  const fallbackDest = profile?.role === 'employer' ? '/employer/dashboard' : '/dashboard';
  const destination = safeInternalPath(rawNext, fallbackDest);

  if (!profile || !profile.deletedAt) {
    redirect(destination);
  }

  if (profile.purgeAt && profile.purgeAt.getTime() <= Date.now()) {
    redirect('/login?error=account_unavailable');
  }

  const purgeDateLabel = profile.purgeAt
    ? profile.purgeAt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    : null;

  return <AccountRestoreChoice purgeDateLabel={purgeDateLabel} destination={destination} />;
}
