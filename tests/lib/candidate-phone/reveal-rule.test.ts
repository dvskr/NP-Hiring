/**
 * Who may see a job seeker's phone number (lib/candidate-phone/reveal-rule.ts), gate by gate.
 *
 *   - the viewer is an employer (an admin reads accounts on the admin side, logged there; a job seeker never);
 *   - the job seeker is a job seeker whose account is not deleted;
 *   - the employer may reach them: an application the job seeker sent here, not withdrawn, to one of the employer's
 *     posts, or an unlock (a ProfileView row) of a profile that is still visible to employers;
 *   - the switch is on, and the number is a valid US number.
 *
 * The gates are checked in that order, so an employer who may not reach a job seeker learns nothing about their
 * switch. The number itself comes back only from decideReveal, as E.164. All fixtures are fictional.
 */
import { describe, expect, it } from 'vitest';
import {
    decideReveal,
    isOpenApplication,
    mayOfferPhone,
    openApplicationsWhere,
    type CandidateCallFacts,
    type RevealAccessFacts,
} from '@/lib/candidate-phone/reveal-rule';

const candidate = (over: Partial<CandidateCallFacts & { phone: string | null }> = {}) => ({
    role: 'job_seeker',
    deletedAt: null as Date | null,
    profileVisible: true,
    openToOffers: true,
    phoneCallConsent: true,
    phone: '+12125550123' as string | null,
    ...over,
});

const NO_ACCESS: RevealAccessFacts = { unlocked: false, openApplicationId: null };
const UNLOCKED: RevealAccessFacts = { unlocked: true, openApplicationId: null };
const APPLIED: RevealAccessFacts = { unlocked: false, openApplicationId: 'app-fic-1' };

describe('decideReveal: the number, and what allowed it', () => {
    it('shows an employer who unlocked the profile the number as E.164, via the unlock', () => {
        expect(decideReveal('employer', candidate(), UNLOCKED)).toEqual({
            ok: true, phone: '+12125550123', access: { kind: 'unlock' },
        });
    });

    it('shows an employer the job seeker applied to the number, via that application', () => {
        expect(decideReveal('employer', candidate(), APPLIED)).toEqual({
            ok: true, phone: '+12125550123', access: { kind: 'application', applicationId: 'app-fic-1' },
        });
    });

    it('names the application when the employer both unlocked and received one', () => {
        const decision = decideReveal('employer', candidate(), { unlocked: true, openApplicationId: 'app-fic-1' });
        expect(decision).toMatchObject({ ok: true, access: { kind: 'application' } });
    });

    it('reads a number saved before this change in its E.164 form', () => {
        expect(decideReveal('employer', candidate({ phone: '(212) 555-0123' }), UNLOCKED)).toMatchObject({ ok: true, phone: '+12125550123' });
    });
});

describe('decideReveal: every gate refuses on its own', () => {
    it.each([
        ['an admin (admins read accounts on the admin side)', 'admin'],
        ['a job seeker', 'job_seeker'],
        ['no profile', null],
        ['an unknown role', 'recruiter'],
    ])('the viewer is %s: not an employer', (_label, role) => {
        expect(decideReveal(role, candidate(), UNLOCKED)).toEqual({ ok: false, reason: 'not_employer' });
    });

    it('no such account', () => {
        expect(decideReveal('employer', null, UNLOCKED)).toEqual({ ok: false, reason: 'not_found' });
    });

    it('the account is an employer\'s, whose own number sits in the same column', () => {
        expect(decideReveal('employer', candidate({ role: 'employer' }), UNLOCKED)).toEqual({ ok: false, reason: 'not_found' });
    });

    it('the account is deleted (in its 30 days, before the purge)', () => {
        expect(decideReveal('employer', candidate({ deletedAt: new Date('2026-12-10T00:00:00Z') }), APPLIED))
            .toEqual({ ok: false, reason: 'not_found' });
    });

    it('the employer neither unlocked the profile nor received an application from them', () => {
        expect(decideReveal('employer', candidate(), NO_ACCESS)).toEqual({ ok: false, reason: 'no_access' });
    });

    it('an unlock no longer reaches a profile its owner hid from employers', () => {
        expect(decideReveal('employer', candidate({ profileVisible: false }), UNLOCKED)).toEqual({ ok: false, reason: 'no_access' });
        expect(decideReveal('employer', candidate({ openToOffers: false }), UNLOCKED)).toEqual({ ok: false, reason: 'no_access' });
    });

    it('an application still reaches a job seeker who hid their profile: they applied to this employer', () => {
        expect(decideReveal('employer', candidate({ profileVisible: false, openToOffers: false }), APPLIED)).toMatchObject({ ok: true });
    });

    it('the switch is off, even with a valid US number present (a resume-filled number is not consent)', () => {
        expect(decideReveal('employer', candidate({ phoneCallConsent: false }), UNLOCKED)).toEqual({ ok: false, reason: 'not_shared' });
    });

    it.each([
        ['no number', null],
        ['an empty number', ''],
        ['a number from another country', '+44 20 7946 0958'],
        ['seven digits', '555-0142'],
        ['a +1 number from Canada', '+14165550123'],
    ])('the switch is on but there is %s: only a valid US number is shown', (_label, phone) => {
        expect(decideReveal('employer', candidate({ phone }), UNLOCKED)).toEqual({ ok: false, reason: 'not_shared' });
    });

    it('checks the switch only after access, so an employer without access learns nothing about it', () => {
        expect(decideReveal('employer', candidate({ phoneCallConsent: false, phone: null }), NO_ACCESS))
            .toEqual({ ok: false, reason: 'no_access' });
    });
});

