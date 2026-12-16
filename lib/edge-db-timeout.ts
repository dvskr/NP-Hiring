/**
 * Time limit for the database lookups middleware.ts makes before a page
 * renders (the closed-job gate, the city and company gates, and the paid-post
 * twin redirect in lib/paid-post-twin-edge.ts).
 *
 * Those lookups had no limit. When the database was slow, a request, and with
 * it a crawler, waited until the platform gave up, which shows up as a
 * timeout rather than as the 503 with Retry-After the job and company gates
 * answer on purpose. Four seconds is far above a healthy lookup (well under
 * half a second) and short enough that a crawler gets a quick, honest "try
 * again later" while the database recovers. Each caller keeps its own answer
 * to a failed lookup; a timeout is simply one more failed lookup.
 */
export const EDGE_DB_TIMEOUT_MS = 4_000;

/** A fresh abort signal for one lookup, aborted after EDGE_DB_TIMEOUT_MS. */
export function edgeDbSignal(): AbortSignal {
    return AbortSignal.timeout(EDGE_DB_TIMEOUT_MS);
}
