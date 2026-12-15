/**
 * The 503 the job and company gates in middleware.ts answer when their
 * database check cannot finish carries no noindex.
 *
 * On the sister boards Search Console and Ahrefs recorded live job URLs from
 * the sitemap as "Excluded by 'noindex' tag" after one such timeout. A 503 is
 * never indexed anyway: the status plus Retry-After is the whole message, try
 * again later, nothing is gone. The boards dropped the noindex on 2026-12-15;
 * this board carried the same code (2027 refresh small fixes,
 * tmp/2027-refresh/build/BRIEF-BUILD.md in the PMHNP repo).
 *
 * Driven through the real middleware() with a real NextRequest; the Supabase
 * REST lookups go to a mocked fetch and nothing reaches the network. Each
 * case uses its own URL because the gates keep an in-process verdict cache.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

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

import { middleware } from '@/middleware';
import { brand } from '@/config/brand';

const HOST = new URL(brand.baseUrl).hostname;
const SUPABASE = 'https://db.example.supabase.co';
const ENV_KEYS = ['VERCEL_ENV', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'PROD_SUPABASE_URL', 'PROD_SUPABASE_SERVICE_ROLE_KEY'] as const;
const savedEnv = new Map<string, string | undefined>();

function request(pathname: string): NextRequest {
    return new NextRequest(`https://${HOST}${pathname}`, {
        headers: { host: HOST, 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' },
    });
}

async function expectPlain503(res: Response): Promise<void> {
    expect(res.status).toBe(503);
    expect(res.headers.get('retry-after')).toBe('300');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('content-type')).toBe('text/html');
    expect(res.headers.get('x-robots-tag')).toBeNull();
    const html = await res.text();
    expect(html).toContain('503 Service Unavailable');
    expect(html).not.toMatch(/<meta[^>]+name="robots"/i);
    expect(html).not.toMatch(/noindex/i);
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
});

afterEach(() => {
    vi.restoreAllMocks();
    for (const [key, value] of savedEnv) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
    }
    savedEnv.clear();
});

describe('the gates\' 503 says "try again later" and nothing about indexing', () => {
    it('a job whose lookup fails outright', async () => {
        vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
        await expectPlain503(await middleware(request('/jobs/family-nurse-practitioner-00000000-0000-4000-8000-000000000503')));
    });

    it('a company page whose lookup fails outright', async () => {
        vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
        await expectPlain503(await middleware(request('/companies/unreachable%20clinic')));
    });
});
