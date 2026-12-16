/**
 * "Let employers call me about jobs" (lib/candidate-phone/consent.ts): what a save of the phone and the switch
 * writes, and what it refuses.
 *
 *   - The switch is off until the job seeker turns it on, and only a job seeker with a valid US number can turn it on.
 *   - A US number is stored as E.164 whatever way it was typed; any other number is kept as typed and never shown.
 *   - Removing the number always works and turns the switch off.
 *   - A number changed by anything but the save that carries the switch (a resume fill, a re-run of sign-up) turns
 *     the switch off: consent was given for the number the job seeker saw beside it.
 *
 * Every number is fictional (555-01XX).
 */
import { describe, expect, it } from 'vitest';
import { PHONE_CALLS_OFF, planPhoneSave, storedPhoneOf, type StoredCallSettings } from '@/lib/candidate-phone/consent';

const NOW = new Date('2026-12-16T15:00:00Z');
const EARLIER = new Date('2026-12-01T09:00:00Z');

const seeker = (over: Partial<StoredCallSettings> = {}): StoredCallSettings => ({
    role: 'job_seeker',
    phone: null,
    phoneCallConsent: false,
    phoneCallConsentAt: null,
    ...over,
});

const consenting = (over: Partial<StoredCallSettings> = {}) =>
    seeker({ phone: '+12125550123', phoneCallConsent: true, phoneCallConsentAt: EARLIER, ...over });

const fieldsOf = (result: ReturnType<typeof planPhoneSave>) => {
    if (!result.ok) throw new Error(`refused: ${result.body.code}`);
    return result.data;
};

describe('storedPhoneOf', () => {
    it('stores a US number as E.164, however it was typed', () => {
        expect(storedPhoneOf('(212) 555-0123')).toBe('+12125550123');
        expect(storedPhoneOf('1-212-555-0123')).toBe('+12125550123');
    });

    it('keeps any other number as typed (the autofill extension still fills it; it is never shown to an employer)', () => {
        expect(storedPhoneOf('+44 20 7946 0958')).toBe('+44 20 7946 0958');
        expect(storedPhoneOf('555-0142')).toBe('555-0142');
    });
});

describe('a save that touches neither the phone nor the switch', () => {
    it('writes nothing about either', () => {
        expect(fieldsOf(planPhoneSave(consenting(), {}, NOW))).toEqual({});
    });
});

describe('saving the number', () => {
    it('stores it as E.164 and leaves a switch that is off, off', () => {
        expect(fieldsOf(planPhoneSave(seeker(), { phone: '212.555.0123' }, NOW))).toMatchObject({ phone: '+12125550123' });
    });

    it('keeps the switch on when the same number is saved again in another form', () => {
        const fields = fieldsOf(planPhoneSave(consenting(), { phone: '(212) 555-0123' }, NOW));
        expect(fields).toEqual({ phone: '+12125550123' });
    });

    it('turns the switch off when the number changes and the save does not carry the switch (a resume fill, sign-up)', () => {
        const fields = fieldsOf(planPhoneSave(consenting(), { phone: '(312) 555-0199' }, NOW));
        expect(fields).toEqual({ phone: '+13125550199', ...PHONE_CALLS_OFF });
    });

    it('turns the switch off when a US number is replaced by one from another country', () => {
        const fields = fieldsOf(planPhoneSave(consenting(), { phone: '+44 20 7946 0958' }, NOW));
        expect(fields).toEqual({ phone: '+44 20 7946 0958', ...PHONE_CALLS_OFF });
    });
});

describe('removing the number', () => {
    it.each([[null], ['']])('works at any time (%j) and turns the switch off', (phone) => {
        expect(fieldsOf(planPhoneSave(consenting(), { phone }, NOW))).toEqual({ phone: null, ...PHONE_CALLS_OFF });
    });

    it('wins over a switch the same save still sends as on', () => {
        expect(fieldsOf(planPhoneSave(consenting(), { phone: '', consent: true }, NOW))).toEqual({ phone: null, ...PHONE_CALLS_OFF });
    });
});

