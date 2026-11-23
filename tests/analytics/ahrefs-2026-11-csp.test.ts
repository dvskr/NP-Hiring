/**
 * The Content-Security-Policy admits Ahrefs Web Analytics and nothing wider:
 * its script from analytics.ahrefs.com, and its events to the same host
 * (analytics.js posts to its own origin's /api/event and /api/error). No
 * other Ahrefs host and no wildcard.
 *
 * The policy is built per request in middleware.ts, so this drives the real
 * middleware() with a real NextRequest for a public page, on the live host
 * and on localhost (whose policy drops upgrade-insecure-requests). The
 * Supabase session refresh and the rate limiter are stubbed, as in
 * tests/regressions/middleware-ai-app-paths.test.ts; nothing reaches the network.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const { updateSession, rateLimit } = vi.hoisted(() => ({
    updateSession: vi.fn(),
    rateLimit: vi.fn(),
}));

vi.mock('@/lib/supabase/middleware', () => ({ updateSession }));
vi.mock('@/lib/rate-limit', () => ({
    rateLimit,
    RATE_LIMITS: {
        publicDetail: { limit: 240, windowSeconds: 60 },
        publicListing: { limit: 120, windowSeconds: 60 },
        publicCompany: { limit: 60, windowSeconds: 60 },
    },
}));

import { middleware } from '@/middleware';
import { brand } from '@/config/brand';
import { AHREFS_SCRIPT_SRC } from '@/components/AhrefsAnalytics';

const AHREFS_ORIGIN = new URL(AHREFS_SCRIPT_SRC).origin;
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36';

const ENV_KEYS = ['VERCEL_ENV', 'NEXT_PUBLIC_BASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'PROD_SUPABASE_URL', 'PROD_SUPABASE_SERVICE_ROLE_KEY'] as const;
const savedEnv = new Map<string, string | undefined>();

function directives(header: string): Map<string, string[]> {
    return new Map(
        header
            .split(';')
            .map((part) => part.trim().split(/\s+/))
            .filter((tokens) => tokens[0])
            .map(([name, ...sources]) => [name, sources]),
    );
}

/** The policy the middleware sets on a public page at this origin. */
async function policyAt(origin: string): Promise<Map<string, string[]>> {
    const url = new URL('/about', origin);
    const res = await middleware(new NextRequest(url, { headers: { host: url.host, 'user-agent': BROWSER_UA } }));
    return directives(res.headers.get('Content-Security-Policy') ?? '');
}

beforeEach(() => {
    for (const key of ENV_KEYS) {
        savedEnv.set(key, process.env[key]);
        delete process.env[key];
    }
    updateSession.mockReset().mockImplementation(async () => NextResponse.next());
    rateLimit.mockReset().mockResolvedValue(null);
    for (const method of ['log', 'warn', 'error'] as const) {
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

describe.each([
    ['the live site', brand.baseUrl],
    ['localhost', 'http://localhost:3100'],
])('the CSP on %s and Ahrefs Web Analytics', (_label, origin) => {
    it('is the site policy', async () => {
        const policy = await policyAt(origin);
        expect(policy.get('default-src')).toEqual(["'self'"]);
        expect(policy.get('frame-ancestors')).toEqual(["'none'"]);
    });

    it('lets the tag load its script', async () => {
        const policy = await policyAt(origin);
        expect(AHREFS_ORIGIN).toBe('https://analytics.ahrefs.com');
        expect(policy.get('script-src')).toContain(AHREFS_ORIGIN);
        expect(policy.get('script-src-elem')).toContain(AHREFS_ORIGIN);
    });

    it('lets the script send its events to the host it loads from', async () => {
        const policy = await policyAt(origin);
        expect(policy.get('connect-src')).toContain(AHREFS_ORIGIN);
    });

    it('names that one host, in those directives only, never with a wildcard', async () => {
        const policy = await policyAt(origin);
        const ahrefs = [...policy.entries()].flatMap(([name, sources]) =>
            sources.filter((source) => source.includes('ahrefs')).map((source) => `${name} ${source}`),
        );
        expect(ahrefs.sort()).toEqual(
            ['connect-src', 'script-src', 'script-src-elem'].map((name) => `${name} ${AHREFS_ORIGIN}`),
        );
    });

    it('keeps the Google Analytics and Stripe hosts beside it', async () => {
        const policy = await policyAt(origin);
        for (const name of ['script-src', 'script-src-elem']) {
            expect(policy.get(name), name).toEqual(expect.arrayContaining(['https://www.googletagmanager.com', 'https://js.stripe.com']));
        }
        expect(policy.get('connect-src')).toEqual(
            expect.arrayContaining(['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com', 'https://api.stripe.com']),
        );
    });
});
