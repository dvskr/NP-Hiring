/**
 * A resume upload can fill the phone (POST /api/resume/parse, autoFillProfile). A resume-filled number is never
 * consent: the fill stores a US number as E.164 like a Settings save, and when it changes the number beside a switch
 * that is on, the switch goes off (lib/candidate-phone/consent.ts). The same number written another way keeps it on.
 *
 * The path checks stay real (toBareResumePath, isOwnStoragePath); storage, the parser and the database are fakes.
 * All fixtures are fictional (555-01XX numbers).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const h = vi.hoisted(() => ({
    parsed: {} as Record<string, unknown>,
    profile: null as Record<string, unknown> | null,
    update: vi.fn(),
}));

const USER = 'aaaaaaaa-1111-4222-8333-444444444444';
const OWN_PATH = `local/${USER}/1700000000000-cv.pdf`;

vi.mock('@/lib/rate-limit', () => ({ rateLimit: vi.fn(async () => null) }));
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: { id: 'aaaaaaaa-1111-4222-8333-444444444444' } }, error: null }) },
    }),
}));
vi.mock('@/lib/ai/feature-flags', () => ({ isAiFeatureEnabled: vi.fn(async () => true) }));
vi.mock('@/lib/inngest/client', () => ({ inngest: { send: vi.fn(async () => undefined) } }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('@/lib/resume-parser', () => ({ parseResume: vi.fn(async () => h.parsed) }));
vi.mock('@/lib/resume-storage', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/resume-storage')>()),
    downloadResumeBytes: vi.fn(async () => ({ buffer: Buffer.from('%PDF-1.7'), contentType: 'application/pdf' })),
    extractRequestContext: vi.fn(() => ({ ip: null, userAgent: null })),
}));
vi.mock('@/lib/prisma', () => {
    // An overwrite replaces the structured rows in one transaction; this resume has none to add.
    const rows = () => ({ deleteMany: vi.fn(async () => ({ count: 0 })), findFirst: vi.fn(async () => null), create: vi.fn() });
    return {
        prisma: {
            userProfile: {
                updateMany: vi.fn(async () => ({ count: 1 })),
                findUnique: vi.fn(async () => h.profile),
                update: (...args: unknown[]) => h.update(...args),
            },
            candidateEducation: rows(),
            candidateWorkExperience: rows(),
            candidateLicense: rows(),
            candidateCertification: rows(),
            $transaction: vi.fn(async (ops: unknown[]) => Promise.all(ops)),
        },
    };
});

import { POST } from '@/app/api/resume/parse/route';

const CONSENTED = new Date('2026-12-01T09:00:00Z');

function parse(overwrite: boolean) {
    const query = overwrite ? '?overwrite=1' : '';
    return POST(new NextRequest(`https://example.com/api/resume/parse${query}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ resumeUrl: OWN_PATH }),
    }));
}

function profile(over: Record<string, unknown> = {}) {
    return {
        id: 'profile-fic-1', supabaseId: USER, role: 'job_seeker', resumeUrl: OWN_PATH, firstName: 'Avery', lastName: null,
        phone: '+12125550123', phoneCallConsent: true, phoneCallConsentAt: CONSENTED,
        linkedinUrl: null, headline: null, bio: null, yearsExperience: null, certifications: null, licenseStates: null,
        specialties: null, skills: [], npiNumber: null, deaNumber: null,
        ...over,
    };
}

const written = () => (h.update.mock.calls[0]?.[0] as { data: Record<string, unknown> } | undefined)?.data ?? {};

beforeEach(() => {
    vi.stubEnv('OPENAI_API_KEY', 'test-openai-key');
    h.update.mockReset().mockResolvedValue({});
    h.profile = profile();
    h.parsed = { phone: '(312) 555-0199', headline: 'Family NP' };
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('a resume that fills the phone', () => {
    it('replacing the number (overwrite) stores the new one as E.164 and turns calls off', async () => {
        expect((await parse(true)).status).toBe(200);
        expect(written()).toMatchObject({ phone: '+13125550199', phoneCallConsent: false, phoneCallConsentAt: null });
    });

    it('the same number written another way keeps calls on', async () => {
        h.parsed = { phone: '212.555.0123', headline: 'Family NP' };
        expect((await parse(true)).status).toBe(200);
        expect(written().phone).toBe('+12125550123');
        expect(written()).not.toHaveProperty('phoneCallConsent');
        expect(written()).not.toHaveProperty('phoneCallConsentAt');
    });

    it('a number from another country is kept as written, and calls beside the old number go off', async () => {
        h.parsed = { phone: '+44 20 7946 0958', headline: 'Family NP' };
        expect((await parse(true)).status).toBe(200);
        expect(written()).toMatchObject({ phone: '+44 20 7946 0958', phoneCallConsent: false, phoneCallConsentAt: null });
    });

    it('filling an empty phone never turns calls on', async () => {
        h.profile = profile({ phone: null, phoneCallConsent: false, phoneCallConsentAt: null });
        expect((await parse(false)).status).toBe(200);
        expect(written().phone).toBe('+13125550199');
        expect(written().phoneCallConsent).not.toBe(true);
    });

    it('a number the job seeker already has is kept when the fill only fills empty fields', async () => {
        expect((await parse(false)).status).toBe(200);
        expect(written().headline).toBe('Family NP');
        expect(written()).not.toHaveProperty('phone');
        expect(written()).not.toHaveProperty('phoneCallConsent');
    });
});
