/**
 * P10 platform-routing-db: regression guards for the seven E2E-verified
 * defects in lib/prisma.ts, the catch-all routes, the job and city sitemaps,
 * the admin layout guard and the loopback CSRF/CSP handling.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import {
    resolvePoolSizing,
    SERVERLESS_POOL_MAX,
    LONG_LIVED_POOL_MAX,
    POOL_MAX_CEILING,
    SERVERLESS_CONNECT_TIMEOUT_MS,
    LONG_LIVED_CONNECT_TIMEOUT_MS,
    SERVERLESS_IDLE_TIMEOUT_MS,
    LONG_LIVED_IDLE_TIMEOUT_MS,
} from '@/lib/prisma-pool-config';
import { matchIndexNowKeyPath, resolveIndexNowKey } from '@/lib/indexnow-key-file';
import { activeIndexableJobWhere } from '@/lib/active-job-filter';
import { canonicalActiveJobWhere } from '@/lib/canonical-counts';
import {
    isPseoStatsFresh,
    isSettingStateIndexable,
    MIN_POSTINGS_FOR_LISTING_INDEX,
    PSEO_STATS_MAX_AGE_HOURS,
    SETTING_STATE_INDEXING_ENABLED,
    shouldIndexSettingState,
    type SettingStateIndexFacts,
} from '@/lib/pseo/render-gate';
import { resolveSettingStateIndexable } from '@/lib/pseo/setting-state-template';
import { GLOBAL_EXCLUSIONS } from '@/lib/filters';
import { adminReturnPath } from '@/lib/auth/admin-return-path';
import {
    verifyCsrf,
    isLoopbackSameHostOrigin,
    hostnameFromHostHeader,
    isLoopbackHostname,
} from '@/lib/csrf';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/* ─── #1 pool sizing ───────────────────────────────────────────────────── */

describe('#1 pg pool sizing is runtime-aware', () => {
    it('long-lived server (next start) gets a larger pool and a longer queue', () => {
        const sizing = resolvePoolSizing({});
        expect(sizing.runtime).toBe('long-lived');
        expect(sizing.max).toBe(LONG_LIVED_POOL_MAX);
        expect(sizing.max).toBeGreaterThan(2);
        expect(sizing.connectionTimeoutMillis).toBe(LONG_LIVED_CONNECT_TIMEOUT_MS);
        expect(sizing.allowExitOnIdle).toBe(false);
    });

    it('serverless keeps the small per-instance pool (EMAXCONN guard)', () => {
        const sizing = resolvePoolSizing({ VERCEL: '1' });
        expect(sizing.runtime).toBe('serverless');
        expect(sizing.max).toBe(SERVERLESS_POOL_MAX);
        // Five since 2026-12-11: under Fluid compute one instance's requests
        // share its pool, and the listing facts read alone took all three
        // slots. Instances x max must stay under the Supabase pooler's
        // client cap, so a raise here is a decision, not a tweak.
        expect(sizing.max).toBe(5);
        expect(sizing.connectionTimeoutMillis).toBe(SERVERLESS_CONNECT_TIMEOUT_MS);
        expect(sizing.allowExitOnIdle).toBe(true);
        expect(resolvePoolSizing({ AWS_LAMBDA_FUNCTION_NAME: 'fn' }).max).toBe(SERVERLESS_POOL_MAX);
        // Never one: a page's parallel reads would run one after another.
        expect(SERVERLESS_POOL_MAX).toBeGreaterThan(1);
    });

    it('serverless gives an idle connection back after 5 s; a long-lived server keeps it 20 s', () => {
        expect(SERVERLESS_IDLE_TIMEOUT_MS).toBe(5_000);
        expect(LONG_LIVED_IDLE_TIMEOUT_MS).toBe(20_000);
        expect(resolvePoolSizing({ VERCEL: '1' }).idleTimeoutMillis).toBe(SERVERLESS_IDLE_TIMEOUT_MS);
        expect(resolvePoolSizing({ AWS_LAMBDA_FUNCTION_NAME: 'fn' }).idleTimeoutMillis).toBe(SERVERLESS_IDLE_TIMEOUT_MS);
        expect(resolvePoolSizing({}).idleTimeoutMillis).toBe(LONG_LIVED_IDLE_TIMEOUT_MS);
    });

    it('DATABASE_POOL_MAX / DATABASE_POOL_CONNECT_TIMEOUT_MS override, clamped', () => {
        expect(resolvePoolSizing({ VERCEL: '1', DATABASE_POOL_MAX: '4' }).max).toBe(4);
        expect(resolvePoolSizing({ DATABASE_POOL_MAX: '9999' }).max).toBe(POOL_MAX_CEILING);
        expect(resolvePoolSizing({ DATABASE_POOL_CONNECT_TIMEOUT_MS: '45000' }).connectionTimeoutMillis).toBe(45000);
    });

    it('invalid overrides fall back to the runtime default', () => {
        for (const bad of ['0', '-3', 'abc', '2.5', '', ' ']) {
            expect(resolvePoolSizing({ DATABASE_POOL_MAX: bad }).max).toBe(LONG_LIVED_POOL_MAX);
        }
    });

    it('lib/prisma.ts takes its sizing from the resolver (no hard-coded max: 2)', () => {
        const src = read('lib/prisma.ts');
        expect(src).toContain('resolvePoolSizing(process.env)');
        expect(src).not.toMatch(/max:\s*2\b/);
    });
});

