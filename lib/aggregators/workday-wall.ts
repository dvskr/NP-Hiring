/**
 * Workday's browser check: the walled-employer marker (2026-12-16).
 *
 * Some Workday servers answer the importer's job search with HTTP 429 and a
 * "Security Check: Enable JavaScript and cookies" page, for every search word
 * on every run. Real visitors pass that check, so the postings still work for
 * them. We do not try to get past it (no browser-like headers, no other user
 * agents, no proxies): an employer whose search answers 429 is WALLED for the
 * run, and the presence check holds its published postings until their own
 * expiry (FetchOptions.onWalled, lib/health/source-presence.ts).
 *
 * A walled employer is asked once a day, not every run. A 429 sets a marker
 * with a 24 hour time to live; while it is set the adapter sends the employer
 * no request and reports it walled again, so its postings stay held. When the
 * marker expires the next run tries again.
 *
 * Without Redis, or when Redis errors or does not answer in time, the check
 * fails open: the employer is read as usual, and a 429 still walls it for that
 * run.
 *
 * The marker key carries this board's namespace (lib/redis-key.ts): the
 * Upstash database is shared with other boards, and each board decides from
 * its own answers.
 */
import { Redis } from '@upstash/redis';
import { logger } from '@/lib/logger';
import { redisKey } from '@/lib/redis-key';

/** How long a walled employer is left alone before the next try. */
export const WORKDAY_WALL_TTL_SECONDS = 24 * 60 * 60;

/** How long one marker read or write may wait for Redis before failing open. */
const WALL_STORE_TIMEOUT_MS = 2_000;

/**
 * The marker key of one Workday employer: its tenant slug, the same token as
 * in the external ids of its postings (`workday-<slug>-`).
 */
export function workdayWallKey(slug: string): string {
    return redisKey(`workday-walled:${slug}`);
}

let wallStoreClient: Redis | null = null;

/**
 * The Upstash client, created on first use; null without its settings. Every
 * call gets a fresh abort signal, so no marker read or write waits for Redis
 * longer than WALL_STORE_TIMEOUT_MS.
 */
function wallStore(): Redis | null {
    if (wallStoreClient) return wallStoreClient;
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;
    wallStoreClient = new Redis({ url, token, signal: () => AbortSignal.timeout(WALL_STORE_TIMEOUT_MS) });
    return wallStoreClient;
}

/** True while the employer's marker is set. False when it is not, and when Redis is missing or fails. */
export async function isWorkdayWalled(slug: string): Promise<boolean> {
    const store = wallStore();
    if (!store) return false;
    try {
        return (await store.exists(workdayWallKey(slug))) > 0;
    } catch (error) {
        logger.warn('[Workday] Wall marker could not be read; reading the employer as usual', { slug }, error);
        return false;
    }
}

/** Sets the employer's marker for WORKDAY_WALL_TTL_SECONDS. A failed write is logged: the next run asks again. */
export async function markWorkdayWalled(slug: string): Promise<void> {
    const store = wallStore();
    if (!store) return;
    try {
        await store.set(workdayWallKey(slug), new Date().toISOString(), { ex: WORKDAY_WALL_TTL_SECONDS });
    } catch (error) {
        logger.warn('[Workday] Wall marker could not be set; the next run asks the employer again', { slug }, error);
    }
}
