/**
 * Self-chaining dispatch for the aggregate-pseo cron (F7 fix, complement).
 *
 * The persisted cursor (./cursor) is the primary coverage mechanism — it
 * guarantees forward progress across scheduled runs even when everything
 * else fails. Chaining is the accelerator: after a batch finishes with
 * cities still remaining in the current rotation, fire a follow-up request
 * to this same route (authorized with CRON_SECRET) so a single scheduled
 * run walks the whole city list. Without it, 4,135 cities at 200 per
 * 6-hourly run would take ~5 days per rotation and could never stay inside
 * the 36h sitemap staleness window.
 */
import { after } from 'next/server'
import { getBaseUrl } from '@/lib/env'

/**
 * Hard cap on chain depth, under the platform's own. Vercel answers the tenth
 * nested call a deployment makes to itself with HTTP 508 (Loop Detected): on
 * 2026-11-27 the chain was refused at offset 2000 and on 2026-11-28 at offset
 * 3000, each the tenth link of its run. So a run stops after nine links (ten
 * batches, 2,000 cities) and the persisted cursor carries the rotation into
 * the next scheduled run. At two runs a day a full rotation of 4,135 cities
 * takes about a day, inside the 36 h staleness window. The cap also keeps
 * runaway recursion impossible if the cursor math ever regresses.
 */
export const MAX_CHAIN_DEPTH = 9

/** The status the platform answers a chain link it will not run (see MAX_CHAIN_DEPTH). */
const LOOP_DETECTED = 508

/**
 * How long the dispatching invocation waits for the follow-up request to be
 * accepted. The client side aborts after this — the downstream serverless
 * invocation keeps running once started, and waiting for its full response
 * (~250s per batch) would blow this function's own maxDuration.
 */
const CHAIN_DISPATCH_TIMEOUT_MS = 10_000

interface ChainArgs {
    /** Where the next link should start (0 = rotation complete, no chain). */
    nextOffset: number
    /** Depth of the CURRENT invocation (0 = scheduled entry run). */
    chainDepth: number
}

function errorName(error: unknown): string {
    if (error && typeof error === 'object' && 'name' in error) {
        return String((error as { name?: unknown }).name)
    }
    return ''
}

/**
 * Dispatch the next chain link. Returns true when a follow-up request was
 * scheduled, false when chaining is not possible or not needed. Never
 * throws — a failed dispatch just means the persisted cursor resumes the
 * rotation on the next scheduled run.
 */
export function dispatchSelfChain({ nextOffset, chainDepth }: ChainArgs): boolean {
    const cronSecret = process.env.CRON_SECRET
    if (!cronSecret) {
        console.warn('[pseo-agg] CRON_SECRET not set — skipping self-chain; cursor resumes next scheduled run')
        return false
    }
    if (nextOffset <= 0) return false // rotation complete — next scheduled run restarts at 0
    if (chainDepth >= MAX_CHAIN_DEPTH) {
        console.warn(`[pseo-agg] Chain depth cap ${MAX_CHAIN_DEPTH} reached — cursor at ${nextOffset} resumes next scheduled run`)
        return false
    }

    // mode=city: chained links skip Phase 1 (setting-state already refreshed
    // by the scheduled entry run) so the full time budget goes to cities.
    const url = `${getBaseUrl()}/api/cron/aggregate-pseo?offset=${nextOffset}&mode=city&chain=${chainDepth + 1}`

    // after() keeps the invocation alive until the dispatch settles — a bare
    // fire-and-forget fetch can be frozen with the function once the response
    // is returned (same pattern as the messaging routes).
    after(
        fetch(url, {
            method: 'GET',
            headers: { authorization: `Bearer ${cronSecret}` },
            cache: 'no-store',
            signal: AbortSignal.timeout(CHAIN_DISPATCH_TIMEOUT_MS),
        })
            .then((res) => {
                if (res.status === LOOP_DETECTED) {
                    // The platform's depth limit, not a fault: the cursor
                    // resumes this offset on the next scheduled run.
                    console.warn(`[pseo-agg] Chain link to offset ${nextOffset} refused by the platform's loop limit (HTTP 508); the cursor resumes it next scheduled run`)
                } else if (!res.ok) {
                    console.error(`[pseo-agg] Chain link to offset ${nextOffset} rejected: HTTP ${res.status}`)
                }
            })
            .catch((error: unknown) => {
                // TimeoutError is the expected steady state: we only wait long
                // enough for the request to reach the platform, not for the
                // downstream batch (~250s) to finish. The downstream serverless
                // invocation continues after the client-side abort.
                const name = errorName(error)
                if (name === 'TimeoutError' || name === 'AbortError') return
                console.error(`[pseo-agg] Chain link to offset ${nextOffset} failed to dispatch:`, error)
            }),
    )

    return true
}
