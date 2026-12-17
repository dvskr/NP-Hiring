/**
 * The rules a first touch's fields must meet, shared by the browser
 * (lib/attribution/first-touch.ts) and the server-side check on a new profile
 * (lib/attribution/found-us-signup.ts). No imports, so the server check does
 * not pull in the browser's analytics module.
 */

/** How long a browser keeps its first touch. */
export const FIRST_TOUCH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** The same rule lib/analytics.ts applies to its attribution cookie: slugs only. */
const SLUG = /^[A-Za-z0-9._-]{1,100}$/;
/** A host name: dot-separated labels, at least two, 255 at most. No scheme, port, path or credentials. */
const HOST = /^(?=.{1,255}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/** A utm value that is a slug, else null. */
export function validSlug(value: unknown): string | null {
  return typeof value === 'string' && SLUG.test(value) ? value : null;
}

/** A host name, lower-cased, else null. */
export function validHost(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const host = value.toLowerCase();
  return HOST.test(host) ? host : null;
}
