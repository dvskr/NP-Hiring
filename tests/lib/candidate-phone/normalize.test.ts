/**
 * The candidate phone normalizer (lib/candidate-phone/normalize.ts): a job seeker's number is stored as E.164, and
 * an employer is only ever shown a valid US number. Every number here is fictional: the 555-01XX lines are the
 * ones the numbering plan keeps for examples.
 */
import { describe, expect, it } from 'vitest';
import { formatUsPhone, normalizeUsPhone, phoneForForms } from '@/lib/candidate-phone/normalize';

const E164 = '+12125550123';

describe('normalizeUsPhone: the ways a person writes a US number become one E.164 value', () => {
    it.each([
        ['(212) 555-0123'],
        ['212-555-0123'],
        ['212.555.0123'],
        ['212 555 0123'],
        ['2125550123'],
        ['1 212 555 0123'],
        ['1-212-555-0123'],
        ['12125550123'],
        ['+1 212 555 0123'],
        ['+1 (212) 555-0123'],
        ['+1-212-555-0123'],
        ['+12125550123'],
        ['  (212) 555-0123  '],
    ])('%s', (typed) => {
        expect(normalizeUsPhone(typed)).toBe(E164);
    });

    it('keeps US territories, which share +1 and are the US: Puerto Rico, Guam, the US Virgin Islands', () => {
        expect(normalizeUsPhone('(787) 555-0123')).toBe('+17875550123');
        expect(normalizeUsPhone('(671) 555-0123')).toBe('+16715550123');
        expect(normalizeUsPhone('(340) 555-0123')).toBe('+13405550123');
    });

    it('keeps a toll-free number: calling it costs the employer nothing', () => {
        expect(normalizeUsPhone('(800) 555-0123')).toBe('+18005550123');
    });
});

describe('normalizeUsPhone: anything that is not a whole, valid US number is refused', () => {
    it.each([
        ['nothing', ''],
        ['spaces', '   '],
        ['seven digits, no area code', '555-0123'],
        ['nine digits', '212-555-012'],
        ['twelve digits', '212-555-01234'],
        ['eleven digits that do not start with 1', '22125550123'],
        ['a plus that is not +1', '+2125550123'],
        ['another country', '+44 20 7946 0958'],
        ['two plus signs', '++12125550123'],
        ['a plus in the middle', '212+555-0123'],
        ['an area code that starts with 0', '(012) 555-0123'],
        ['an area code that starts with 1', '(112) 555-0123'],
        ['a service code as the area code', '(911) 555-0123'],
        ['a reserved area code (9 in the middle)', '(292) 555-0123'],
        ['an exchange that starts with 0', '(212) 055-0123'],
        ['an exchange that starts with 1', '(212) 155-0123'],
        ['a service code as the exchange', '(212) 411-0123'],
        ['a premium rate number, which charges the caller', '(900) 555-0123'],
        ['an extension', '212-555-0123 x45'],
        ['an extension, spelled out', '212-555-0123 ext. 45'],
        ['an extension after #', '212-555-0123#45'],
        ['letters', '1-800-FLOWERS'],
        ['a tel: link', 'tel:+12125550123'],
        ['a very long run of digits', '2'.repeat(100)],
    ])('%s', (_label, typed) => {
        expect(normalizeUsPhone(typed)).toBeNull();
    });

    it.each([
        ['Jamaica', '(876) 555-0123'],
        ['the Dominican Republic', '(809) 555-0123'],
        ['Bermuda', '(441) 555-0123'],
        ['the Bahamas', '(242) 555-0123'],
        ['Toronto', '(416) 555-0123'],
        ['Vancouver', '(604) 555-0123'],
        ['Montreal', '(514) 555-0123'],
    ])('a +1 number from %s is not a US number', (_place, typed) => {
        expect(normalizeUsPhone(typed)).toBeNull();
    });

    it('refuses what is not text at all', () => {
        expect(normalizeUsPhone(null)).toBeNull();
        expect(normalizeUsPhone(undefined)).toBeNull();
        expect(normalizeUsPhone(2125550123 as unknown as string)).toBeNull();
        expect(normalizeUsPhone({ phone: E164 } as unknown as string)).toBeNull();
    });
});

describe('formatUsPhone: an E.164 US number as a person reads it', () => {
    it('reads +12125550123 as (212) 555-0123', () => {
        expect(formatUsPhone(E164)).toBe('(212) 555-0123');
    });

    it('leaves anything else as it is', () => {
        expect(formatUsPhone('555-0142')).toBe('555-0142');
        expect(formatUsPhone('+44 20 7946 0958')).toBe('+44 20 7946 0958');
        expect(formatUsPhone('')).toBe('');
    });
});

describe('phoneForForms: what an application form (the autofill extension) is given', () => {
    it('a stored E.164 number, in the national form forms expect', () => {
        expect(phoneForForms(E164)).toBe('(212) 555-0123');
    });

    it('a number stored before this change, or from another country, as it was typed', () => {
        expect(phoneForForms('212-555-0123')).toBe('212-555-0123');
        expect(phoneForForms('+44 20 7946 0958')).toBe('+44 20 7946 0958');
    });

    it('no number as no number', () => {
        expect(phoneForForms(null)).toBeNull();
        expect(phoneForForms(undefined)).toBeNull();
    });
});