describe('mayOfferPhone: whether a page offers the button (every gate but the number, which it never reads)', () => {
    // The facts without the number: the offer never reads it.
    const facts = (over: Partial<CandidateCallFacts> = {}): CandidateCallFacts => {
        const full = candidate(over);
        return {
            role: full.role,
            deletedAt: full.deletedAt,
            profileVisible: full.profileVisible,
            openToOffers: full.openToOffers,
            phoneCallConsent: full.phoneCallConsent,
        };
    };

    it('offers it where decideReveal would show a number', () => {
        expect(mayOfferPhone('employer', facts(), UNLOCKED)).toBe(true);
        expect(mayOfferPhone('employer', facts(), APPLIED)).toBe(true);
    });

    it.each([
        ['to an admin', 'admin', facts(), UNLOCKED],
        ['with the switch off', 'employer', facts({ phoneCallConsent: false }), UNLOCKED],
        ['for a deleted account', 'employer', facts({ deletedAt: new Date('2026-12-10T00:00:00Z') }), APPLIED],
        ['without access', 'employer', facts(), NO_ACCESS],
        ['for a hidden profile reached only by an unlock', 'employer', facts({ profileVisible: false }), UNLOCKED],
    ])('does not offer it %s', (_label, role, candidateFacts, access) => {
        expect(mayOfferPhone(role as string, candidateFacts as CandidateCallFacts, access as RevealAccessFacts)).toBe(false);
    });
});

describe('isOpenApplication: which application counts as access, for a list that already loaded the row', () => {
    const row = (over: Partial<{ consentGiven: boolean; status: string; withdrawnAt: Date | null }> = {}) => ({
        consentGiven: true, status: 'applied', withdrawnAt: null as Date | null, ...over,
    });

    it('an application sent here and not withdrawn, at any stage of review', () => {
        for (const status of ['applied', 'screening', 'interview', 'offered', 'hired', 'rejected']) {
            expect(isOpenApplication(row({ status }))).toBe(true);
        }
    });

    it.each([
        ['the job seeker\'s own note that they applied elsewhere (no consent: POST /api/applications)', { consentGiven: false }],
        ['withdrawn by its status', { status: 'withdrawn' }],
        ['withdrawn by its date', { withdrawnAt: new Date('2026-12-05T00:00:00Z') }],
    ])('not %s', (_label, over) => {
        expect(isOpenApplication(row(over))).toBe(false);
    });
});

describe('openApplicationsWhere: the same case for a read, to the viewer\'s own posts only', () => {
    it('asks for consent, no withdrawal by date or status, and the viewer\'s ownership rule', () => {
        const where = openApplicationsWhere({ id: 'sb-employer-fic-1', email: 'hiring@clinic-fic.example', email_confirmed_at: '2026-01-05T00:00:00Z' }, 'sb-cand-fic-1');
        expect(where).toEqual({
            userId: 'sb-cand-fic-1',
            consentGiven: true,
            withdrawnAt: null,
            status: { not: 'withdrawn' },
            job: { employerJobs: { OR: [{ userId: 'sb-employer-fic-1' }, { userId: null, contactEmail: 'hiring@clinic-fic.example' }] } },
        });
    });

    it('leaves out the legacy branch while the session\'s email is not confirmed', () => {
        const where = openApplicationsWhere({ id: 'sb-employer-fic-1', email: 'hiring@clinic-fic.example', email_confirmed_at: null }, 'sb-cand-fic-1');
        expect(where.job).toEqual({ employerJobs: { OR: [{ userId: 'sb-employer-fic-1' }] } });
    });
});
