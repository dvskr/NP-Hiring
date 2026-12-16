/**
 * The reveal log (lib/candidate-phone/reveal-log.ts): each Show phone number press is rate limited per employer, by
 * the employer's user id and never an IP, and capped at a number of different job seekers a day, counted from the log
 * itself; each number shown writes one audit row, which never holds the number.
 *
 * The database is a fake that keeps the rows and honours the clauses the log uses. All fixtures are fictional.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Row { viewerId: string; candidateId: string; via: string; applicationId: string | null; createdAt: Date }

const h = vi.hoisted(() => ({
    rows: [] as Array<{ viewerId: string; candidateId: string; via: string; applicationId: string | null; createdAt: Date }>,
    locks: [] as string[],
    transactions: 0,
    checkRateLimit: vi.fn(),
}));

function matches(row: Row, where: Record<string, unknown>): boolean {
    return Object.entries(where).every(([key, cond]) => {
        if (key === 'viewerId') return row.viewerId === cond;
        if (key === 'createdAt') return row.createdAt.getTime() >= (cond as { gte: Date }).gte.getTime();
        throw new Error(`fake db: unknown reveal clause "${key}"`);
    });
}

const tx = {
    $executeRaw: vi.fn(async (_strings: TemplateStringsArray, ...values: unknown[]) => {
        h.locks.push(String(values[0]));
        return 0;
    }),
    candidatePhoneReveal: {
        findMany: vi.fn(async (args: { where: Record<string, unknown>; distinct?: string[]; select?: Record<string, boolean> }) => {
            const found = h.rows.filter((row) => matches(row, args.where));
            const unique = args.distinct?.includes('candidateId')
                ? [...new Map(found.map((row) => [row.candidateId, row])).values()]
                : found;
            return unique.map((row) => ({ candidateId: row.candidateId }));
        }),
        create: vi.fn(async (args: { data: Omit<Row, 'createdAt'> }) => {
            const row = { ...args.data, createdAt: new Date(NOW) };
            h.rows.push(row);
            return { id: `rev-${h.rows.length}` };
        }),
    },
};

vi.mock('@/lib/prisma', () => ({
    prisma: {
        $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => {
            h.transactions += 1;
            return fn(tx);
        },
    },
}));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: h.checkRateLimit }));

import {
    PHONE_REVEALS_PER_DAY,
    PHONE_REVEALS_PER_MINUTE,
    checkRevealRate,
    recordReveal,
} from '@/lib/candidate-phone/reveal-log';

const NOW = new Date('2026-12-16T15:00:00Z').getTime();
const HOUR = 60 * 60 * 1000;
const EMPLOYER = 'sb-employer-fic-1';

function seed(count: number, viewerId = EMPLOYER, at = NOW - HOUR): void {
    for (let i = 0; i < count; i += 1) {
        h.rows.push({ viewerId, candidateId: `sb-cand-fic-${i}`, via: 'unlock', applicationId: null, createdAt: new Date(at) });
    }
}

beforeEach(() => {
    h.rows = [];
    h.locks = [];
    h.transactions = 0;
    h.checkRateLimit.mockReset().mockResolvedValue({ success: true, reset: NOW + 60_000, remaining: 9 });
    tx.$executeRaw.mockClear();
    tx.candidatePhoneReveal.findMany.mockClear();
    tx.candidatePhoneReveal.create.mockClear();
});

describe('the per-employer rate limit', () => {
    it('is keyed by the employer\'s user id, never an IP, at its own budget', async () => {
        await expect(checkRevealRate(EMPLOYER)).resolves.toEqual({ allowed: true });
        expect(h.checkRateLimit).toHaveBeenCalledTimes(1);
        const [key, config] = h.checkRateLimit.mock.calls[0] as [string, { limit: number; windowSeconds: number }];
        expect(key).toBe(`ratelimit:candidate-phone:${EMPLOYER}`);
        expect(key).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
        expect(config).toEqual({ limit: PHONE_REVEALS_PER_MINUTE, windowSeconds: 60 });
    });

    it('refuses past the budget and says when to try again', async () => {
        h.checkRateLimit.mockResolvedValue({ success: false, reset: Date.now() + 42_000, remaining: 0 });
        const result = await checkRevealRate(EMPLOYER);
        expect(result.allowed).toBe(false);
        if (result.allowed) return;
        expect(result.retryAfterSeconds).toBeGreaterThanOrEqual(1);
        expect(result.retryAfterSeconds).toBeLessThanOrEqual(42);
    });

    it('never says to wait less than a second', async () => {
        h.checkRateLimit.mockResolvedValue({ success: false, reset: Date.now() - 5_000, remaining: 0 });
        const result = await checkRevealRate(EMPLOYER);
        expect(result).toEqual({ allowed: false, retryAfterSeconds: 1 });
    });
});

describe('the audit row', () => {
    it('records which employer, which job seeker, what allowed it, and never the number', async () => {
        const result = await recordReveal(
            { viewerId: EMPLOYER, candidateId: 'sb-cand-fic-a', via: 'application', applicationId: 'app-fic-7' },
            new Date(NOW),
        );
        expect(result).toEqual({ ok: true });
        expect(tx.candidatePhoneReveal.create).toHaveBeenCalledTimes(1);
        const { data } = tx.candidatePhoneReveal.create.mock.calls[0][0] as { data: Record<string, unknown> };
        expect(data).toEqual({ viewerId: EMPLOYER, candidateId: 'sb-cand-fic-a', via: 'application', applicationId: 'app-fic-7' });
        expect(JSON.stringify(data)).not.toMatch(/\+1\d{10}|phone/i);
    });

    it('writes a row for every press, the same job seeker again included', async () => {
        const entry = { viewerId: EMPLOYER, candidateId: 'sb-cand-fic-a', via: 'unlock' as const, applicationId: null };
        await recordReveal(entry, new Date(NOW));
        await recordReveal(entry, new Date(NOW));
        expect(h.rows.filter((row) => row.candidateId === 'sb-cand-fic-a')).toHaveLength(2);
    });

    it('counts and writes under one lock per employer, so two presses at once cannot both pass the cap', async () => {
        await recordReveal({ viewerId: EMPLOYER, candidateId: 'sb-cand-fic-a', via: 'unlock', applicationId: null }, new Date(NOW));
        expect(h.transactions).toBe(1);
        expect(h.locks).toEqual([`candidate-phone:${EMPLOYER}`]);
        const lockOrder = tx.$executeRaw.mock.invocationCallOrder[0];
        expect(lockOrder).toBeLessThan(tx.candidatePhoneReveal.findMany.mock.invocationCallOrder[0]);
        expect(lockOrder).toBeLessThan(tx.candidatePhoneReveal.create.mock.invocationCallOrder[0]);
    });
});

describe('the daily cap, counted from the log', () => {
    it('allows a new job seeker while the employer is under the cap', async () => {
        seed(PHONE_REVEALS_PER_DAY - 1);
        const result = await recordReveal({ viewerId: EMPLOYER, candidateId: 'sb-cand-new', via: 'unlock', applicationId: null }, new Date(NOW));
        expect(result).toEqual({ ok: true });
    });

    it('refuses a new job seeker at the cap, and writes nothing', async () => {
        seed(PHONE_REVEALS_PER_DAY);
        const before = h.rows.length;
        const result = await recordReveal({ viewerId: EMPLOYER, candidateId: 'sb-cand-new', via: 'unlock', applicationId: null }, new Date(NOW));
        expect(result).toEqual({ ok: false, reason: 'daily_cap', limit: PHONE_REVEALS_PER_DAY });
        expect(h.rows).toHaveLength(before);
    });

    it('counts different job seekers, not presses: showing one already shown today again costs nothing', async () => {
        seed(PHONE_REVEALS_PER_DAY);
        const again = await recordReveal({ viewerId: EMPLOYER, candidateId: 'sb-cand-fic-3', via: 'unlock', applicationId: null }, new Date(NOW));
        expect(again).toEqual({ ok: true });
    });

    it('counts the last 24 hours only', async () => {
        seed(PHONE_REVEALS_PER_DAY, EMPLOYER, NOW - 25 * HOUR);
        const result = await recordReveal({ viewerId: EMPLOYER, candidateId: 'sb-cand-new', via: 'unlock', applicationId: null }, new Date(NOW));
        expect(result).toEqual({ ok: true });
        const where = tx.candidatePhoneReveal.findMany.mock.calls[0][0].where as { createdAt: { gte: Date } };
        expect(where.createdAt.gte.getTime()).toBe(NOW - 24 * HOUR);
    });

    it('counts each employer on their own', async () => {
        seed(PHONE_REVEALS_PER_DAY, 'sb-employer-fic-2');
        const result = await recordReveal({ viewerId: EMPLOYER, candidateId: 'sb-cand-new', via: 'unlock', applicationId: null }, new Date(NOW));
        expect(result).toEqual({ ok: true });
    });
});
