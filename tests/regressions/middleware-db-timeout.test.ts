/**
 * Every database lookup middleware.ts makes before a page renders carries a
 * time limit (lib/edge-db-timeout.ts), and a lookup that runs past it is
 * answered like any other failed lookup.
 *
 * Before this, the lookups had no limit: when the database was slow, a job
 * page request (Googlebot's included) waited until the platform gave up,
 * instead of getting the 503 with Retry-After the job gate answers on purpose.
 *
 * Driven through the real middleware() with a real NextRequest. The Supabase
 * REST lookups go to a mocked fetch that never answers on its own and fails
 * only when its abort signal fires, which is what a hung database looks like
 * from here. AbortSignal.timeout is replaced by an already-expired signal so
 * no test waits four seconds. Each case uses its own URL because the gates
 * keep an in-process verdict cache.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { readCode } from '../helpers/source';

vi.mock('@/lib/supabase/middleware', () => ({
    updateSession: vi.fn(async () => NextResponse.next()),
}));
vi.mock('@/lib/rate-limit', () => ({
    rateLimit: vi.fn(async () => null),
    rateLimitShared: vi.fn(async () => null),
    RATE_LIMITS: {
        publicDetail: { limit: 240, windowSeconds: 60 },
        publicListing: { limit: 120, windowSeconds: 60 },
        publicCompany: { limit: 60, windowSeconds: 60 },
    },
}));

import { middleware } from '@/middleware';
import { brand } from '@/config/brand';
import { EDGE_DB_TIMEOUT_MS } from '@/lib/edge-db-timeout';
import { fetchTwinRedirect } from '@/lib/paid-post-twin-edge';

const HOST = new URL(brand.baseUrl).hostname;
const SUPABASE = 'https://db.example.supabase.co';
const ENV_KEYS = ['VERCEL_ENV', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'PROD_SUPABASE_URL', 'PROD_SUPABASE_SERVICE_ROLE_KEY'] as const;
const savedEnv = new Map<string, string | undefined>();

function request(pathname: string): NextRequest {
    return new NextRequest(`https://${HOST}${pathname}`, {
        headers: { host: HOST, 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' },
    });
}

/** A fetch that hangs like a stalled database and fails only through its signal. */
function hungFetch(): ReturnType<typeof vi.fn> {
    return vi.fn((_url: unknown, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) return; // no limit: hangs for ever, and the test times out
        if (signal.aborted) {
            reject(signal.reason);
            return;
        }
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }));
}

beforeEach(() => {
    for (const key of ENV_KEYS) {
        savedEnv.set(key, process.env[key]);
        delete process.env[key];
    }
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE;
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
    for (const method of ['log', 'warn', 'error'] as const) {
        vi.spyOn(console, method).mockImplementation(() => undefined);
    }
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(
        () => AbortSignal.abort(new DOMException('The operation timed out.', 'TimeoutError')),
    );
});

afterEach(() => {
    vi.restoreAllMocks();
    for (const [key, value] of savedEnv) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
    }
    savedEnv.clear();
});

describe('a database lookup that runs past the limit', () => {
    it('the limit is a few seconds: far above a healthy lookup, far below the platform limit', () => {
        expect(EDGE_DB_TIMEOUT_MS).toBeGreaterThanOrEqual(2_000);
        expect(EDGE_DB_TIMEOUT_MS).toBeLessThanOrEqual(8_000);
    });

    it('a job page answers 503 with Retry-After at once, without noindex', async () => {
        const fetchMock = hungFetch();
        vi.spyOn(globalThis, 'fetch').mockImplementation(fetchMock as unknown as typeof fetch);

        const res = await middleware(request('/jobs/family-nurse-practitioner-00000000-0000-4000-8000-0000000004e1'));

        expect(res.status).toBe(503);
        expect(res.headers.get('retry-after')).toBe('300');
        expect(res.headers.get('cache-control')).toBe('no-store');
        expect(res.headers.get('x-robots-tag')).toBeNull();
        expect(AbortSignal.timeout).toHaveBeenCalledWith(EDGE_DB_TIMEOUT_MS);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('a company page answers 503 with Retry-After at once', async () => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(hungFetch() as unknown as typeof fetch);

        const res = await middleware(request('/companies/slow%20database%20clinic'));

        expect(res.status).toBe(503);
        expect(res.headers.get('retry-after')).toBe('300');
    });

    it('the paid-post twin lookup gives up and lets the page render', async () => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(hungFetch() as unknown as typeof fetch);

        const path = await fetchTwinRedirect({
            supabaseUrl: SUPABASE,
            supabaseKey: 'test-service-role',
            twinId: '00000000-0000-4000-8000-0000000004e2',
            validUntil: Date.now() + 60_000,
        });

        expect(path).toBeNull();
    });
});

describe('no database lookup in middleware.ts goes without the limit', () => {
    it('every fetch call passes signal: edgeDbSignal()', () => {
        const src = readCode('middleware.ts');
        const fetchCalls = src.match(/\bawait fetch\(/g) ?? [];
        const limited = src.match(/signal: edgeDbSignal\(\)/g) ?? [];
        expect(fetchCalls.length).toBeGreaterThan(0);
        expect(limited.length).toBe(fetchCalls.length);
    });
});
