/**
 * Server-only lookup of auth.users rows and UserProfile at a given email address.
 * Used by Guest Easy Apply and Email OTP Code Sign-In.
 */
import { prisma } from '@/lib/prisma';

export interface AuthAccountRow {
  id: string;
  last_sign_in_at: Date | null;
  email_confirmed: boolean;
  raw_app_meta_data: unknown;
}

export interface AccountProfileRow {
  supabaseId: string;
  role: string;
  deletedAt: Date | null;
}

export interface AccountAtAddress {
  readonly rows: readonly AuthAccountRow[];
  readonly profile: AccountProfileRow | null;
}

export async function accountAtAddress(email: string): Promise<AccountAtAddress> {
  const rows = await prisma.$queryRaw<AuthAccountRow[]>`
    SELECT id::text AS id,
           last_sign_in_at,
           (email_confirmed_at IS NOT NULL) AS email_confirmed,
           raw_app_meta_data
    FROM auth.users
    WHERE lower(email) = ${email.trim().toLowerCase()}
    ORDER BY created_at DESC
    LIMIT 5`;
  const profile = await prisma.userProfile.findFirst({
    where: { email: { equals: email.trim(), mode: 'insensitive' } },
    select: { supabaseId: true, role: true, deletedAt: true },
  });
  return { rows, profile };
}

export function hasAnyAccount(found: AccountAtAddress): boolean {
  return found.rows.length > 0 || found.profile !== null;
}
