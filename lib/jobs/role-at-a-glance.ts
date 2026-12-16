export function applicationsClosed(
  input:
    | Date
    | string
    | { applyBy?: Date | string | null; expiresAt?: Date | string | null; employmentClass?: string | null }
    | null
    | undefined,
  now: Date = new Date(),
): boolean {
  if (!input) return false;
  const raw =
    input instanceof Date || typeof input === 'string'
      ? input
      : (input.applyBy ?? input.expiresAt ?? null);
  if (!raw) return false;
  const d = raw instanceof Date ? raw : new Date(raw);
  return !Number.isNaN(d.getTime()) && d.getTime() <= now.getTime();
}
