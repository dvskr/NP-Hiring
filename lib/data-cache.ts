/**
 * Reads through Next.js's shared data cache (`unstable_cache`).
 *
 * On Vercel that cache is one store for every function instance and region,
 * so a read cached here runs against the database once per window, not once
 * per render. It also keeps the last value: when a refresh fails, a page that
 * is being regenerated gets the previous value back instead of an error, and
 * a per-request page gets it straight away while the refresh runs behind it.
 *
 * Why it exists (2026-11-23): the database is a small instance and the
 * listing reads carry the board's whole exclusion predicate, so they take
 * 0.8 to 2.4 seconds each. Repeated on every render through a two-connection
 * pool, a crawler burst or a few quick filter clicks filled the pool and
 * pages answered "timeout exceeded when trying to connect".
 *
 * A page's cache window is the shortest one in its tree, so a read used by a
 * cached (ISR) page must be cached at least as long as that page
 * (tests/regressions/job-page-isr-window.test.ts). Each entry is kept a
 * little longer than its read's window, never shorter, by an amount its own
 * key decides (jitteredRevalidateSeconds below).
 */
import { unstable_cache } from 'next/cache';

/** What `unstable_cache` throws when called outside a Next.js request (tests, scripts). */
const NO_DATA_CACHE_MESSAGE = 'incrementalCache missing in unstable_cache';

/** True when the error says there is no data cache to read through. */
export function isDataCacheUnavailable(error: unknown): boolean {
  return error instanceof Error && error.message.includes(NO_DATA_CACHE_MESSAGE);
}

let hasWarnedNoDataCache = false;

/**
 * Says once per instance that reads are going to the database uncached. In
 * production that means the protection this file exists for is off, which
 * nothing else would show.
 */
function warnNoDataCache(keyParts: readonly string[]): void {
  if (hasWarnedNoDataCache || process.env.NODE_ENV !== 'production') return;
  hasWarnedNoDataCache = true;
  console.warn(`[data-cache] no data cache here: "${keyParts.join(',')}" and other shared reads go to the database each time`);
}

/** The most an entry's window is raised, as a share of its read's window. */
const REVALIDATE_JITTER_SHARE = 0.2;

/** FNV-1a (32 bit) over a string's UTF-16 code units: a stable spread, not a secure hash. */
function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }
  return hash >>> 0;
}

/**
 * How long one entry of a shared read stays fresh: `baseSeconds` plus 0 to 20
 * percent of it, in whole seconds, chosen by a hash of the entry's key (the
 * key parts and the arguments, which is how unstable_cache keys it).
 *
 * Why (2026-12-11): the entries one render writes used to expire together, so
 * the next render that found them old refreshed every one of them at once and
 * the refreshes queued for the database pool until they failed with "timeout
 * exceeded when trying to connect". Different keys now expire at different
 * moments.
 *
 * Upward only: a page's window is the shortest one in its tree, so an entry
 * kept for less than its base could shorten the window of a page that reads
 * it. A hash, not Math.random: one key gets the same window on every
 * instance and after every deploy.
 */
export function jitteredRevalidateSeconds(
  baseSeconds: number,
  keyParts: readonly string[],
  args: readonly unknown[],
): number {
  const maxOffset = Math.floor(baseSeconds * REVALIDATE_JITTER_SHARE);
  if (!Number.isFinite(maxOffset) || maxOffset < 1) return baseSeconds;
  const key = `${keyParts.join(',')}-${JSON.stringify(args)}`;
  return baseSeconds + (fnv1a32(key) % (maxOffset + 1));
}

/** Reads under way in this instance, by cache key parts and arguments. */
const readsInFlight = new Map<string, Promise<unknown>>();

/**
 * `read`, one at a time per argument list: a caller that arrives while the
 * same read is running joins it instead of starting another. Many requests
 * share one instance, and the cache refreshes an old entry once per request
 * that finds it old, so without this a burst ran the same slow query several
 * times at the moment an entry expired.
 */
function singleFlight<A extends unknown[], R>(
  name: string,
  read: (...args: A) => Promise<R>,
): (...args: A) => Promise<R> {
  return (...args: A): Promise<R> => {
    const key = `${name}|${JSON.stringify(args)}`;
    const running = readsInFlight.get(key) as Promise<R> | undefined;
    if (running) return running;
    const started: Promise<R> = read(...args).finally(() => {
      if (readsInFlight.get(key) === started) readsInFlight.delete(key);
    });
    readsInFlight.set(key, started);
    return started;
  };
}

/** A read through the shared data cache, with a way past the cached copy. */
export interface SharedCachedRead<A extends unknown[], R> {
  /** The value through the data cache. */
  (...args: A): Promise<R>;
  /**
   * The value from its source, never the cached copy. It joins a read of the
   * same arguments that is already running, which includes the refresh the
   * data cache starts behind a response it has just answered from an old
   * entry: a caller that finds that entry too old waits for the same query
   * instead of running it a second time.
   */
  fresh: (...args: A) => Promise<R>;
}

/**
 * `read`, cached for `revalidateSeconds` (plus the entry's own offset, see
 * jitteredRevalidateSeconds) under `keyParts` plus its arguments (which must
 * be JSON-serializable, as must the value it resolves to: a Date comes back
 * as a string). Outside a Next.js request it reads directly.
 *
 * The key is `keyParts` and the arguments, nothing else, and the data cache
 * outlives a deploy. So `keyParts` is a name and then a version of the
 * value's shape (`'v1'`): raise the version whenever the read returns a
 * different shape, or the new release is handed values the old one cached
 * (tests/regressions/shared-read-cache-windows.test.ts checks every call).
 */
export function sharedCachedRead<A extends unknown[], R>(
  read: (...args: A) => Promise<R>,
  keyParts: readonly string[],
  revalidateSeconds: number,
): SharedCachedRead<A, R> {
  const fresh = singleFlight(keyParts.join(','), read);
  // unstable_cache fixes its window when it is made, and each entry's window
  // depends on its arguments, so it is made per call. It keys an entry on the
  // function, the key parts and the arguments, never the window, so a call
  // still finds what an earlier call with the same arguments stored.
  const cachedFor = (args: A) =>
    unstable_cache(fresh, [...keyParts], { revalidate: jitteredRevalidateSeconds(revalidateSeconds, keyParts, args) });
  const throughCache = async (...args: A): Promise<R> => {
    try {
      return await cachedFor(args)(...args);
    } catch (error) {
      if (!isDataCacheUnavailable(error)) throw error;
      warnNoDataCache(keyParts);
      return fresh(...args);
    }
  };
  return Object.assign(throughCache, { fresh });
}
