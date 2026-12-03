/**
 * IndexNow key round trip: whatever lib/indexnow.ts submits, the site must
 * serve at the keyLocation it submits.
 *
 * A search engine accepts a submission only when it can fetch the request's
 * keyLocation and read back exactly the request's key. On 2026-11-23 a
 * manual ping answered 422: the key file committed under public/ held a key
 * the engines did not accept, while the accepted key lived only in the
 * Vercel environment. The served file and the submitted key must therefore
 * come from the same environment variable through the same resolver, and
 * whitespace or a trailing slash in the environment must not split them
 * (a value pasted with a trailing newline used to reach the request body
 * untrimmed while the key file trimmed it).
 *
 * Each case drives the real pingIndexNow with a mocked fetch, then sends the
 * submitted keyLocation through the real middleware() and compares the body
 * it serves with the submitted key. Nothing reaches the network.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { brand } from '@/config/brand';

vi.mock('@/lib/supabase/middleware', () => ({
    updateSession: vi.fn(async () => NextResponse.next()),
}));
vi.mock('@/lib/rate-limit', () => ({
    rateLimit: vi.fn(async () => null),
    RATE_LIMITS: {
        publicDetail: { limit: 240, windowSeconds: 60 },
        publicListing: { limit: 120, windowSeconds: 60 },
        publicCompany: { limit: 60, windowSeconds: 60 },
    },
}));

/** Mixed case on purpose: the key path is answered before the case-fold redirect. */
const KEY = 'Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56';
const OTHER_KEY = 'ffffeeeeddddccccbbbbaaaa99998888';
/** The protocol's key format: 8 to 128 characters of letters, digits and hyphens. */
const PROTOCOL_KEY = /^[A-Za-z0-9-]{8,128}$/;
const ORIGIN = new URL(brand.baseUrl).origin;

const ENV_KEYS = ['INDEXNOW_KEY', 'INDEXNOW_API_KEY', 'NEXT_PUBLIC_BASE_URL', 'VERCEL_ENV'] as const;
type EnvKey = (typeof ENV_KEYS)[number];
const savedEnv = new Map<EnvKey, string | undefined>();

function setEnv(values: Partial<Record<EnvKey, string>>): void {
    for (const key of ENV_KEYS) delete process.env[key];
    for (const [key, value] of Object.entries(values)) process.env[key] = value;
}

interface SubmittedBody {
    host: string;
    key: string;
    keyLocation: string;
    urlList: string[];
}

/** Runs the real pinger once and returns the JSON body it posted. */
async function submitOnce(): Promise<{ body: SubmittedBody | null; ok: boolean; reason?: string }> {
    vi.resetModules();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 200 }));
    const { pingIndexNow } = await import('@/lib/indexnow');
    const result = await pingIndexNow([`${ORIGIN}/jobs/example-role`, `${ORIGIN}/blog/example-post`]);
    const call = fetchMock.mock.calls[0];
    const body = call ? (JSON.parse(String(call[1]?.body)) as SubmittedBody) : null;
    fetchMock.mockRestore();
    return { body, ok: result.ok, reason: result.reason };
}

/** What the real middleware serves for a URL, fetched the way an engine would. */
async function fetchFromSite(url: string): Promise<{ status: number; type: string | null; text: string; location: string | null }> {
    const { middleware } = await import('@/middleware');
    const target = new URL(url);
    const res = await middleware(new NextRequest(target, {
        method: 'GET',
        headers: { host: target.host, 'user-agent': 'Mozilla/5.0 (compatible; bingbot/2.0)' },
    }));
    return {
        status: res.status,
        type: res.headers.get('content-type'),
        text: await res.text(),
        location: res.headers.get('location'),
    };
}

beforeEach(() => {
    for (const key of ENV_KEYS) savedEnv.set(key, process.env[key]);
    for (const method of ['log', 'info', 'warn', 'error'] as const) {
        vi.spyOn(console, method).mockImplementation(() => undefined);
    }
});

afterEach(() => {
    vi.restoreAllMocks();
    for (const [key, value] of savedEnv) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
    }
    savedEnv.clear();
});

