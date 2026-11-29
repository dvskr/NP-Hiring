/**
 * The pool behind lib/prisma.ts gives its connections back between requests.
 *
 * Under Fluid compute a function instance is suspended between requests, and
 * pg's idle timer does not run while it is, so an idle connection stayed open
 * at the Supabase pooler until the instance was discarded. Crawler bursts then
 * met "max client connections reached, limit: 200" and "timeout exceeded when
 * trying to connect" (2026-11-26). The pool is handed to attachDatabasePool
 * (@vercel/functions), which keeps the instance running until the idle timer
 * has closed the connection, and on serverless the idle timeout is the five
 * seconds Vercel recommends for that (lib/prisma-pool-config.ts).
 *
 * Nothing here opens a connection: the module's own pool connects on its first
 * query, and the behaviour tests run a real pg Pool, sized like it, over a
 * stand-in client.
 */
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Pool } from 'pg';
import { SERVERLESS_POOL_MAX, resolvePoolSizing } from '@/lib/prisma-pool-config';

// lib/prisma.ts is built anew several times, and each time loads the Prisma
// client, which takes seconds on a busy machine. The assertions are instant.
vi.setConfig({ testTimeout: 120_000 });

const attach = vi.hoisted(() => vi.fn());
vi.mock('@vercel/functions/db-connections', () => ({ attachDatabasePool: attach }));

const globals = globalThis as unknown as { pool?: Pool; prisma?: unknown };

/** lib/prisma.ts itself (tests/setup.ts mocks it for every test), built anew. */
async function loadPrismaModule(): Promise<Pool> {
    vi.resetModules();
    delete globals.pool;
    delete globals.prisma;
    await vi.importActual('@/lib/prisma');
    if (!globals.pool) throw new Error('lib/prisma.ts built no pool');
    return globals.pool;
}

/** Vercel sets VERCEL on every function; an empty value is a long-lived server or a script. */
function runtime(kind: 'serverless' | 'long-lived'): void {
    vi.stubEnv('VERCEL', kind === 'serverless' ? '1' : '');
}

beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
    delete globals.pool;
    delete globals.prisma;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('the pool lib/prisma.ts builds', () => {
    it('is handed to attachDatabasePool, once, on either runtime', async () => {
        for (const kind of ['serverless', 'long-lived'] as const) {
            runtime(kind);
            attach.mockClear();
            const pool = await loadPrismaModule();
            expect(pool).toBeInstanceOf(Pool);
            expect(attach.mock.calls, kind).toEqual([[pool]]);
        }
    });

    it('on serverless closes a connection after five idle seconds and never shrinks to one connection', async () => {
        runtime('serverless');
        const { options } = await loadPrismaModule();
        expect(options.idleTimeoutMillis).toBe(5_000);
        expect(options.max).toBe(SERVERLESS_POOL_MAX);
        expect(options.max).toBeGreaterThan(1);
        expect(options.allowExitOnIdle).toBe(true);
    });

    it('on a long-lived server keeps an idle connection for twenty seconds, as before', async () => {
        runtime('long-lived');
        const { options } = await loadPrismaModule();
        expect(options.idleTimeoutMillis).toBe(20_000);
        expect(options.allowExitOnIdle).toBe(false);
    });

    it('is reused, and not attached again, by a second copy of the module', async () => {
        const pool = await loadPrismaModule();
        vi.resetModules();
        await vi.importActual('@/lib/prisma');
        expect(globals.pool).toBe(pool);
        expect(attach).toHaveBeenCalledTimes(1);
    });
});

/** Stands in for a pg Client: connects and answers at once, and opens no socket. */
class StandInClient extends EventEmitter {
    _queryable = true;
    _ending = false;
    connect(done: (error?: Error) => void): void {
        done();
    }
    query(_text: unknown, _values: unknown, done: (error: Error | null, result: unknown) => void): void {
        done(null, { rows: [{ answer: 42 }] });
    }
    end(done?: () => void): void {
        this._ending = true;
        done?.();
    }
    ref(): void {}
    unref(): void {}
}

