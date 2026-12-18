/**
 * The admin switch for the no-account note (lib/auth/no-account-note-switch.ts)
 * reads OFF until an admin turns it on.
 *
 * Before 2026-12-17 it read ON whenever its key was missing, so anything
 * wired to it would have started on without anyone choosing it. Now the key
 * holds 'on' only after an admin sets it, and everything else reads as off: a
 * missing key, any other value (the old 'off' included), no store outside
 * production until set, and a read that fails or does not answer in time.
 * Turning it off deletes the key. In production with no store, reads are off
 * and a set throws, which the admin route
 * (app/api/admin/no-account-note/route.ts) answers with a 503.
 *
 * Redis is an in-memory fake. The module keeps its client in a module
 * variable, so each case loads a fresh copy after setting its env.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
    const store = new Map<string, unknown>();
    const state = { readFails: false, readHangs: false };
    /** The config of every client the module made, and every key it read. */
    const clients: unknown[] = [];
    const reads: string[] = [];
    const warn = vi.fn();
    class FakeRedis {
        constructor(config: unknown) {
            clients.push(config);
        }
        get(key: string): Promise<unknown> {
            reads.push(key);
            if (state.readFails) return Promise.reject(new Error('ERR max requests limit exceeded'));
            if (state.readHangs) return new Promise<never>(() => {});
            return Promise.resolve(store.has(key) ? store.get(key) : null);
        }
        async set(key: string, value: unknown): Promise<'OK'> {
            store.set(key, value);
            return 'OK';
        }
        async del(key: string): Promise<number> {
            return store.delete(key) ? 1 : 0;
        }
    }
    return { store, state, clients, reads, warn, FakeRedis };
});

vi.mock('@upstash/redis', () => ({ Redis: fake.FakeRedis }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: fake.warn, error: vi.fn(), debug: vi.fn() } }));

type SwitchModule = typeof import('@/lib/auth/no-account-note-switch');

/** A fresh copy of the module, so it reads the env of the case and keeps no client or local value from the one before. */
async function loadSwitch(): Promise<SwitchModule> {
    vi.resetModules();
    return import('@/lib/auth/no-account-note-switch');
}

function withoutStore(nodeEnv: 'development' | 'production'): void {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', undefined);
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', undefined);
    vi.stubEnv('NODE_ENV', nodeEnv);
}

beforeEach(() => {
    fake.store.clear();
    fake.clients.length = 0;
    fake.reads.length = 0;
    fake.state.readFails = false;
    fake.state.readHangs = false;
    // A store unless a case takes it away.
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example.test');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test-token');
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe('with a store', () => {
    it('reads off while the key is missing', async () => {
        const sw = await loadSwitch();

        expect(await sw.isNoAccountNoteOn()).toBe(false);
        // Read from the store, not the no-store fallback, which is also off.
        expect(fake.clients).toHaveLength(1);
        expect(fake.reads).toEqual([sw.NO_ACCOUNT_NOTE_SWITCH_KEY]);
    });

    it("reads on when the key holds 'on'", async () => {
        const sw = await loadSwitch();
        fake.store.set(sw.NO_ACCOUNT_NOTE_SWITCH_KEY, 'on');

        expect(await sw.isNoAccountNoteOn()).toBe(true);
    });

    // 'off' is what the old code wrote to turn the note off. The real client
    // parses what it reads as JSON, so a stored 'true' comes back as the
    // boolean true and a stored '1' as the number 1.
    it.each<unknown>(['off', 'ON', 'On', ' on', 'on ', 'true', 'yes', '1', '', true, 1])(
        'reads off when the key holds %j',
        async (value) => {
            const sw = await loadSwitch();
            fake.store.set(sw.NO_ACCOUNT_NOTE_SWITCH_KEY, value);

            expect(await sw.isNoAccountNoteOn()).toBe(false);
        },
    );

    it("set(true) stores 'on', and the next read is on", async () => {
        const sw = await loadSwitch();

        await sw.setNoAccountNoteOn(true);

        expect(fake.store.get(sw.NO_ACCOUNT_NOTE_SWITCH_KEY)).toBe('on');
        expect(await sw.isNoAccountNoteOn()).toBe(true);
    });

    it('set(false) deletes the key, and the next read is off', async () => {
        const sw = await loadSwitch();
        await sw.setNoAccountNoteOn(true);

        await sw.setNoAccountNoteOn(false);

        // Deleted, not overwritten with 'off' or anything else.
        expect([...fake.store.keys()]).toEqual([]);
        expect(await sw.isNoAccountNoteOn()).toBe(false);
    });

    it('reads off when the read fails, even with the key on, and logs the failure', async () => {
        const sw = await loadSwitch();
        fake.store.set(sw.NO_ACCOUNT_NOTE_SWITCH_KEY, 'on');
        fake.state.readFails = true;

        await expect(sw.isNoAccountNoteOn()).resolves.toBe(false);
        expect(fake.warn).toHaveBeenCalledTimes(1);
    });

    it('reads off when the read has no answer within its time limit, even with the key on', async () => {
        const sw = await loadSwitch();
        fake.store.set(sw.NO_ACCOUNT_NOTE_SWITCH_KEY, 'on');
        fake.state.readHangs = true;
        vi.useFakeTimers();

        const read = sw.isNoAccountNoteOn();
        await vi.advanceTimersByTimeAsync(2_000);

        await expect(read).resolves.toBe(false);
        expect(fake.warn).toHaveBeenCalledTimes(1);
    });
});

describe('without a store (no UPSTASH env)', () => {
    it('outside production reads off by default, then follows set in memory', async () => {
        withoutStore('development');
        const sw = await loadSwitch();

        expect(await sw.isNoAccountNoteOn()).toBe(false);
        await sw.setNoAccountNoteOn(true);
        expect(await sw.isNoAccountNoteOn()).toBe(true);
        await sw.setNoAccountNoteOn(false);
        expect(await sw.isNoAccountNoteOn()).toBe(false);
        expect(fake.clients).toEqual([]);
    });

    it('in production reads off, and a set throws instead of claiming to have saved', async () => {
        withoutStore('production');
        const sw = await loadSwitch();

        expect(await sw.isNoAccountNoteOn()).toBe(false);
        await expect(sw.setNoAccountNoteOn(true)).rejects.toThrow();
        expect(await sw.isNoAccountNoteOn()).toBe(false);
        await expect(sw.setNoAccountNoteOn(false)).rejects.toThrow();
        expect(fake.clients).toEqual([]);
    });
});