const VALID_CASES: ReadonlyArray<{ name: string; env: Partial<Record<EnvKey, string>> }> = [
    { name: 'INDEXNOW_KEY alone', env: { INDEXNOW_KEY: KEY } },
    { name: 'INDEXNOW_API_KEY alone', env: { INDEXNOW_API_KEY: KEY } },
    { name: 'both names, different values (INDEXNOW_KEY wins)', env: { INDEXNOW_KEY: KEY, INDEXNOW_API_KEY: OTHER_KEY } },
    { name: 'a value pasted with a trailing newline', env: { INDEXNOW_KEY: `${KEY}\n` } },
    { name: 'a value with spaces around it', env: { INDEXNOW_KEY: `  ${KEY}  ` } },
    { name: 'a base URL with a trailing slash', env: { INDEXNOW_KEY: KEY, NEXT_PUBLIC_BASE_URL: `${ORIGIN}/` } },
    { name: 'a base URL with whitespace around it', env: { INDEXNOW_KEY: KEY, NEXT_PUBLIC_BASE_URL: ` ${ORIGIN}\n` } },
    { name: 'production', env: { INDEXNOW_KEY: KEY, VERCEL_ENV: 'production' } },
];

describe('the key the pinger submits is the key the site serves at keyLocation', () => {
    for (const { name, env } of VALID_CASES) {
        it(name, async () => {
            setEnv(env);
            const { body, ok } = await submitOnce();

            expect(ok).toBe(true);
            expect(body).not.toBeNull();
            const submitted = body as SubmittedBody;
            expect(submitted.key).toBe(KEY);
            expect(submitted.key).toMatch(PROTOCOL_KEY);

            // The key file sits at the root of the submitting host, and every
            // URL in the batch belongs to that host.
            const location = new URL(submitted.keyLocation);
            expect(location.host).toBe(submitted.host);
            expect(location.pathname).toBe(`/${submitted.key}.txt`);
            expect(submitted.keyLocation).toBe(`${location.origin}/${submitted.key}.txt`);
            for (const url of submitted.urlList) expect(new URL(url).host).toBe(submitted.host);

            const served = await fetchFromSite(submitted.keyLocation);
            expect(served.status).toBe(200);
            expect(served.location).toBeNull();
            expect(served.type).toMatch(/^text\/plain/);
            expect(served.text).toBe(submitted.key);
        });
    }
});

describe('a key the protocol would reject is never submitted or served', () => {
    const INVALID: ReadonlyArray<{ name: string; value: string }> = [
        { name: 'too short', value: 'abc123' },
        { name: 'a path', value: '../etc/passwd-key' },
        { name: 'an inner space', value: 'abcd1234 efgh5678' },
        { name: 'only whitespace', value: '   \n' },
    ];

    for (const { name, value } of INVALID) {
        it(name, async () => {
            setEnv({ INDEXNOW_KEY: value });
            const { body, ok, reason } = await submitOnce();
            expect(body).toBeNull();
            expect(ok).toBe(false);
            expect(reason).toBe('no_key');

            // A blank value names no file at all; any other refused value
            // must not be echoed back as a key file.
            const candidate = value.trim();
            if (candidate) {
                const served = await fetchFromSite(`${ORIGIN}/${encodeURIComponent(candidate)}.txt`);
                expect(served.text).not.toBe(candidate);
            }
        });
    }
});

describe('one resolver for both sides', () => {
    it('the served path and the submitted location are built by lib/indexnow-key-file.ts', async () => {
        const keyFile = await import('@/lib/indexnow-key-file');
        expect(keyFile.indexNowKeyLocation(`${ORIGIN}/`, KEY)).toBe(`${ORIGIN}/${KEY}.txt`);
        expect(keyFile.indexNowKeyLocation(` ${ORIGIN}/some/path?x=1 `, KEY)).toBe(`${ORIGIN}/${KEY}.txt`);
        expect(keyFile.matchIndexNowKeyPath(new URL(keyFile.indexNowKeyLocation(ORIGIN, KEY)).pathname, { INDEXNOW_KEY: ` ${KEY}\n` })).toBe(KEY);
    });
});