const REQUEST_CONTEXT = Symbol.for('@vercel/request-context');
const contextHolder = globalThis as unknown as Record<symbol, unknown>;

describe('attachDatabasePool on a pool sized like it', () => {
    /** A real pg Pool with the runtime's own sizing, attached by the real function. */
    async function attachedPool(kind: 'serverless' | 'long-lived'): Promise<Pool> {
        const sizing = resolvePoolSizing(kind === 'serverless' ? { VERCEL: '1' } : {});
        const { attachDatabasePool } = await vi.importActual<typeof import('@vercel/functions/db-connections')>(
            '@vercel/functions/db-connections',
        );
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
        const pool = new Pool({
            max: sizing.max,
            idleTimeoutMillis: sizing.idleTimeoutMillis,
            connectionTimeoutMillis: sizing.connectionTimeoutMillis,
            allowExitOnIdle: sizing.allowExitOnIdle,
            Client: StandInClient as never,
        });
        attachDatabasePool(pool);
        return pool;
    }

    afterEach(() => {
        vi.useRealTimers();
        delete contextHolder[REQUEST_CONTEXT];
    });

    it.each([
        ['serverless', 5_000, false],
        ['long-lived', 20_000, true],
    ] as const)('outside Vercel adds nothing to the %s pool: pg closes the idle connection itself', async (kind, idleMs, holdsProcess) => {
        vi.stubEnv('VERCEL_URL', '');
        vi.stubEnv('VERCEL_REGION', '');
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const pool = await attachedPool(kind);
        const timers = vi.spyOn(globalThis, 'setTimeout');

        expect((await pool.query('SELECT 42')).rows).toEqual([{ answer: 42 }]);

        // One timer is left, pg's own idle timer. Whether it holds the process
        // open is allowExitOnIdle's call, as it was before.
        expect(vi.getTimerCount()).toBe(1);
        expect(timers.mock.calls.at(-1)?.[1]).toBe(idleMs);
        expect((timers.mock.results.at(-1)?.value as NodeJS.Timeout).hasRef()).toBe(holdsProcess);
        expect(warn).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(idleMs);
        expect(pool.totalCount).toBe(0);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('during a Vercel build (no region) adds nothing either', async () => {
        vi.stubEnv('VERCEL_URL', 'board.example');
        vi.stubEnv('VERCEL_REGION', '');
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const pool = await attachedPool('serverless');

        await pool.query('SELECT 42');

        expect(vi.getTimerCount()).toBe(1);
        expect(warn).not.toHaveBeenCalled();
    });

    it('in a Vercel request keeps the instance running until the idle connection is closed', async () => {
        vi.stubEnv('VERCEL_URL', 'board.example');
        vi.stubEnv('VERCEL_REGION', 'iad1');
        const waitUntil = vi.fn<(held: Promise<unknown>) => void>();
        contextHolder[REQUEST_CONTEXT] = { get: () => ({ waitUntil }) };
        const pool = await attachedPool('serverless');

        await pool.query('SELECT 42');

        expect(waitUntil).toHaveBeenCalledTimes(1);
        let isHeld = true;
        void waitUntil.mock.calls[0][0].then(() => { isHeld = false; });
        await vi.advanceTimersByTimeAsync(4_999);
        expect([pool.totalCount, isHeld]).toEqual([1, true]);
        await vi.advanceTimersByTimeAsync(1);
        expect([pool.totalCount, isHeld]).toEqual([0, true]);
        await vi.advanceTimersByTimeAsync(100);
        expect([pool.totalCount, isHeld]).toEqual([0, false]);
    });

    it('on Vercel but outside any request answers the query and still closes the connection', async () => {
        vi.stubEnv('VERCEL_URL', 'board.example');
        vi.stubEnv('VERCEL_REGION', 'iad1');
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const pool = await attachedPool('serverless');

        expect((await pool.query('SELECT 42')).rows).toEqual([{ answer: 42 }]);

        expect(vi.getTimerCount()).toBe(1);
        await vi.advanceTimersByTimeAsync(5_000);
        expect(pool.totalCount).toBe(0);
    });
});
