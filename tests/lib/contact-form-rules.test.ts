/**
 * The contact form's message floor (owner, 2026-12-11): a message has to say
 * enough to act on. One arrived whose whole text was a phone number, which left
 * support with nothing to answer. The browser and /api/contact share these
 * helpers, so both count the same way and give the same words.
 */
import { describe, expect, it } from 'vitest';
import {
    CONTACT_MESSAGE_MIN_LENGTH,
    contactMessageShortfall,
    contactMessageTooShortError,
} from '@/lib/contact-form-rules';

describe('contact message minimum', () => {
    it('is 30 characters', () => {
        expect(CONTACT_MESSAGE_MIN_LENGTH).toBe(30);
    });

    it('counts the characters still missing, after trimming the ends', () => {
        expect(contactMessageShortfall('+1 (314) 555-0142')).toBe(13);
        expect(contactMessageShortfall(`   ${'a'.repeat(29)}   `)).toBe(1);
        expect(contactMessageShortfall('Please call me about the role.')).toBe(0);
        expect(contactMessageShortfall('a'.repeat(400))).toBe(0);
    });

    it('reads a missing or non-text message as empty', () => {
        expect(contactMessageShortfall(undefined)).toBe(30);
        expect(contactMessageShortfall(null)).toBe(30);
        expect(contactMessageShortfall(42)).toBe(30);
    });

    it('says how many more characters are needed, in the singular for one', () => {
        expect(contactMessageTooShortError(13)).toBe(
            'Please add 13 more characters. Messages need at least 30 characters so we can help.',
        );
        expect(contactMessageTooShortError(1)).toBe(
            'Please add 1 more character. Messages need at least 30 characters so we can help.',
        );
    });
});
