/**
 * POST /api/contact refuses a message under 30 characters (owner, 2026-12-11)
 * and says how many more are needed. A submission whose whole message was a
 * phone number reached support with nothing to answer. The check runs on the
 * server too, so a request that skips the form is held to the same floor.
 *
 * All fixtures are fictional.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mail = vi.hoisted(() => ({
    sendAndLog: vi.fn(),
    isEmailSuppressed: vi.fn(),
}));

vi.mock('@/lib/email-service', () => ({
    sendAndLog: mail.sendAndLog,
    isEmailSuppressed: mail.isEmailSuppressed,
    buildContactConfirmationHtml: () => '<p>confirmation</p>',
    buildContactNotificationHtml: () => '<p>notification</p>',
}));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => null, RATE_LIMITS: { contact: { limit: 5, windowSeconds: 60 } } }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}));
vi.mock('@/lib/prisma', () => ({ prisma: {} }));
vi.mock('@/lib/tier-limits', () => ({ getEmployerTier: vi.fn() }));

import { POST } from '@/app/api/contact/route';

function contact(message: string, email = 'jordan.reyes@acmehealth.example'): NextRequest {
    return new NextRequest('http://localhost:3000/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Jordan Reyes', email, subject: 'General Inquiry', message }),
    });
}

beforeEach(() => {
    mail.sendAndLog.mockReset().mockResolvedValue({ data: { id: 'email-1' }, error: null });
    mail.isEmailSuppressed.mockReset().mockResolvedValue(false);
});

describe('POST /api/contact message minimum', () => {
    it('refuses a message that is only a phone number, says how many more characters, and sends nothing', async () => {
        const res = await POST(contact('+1 (314) 555-0142'));
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({
            success: false,
            error: 'Please add 13 more characters. Messages need at least 30 characters so we can help.',
        });
        expect(mail.sendAndLog).not.toHaveBeenCalled();
    });

    it('counts the message after trimming its ends', async () => {
        const res = await POST(contact(`    ${'a'.repeat(29)}    `));
        expect(res.status).toBe(400);
        expect((await res.json()).error).toBe(
            'Please add 1 more character. Messages need at least 30 characters so we can help.',
        );
    });

    it('accepts a message of exactly 30 characters and sends both emails', async () => {
        const res = await POST(contact('Please call me about the role.'));
        expect(res.status).toBe(200);
        expect(mail.sendAndLog).toHaveBeenCalledTimes(2);
    });

    it('still answers an invalid email address with the email message', async () => {
        const res = await POST(contact('Too short.', 'not-an-email'));
        expect(res.status).toBe(400);
        expect((await res.json()).error).toBe('Please provide a valid email address.');
    });
});
