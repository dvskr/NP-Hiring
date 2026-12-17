import { prisma } from '@/lib/prisma';

export interface EmailPreferenceChanges {
  isSubscribed?: boolean;
  newsletterOptIn?: boolean;
}

export interface EmailSettingsSummary {
  email: string;
  isSubscribed: boolean;
  newsletterOptIn: boolean;
}

export async function getEmailPreferencesByEmail(rawEmail: string): Promise<EmailSettingsSummary | null> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return null;
  const lead = await prisma.emailLead.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { email: true, isSubscribed: true, newsletterOptIn: true },
  });
  return lead ?? { email, isSubscribed: false, newsletterOptIn: false };
}

export async function writeEmailPreferencesByEmail(
  rawEmail: string,
  changes: EmailPreferenceChanges,
): Promise<{ ok: true; lead: EmailSettingsSummary } | { ok: false; message: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return { ok: false, message: 'Email address is required.' };

  const existing = await prisma.emailLead.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true, email: true, isSubscribed: true, newsletterOptIn: true },
  });

  if (!existing) {
    const created = await prisma.emailLead.create({
      data: {
        email,
        source: 'preferences',
        isSubscribed: changes.isSubscribed ?? true,
        newsletterOptIn: changes.newsletterOptIn ?? false,
      },
      select: { email: true, isSubscribed: true, newsletterOptIn: true },
    });
    return { ok: true, lead: created };
  }

  const updated = await prisma.emailLead.update({
    where: { id: existing.id },
    data: {
      ...(typeof changes.isSubscribed === 'boolean' ? { isSubscribed: changes.isSubscribed } : {}),
      ...(typeof changes.newsletterOptIn === 'boolean' ? { newsletterOptIn: changes.newsletterOptIn } : {}),
    },
    select: { email: true, isSubscribed: true, newsletterOptIn: true },
  });
  return { ok: true, lead: updated };
}
