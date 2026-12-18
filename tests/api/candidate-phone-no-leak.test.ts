/**
 * A job seeker's phone number is never in a page load or a GET answer: only the Show phone number POST returns it
 * (tests/api/candidate-phone-reveal-route.test.ts). The pages say only whether to offer the button (canShowPhone,
 * lib/candidate-phone/reveal-rule.ts mayOfferPhone), worked out without the number.
 *
 *   - a candidate's page (GET /api/employer/candidates/[id], whose first open is the unlock): canShowPhone on an
 *     unlocked profile, true only while the job seeker's switch is on, false for an admin, and absent from every
 *     answer that did not unlock; never the number, though the route reads the whole profile row;
 *   - the applicants list: canShowPhone per application, true only for an open application (sent here, not
 *     withdrawn) from a job seeker whose switch is on; its read asks for the switch and never for the number, and
 *     the answer carries neither the number nor the facts the flag was worked out from; its CSV has no phone column;
 *   - no other employer-facing route or screen reads the profile's phone (a sweep).
 *
 * The fake database applies the routes' own where clauses to fixture rows (tests/helpers/fake-row-where.ts) and hands
 * over whole rows, the number included, so an answer that copied it would show it. All fixtures are fictional
 * (555-01XX numbers, .example addresses).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readCode, sourceFilesUnder } from '../helpers/source';
import { rowMatches, type Row } from '../helpers/fake-row-where';

const h = vi.hoisted(() => ({
    employer: { id: 'sb-employer-fic-1', email: 'hiring@clinic-fic.example', email_confirmed_at: '2026-10-01T00:00:00Z' },
    role: 'employer',
    candidates: [] as Array<Record<string, unknown>>,
    views: [] as Array<Record<string, unknown>>,
    applications: [] as Array<Record<string, unknown>>,
    unlock: { allowed: true, used: 1, limit: 25, postingId: 'ej-own-1' } as Record<string, unknown>,
    failUnlockWrite: false,
    db: {
        userProfile: { findUnique: vi.fn(), findFirst: vi.fn() },
        profileView: { findUnique: vi.fn(), upsert: vi.fn() },
        jobApplication: { findMany: vi.fn(), findFirst: vi.fn() },
        employerJob: { findMany: vi.fn(), findFirst: vi.fn() },
    },
}));

vi.mock('@/lib/prisma', () => ({ prisma: h.db }));
vi.mock('@/lib/supabase/server', () => ({
    createClient: vi.fn(async () => ({ auth: { getUser: async () => ({ data: { user: h.employer }, error: null }) } })),
}));
vi.mock('@/lib/rate-limit', () => ({
    rateLimit: vi.fn(async () => null),
    RATE_LIMITS: { employer: { limit: 100, windowSeconds: 60 } },
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('@/lib/tier-limits', () => ({
    getEmployerTier: vi.fn(async () => 'pro'),
    getEmployerActivePostings: vi.fn(async () => []),
    canUnlockCandidate: vi.fn(async () => h.unlock),
}));
vi.mock('@/lib/resume-storage', () => ({
    mintResumeReadUrl: vi.fn(async () => null),
    extractRequestContext: vi.fn(() => ({ ip: null, userAgent: null })),
}));
vi.mock('@/lib/avatar-url', () => ({
    signAvatarUrl: vi.fn(async () => null),
    signAvatarUrls: vi.fn(async (rows: unknown[]) => rows.map(() => null)),
}));

import { GET as openCandidate } from '@/app/api/employer/candidates/[id]/route';
import { GET as listApplicants } from '@/app/api/employer/applicants/route';

const NUMBER = '+12125550123';
const LEGACY_NUMBER = '(312) 555-0147';
const NUMBER_DIGITS = /212\D{0,2}555\D?0123|312\D{0,2}555\D?0147/;

/** A job seeker's whole profile row, as the candidate route reads it: the number is in it on purpose. */
function profileRow(supabaseId: string, own: Row = {}): Row {
    return {
        id: `p-${supabaseId}`, supabaseId, role: 'job_seeker', firstName: 'Riley', lastName: 'Fixture',
        email: `${supabaseId}@candidates.example`, linkedinUrl: null, resumeUrl: null, avatarUrl: null,
        headline: 'Family nurse practitioner', bio: null, yearsExperience: 4, specialties: null, certifications: null,
        licenseStates: null, preferredWorkMode: null, preferredJobType: null, availableDate: null,
        desiredSalaryMin: null, desiredSalaryMax: null, profileVisible: true, openToOffers: true, deletedAt: null,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        phone: NUMBER, phoneCallConsent: true, phoneCallConsentAt: new Date('2026-12-01T00:00:00Z'),
        ...own,
    };
}

