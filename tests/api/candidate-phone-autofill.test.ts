/**
 * The phone now stored as E.164 (lib/candidate-phone/normalize.ts) still reaches application forms as forms expect
 * it: the autofill extension's profile (GET /api/profile/export) and the field classifier's prompt
 * (app/api/autofill/classify-fields buildProfileContext, which also feeds the prompt's "phone" key) give a US number
 * as (212) 555-0123, and a number stored before the change, or from another country, as it was typed.
 * All fixtures are fictional (555-01XX numbers, .example addresses).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const h = vi.hoisted(() => ({ phone: null as string | null }));

vi.mock('@/lib/prisma', () => ({
    prisma: {
        userProfile: {
            findUnique: vi.fn(async () => ({
                id: 'profile-fic-1', supabaseId: 'sb-fic-1', email: 'avery@mail.example', role: 'job_seeker',
                firstName: 'Avery', lastName: 'Quinn', phone: h.phone, yearsExperience: 4, specialties: null, headline: 'Family NP',
                addressLine1: null, addressLine2: null, city: null, state: null, zipCode: null, country: 'US',
                linkedinUrl: null, avatarUrl: null, resumeUrl: null, npiNumber: null, deaNumber: null,
                deaExpirationDate: null, workAuthorized: null, requiresSponsorship: null, veteranStatus: null,
                disabilityStatus: null, raceEthnicity: null, gender: null, preferredWorkMode: null, preferredJobType: null,
                desiredSalaryMin: null, desiredSalaryMax: null, desiredSalaryType: null, availableDate: null,
                openToOffers: true, updatedAt: new Date('2026-12-16T00:00:00Z'),
                licenses: [], certificationRecords: [], education: [], workExperience: [], screeningAnswers: [],
                openEndedResponses: [], candidateReferences: [],
            })),
        },
    },
}));
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'sb-fic-1' } }, error: null }) } }),
}));
vi.mock('@/lib/verify-extension-token', () => ({ verifyExtensionToken: vi.fn(async () => null) }));
vi.mock('@/lib/audit-log', () => ({ logAudit: vi.fn(async () => undefined) }));
vi.mock('@/lib/resume-storage', () => ({
    mintResumeReadUrl: async () => null,
    extractRequestContext: () => ({ ip: null, userAgent: null }),
    toOwnResumePath: () => null,
}));
vi.mock('@/lib/avatar-url', () => ({ signAvatarUrl: async () => null }));

import { GET as profileExport } from '@/app/api/profile/export/route';
import { buildProfileContext } from '@/app/api/autofill/classify-fields/route';

beforeEach(() => {
    h.phone = null;
});

async function exportedPhone(): Promise<unknown> {
    const res = await profileExport(new NextRequest('https://example.com/api/profile/export'));
    expect(res.status).toBe(200);
    return ((await res.json()).personal as { phone: unknown }).phone;
}

describe('the autofill extension\'s profile', () => {
    it('gives a stored E.164 number in the national form', async () => {
        h.phone = '+12125550123';
        expect(await exportedPhone()).toBe('(212) 555-0123');
    });

    it('gives a number stored before the change, or from another country, as it was typed', async () => {
        h.phone = '212-555-0123';
        expect(await exportedPhone()).toBe('212-555-0123');
        h.phone = '+44 20 7946 0958';
        expect(await exportedPhone()).toBe('+44 20 7946 0958');
    });

    it('gives no number as no number', async () => {
        expect(await exportedPhone()).toBeNull();
    });
});

describe('the field classifier\'s profile text', () => {
    it('reads a stored E.164 number in the national form', () => {
        expect(buildProfileContext({ phone: '+12125550123' })).toContain('Phone: (212) 555-0123');
    });

    it('reads any other number as it was typed, and leaves out no number', () => {
        expect(buildProfileContext({ phone: '212-555-0123' })).toContain('Phone: 212-555-0123');
        expect(buildProfileContext({ firstName: 'Avery', phone: null })).not.toContain('Phone:');
    });

    it('never puts the stored E.164 form in front of the model', () => {
        expect(buildProfileContext({ firstName: 'Avery', phone: '+12125550123' })).not.toContain('+12125550123');
    });
});
