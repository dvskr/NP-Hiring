/**
 * IndexNow key-file verification (P10 platform-routing-db #2).
 *
 * IndexNow engines fetch https://<host>/<key>.txt and expect the key as the
 * body. This used to be served by app/[indexnow]/route.ts, a Route Handler
 * whose single dynamic segment matched EVERY top-level path. For any path
 * that was not the key it called notFound(), which inside a Route Handler
 * yields a 0-byte 404 with no content-type, so every mistyped top-level URL
 * (/nope, /this-page-does-not-exist) showed a blank tab instead of the
 * branded app/not-found.tsx page.
 *
 * The key file is now answered by middleware.ts for the exact key path only;
 * every other path falls through to normal routing and, when unmatched, to
 * the branded 404. Edge-safe: no Node APIs, no logger import.
 *
 * ONE KEY, ONE LOCATION (2026-12-03): this module is the only place the key
 * is read from the environment and the only place its URL is built. The
 * served file (middleware.ts) and every submission (lib/indexnow.ts, which
 * sends `key` and `keyLocation`) both go through resolveIndexNowKey and
 * indexNowKeyPath, so the two can never disagree. Before this, the pinger
 * read the variable on its own, untrimmed: a value pasted with a trailing
 * newline was submitted with the newline while this file served the trimmed
 * key, and a base URL with a trailing slash produced a "//" keyLocation. No
 * key file is committed under public/: a static file can only drift from the
 * environment (one did, and a manual ping with it answered 422 on
 * 2026-11-23). tests/regressions/indexnow-key-round-trip.test.ts drives the
 * real pinger and the real middleware against each other.
 */

type Env = Readonly<Record<string, string | undefined>>;

/** The protocol's key format: 8 to 128 characters of letters, digits and hyphens. */
const PROTOCOL_KEY = /^[A-Za-z0-9-]{8,128}$/;

/**
 * The IndexNow key from the environment: INDEXNOW_KEY, else INDEXNOW_API_KEY
 * (a blank or whitespace-only value counts as unset), trimmed, and only when
 * it has the protocol's shape. Null otherwise, which turns every submission
 * into a logged no-op and serves no key file. Anything outside the protocol's
 * character set could never be a valid key file name, so it is refused on
 * both sides rather than submitted and rejected.
 */
export function resolveIndexNowKey(env: Env): string | null {
    const key = env.INDEXNOW_KEY?.trim() || env.INDEXNOW_API_KEY?.trim() || '';
    return PROTOCOL_KEY.test(key) ? key : null;
}

/** The path the key file is served at: the site root, named after the key. */
export function indexNowKeyPath(key: string): string {
    return `/${key}.txt`;
}

/**
 * The keyLocation a submission sends: the key path on the origin of
 * `baseUrl`. Only the origin is kept, so surrounding whitespace, a trailing
 * slash or a path in the configured base URL cannot move the location away
 * from the path middleware.ts answers.
 */
export function indexNowKeyLocation(baseUrl: string, key: string): string {
    return `${new URL(baseUrl.trim()).origin}${indexNowKeyPath(key)}`;
}

/**
 * Returns the key when `pathname` is exactly `/<key>.txt` or `/<key>`
 * (the two spellings the retired route answered), else null.
 */
export function matchIndexNowKeyPath(pathname: string, env: Env): string | null {
    const key = resolveIndexNowKey(env);
    if (!key) return null;
    return pathname === indexNowKeyPath(key) || pathname === `/${key}` ? key : null;
}
