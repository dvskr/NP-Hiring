/**
 * The Settings save of the phone and "Let employers call me about jobs" (PATCH /api/auth/profile, with
 * lib/candidate-phone/consent.ts deciding the phone and switch columns).
 *
 *   - The number is stored as E.164 however it was typed; the switch is saved beside it.
 *   - The switch goes on only for a job seeker with a valid US number; a refusal writes nothing at all.
 *   - Removing the number works at any time and turns the switch off.
 *   - A save that leaves out the phone and the switch leaves both alone; a number changed without the switch
 *     turns it off, and the same number saved again keeps it.
 *   - A phone that is not text, or a switch that is not on or off, answers 400 with a plain sentence, never 500.
 *
 * All fixtures are fictional (555-01XX numbers, .example addresses).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const h = vi.hoisted(() => ({ findUnique: vi.fn(), update: vi.fn() }));

vi.mock('@/lib/prisma', () => ({ prisma: { userProfile: { findUnique: h.findUnique, update: h.update } } }));
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: { id: 'sb-cand-fic-1', email: 'avery@mail.example' } }, error: null }) },
    }),
}));
vi.mock('@/lib/csrf', () => ({ verifyCsrf: () => null }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => null, RATE_LIMITS: { auth: { limit: 100, windowSeconds: 60 } } }));
vi.mock('@/lib/inngest/client', () => ({ inngest: { send: vi.fn(async () => undefined) } }));
vi.mock('@/lib/beehiiv', () => ({ syncToBeehiiv: vi.fn() }));
vi.mock('@/lib/email-service', () => ({ sendSignupWelcomeEmail: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('@/lib/avatar-url', () => ({ withSignedAvatar: async (profile: unknown) => profile }));

import { PATCH } from '@/app/api/auth/profile/route';

const EARLIER = new Date('2026-12-01T09:00:00Z');

function stored(over: Record<string, unknown> = {}) {
    return { deletedAt: null, role: 'job_seeker', phone: null, phoneCallConsent: false, phoneCallConsentAt: null, ...over };
}

function patch(body: unknown) {
    return PATCH(new NextRequest('https://example.com/api/auth/profile', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
    }));
}

beforeEach(() => {
    h.findUnique.mockReset().mockResolvedValue(stored());
    h.update.mockReset().mockImplementation(async (args: { data: Record<string, unknown> }) => ({ id: 'profile-fic-1', ...args.data }));
});

const written = () => (h.update.mock.calls[h.update.mock.calls.length - 1][0] as { data: Record<string, unknown> }).data;

describe('PATCH /api/auth/profile: the phone and the call switch', () => {
    it('reads the stored number, switch and role before deciding', async () => {
        await patch({ phone: '(212) 555-0123' });
        const [{ where, select }] = h.findUnique.mock.calls[0] as [{ where: unknown; select: Record<string, boolean> }];
        expect(where).toEqual({ supabaseId: 'sb-cand-fic-1' });
        expect(select).toMatchObject({ role: true, phone: true, phoneCallConsent: true, phoneCallConsentAt: true });
    });

    it('stores a US number as E.164 and leaves the switch off', async () => {
        expect((await patch({ phone: '(212) 555-0123' })).status).toBe(200);
        expect(written().phone).toBe('+12125550123');
        expect(written().phoneCallConsent).not.toBe(true);
    });

    it('turns calls on with a US number, and dates it', async () => {
        expect((await patch({ phone: '212-555-0123', phoneCallConsent: true })).status).toBe(200);
        expect(written()).toMatchObject({ phone: '+12125550123', phoneCallConsent: true });
        expect(written().phoneCallConsentAt).toBeInstanceOf(Date);
    });

    it('keeps the first date when the same number and switch are saved again', async () => {
        h.findUnique.mockResolvedValue(stored({ phone: '+12125550123', phoneCallConsent: true, phoneCallConsentAt: EARLIER }));
        await patch({ phone: '(212) 555-0123', phoneCallConsent: true });
        expect(written()).toMatchObject({ phoneCallConsent: true, phoneCallConsentAt: EARLIER });
    });

    it('refuses calls with a number that is not a US number, and writes nothing', async () => {
        const res = await patch({ phone: '555-0123', phoneCallConsent: true, headline: 'Family NP' });
        expect(res.status).toBe(400);
        expect(await res.json()).toMatchObject({ code: 'PHONE_CALLS_NEED_US_NUMBER' });
        expect(h.update).not.toHaveBeenCalled();
    });

    it('refuses calls to an employer account, and writes nothing', async () => {
        h.findUnique.mockResolvedValue(stored({ role: 'employer', phone: '+12125550123' }));
        const res = await patch({ phoneCallConsent: true });
        expect(res.status).toBe(403);
        expect(await res.json()).toMatchObject({ code: 'PHONE_CALLS_JOB_SEEKERS_ONLY' });
        expect(h.update).not.toHaveBeenCalled();
    });

    it('lets the number go at any time, and calls go off with it', async () => {
        h.findUnique.mockResolvedValue(stored({ phone: '+12125550123', phoneCallConsent: true, phoneCallConsentAt: EARLIER }));
        expect((await patch({ phone: '', phoneCallConsent: true })).status).toBe(200);
        expect(written()).toMatchObject({ phone: null, phoneCallConsent: false, phoneCallConsentAt: null });
    });

    it('turns calls off and keeps the number', async () => {
        h.findUnique.mockResolvedValue(stored({ phone: '+12125550123', phoneCallConsent: true, phoneCallConsentAt: EARLIER }));
        await patch({ phone: '+12125550123', phoneCallConsent: false });
        expect(written()).toMatchObject({ phone: '+12125550123', phoneCallConsent: false, phoneCallConsentAt: null });
    });

    it('leaves the number and the switch alone on a save that sends neither, without reading them', async () => {
        h.findUnique.mockResolvedValue(stored({ phone: '+12125550123', phoneCallConsent: true, phoneCallConsentAt: EARLIER }));
        expect((await patch({ headline: 'Family NP' })).status).toBe(200);
        expect(h.findUnique).not.toHaveBeenCalled();
        expect(written()).not.toHaveProperty('phone');
        expect(written()).not.toHaveProperty('phoneCallConsent');
        expect(written()).not.toHaveProperty('phoneCallConsentAt');
    });

    it('turns calls off when a save changes the number without the switch', async () => {
        h.findUnique.mockResolvedValue(stored({ phone: '+12125550123', phoneCallConsent: true, phoneCallConsentAt: EARLIER }));
        await patch({ phone: '(312) 555-0199' });
        expect(written()).toMatchObject({ phone: '+13125550199', phoneCallConsent: false, phoneCallConsentAt: null });
    });

    it('keeps calls on when the same number is saved again without the switch', async () => {
        h.findUnique.mockResolvedValue(stored({ phone: '+12125550123', phoneCallConsent: true, phoneCallConsentAt: EARLIER }));
        await patch({ phone: '212.555.0123' });
        expect(written().phone).toBe('+12125550123');
        expect(written()).not.toHaveProperty('phoneCallConsent');
        expect(written()).not.toHaveProperty('phoneCallConsentAt');
    });
});

describe('PATCH /api/auth/profile: a request it cannot read is refused before anything is written', () => {
    it.each([['yes'], [1], [null], [{}]])('answers a switch of %j with 400 and a plain sentence', async (value) => {
        const res = await patch({ phone: '(212) 555-0123', phoneCallConsent: value });
        expect(res.status).toBe(400);
        expect((await res.json()).error).toMatch(/turned on or off/);
        expect(h.update).not.toHaveBeenCalled();
    });

    it.each([[2125550123], [{ number: '2125550123' }], [['2125550123']], [true]])(
        'answers a phone of %j with 400, not 500',
        async (value) => {
            const res = await patch({ phone: value });
            expect(res.status).toBe(400);
            expect((await res.json()).error).toMatch(/phone number as text/);
            expect(h.update).not.toHaveBeenCalled();
        },
    );

    it('answers 404 when there is no profile to save the phone on', async () => {
        h.findUnique.mockResolvedValue(null);
        expect((await patch({ phone: '(212) 555-0123' })).status).toBe(404);
        expect(h.update).not.toHaveBeenCalled();
    });
});

describe('PATCH /api/auth/profile: one read serves the deleted account check and the phone', () => {
    it('reads the row once, keeps a deleted account out of the pool, and still saves its phone', async () => {
        h.findUnique.mockResolvedValue(stored({ deletedAt: new Date('2026-12-10T00:00:00Z') }));
        expect((await patch({ openToOffers: true, profileVisible: true, phone: '(212) 555-0123' })).status).toBe(200);
        expect(h.findUnique).toHaveBeenCalledTimes(1);
        expect(written()).not.toHaveProperty('openToOffers');
        expect(written()).not.toHaveProperty('profileVisible');
        expect(written().phone).toBe('+12125550123');
    });

    it('waits for a restore before a deleted account turns calls on, as visibility does, and still saves its number', async () => {
        h.findUnique.mockResolvedValue(stored({ deletedAt: new Date('2026-12-10T00:00:00Z') }));
        expect((await patch({ phone: '(212) 555-0123', phoneCallConsent: true })).status).toBe(200);
        expect(written().phone).toBe('+12125550123');
        expect(written().phoneCallConsent).not.toBe(true);
        expect(written().phoneCallConsentAt ?? null).toBeNull();
    });
});
