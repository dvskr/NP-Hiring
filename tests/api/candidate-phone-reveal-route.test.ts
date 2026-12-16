/**
 * Show phone number: POST /api/employer/candidates/[id]/phone (app/api/employer/candidates/[id]/phone/route.ts).
 *
 * One job seeker per call, by POST only. The number comes back to an employer who unlocked the profile (while it is
 * visible to employers) or who received the job seeker's application here (consent given, not withdrawn, to one of
 * their own posts), and only while the job seeker's switch is on, their account is a job seeker's that is not
 * deleted, and the number is a valid US number. Each number shown is rate limited per employer, capped per day and
 * written to the reveal log; a refusal writes nothing. The answer is never cached and nothing logs the number.
 *
 * The database is a fake that honours each clause the route's reads use and throws on one it does not know, so a
 * wider rule cannot pass by being ignored. All fixtures are fictional (555-01XX numbers).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// The session user as Supabase gives it: an email counts for a legacy post only once confirmed (lib/employer-ownership.ts).
const EMPLOYER = { id: 'sb-employer-fic-1', email: 'hiring@clinic-fic.example', email_confirmed_at: '2026-01-05T00:00:00Z' as string | null };
const RIVAL = { id: 'sb-employer-fic-9', email: 'talent@rival-fic.example' };
const CANDIDATE = 'sb-cand-fic-1';
const NUMBER = '+12125550123';

interface Posting { userId: string | null; contactEmail: string }
interface AppRow {
    id: string; userId: string; jobId: string; consentGiven: boolean; status: string; withdrawnAt: Date | null;
    appliedAt: Date; jobTitle: string; posting: Posting;
}
interface Profile {
    role: string; deletedAt: Date | null; profileVisible: boolean; openToOffers: boolean;
    phoneCallConsent: boolean; phone: string | null;
}
interface RevealRow { viewerId: string; candidateId: string; via: string; applicationId: string | null; createdAt: Date }

const OWN: Posting = { userId: EMPLOYER.id, contactEmail: EMPLOYER.email };
const FOREIGN: Posting = { userId: RIVAL.id, contactEmail: RIVAL.email };

const h = vi.hoisted(() => ({
    user: null as { id: string; email: string | null; email_confirmed_at?: string | null } | null,
    profiles: new Map<string, unknown>(),
    views: [] as Array<{ viewerId: string; candidateId: string }>,
    apps: [] as unknown[],
    reveals: [] as unknown[],
    reads: 0,
    rate: { success: true, reset: 0, remaining: 9 },
    failWrite: false,
    logged: [] as unknown[][],
}));

function pick(row: Record<string, unknown>, select?: Record<string, boolean>): Record<string, unknown> {
    if (!select) return { ...row };
    return Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, row[k]]));
}

function postingMatches(posting: Posting, where: Record<string, unknown>): boolean {
    return Object.entries(where).every(([key, cond]) => {
        if (key === 'OR') return (cond as Record<string, unknown>[]).some((arm) => postingMatches(posting, arm));
        if (key === 'userId' || key === 'contactEmail') return posting[key] === cond;
        throw new Error(`fake db: unknown posting clause "${key}"`);
    });
}

function applicationMatches(row: AppRow, where: Record<string, unknown>): boolean {
    return Object.entries(where).every(([key, cond]) => {
        switch (key) {
            case 'userId': return row.userId === cond;
            case 'consentGiven': return row.consentGiven === cond;
            case 'withdrawnAt':
                if (cond !== null) throw new Error('fake db: withdrawnAt only as null');
                return row.withdrawnAt === null;
            case 'status': return row.status !== (cond as { not: string }).not;
            case 'job': return postingMatches(row.posting, (cond as { employerJobs: Record<string, unknown> }).employerJobs);
            default: throw new Error(`fake db: unknown application clause "${key}"`);
        }
    });
}

const tx = {
    $executeRaw: vi.fn(async () => 0),
    candidatePhoneReveal: {
        findMany: vi.fn(async (args: { where: { viewerId: string; createdAt: { gte: Date } } }) => {
            const rows = (h.reveals as RevealRow[]).filter((r) => r.viewerId === args.where.viewerId && r.createdAt >= args.where.createdAt.gte);
            return [...new Map(rows.map((r) => [r.candidateId, { candidateId: r.candidateId }])).values()];
        }),
        create: vi.fn(async (args: { data: Omit<RevealRow, 'createdAt'> }) => {
            if (h.failWrite) throw new Error(`write failed for ${NUMBER}`);
            h.reveals.push({ ...args.data, createdAt: new Date() });
            return { id: `rev-${h.reveals.length}` };
        }),
    },
};

vi.mock('@/lib/prisma', () => ({
    prisma: {
        userProfile: {
            findUnique: vi.fn(async (args: { where: { supabaseId: string }; select?: Record<string, boolean> }) => {
                h.reads += 1;
                const row = h.profiles.get(args.where.supabaseId) as Record<string, unknown> | undefined;
                return row ? pick(row, args.select) : null;
            }),
        },
        profileView: {
            findUnique: vi.fn(async (args: { where: { viewerId_candidateId: { viewerId: string; candidateId: string } } }) => {
                const { viewerId, candidateId } = args.where.viewerId_candidateId;
                return h.views.some((v) => v.viewerId === viewerId && v.candidateId === candidateId) ? { id: 'pv-1' } : null;
            }),
        },
        jobApplication: {
            findFirst: vi.fn(async (args: { where: Record<string, unknown> }) => {
                const found = (h.apps as AppRow[])
                    .filter((row) => applicationMatches(row, args.where))
                    .sort((a, b) => b.appliedAt.getTime() - a.appliedAt.getTime())[0];
                return found ? { id: found.id } : null;
            }),
        },
        $transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
    },
}));
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getUser: async () => ({ data: { user: h.user }, error: null }) } }),
}));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: vi.fn(async () => h.rate) }));
vi.mock('@/lib/logger', () => {
    const record = (...args: unknown[]) => { h.logged.push(args); };
    return { logger: { info: record, warn: record, error: record, debug: record } };
});

import * as route from '@/app/api/employer/candidates/[id]/phone/route';
import { PHONE_REVEALS_PER_DAY } from '@/lib/candidate-phone/reveal-log';

function seeker(over: Partial<Profile> = {}): Profile {
    return { role: 'job_seeker', deletedAt: null, profileVisible: true, openToOffers: true, phoneCallConsent: true, phone: NUMBER, ...over };
}

function app(id: string, over: Partial<AppRow> = {}): AppRow {
    return {
        id, userId: CANDIDATE, jobId: 'job-own-fic-1', consentGiven: true, status: 'applied', withdrawnAt: null,
        appliedAt: new Date('2026-12-01T15:00:00Z'), jobTitle: 'Outpatient NP (Fixture)', posting: OWN, ...over,
    };
}

function press(candidateId = CANDIDATE, headers: Record<string, string> = {}) {
    const url = `http://localhost/api/employer/candidates/${candidateId}/phone`;
    return route.POST(new NextRequest(url, { method: 'POST', headers }), { params: Promise.resolve({ id: candidateId }) });
}

beforeEach(() => {
    h.user = { ...EMPLOYER };
    h.profiles = new Map<string, unknown>([
        [EMPLOYER.id, { role: 'employer', deletedAt: null, profileVisible: false, openToOffers: false, phoneCallConsent: false, phone: '+13125550100' }],
        [CANDIDATE, seeker()],
    ]);
    h.views = [];
    h.apps = [];
    h.reveals = [];
    h.reads = 0;
    h.rate = { success: true, reset: Date.now() + 60_000, remaining: 9 };
    h.failWrite = false;
    h.logged = [];
});

const lastReveal = () => (h.reveals as RevealRow[])[h.reveals.length - 1];

describe('who is shown the number', () => {
    it('an employer who unlocked the profile, as E.164, never cached, with an audit row via the unlock', async () => {
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        const res = await press();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ phone: NUMBER });
        expect(res.headers.get('cache-control')).toMatch(/no-store/);
        expect(h.reveals).toHaveLength(1);
        expect(lastReveal()).toMatchObject({ viewerId: EMPLOYER.id, candidateId: CANDIDATE, via: 'unlock', applicationId: null });
    });

    it('an employer the job seeker applied to here, with the application in the audit row', async () => {
        h.apps.push(app('app-own-1'));
        const res = await press();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ phone: NUMBER });
        expect(lastReveal()).toMatchObject({ via: 'application', applicationId: 'app-own-1' });
    });

    it('an employer whose own legacy post (no account on it yet, their contact address) received the application', async () => {
        h.apps.push(app('app-legacy-1', { posting: { userId: null, contactEmail: EMPLOYER.email } }));
        expect((await press()).status).toBe(200);
    });

    it("a legacy post under the session's email does not count while Supabase has not confirmed that email", async () => {
        h.user = { ...EMPLOYER, email_confirmed_at: null };
        h.apps.push(app('app-legacy-1', { posting: { userId: null, contactEmail: EMPLOYER.email } }));
        const res = await press();
        expect(res.status).toBe(403);
        expect((await res.json()).code).toBe('NO_ACCESS');
        expect(h.reveals).toHaveLength(0);
    });

    it('an employer who unlocked the profile and whose application was then withdrawn: the unlock still counts', async () => {
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        h.apps.push(app('app-own-1', { status: 'withdrawn', withdrawnAt: new Date('2026-12-05T00:00:00Z') }));
        const res = await press();
        expect(res.status).toBe(200);
        expect(lastReveal()).toMatchObject({ via: 'unlock' });
    });
});

describe('every gate refuses, writes nothing and shows nothing', () => {
    async function expectRefused(status: number, code: string) {
        const res = await press();
        expect(res.status).toBe(status);
        const body = await res.json();
        expect(body.code).toBe(code);
        expect(JSON.stringify(body)).not.toContain('555');
        expect(h.reveals).toHaveLength(0);
    }

    it('nobody signed in', async () => {
        h.user = null;
        const res = await press();
        expect(res.status).toBe(401);
        expect(h.reads).toBe(0);
    });

    it('a job seeker is not an employer', async () => {
        h.user = { id: 'sb-cand-fic-2', email: 'other@fixture-fic.example' };
        h.profiles.set('sb-cand-fic-2', seeker());
        h.views.push({ viewerId: 'sb-cand-fic-2', candidateId: CANDIDATE });
        await expectRefused(403, 'NOT_EMPLOYER');
    });

    it('an admin is not an employer here (admins read accounts on the admin side)', async () => {
        h.profiles.set(EMPLOYER.id, { ...(h.profiles.get(EMPLOYER.id) as object), role: 'admin' });
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        await expectRefused(403, 'NOT_EMPLOYER');
    });

    it('an employer whose own account is in its deletion window', async () => {
        h.profiles.set(EMPLOYER.id, { ...(h.profiles.get(EMPLOYER.id) as object), deletedAt: new Date('2026-12-10T00:00:00Z') });
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        await expectRefused(403, 'NOT_EMPLOYER');
    });

    it('no access: no unlock and no application', async () => {
        await expectRefused(403, 'NO_ACCESS');
    });

    it('an application withdrawn by its status', async () => {
        h.apps.push(app('app-own-1', { status: 'withdrawn' }));
        await expectRefused(403, 'NO_ACCESS');
    });

    it('an application withdrawn by its date', async () => {
        h.apps.push(app('app-own-1', { withdrawnAt: new Date('2026-12-05T00:00:00Z') }));
        await expectRefused(403, 'NO_ACCESS');
    });

    it('an application that was never sent here (the job seeker\'s own note that they applied elsewhere)', async () => {
        h.apps.push(app('app-own-1', { consentGiven: false }));
        await expectRefused(403, 'NO_ACCESS');
    });

    it('an application to another employer\'s post', async () => {
        h.apps.push(app('app-rival-1', { posting: FOREIGN }));
        await expectRefused(403, 'NO_ACCESS');
    });

    it('an unlock of a profile its owner has since hidden from employers', async () => {
        h.profiles.set(CANDIDATE, seeker({ profileVisible: false }));
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        await expectRefused(403, 'NO_ACCESS');
    });

    it('the switch is off, though a number is there (a resume fill is not consent)', async () => {
        h.profiles.set(CANDIDATE, seeker({ phoneCallConsent: false }));
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        await expectRefused(404, 'NOT_SHARED');
    });

    it('the switch is on but the number is not a valid US number', async () => {
        h.profiles.set(CANDIDATE, seeker({ phone: '555-0142' }));
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        await expectRefused(404, 'NOT_SHARED');
    });

    it('the account is deleted (in its 30 days)', async () => {
        h.profiles.set(CANDIDATE, seeker({ deletedAt: new Date('2026-12-10T00:00:00Z') }));
        h.apps.push(app('app-own-1'));
        await expectRefused(404, 'NOT_FOUND');
    });

    it('the account is not a job seeker\'s', async () => {
        h.profiles.set(CANDIDATE, seeker({ role: 'employer' }));
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        await expectRefused(404, 'NOT_FOUND');
    });

    it('no such account', async () => {
        h.profiles.delete(CANDIDATE);
        await expectRefused(404, 'NOT_FOUND');
    });

    it('a cross-site page cannot press it for the employer', async () => {
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        const res = await press(CANDIDATE, { origin: 'https://evil-fic.example' });
        expect(res.status).toBe(403);
        expect(h.reads).toBe(0);
        expect(h.reveals).toHaveLength(0);
    });
});

describe('limits', () => {
    it('past the per-minute limit: 429 with Retry-After, before anything is read', async () => {
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        h.rate = { success: false, reset: Date.now() + 30_000, remaining: 0 };
        const res = await press();
        expect(res.status).toBe(429);
        expect(Number(res.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
        expect((await res.json()).code).toBe('RATE_LIMITED');
        expect(h.reads).toBe(0);
        expect(h.reveals).toHaveLength(0);
    });

    it('at the daily cap: 429, no number, no row', async () => {
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        for (let i = 0; i < PHONE_REVEALS_PER_DAY; i += 1) {
            h.reveals.push({ viewerId: EMPLOYER.id, candidateId: `sb-other-${i}`, via: 'unlock', applicationId: null, createdAt: new Date() });
        }
        const res = await press();
        expect(res.status).toBe(429);
        const body = await res.json();
        expect(body).toMatchObject({ code: 'DAILY_CAP', limit: PHONE_REVEALS_PER_DAY });
        expect(body).not.toHaveProperty('phone');
        expect(h.reveals).toHaveLength(PHONE_REVEALS_PER_DAY);
    });
});

describe('the number stays out of everything but this one answer', () => {
    it('there is no GET: a read can never return it (Next answers 405)', () => {
        expect((route as Record<string, unknown>).GET).toBeUndefined();
        expect((route as Record<string, unknown>).PUT).toBeUndefined();
    });

    it('a failed audit write shows no number, answers 500, and the log line does not carry it', async () => {
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        h.failWrite = true;
        const res = await press();
        expect(res.status).toBe(500);
        expect(JSON.stringify(await res.json())).not.toContain('555');
        expect(h.logged.length).toBeGreaterThan(0);
        // The route logs a fixed sentence and the error object; the logger's scrub (tested apart) masks numbers in it.
        expect(String(h.logged[0][0])).not.toContain('555');
    });

    it('nothing is logged when a number is shown', async () => {
        h.views.push({ viewerId: EMPLOYER.id, candidateId: CANDIDATE });
        expect((await press()).status).toBe(200);
        expect(h.logged).toHaveLength(0);
    });
});
