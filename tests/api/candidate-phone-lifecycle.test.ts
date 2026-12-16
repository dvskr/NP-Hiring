/**
 * "Let employers call me about jobs" ends with the account (lib/candidate-phone/consent.ts PHONE_CALLS_OFF):
 *
 *   - account deletion (DELETE /api/auth/delete-account), a deletion request (POST /api/data-request), the inactive
 *     purge (its soft delete), an admin deactivation (DELETE /api/admin/users/[id]) and Clear profile
 *     (POST /api/profile/clear) each write the switch off, with no date, in the same write that hides the account;
 *   - an admin role change, and an employer's own number saved in employer Settings, write it off too;
 *   - a restore (POST /api/auth/restore-account) turns visibility back on, never this switch;
 *   - a sign-up call stores a number it carries as Settings does, and leaves a stored number alone when it
 *     carries none;
 *   - an admin opening an account that holds a phone number is logged, by id, never the number, and a log write
 *     that fails still opens the account;
 *   - a data request for access counts the times the number was shown, and names no employer.
 *
 * The database is a stand-in that records every call in order. The audit log is the real one, writing through
 * the stand-in. Fixtures are fictional.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const h = vi.hoisted(() => {
    const calls: Array<{ key: string; input: unknown }> = [];
    const handlers = new Map<string, (input: unknown) => unknown>();
    const EMPTY: Record<string, () => unknown> = {
        findUnique: () => null,
        findFirst: () => null,
        findMany: () => [],
        count: () => 0,
        deleteMany: () => ({ count: 0 }),
        updateMany: () => ({ count: 0 }),
    };
    function record(key: string, method: string, input: unknown): unknown {
        calls.push({ key, input });
        const handler = handlers.get(key);
        if (handler) return handler(input);
        return (EMPTY[method] ?? (() => ({})))();
    }
    const model = (name: string) => new Proxy({}, {
        get: (_target, method) => (typeof method === 'string' && method !== 'then'
            ? async (input: unknown) => record(`${name}.${method}`, method, input)
            : undefined),
    });
    const db: Record<string, unknown> = new Proxy({}, {
        get(_target, name) {
            if (typeof name !== 'string' || name === 'then') return undefined;
            if (name === '$transaction') {
                return async (work: unknown) => (typeof work === 'function'
                    ? (work as (tx: unknown) => unknown)(db)
                    : Promise.all(work as unknown[]));
            }
            if (name.startsWith('$')) return async (...input: unknown[]) => record(name, name, input);
            return model(name);
        },
    });
    const session = { user: null as { id: string; email: string } | null };
    const admin = { profileId: 'profile-fic-admin', supabaseId: 'aaaaaaaa-0000-4000-8000-0000000000ad' };
    return { calls, handlers, db, session, admin };
});

vi.mock('@/lib/prisma', () => ({ prisma: h.db }));
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({
        auth: {
            getUser: async () => ({ data: { user: h.session.user }, error: null }),
            signOut: async () => ({ error: null }),
        },
    }),
}));
vi.mock('@/lib/rate-limit', () => ({
    rateLimit: async () => null,
    rateLimitShared: async () => null,
    RATE_LIMITS: {
        auth: { limit: 10, windowSeconds: 60 },
        dataRequest: { limit: 3, windowSeconds: 3600 },
        employer: { limit: 30, windowSeconds: 60 },
    },
}));
vi.mock('@/lib/csrf', () => ({ verifyCsrf: () => null }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('@/lib/auth/require-api-admin', () => ({
    requireApiAdmin: async () => null,
    requireApiAdminActor: async () => ({ error: null, actor: h.admin }),
    limitHighImpactAdminAction: async () => null,
}));
vi.mock('@/lib/auth/verify-cron-or-admin', () => ({ verifyCronOrAdmin: async () => null }));
vi.mock('@/lib/cron/track', () => ({
    withCronTracking: async (_name: string, run: () => Promise<{ response: Response }>) => (await run()).response,
}));
vi.mock('@/lib/discord-notifier', () => ({ sendCronFailureAlert: async () => undefined }));
vi.mock('@/lib/email-service', () => ({
    sendInactivityPurgeWarningEmail: async () => ({ success: true }),
    sendSignupWelcomeEmail: async () => undefined,
}));
vi.mock('@/lib/avatar-url', () => ({ withSignedAvatar: async (row: unknown) => row }));
vi.mock('@/lib/beehiiv', () => ({ syncToBeehiiv: () => undefined }));
vi.mock('@/lib/inngest/client', () => ({ inngest: { send: async () => undefined } }));

import { DELETE as deleteAccount } from '@/app/api/auth/delete-account/route';
import { POST as restoreAccount } from '@/app/api/auth/restore-account/route';
import { POST as fileDataRequest } from '@/app/api/data-request/route';
import { DELETE as adminDeleteUser, GET as adminGetUser, PATCH as adminPatchUser } from '@/app/api/admin/users/[id]/route';
import { PATCH as saveEmployerSettings } from '@/app/api/employer/settings/route';
import { POST as signUpProfile } from '@/app/api/auth/profile/route';
import { GET as purgeInactive } from '@/app/api/cron/purge-inactive-users/route';
import { POST as clearProfile } from '@/app/api/profile/clear/route';
import { PHONE_CALLS_OFF } from '@/lib/candidate-phone/consent';

const SB_ID = 'aaaaaaaa-0000-4000-8000-00000000000a';
const EMAIL = 'avery@mail.example';
const NUMBER = '+12125550123';
const CONSENTED = new Date('2026-12-01T00:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

type Write = { where?: unknown; data?: Record<string, unknown>; create?: Record<string, unknown>; update?: Record<string, unknown> };
const inputsOf = (key: string) => h.calls.filter((call) => call.key === key).map((call) => call.input as Write);
const writesDeletedAt = (input: Write) => input.data?.deletedAt instanceof Date;

function request(url: string, method: string, body?: unknown): NextRequest {
    return new NextRequest(url, {
        method,
        headers: { 'content-type': 'application/json', origin: 'https://example.com' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
}

const userCtx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
    h.calls.length = 0;
    h.handlers.clear();
    h.session.user = { id: SB_ID, email: EMAIL };
    h.handlers.set('dataRequest.create', (input) => {
        const { data } = input as { data: { dueBy: Date; type: string } };
        return { id: 'dr-fic-1', dueBy: data.dueBy, type: data.type };
    });
});

describe('every path that hides or deletes an account turns calls off in the same write', () => {
    it('account deletion', async () => {
        h.handlers.set('userProfile.update', () => ({ id: 'profile-fic-1' }));
        expect((await deleteAccount(request('https://example.com/api/auth/delete-account', 'DELETE'))).status).toBe(200);
        const [write] = inputsOf('userProfile.update').filter(writesDeletedAt);
        expect(write.data).toMatchObject({ profileVisible: false, openToOffers: false, ...PHONE_CALLS_OFF });
    });

    it('a deletion request', async () => {
        h.handlers.set('userProfile.updateMany', () => ({ count: 1 }));
        const res = await fileDataRequest(request('https://example.com/api/data-request', 'POST', { email: EMAIL, type: 'deletion' }));
        expect(res.status).toBe(201);
        const [write] = inputsOf('userProfile.updateMany').filter(writesDeletedAt);
        expect(write.data).toMatchObject({ profileVisible: false, openToOffers: false, ...PHONE_CALLS_OFF });
    });

    it('the inactive purge\'s soft delete', async () => {
        h.handlers.set('userProfile.findMany', (input) => {
            const { where } = input as { where: { purgeWarningEmailSentAt: unknown } };
            return where.purgeWarningEmailSentAt === null ? [] : [{ id: 'profile-gone', email: 'gone@mail.example' }];
        });
        const res = await purgeInactive(request('https://example.com/api/cron/purge-inactive-users', 'GET'));
        expect(((await res.json()) as { softDeletedCount: number }).softDeletedCount).toBe(1);
        const [write] = inputsOf('userProfile.update').filter(writesDeletedAt);
        expect(write.data).toMatchObject({ profileVisible: false, openToOffers: false, ...PHONE_CALLS_OFF });
    });

    it('an admin deactivation', async () => {
        h.handlers.set('userProfile.findUnique', () => ({ role: 'job_seeker' }));
        const res = await adminDeleteUser(
            new NextRequest('https://example.com/api/admin/users/profile-fic-1', { method: 'DELETE' }),
            userCtx('profile-fic-1'),
        );
        expect(res.status).toBe(200);
        const [write] = inputsOf('userProfile.update');
        expect(write.data).toMatchObject({ profileVisible: false, openToOffers: false, ...PHONE_CALLS_OFF });
    });

    it('Clear profile, which also removes the number', async () => {
        h.handlers.set('userProfile.findUnique', () => ({ id: 'profile-fic-1', deletedAt: null }));
        expect((await clearProfile(request('https://example.com/api/profile/clear', 'POST'))).status).toBe(200);
        const [write] = inputsOf('userProfile.update');
        expect(write.data).toMatchObject({ phone: null, ...PHONE_CALLS_OFF });
    });
});

describe('a restore never turns calls back on', () => {
    it('puts back visibility only, so an account that consented, was deleted and was restored keeps calls off', async () => {
        h.handlers.set('userProfile.update', () => ({ id: 'profile-fic-1' }));
        await deleteAccount(request('https://example.com/api/auth/delete-account', 'DELETE'));
        const [deletion] = inputsOf('userProfile.update').filter(writesDeletedAt);

        h.calls.length = 0;
        h.handlers.set('userProfile.findUnique', () => ({
            id: 'profile-fic-1', email: EMAIL, deletedAt: new Date(Date.now() - DAY), purgeAt: new Date(Date.now() + 20 * DAY),
        }));
        expect((await restoreAccount(request('https://example.com/api/auth/restore-account', 'POST'))).status).toBe(200);
        const [restore] = inputsOf('userProfile.update');
        expect(restore.data).toMatchObject({ deletedAt: null, profileVisible: true, openToOffers: true });
        expect(restore.data).not.toHaveProperty('phoneCallConsent');
        expect(restore.data).not.toHaveProperty('phoneCallConsentAt');

        const account = { phone: NUMBER, phoneCallConsent: true, phoneCallConsentAt: CONSENTED };
        expect({ ...account, ...deletion.data, ...restore.data }).toMatchObject({
            phone: NUMBER, phoneCallConsent: false, phoneCallConsentAt: null,
        });
    });
});

describe('an account that stops being a job seeker\'s ends calls', () => {
    it('an admin role change', async () => {
        h.handlers.set('userProfile.findUnique', () => ({ role: 'job_seeker', openToOffers: true, profileVisible: true }));
        h.handlers.set('userProfile.update', () => ({ id: 'profile-fic-1', role: 'employer', openToOffers: true, profileVisible: true }));
        const res = await adminPatchUser(
            request('https://example.com/api/admin/users/profile-fic-1', 'PATCH', { role: 'employer' }),
            userCtx('profile-fic-1'),
        );
        expect(res.status).toBe(200);
        expect(inputsOf('userProfile.update')[0].data).toMatchObject({ role: 'employer', ...PHONE_CALLS_OFF });
    });

    it('an admin edit that changes no role leaves calls alone', async () => {
        h.handlers.set('userProfile.findUnique', () => ({ role: 'job_seeker', openToOffers: true, profileVisible: false }));
        h.handlers.set('userProfile.update', () => ({ id: 'profile-fic-1', role: 'job_seeker', openToOffers: true, profileVisible: true }));
        const res = await adminPatchUser(
            request('https://example.com/api/admin/users/profile-fic-1', 'PATCH', { role: 'job_seeker', profileVisible: true }),
            userCtx('profile-fic-1'),
        );
        expect(res.status).toBe(200);
        expect(inputsOf('userProfile.update')[0].data).not.toHaveProperty('phoneCallConsent');
    });

    it('an employer saving their own number in employer Settings: it carries no consent', async () => {
        h.handlers.set('userProfile.findUnique', () => ({ id: 'profile-fic-emp', role: 'employer' }));
        const res = await saveEmployerSettings(request('https://example.com/api/employer/settings', 'PATCH', { phone: '(312) 555-0199' }));
        expect(res.status).toBe(200);
        expect(inputsOf('userProfile.update')[0].data).toEqual({ phone: '(312) 555-0199', ...PHONE_CALLS_OFF });
    });

    it('an employer Settings save without a number leaves calls alone', async () => {
        h.handlers.set('userProfile.findUnique', () => ({ id: 'profile-fic-emp', role: 'employer' }));
        const res = await saveEmployerSettings(request('https://example.com/api/employer/settings', 'PATCH', { firstName: 'Avery' }));
        expect(res.status).toBe(200);
        expect(inputsOf('userProfile.update')[0].data).toEqual({ firstName: 'Avery' });
    });
});

describe('the sign-up call (POST /api/auth/profile) and the stored number', () => {
    beforeEach(() => {
        h.handlers.set('userProfile.findUnique', () => ({
            id: 'profile-fic-1', role: 'job_seeker', company: null, phone: NUMBER, phoneCallConsent: true, phoneCallConsentAt: CONSENTED,
        }));
        h.handlers.set('userProfile.upsert', (input) => ({ id: 'profile-fic-1', ...(input as { create: object }).create }));
    });

    const signUp = (body: Record<string, unknown>) => signUpProfile(request('https://example.com/api/auth/profile', 'POST', body));
    const upsertOf = () => inputsOf('userProfile.upsert')[0];

    it('a re-call that sends no phone (the form never does) keeps the number and the switch', async () => {
        expect((await signUp({ firstName: 'Avery', lastName: 'Quinn', role: 'job_seeker' })).status).toBe(200);
        expect(upsertOf().update).not.toHaveProperty('phone');
        expect(upsertOf().update).not.toHaveProperty('phoneCallConsent');
    });

    it('a re-call with an empty phone keeps the number too: removing it is done in Settings', async () => {
        expect((await signUp({ firstName: 'Avery', role: 'job_seeker', phone: '' })).status).toBe(200);
        expect(upsertOf().update).not.toHaveProperty('phone');
        expect(upsertOf().update).not.toHaveProperty('phoneCallConsent');
    });

    it('a re-call that changes the number turns calls off', async () => {
        expect((await signUp({ firstName: 'Avery', role: 'job_seeker', phone: '(312) 555-0199' })).status).toBe(200);
        expect(upsertOf().update).toMatchObject({ phone: '+13125550199', ...PHONE_CALLS_OFF });
    });

    it('a re-call with the same number written another way keeps calls on', async () => {
        expect((await signUp({ firstName: 'Avery', role: 'job_seeker', phone: '212.555.0123' })).status).toBe(200);
        expect(upsertOf().update).toMatchObject({ phone: NUMBER });
        expect(upsertOf().update).not.toHaveProperty('phoneCallConsent');
    });

    it('a new account stores the number it carries as E.164 and never turns calls on', async () => {
        h.handlers.set('userProfile.findUnique', () => null);
        expect((await signUp({ firstName: 'Avery', role: 'job_seeker', phone: '(212) 555-0123' })).status).toBe(200);
        expect(upsertOf().create).toMatchObject({ phone: NUMBER });
        expect(upsertOf().create?.phoneCallConsent).not.toBe(true);
    });

    it('a re-call never changes the role, so no sign-up turns a job seeker into an employer', async () => {
        expect((await signUp({ firstName: 'Avery', role: 'employer', company: 'Clinic Fixture' })).status).toBe(200);
        expect(upsertOf().update).not.toHaveProperty('role');
    });
});

describe('an admin opening an account: logged by id, never the number', () => {
    const open = (id: string) => adminGetUser(
        new NextRequest(`https://example.com/api/admin/users/${id}`, { method: 'GET' }),
        userCtx(id),
    );
    const accountRow = (over: Record<string, unknown>) => ({
        id: 'profile-fic-1', supabaseId: SB_ID, email: EMAIL, phone: NUMBER, phoneCallConsent: true, avatarUrl: null,
        jobApplications: [], autofillUsage: [], _count: {}, ...over,
    });
    const audits = () => inputsOf('auditLog.create').map((input) => input.data ?? {});

    it('logs an admin opening an account that holds a phone number, with whether calls are on', async () => {
        h.handlers.set('userProfile.findUnique', () => accountRow({}));
        expect((await open('profile-fic-1')).status).toBe(200);
        expect(audits()).toHaveLength(1);
        expect(audits()[0]).toMatchObject({
            action: 'admin.user.view_phone',
            actorType: 'admin',
            actorId: h.admin.profileId,
            targetType: 'user',
            targetId: 'profile-fic-1',
            metadata: { phoneCallConsent: true },
        });
        expect(JSON.stringify(audits()[0])).not.toContain('555');
    });

    it.each([[null], [''], ['   ']])('logs nothing for an account whose phone is %j', async (phone) => {
        h.handlers.set('userProfile.findUnique', () => accountRow({ phone, phoneCallConsent: false }));
        expect((await open('profile-fic-2')).status).toBe(200);
        expect(audits()).toHaveLength(0);
    });

    it('still opens the account when the log write fails', async () => {
        h.handlers.set('userProfile.findUnique', () => accountRow({}));
        h.handlers.set('auditLog.create', () => {
            throw new Error('audit table unavailable');
        });
        const res = await open('profile-fic-1');
        expect(res.status).toBe(200);
        expect(((await res.json()) as { user: { id: string } }).user.id).toBe('profile-fic-1');
    });
});

describe('a data request for access counts the times the number was shown', () => {
    it('answers the count from the log of the account\'s own Supabase id, and no row of it', async () => {
        h.handlers.set('userProfile.findUnique', () => ({ id: 'profile-fic-1', supabaseId: SB_ID, email: EMAIL, phone: NUMBER }));
        h.handlers.set('candidatePhoneReveal.count', () => 3);
        const res = await fileDataRequest(request('https://example.com/api/data-request', 'POST', { email: EMAIL, type: 'access' }));
        expect(res.status).toBe(201);
        expect(((await res.json()) as { phoneRevealCount: number }).phoneRevealCount).toBe(3);
        expect(inputsOf('candidatePhoneReveal.count')).toEqual([{ where: { candidateId: SB_ID } }]);
        expect(h.calls.filter((call) => call.key.startsWith('candidatePhoneReveal.') && call.key !== 'candidatePhoneReveal.count')).toEqual([]);
    });

    it('counts nothing for an account with no profile', async () => {
        const res = await fileDataRequest(request('https://example.com/api/data-request', 'POST', { email: EMAIL, type: 'access' }));
        expect(res.status).toBe(201);
        expect(((await res.json()) as { phoneRevealCount: number }).phoneRevealCount).toBe(0);
        expect(inputsOf('candidatePhoneReveal.count')).toEqual([]);
    });
});
