/**
 * pg Pool sizing for lib/prisma.ts (P10 platform-routing-db #1).
 *
 * The pool used to be hard-coded to `max: 2` with a 10 s connect timeout
 * (the serverless default is 5 since 2026-12-11, see SERVERLESS_POOL_MAX).
 * That size was chosen for Vercel serverless, where every function instance
 * owns its own Pool and a crawl burst can spin up 50 to 100 instances (with
 * max=10 that produced 500 to 1000 client connections to PgBouncer and
 * EMAXCONN, observed 2026-04-30). On a LONG-LIVED server (`next start`,
 * a container, a VM) there is exactly one Pool for the whole process, so two
 * connections serialize every request: four concurrent /jobs visits (each
 * firing /api/jobs twice plus a slow /api/jobs/filter-counts) queued behind
 * each other and 12 of 16 calls died with "timeout exceeded when trying to
 * connect" (pg's connectionTimeoutMillis also bounds the wait for a free
 * pool slot).
 *
 * Resolution order:
 *   1. DATABASE_POOL_MAX / DATABASE_POOL_CONNECT_TIMEOUT_MS when set to a
 *      valid positive integer (clamped to a sane ceiling).
 *   2. Otherwise a runtime default: small pool + short wait on serverless
 *      (unchanged from before), larger pool + longer queue on long-lived
 *      servers.
 *
 * Pure (env in, config out) so it is unit-testable without opening a pool.
 */

export interface PoolSizing {
    max: number;
    connectionTimeoutMillis: number;
    idleTimeoutMillis: number;
    allowExitOnIdle: boolean;
    runtime: 'serverless' | 'long-lived';
}

type Env = Readonly<Record<string, string | undefined>>;

// 5 since 2026-12-11 (was 3 from 2026-11-23, and 2 before that). Under Fluid
// compute one instance serves many requests at once and they all share its
// pool, and the listing facts read alone (a count, up to 2000 rows and the pay
// benchmark, side by side) used all 3 slots: every other read on the instance,
// background cache refreshes included, queued for a slot, and some waited long
// enough to fail with "timeout exceeded when trying to connect". The database
// is now the Supabase Small compute size, whose pooler allows about 400
// clients: instances x max must stay under it, and EMAXCONN is the error to
// watch. The edge firewall and the job page's daily caches keep the instance
// count down. Override with DATABASE_POOL_MAX without a code change.
export const SERVERLESS_POOL_MAX = 5;
export const LONG_LIVED_POOL_MAX = 10;
export const POOL_MAX_CEILING = 50;

export const SERVERLESS_CONNECT_TIMEOUT_MS = 10_000;
export const LONG_LIVED_CONNECT_TIMEOUT_MS = 30_000;
export const CONNECT_TIMEOUT_CEILING_MS = 120_000;

// 30 s while `next build` renders pages (Next sets NEXT_PHASE for the build
// and the workers it starts): nobody waits for an answer then, and a read that
// gives up leaves the page without its data until it is rendered again. The
// build of 2026-12-02 (4dbc647) logged three connect timeouts at 10 s on two
// category landings. The sister board has used the same 30 s build wait since
// its own build flake.
export const BUILD_CONNECT_TIMEOUT_MS = 30_000;

/** True while `next build` renders pages. */
export function isBuildPhase(env: Env): boolean {
    return env.NEXT_PHASE === 'phase-production-build';
}

// 5 s on serverless since 2026-11-29 (was 20 s on both). Under Fluid compute
// an instance is suspended between requests and pg's idle timer does not run
// while it is, so an idle connection stayed open at the Supabase pooler until
// the instance was discarded. attachDatabasePool (lib/prisma.ts) keeps the
// instance running this long after a query, so the timer fires and the
// connection closes; Vercel recommends a short timeout for that. A long-lived
// server is never suspended and keeps its warm connections longer.
export const SERVERLESS_IDLE_TIMEOUT_MS = 5_000;
export const LONG_LIVED_IDLE_TIMEOUT_MS = 20_000;

/** True when the process runs as a per-invocation serverless function. */
export function isServerlessRuntime(env: Env): boolean {
    return Boolean(
        env.VERCEL ||
        env.AWS_LAMBDA_FUNCTION_NAME ||
        env.NETLIFY ||
        env.FUNCTION_TARGET ||
        env.K_SERVICE,
    );
}

/** Parses a positive integer env value; anything else yields undefined. */
function parsePositiveInt(raw: string | undefined, ceiling: number): number | undefined {
    if (raw === undefined) return undefined;
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return undefined;
    const value = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(value) || value < 1) return undefined;
    return Math.min(value, ceiling);
}

export function resolvePoolSizing(env: Env): PoolSizing {
    const serverless = isServerlessRuntime(env);
    return {
        max:
            parsePositiveInt(env.DATABASE_POOL_MAX, POOL_MAX_CEILING) ??
            (serverless ? SERVERLESS_POOL_MAX : LONG_LIVED_POOL_MAX),
        connectionTimeoutMillis:
            parsePositiveInt(env.DATABASE_POOL_CONNECT_TIMEOUT_MS, CONNECT_TIMEOUT_CEILING_MS) ??
            (isBuildPhase(env)
                ? BUILD_CONNECT_TIMEOUT_MS
                : serverless
                  ? SERVERLESS_CONNECT_TIMEOUT_MS
                  : LONG_LIVED_CONNECT_TIMEOUT_MS),
        idleTimeoutMillis: serverless ? SERVERLESS_IDLE_TIMEOUT_MS : LONG_LIVED_IDLE_TIMEOUT_MS,
        // Serverless instances must be allowed to exit with idle clients; a
        // long-lived server keeps its warm connections.
        allowExitOnIdle: serverless,
        runtime: serverless ? 'serverless' : 'long-lived',
    };
}
