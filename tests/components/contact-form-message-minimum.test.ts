/**
 * The /contact form holds the message to the same 30-character floor as
 * /api/contact (owner, 2026-12-11) and tells the person how many more
 * characters it needs, before anything is sent. react-hook-form is stubbed so
 * the test can read the rules the form registers for each field.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

type MessageRules = {
    required?: string;
    minLength?: unknown;
    validate?: (value: string) => true | string;
};

const registered = vi.hoisted(() => ({ rules: {} as Record<string, unknown> }));

vi.mock('react-hook-form', () => ({
    useForm: () => ({
        register: (name: string, rules?: unknown) => {
            registered.rules[name] = rules;
            return { name, onChange: () => undefined, onBlur: () => undefined, ref: () => undefined };
        },
        handleSubmit: (fn: unknown) => fn,
        reset: () => undefined,
        formState: { errors: {} },
    }),
}));

import ContactForm from '@/app/contact/ContactForm';

function messageRules(): MessageRules {
    renderToStaticMarkup(createElement(ContactForm));
    return registered.rules.message as MessageRules;
}

afterEach(() => {
    registered.rules = {};
});

describe('contact form message minimum', () => {
    it('still asks for a message when the field is empty', () => {
        expect(messageRules().required).toBe('Message is required');
    });

    it('tells the person how many more characters a short message needs', () => {
        const { validate } = messageRules();
        expect(validate?.('+1 (314) 555-0142')).toBe(
            'Please add 13 more characters. Messages need at least 30 characters so we can help.',
        );
        expect(validate?.(`  ${'a'.repeat(29)}  `)).toBe(
            'Please add 1 more character. Messages need at least 30 characters so we can help.',
        );
    });

    it('lets a message of 30 characters through, with no older 10-character rule left beside it', () => {
        const rules = messageRules();
        expect(rules.validate?.('Please call me about the role.')).toBe(true);
        expect(rules).not.toHaveProperty('minLength');
    });

    it('states the minimum in the empty field', () => {
        const html = renderToStaticMarkup(createElement(ContactForm));
        expect(html).toContain('placeholder="Tell us how we can help (at least 30 characters)"');
    });
});
