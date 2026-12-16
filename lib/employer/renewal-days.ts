import { config } from '@/lib/config';

const DAY_MS = 24 * 60 * 60 * 1000;

export function renewalDaysForPost(input: {
  createdAt: Date | string;
  expiresAt: Date | string | null;
  now?: Date;
}): number {
  const now = input.now ?? new Date();
  const created = input.createdAt instanceof Date ? input.createdAt : new Date(input.createdAt);
  const cap = new Date(created.getTime() + 365 * DAY_MS);
  const exp = input.expiresAt ? (input.expiresAt instanceof Date ? input.expiresAt : new Date(input.expiresAt)) : now;
  const start = exp.getTime() > now.getTime() ? exp : now;
  const runway = Math.max(0, Math.floor((cap.getTime() - start.getTime()) / DAY_MS));
  return Math.min(config.durationDays, runway);
}

export function renewalDaysOffered(
  post: { createdAt: Date | string; expiresAt: Date | string | null },
  now: Date = new Date(),
): number {
  return renewalDaysForPost({ createdAt: post.createdAt, expiresAt: post.expiresAt, now });
}