describe('turning the switch on', () => {
    it('needs a job seeker with a valid US number, and records when', () => {
        const fields = fieldsOf(planPhoneSave(seeker(), { phone: '(212) 555-0123', consent: true }, NOW));
        expect(fields).toEqual({ phone: '+12125550123', phoneCallConsent: true, phoneCallConsentAt: NOW });
    });

    it('works with the number already saved', () => {
        const fields = fieldsOf(planPhoneSave(seeker({ phone: '+12125550123' }), { consent: true }, NOW));
        expect(fields).toEqual({ phoneCallConsent: true, phoneCallConsentAt: NOW });
    });

    it('keeps the date it was first turned on when nothing changed', () => {
        const fields = fieldsOf(planPhoneSave(consenting(), { phone: '+12125550123', consent: true }, NOW));
        expect(fields).toEqual({ phone: '+12125550123', phoneCallConsent: true, phoneCallConsentAt: EARLIER });
    });

    it('dates it again when the save changes the number beside it', () => {
        const fields = fieldsOf(planPhoneSave(consenting(), { phone: '(312) 555-0199', consent: true }, NOW));
        expect(fields).toEqual({ phone: '+13125550199', phoneCallConsent: true, phoneCallConsentAt: NOW });
    });

    it.each([
        ['seven digits', '555-0123'],
        ['another country', '+44 20 7946 0958'],
        ['a +1 number from Canada', '(416) 555-0123'],
        ['an extension', '212-555-0123 x45'],
    ])('is refused with %s, and nothing is written', (_label, phone) => {
        const result = planPhoneSave(seeker(), { phone, consent: true }, NOW);
        expect(result.ok).toBe(false);
        if (result.ok) return;
        expect(result.status).toBe(400);
        expect(result.body.code).toBe('PHONE_CALLS_NEED_US_NUMBER');
        expect(result.body.error).toMatch(/US phone number/);
    });

    it('is refused with no number at all', () => {
        const result = planPhoneSave(seeker(), { consent: true }, NOW);
        expect(result).toMatchObject({ ok: false, status: 400, body: { code: 'PHONE_CALLS_NEED_US_NUMBER' } });
    });

    it('is refused a legacy number saved before this change that is not a US number', () => {
        const result = planPhoneSave(seeker({ phone: '555-0142' }), { consent: true }, NOW);
        expect(result).toMatchObject({ ok: false, status: 400 });
    });

    it.each([['employer'], ['admin']])('is refused to an %s account: only job seekers are called about jobs', (role) => {
        const result = planPhoneSave(seeker({ role, phone: '+12125550123' }), { consent: true }, NOW);
        expect(result).toMatchObject({ ok: false, status: 403, body: { code: 'PHONE_CALLS_JOB_SEEKERS_ONLY' } });
    });
});

describe('turning the switch off', () => {
    it('clears the switch and its date, and keeps the number', () => {
        expect(fieldsOf(planPhoneSave(consenting(), { phone: '+12125550123', consent: false }, NOW)))
            .toEqual({ phone: '+12125550123', ...PHONE_CALLS_OFF });
    });

    it('works for any account, with or without a number', () => {
        expect(fieldsOf(planPhoneSave(seeker({ role: 'employer' }), { consent: false }, NOW))).toEqual({ ...PHONE_CALLS_OFF });
    });
});

describe('PHONE_CALLS_OFF, the write every lifecycle switch-off spreads', () => {
    it('is the switch off with no date, and cannot be changed by a caller', () => {
        expect(PHONE_CALLS_OFF).toEqual({ phoneCallConsent: false, phoneCallConsentAt: null });
        expect(Object.isFrozen(PHONE_CALLS_OFF)).toBe(true);
    });
});