/** The switch off, beside a number typed before numbers were stored as E.164. */
const CALLS_OFF: Row = { phone: LEGACY_NUMBER, phoneCallConsent: false, phoneCallConsentAt: null };

function applicationRow(id: string, user: Row, own: Row = {}): Row {
    return {
        id, userId: user.supabaseId, jobId: 'job-own-1', sourceUrl: null, status: 'applied', consentGiven: true,
        consentGivenAt: new Date('2026-12-01T12:00:00Z'), withdrawnAt: null, notes: null, coverLetter: null,
        coverLetterUrl: null, resumeUrl: null, appliedAt: new Date('2026-12-01T12:00:00Z'), statusUpdatedAt: null,
        aiMatchScore: null, aiMatchReasons: [], aiMissingItems: [], screeningAnswers: null,
        user: { ...user, skills: [], education: [], workExperience: [], certificationRecords: [], licenses: [] },
        job: { id: 'job-own-1', title: 'Family Nurse Practitioner (Fictional)', isPublished: true, expiresAt: null },
        ...own,
    };
}

const WITHDRAWN_AT = new Date('2026-12-05T00:00:00Z');

/** [application, the applicant's own fields, the application's own fields, whether the button is offered] */
const APPLICATIONS: ReadonlyArray<readonly [string, Row, Row, boolean]> = [
    ['app-calls', {}, {}, true],
    ['app-calls-off', CALLS_OFF, {}, false],
    ['app-withdrawn', {}, { status: 'withdrawn', withdrawnAt: WITHDRAWN_AT }, false],
    // Withdrawn, then moved on by the employer's status menu: still withdrawn by its date.
    ['app-withdrawn-by-date', {}, { status: 'interview', withdrawnAt: WITHDRAWN_AT }, false],
    // The job seeker's own note that they applied elsewhere, not an application sent here.
    ['app-not-sent-here', {}, { consentGiven: false, consentGivenAt: null }, false],
    ['app-deleted-account', { deletedAt: new Date('2026-12-02T00:00:00Z'), profileVisible: false, openToOffers: false }, {}, false],
    // An application still reaches a job seeker who hid their profile: they applied to this employer.
    ['app-hidden-profile', { profileVisible: false, openToOffers: false }, {}, true],
    ['app-employer-account', { role: 'employer' }, {}, false],
];

const unlockRow = (candidateId: string): Row => ({
    id: `view-${candidateId}`, viewerId: h.employer.id, candidateId, employerJobId: 'ej-own-1',
    viewedAt: new Date('2026-12-10T00:00:00Z'),
});