/* ─── #2 / #4 no catch-all routes; IndexNow key from middleware ─────────── */

describe('#2/#4 unmatched URLs reach Next not-found handling', () => {
    it('neither catch-all route exists any more', () => {
        expect(fs.existsSync(path.join(ROOT, 'app/[indexnow]'))).toBe(false);
        expect(fs.existsSync(path.join(ROOT, 'app/[...catchall]'))).toBe(false);
        const topLevelDynamic = fs
            .readdirSync(path.join(ROOT, 'app'))
            .filter((name) => name.startsWith('['));
        expect(topLevelDynamic).toEqual([]);
    });

    it('the branded not-found page still carries an H1 and recovery links', () => {
        const src = read('app/not-found.tsx');
        expect(src).toMatch(/<h1/);
        expect(src).toMatch(/href="\/jobs"|href=\{?['"`]\/jobs/);
    });

    it('IndexNow key path matches only the exact key spellings', () => {
        const env = { INDEXNOW_KEY: 'abcDEF0123456789' };
        expect(matchIndexNowKeyPath('/abcDEF0123456789.txt', env)).toBe('abcDEF0123456789');
        expect(matchIndexNowKeyPath('/abcDEF0123456789', env)).toBe('abcDEF0123456789');
        expect(matchIndexNowKeyPath('/this-route-does-not-exist-e2e', env)).toBeNull();
        expect(matchIndexNowKeyPath('/abcdef0123456789.txt', env)).toBeNull();
        expect(matchIndexNowKeyPath('/abcDEF0123456789.txt', {})).toBeNull();
    });

    it('key env precedence and validation mirror lib/indexnow.ts', () => {
        expect(resolveIndexNowKey({ INDEXNOW_API_KEY: 'fallbackkey1' })).toBe('fallbackkey1');
        expect(resolveIndexNowKey({ INDEXNOW_KEY: 'primarykey1', INDEXNOW_API_KEY: 'other1234' })).toBe('primarykey1');
        expect(resolveIndexNowKey({ INDEXNOW_KEY: 'short' })).toBeNull();
        expect(resolveIndexNowKey({ INDEXNOW_KEY: '../etc/passwd' })).toBeNull();
    });

    it('middleware answers the key before the case-fold redirect', () => {
        const src = read('middleware.ts');
        const keyAt = src.indexOf('matchIndexNowKeyPath(pathname, process.env)');
        const caseFoldAt = src.indexOf('URL Case Normalization');
        expect(keyAt).toBeGreaterThan(-1);
        expect(keyAt).toBeLessThan(caseFoldAt);
    });
});

/* ─── #3 sitemap job filter carries GLOBAL_EXCLUSIONS ──────────────────── */

describe('#3 activeIndexableJobWhere applies the profession quarantine', () => {
    const now = new Date('2026-09-13T00:00:00Z');

    it('excludes every GLOBAL_EXCLUSIONS clause under its own NOT key', () => {
        const where = activeIndexableJobWhere(now);
        expect(where.NOT).toEqual(GLOBAL_EXCLUSIONS);
        expect(where.isPublished).toBe(true);
        expect(Array.isArray(where.OR)).toBe(true);
    });

    it('the first exclusion is the professionClass gate (other_clinical is vetoed)', () => {
        const where = activeIndexableJobWhere(now);
        const clauses = where.NOT as typeof GLOBAL_EXCLUSIONS;
        expect(JSON.stringify(clauses[0])).toContain('professionClass');
        expect(JSON.stringify(clauses[0])).toContain('other_clinical');
    });

    it('a spread with location keys keeps the exclusions', () => {
        const composed = { ...activeIndexableJobWhere(now), state: 'Texas' };
        expect(composed.NOT).toEqual(GLOBAL_EXCLUSIONS);
    });

    it('canonicalActiveJobWhere stays a superset (same exclusions)', () => {
        const canonical = canonicalActiveJobWhere(now);
        expect(canonical.NOT).toEqual(GLOBAL_EXCLUSIONS);
    });
});

/* ─── #5 setting x state sitemap threshold ─────────────────────────────── */

describe('#5 setting x state sitemap entries clear the noindex gate', () => {
    /*
     * PLAN C.2 moved the count floor out of the template and into
     * shouldIndexSettingState(), which the aggregate-pseo cron stores and
     * both sitemap routes read. The 2026-09 indexing audit (CQ-01) replaced
     * the "3 jobs plus 2 soft signals" rule with the strict gate, and FB-1
     * put every setting x state page behind SETTING_STATE_INDEXING_ENABLED.
     * The literal this used to grep for ('stats.totalJobs < 3') no longer
     * exists, so the floor is pinned on the function itself: a stronger
     * guard than the string, because it also fails if a constant moves.
     */
    const PASSING: SettingStateIndexFacts = {
        postings: 9,
        employers: 5,
        roleClusters: 6,
        topEmployerPostings: 3,
        hubIndexable: true,
        hubPostings: 30,
        postedLast30Days: 4,
    };
    const gateFacts = (over: Partial<SettingStateIndexFacts> = {}): SettingStateIndexFacts => ({ ...PASSING, ...over });

    it('the shared gate noindexes below the listing floor however rich the page is', () => {
        expect(shouldIndexSettingState(gateFacts({ postings: 0 }))).toBe(false);
        expect(shouldIndexSettingState(gateFacts({ postings: MIN_POSTINGS_FOR_LISTING_INDEX - 1, topEmployerPostings: 1 }))).toBe(false);
        expect(shouldIndexSettingState(gateFacts())).toBe(true);
        // The count alone is not enough: one employer never indexes.
        expect(shouldIndexSettingState(gateFacts({ postings: 99, employers: 1, roleClusters: 1, topEmployerPostings: 99, hubPostings: 400 }))).toBe(false);
        // Paginated views never index, so the sitemap's page-1-only URLs hold.
        expect(shouldIndexSettingState(gateFacts(), 2)).toBe(false);
    });

    it('the template resolves robots through the stored verdict and the switch, not a local count floor', () => {
        const src = read('lib/pseo/setting-state-template.tsx');
        expect(src).toContain('isSettingStateIndexable');
        expect(src).toContain('resolveSettingStateIndexable({');
        // The retired local floor must not come back alongside the gate.
        expect(src).not.toMatch(/stats\.totalJobs\s*<\s*3/);
    });

    /*
     * The defect this describe block exists for: a sitemap URL must never
     * be a page that answers noindex. Both sides read ONE row through ONE
     * function (isSettingStateIndexable), and while the FB-1 switch is off
     * neither side indexes anything. The switch is passed explicitly here
     * so the stored-verdict path stays pinned for the day it is turned on.
     */
    it('page robots and the sitemap reach the same verdict for the same PseoStats row', () => {
        const fresh = new Date(Date.now() - 60 * 60 * 1000);
        const stale = new Date(Date.now() - (PSEO_STATS_MAX_AGE_HOURS + 1) * 60 * 60 * 1000);

        expect(isPseoStatsFresh(fresh)).toBe(true);
        // Switched off (the shipped state): nothing indexes.
        expect(SETTING_STATE_INDEXING_ENABLED).toBe(false);
        expect(resolveSettingStateIndexable({ stored: { indexable: true, updatedAt: fresh }, page: 1 })).toBe(false);
        expect(isSettingStateIndexable(true)).toBe(false);

        // Switched on: the stored verdict decides, on both sides.
        expect(resolveSettingStateIndexable({ stored: { indexable: true, updatedAt: fresh }, page: 1, indexingEnabled: true })).toBe(true);
        expect(isSettingStateIndexable(true, true)).toBe(true);
        expect(resolveSettingStateIndexable({ stored: { indexable: false, updatedAt: fresh }, page: 1, indexingEnabled: true })).toBe(false);
        expect(isSettingStateIndexable(false, true)).toBe(false);

        // A stale row is dropped by the sitemap's updatedAt filter, and the
        // page fails closed at the same hour (the strict gate needs the
        // parent hub, which only the cron computes). A missing row too.
        expect(isPseoStatsFresh(stale)).toBe(false);
        expect(resolveSettingStateIndexable({ stored: { indexable: true, updatedAt: stale }, page: 1, indexingEnabled: true })).toBe(false);
        expect(resolveSettingStateIndexable({ stored: null, page: 1, indexingEnabled: true })).toBe(false);
        // Page 2 is never in the sitemap and never indexes, stored row or not.
        expect(resolveSettingStateIndexable({ stored: { indexable: true, updatedAt: fresh }, page: 2, indexingEnabled: true })).toBe(false);
    });

    // The gate is the cron's stored verdict (PseoStats.indexable, written
    // from shouldIndexSettingState), read through isSettingStateIndexable,
    // and skipped entirely while the FB-1 switch is off; both sitemap routes
    // read the flag through the same raw projection.
    for (const file of ['app/api/sitemaps/cities/[batch]/route.ts', 'app/api/sitemaps/index/route.ts']) {
        it(`${file} gates setting-state rows on the stored indexable verdict and the switch`, () => {
            const src = read(file);
            expect(src).toContain('"indexable"');
            expect(src).toContain('if (!isSettingStateIndexable(row.indexable)) continue;');
            expect(src).toContain('SETTING_STATE_INDEXING_ENABLED');
            expect(src).not.toContain('MIN_SETTING_STATE_SITEMAP_JOBS');
            // Same freshness window as resolveSettingStateIndexable (PLAN C.2).
            expect(src).toContain('pseoStatsFreshnessThreshold()');
        });
    }
});

/* ─── #6 admin deep links survive the login bounce ─────────────────────── */

describe('#6 admin layout passes a validated return path', () => {
    it('accepts plain admin paths', () => {
        expect(adminReturnPath('/admin')).toBe('/admin');
        expect(adminReturnPath('/admin/users')).toBe('/admin/users');
        expect(adminReturnPath('/admin/jobs/abc-123')).toBe('/admin/jobs/abc-123');
    });

    it('falls back to /admin for anything else', () => {
        for (const bad of [
            null, undefined, '', '/', '/login', '/administrator', '//evil.example/admin',
            '/admin//evil.example', '/admin/../login', '/admin/./x', '/admin\\evil',
            '/admin/users?x=1', '/admin/users#frag', 'https://evil.example/admin', '/admin/ ',
        ]) {
            expect(adminReturnPath(bad)).toBe('/admin');
        }
    });

    it('layout reads the middleware header and passes it to requireAdmin', () => {
        const layout = read('app/admin/layout.tsx');
        expect(layout).toMatch(/requireAdmin\(returnTo\)/);
        expect(layout).toContain('REQUEST_PATHNAME_HEADER');
        const mw = read('middleware.ts');
        // always overwritten, never appended, before updateSession forwards it
        const setAt = mw.indexOf('request.headers.set(REQUEST_PATHNAME_HEADER, pathname)');
        expect(setAt).toBeGreaterThan(-1);
        expect(setAt).toBeLessThan(mw.indexOf('await updateSession(request)'));
    });
});

/* ─── #7 loopback origins ──────────────────────────────────────────────── */

function fakeRequest(opts: { origin?: string; host: string; nextOrigin?: string }): NextRequest {
    const headers = new Headers();
    if (opts.origin) headers.set('origin', opts.origin);
    headers.set('host', opts.host);
    return {
        headers,
        method: 'POST',
        nextUrl: new URL(`${opts.nextOrigin ?? 'http://localhost:3000'}/api/jobs/filter-counts`),
    } as unknown as NextRequest;
}

describe('#7 loopback origin handling', () => {
    it('host header parsing and loopback detection are exact', () => {
        expect(hostnameFromHostHeader('127.0.0.1:3000')).toBe('127.0.0.1');
        expect(hostnameFromHostHeader('[::1]:3000')).toBe('[::1]');
        expect(hostnameFromHostHeader('LOCALHOST')).toBe('localhost');
        expect(isLoopbackHostname('127.0.0.1')).toBe(true);
        expect(isLoopbackHostname('[::1]')).toBe(true);
        expect(isLoopbackHostname('localhost.attacker.example')).toBe(false);
        expect(isLoopbackHostname(hostnameFromHostHeader('evil-localhost.com'))).toBe(false);
    });

    it('a browser on http://127.0.0.1:3000 passes CSRF when served on that host', () => {
        expect(verifyCsrf(fakeRequest({ origin: 'http://127.0.0.1:3000', host: '127.0.0.1:3000' }))).toBeNull();
        expect(verifyCsrf(fakeRequest({ origin: 'http://[::1]:3000', host: '[::1]:3000' }))).toBeNull();
    });

    it('fails closed when the loopback origin does not match the served host', () => {
        // production host: a loopback Origin must still be rejected
        const prod = verifyCsrf(fakeRequest({
            origin: 'http://127.0.0.1:3000', host: 'nphiring.com', nextOrigin: 'https://nphiring.com',
        }));
        expect(prod?.status).toBe(403);
        // different loopback port
        expect(verifyCsrf(fakeRequest({ origin: 'http://127.0.0.1:4000', host: '127.0.0.1:3000' }))?.status).toBe(403);
        // non-loopback origin claiming a loopback host
        expect(verifyCsrf(fakeRequest({ origin: 'http://evil.example', host: 'evil.example' }))?.status).toBe(403);
        expect(isLoopbackSameHostOrigin('http://127.0.0.1:3000/path', '127.0.0.1:3000')).toBe(false);
        expect(isLoopbackSameHostOrigin('file://127.0.0.1', '127.0.0.1')).toBe(false);
        expect(isLoopbackSameHostOrigin('http://127.0.0.1:3000', null)).toBe(false);
    });

    it('middleware CSP loopback check uses the exact hostname helper', () => {
        const mw = read('middleware.ts');
        expect(mw).toContain("isLoopbackHostname(hostnameFromHostHeader(request.headers.get('host')))");
        expect(mw).not.toMatch(/get\('host'\)\?\.includes\('localhost'\)/);
    });
});