function installDb(): void {
    h.db.userProfile.findUnique.mockImplementation(async () => ({ role: h.role }));
    h.db.userProfile.findFirst.mockImplementation(async ({ where }: { where: Row }) =>
        h.candidates.find((c) => rowMatches(c, where)) ?? null);
    h.db.profileView.findUnique.mockImplementation(async ({ where }: { where: { viewerId_candidateId: Row } }) =>
        h.views.find((v) => rowMatches(v, where.viewerId_candidateId)) ?? null);
    h.db.profileView.upsert.mockImplementation(async ({ where, create }: { where: { viewerId_candidateId: Row }; create: Row }) => {
        if (h.failUnlockWrite) throw new Error('connection reset');
        const existing = h.views.find((v) => rowMatches(v, where.viewerId_candidateId));
        if (existing) return existing;
        const row = { id: `view-${h.views.length + 1}`, viewedAt: new Date(), ...create };
        h.views.push(row);
        return row;
    });
    h.db.employerJob.findFirst.mockResolvedValue(null);
    h.db.employerJob.findMany.mockResolvedValue([
        { jobId: 'job-own-1', job: { id: 'job-own-1', title: 'Family Nurse Practitioner (Fictional)' } },
    ]);
    h.db.jobApplication.findMany.mockImplementation(async ({ where }: { where: Row }) =>
        h.applications.filter((a) => rowMatches(a, where)));
    // The candidate's page looks for the candidate's open application to one of
    // the viewer's posts (lib/employer/applicant-access.ts findOwnApplication).
    // Fixture rows carry no posting link, so the ownership clause is checked to
    // name the viewer and the rest of the case is matched on the rows.
    h.db.jobApplication.findFirst.mockImplementation(async ({ where }: { where: Row & { job?: unknown } }) => {
        const { job, ...rest } = where;
        if (!JSON.stringify(job ?? null).includes(h.employer.id)) return null;
        const found = h.applications.find((a) => rowMatches(a, rest as Row));
        return found ? { ...found, job: { title: 'Family Nurse Practitioner (Fictional)' } } : null;
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    h.role = 'employer';
    h.views = [];
    h.unlock = { allowed: true, used: 1, limit: 25, postingId: 'ej-own-1' };
    h.failUnlockWrite = false;
    h.candidates = [
        profileRow('cand-calls'),
        profileRow('cand-quiet', CALLS_OFF),
        profileRow('cand-hidden', { profileVisible: false }),
    ];
    h.applications = APPLICATIONS.map(([id, user, own]) => applicationRow(id, profileRow(`cand-${id}`, user), own));
    installDb();
});

async function open(id: string): Promise<{ status: number; body: Record<string, unknown> }> {
    const res = await openCandidate(new NextRequest(`http://localhost:3000/api/employer/candidates/${id}`), {
        params: Promise.resolve({ id }),
    });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

type ListedApplication = Record<string, unknown> & { id: string; candidate: Record<string, unknown> & { canShowPhone: unknown } };

async function list(): Promise<{ status: number; body: { applicants: ListedApplication[]; jobs: unknown[] } }> {
    const res = await listApplicants(new NextRequest('http://localhost:3000/api/employer/applicants'));
    return { status: res.status, body: await res.json() };
}

function expectNoNumber(body: unknown): void {
    const text = JSON.stringify(body);
    expect(text).not.toMatch(NUMBER_DIGITS);
    expect(text).not.toMatch(/"phone"\s*:/);
}

describe("a candidate's page never carries the number, and says whether to offer it", () => {
    it('an unlocked profile of a job seeker who allows calls: true', async () => {
        h.views.push(unlockRow('cand-calls'));

        const { status, body } = await open('cand-calls');

        expect(status).toBe(200);
        expect(body).toMatchObject({ hasFullAccess: true, canShowPhone: true });
        expectNoNumber(body);
    });

    it('the first open, which records the unlock and answers in full: true', async () => {
        const { status, body } = await open('cand-calls');

        expect(status).toBe(200);
        expect(h.views).toEqual([expect.objectContaining({ viewerId: h.employer.id, candidateId: 'cand-calls' })]);
        expect(body).toMatchObject({ hasFullAccess: true, canShowPhone: true });
        expectNoNumber(body);
    });

    it('a job seeker who has not turned calls on: false', async () => {
        h.views.push(unlockRow('cand-quiet'));

        const { status, body } = await open('cand-quiet');

        expect(status).toBe(200);
        expect(body).toMatchObject({ hasFullAccess: true, canShowPhone: false });
        expectNoNumber(body);
    });

    it.each([
        ['no unlocks left on its postings', { allowed: false, used: 25, limit: 25 }],
        ['the daily cap', { allowed: false, used: 50, limit: 50, reason: 'daily_cap' }],
        ['no active posting', { allowed: false, used: 0, limit: 25, reason: 'no_posting' }],
    ])('a refused unlock (%s): no flag, no row, no number', async (_label, refusal) => {
        h.unlock = refusal;

        const { status, body } = await open('cand-calls');

        expect(status).toBe(403);
        expect(body).not.toHaveProperty('canShowPhone');
        expect(h.views).toEqual([]);
        expectNoNumber(body);
    });

    it('an unlock that could not be written: no flag', async () => {
        h.failUnlockWrite = true;

        const { status, body } = await open('cand-calls');

        expect(status).toBe(503);
        expect(body).not.toHaveProperty('canShowPhone');
        expectNoNumber(body);
    });

    it('a profile no longer visible to employers, though unlocked earlier: nothing at all', async () => {
        h.views.push(unlockRow('cand-hidden'));

        const { status, body } = await open('cand-hidden');

        expect(status).toBe(404);
        expect(body).toEqual({ error: 'Candidate not found' });
    });

    it('an admin, who reads accounts on the admin side: false', async () => {
        h.role = 'admin';

        const { status, body } = await open('cand-calls');

        expect(status).toBe(200);
        expect(body).toMatchObject({ hasFullAccess: true, canShowPhone: false });
        expectNoNumber(body);
    });
});

describe("a candidate's page opened through the candidate's own application", () => {
    // Since 2026-12-16 the page opens an applicant whose profile is hidden from
    // the talent pool, free, through their open application; the offer counts
    // that application as the reveal rule does.
    it('a hidden profile that applied here, with calls on: true, and no unlock spent', async () => {
        h.candidates.push(profileRow('cand-app-hidden-profile', { profileVisible: false, openToOffers: false }));

        const { status, body } = await open('cand-app-hidden-profile');

        expect(status).toBe(200);
        expect(body).toMatchObject({ hasFullAccess: true, canShowPhone: true });
        // An applicant opens free: any view row the page keeps is charged to no posting.
        expect(h.views.filter((v) => v.employerJobId !== null && v.employerJobId !== undefined)).toEqual([]);
        expectNoNumber(body);
    });

    it('the same with calls off: false', async () => {
        const quiet = profileRow('cand-hidden-quiet', { profileVisible: false, openToOffers: false, ...CALLS_OFF });
        h.candidates.push(quiet);
        h.applications.push(applicationRow('app-hidden-quiet', quiet));

        const { status, body } = await open('cand-hidden-quiet');

        expect(status).toBe(200);
        expect(body).toMatchObject({ hasFullAccess: true, canShowPhone: false });
        expectNoNumber(body);
    });

    it('a withdrawn application opens nothing: the hidden profile stays out of reach', async () => {
        h.candidates.push(profileRow('cand-app-withdrawn', { profileVisible: false, openToOffers: false }));

        const { status, body } = await open('cand-app-withdrawn');

        expect(status).toBe(404);
        expect(body).not.toHaveProperty('canShowPhone');
        expectNoNumber(body);
    });
});

describe('the applicants list never carries the number, and says per application whether to offer it', () => {
    it('true only for an open application, sent here, from a job seeker whose switch is on', async () => {
        const { status, body } = await list();

        expect(status).toBe(200);
        expect(Object.fromEntries(body.applicants.map((a) => [a.id, a.candidate.canShowPhone]))).toEqual(
            Object.fromEntries(APPLICATIONS.map(([id, , , offered]) => [id, offered])),
        );
        expectNoNumber(body);
    });

    it('false on every application when an admin reads the list', async () => {
        h.role = 'admin';

        const { status, body } = await list();

        expect(status).toBe(200);
        expect(body.applicants).toHaveLength(APPLICATIONS.length);
        expect(body.applicants.every((a) => a.candidate.canShowPhone === false)).toBe(true);
        expectNoNumber(body);
    });

    it('asks the database for the switch and the facts beside it, never for the number', async () => {
        await list();

        const read = h.db.jobApplication.findMany.mock.calls[0][0] as { include: { user: { select: Record<string, unknown> } } };
        const select = read.include.user.select;
        expect(select).toMatchObject({ role: true, deletedAt: true, profileVisible: true, openToOffers: true, phoneCallConsent: true });
        expect(select).not.toHaveProperty('phone');
        expect(select).not.toHaveProperty('phoneCallConsentAt');
    });

    it('sends the flag alone, never the facts it was worked out from', async () => {
        const { body } = await list();
        const facts = ['phone', 'phoneCallConsent', 'phoneCallConsentAt', 'role', 'deletedAt', 'profileVisible', 'openToOffers'];

        for (const application of body.applicants) {
            expect(typeof application.candidate.canShowPhone).toBe('boolean');
            for (const key of facts) {
                expect(application.candidate, `${application.id} candidate.${key}`).not.toHaveProperty(key);
                expect(application, `${application.id} ${key}`).not.toHaveProperty(key);
            }
        }
        expect(JSON.stringify(body.jobs)).not.toContain('canShowPhone');
    });

    it('the CSV export has its own columns: no phone and no flag', () => {
        const tab = readCode('components/employer/ApplicantsTab.tsx');
        const csv = tab.slice(tab.indexOf('const handleExportCsv'), tab.indexOf('const statusCounts'));

        for (const column of ['Name:', 'Job:', 'Status:', "'Applied Date':", "'Cover Letter':", "'Has Resume':", "'Has Cover Letter PDF':"]) {
            expect(csv).toContain(column);
        }
        expect(csv).not.toMatch(/phone/i);
    });
});

describe("no other employer-facing route or screen reads the profile's phone", () => {
    // The ones that may: the employer's own number in their settings, the Show phone number route itself, and the
    // button that shows that route's answer.
    const ALLOWED = new Set([
        'app/api/employer/settings/route.ts',
        'app/api/employer/settings/validation.ts',
        'app/employer/settings/EmployerSettingsClient.tsx',
        'app/api/employer/candidates/[id]/phone/route.ts',
        'components/employer/ShowPhoneButton.tsx',
    ]);
    const READS_PHONE = /\.phone\b|\bphone\??\s*:/;

    it('the employer API, the employer pages and screens, the AI app tools and the sitemaps', () => {
        const files = [
            ...sourceFilesUnder(['app/api/employer', 'app/employer', 'components/employer', 'lib/mcp/tools', 'app/api/sitemaps']),
            ...sourceFilesUnder(['lib']).filter((file) => /^lib\/employer[^/]*\.ts$/.test(file)),
            'app/sitemap.ts',
        ];
        // Guards the guard: a wrong root, or a pattern that matches nothing, would make the sweep pass on nothing.
        expect(files.length).toBeGreaterThan(60);
        for (const file of ALLOWED) expect(files, file).toContain(file);
        for (const file of ['app/api/employer/candidates/[id]/phone/route.ts', 'components/employer/ShowPhoneButton.tsx']) {
            expect(READS_PHONE.test(readCode(file)), file).toBe(true);
        }

        const offenders = files.filter((file) => !ALLOWED.has(file) && READS_PHONE.test(readCode(file)));
        expect(offenders).toEqual([]);
    });
});
