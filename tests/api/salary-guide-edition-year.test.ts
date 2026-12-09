/**
 * POST /api/salary-guide: the email names the edition of the PDF it sends.
 *
 * The subject printed new Date().getFullYear(), so from January 1 it promised
 * a salary guide for a year that has no edition yet and attached the one
 * that exists. It now reads SALARY_GUIDE_EDITION_YEAR, the year in the PDF's
 * own file name (app/api/salary-guide/pdf-availability.ts), as the heading
 * already did. The seeker welcome email's link to the guide, and its admin
 * preview, name the same edition instead of a year typed into the copy.
 *
 * The REAL email service builds and logs the email; Resend is mocked, so
 * nothing is sent.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.unmock('@/lib/email-service');

const h = vi.hoisted(() => ({
    resendSend: vi.fn(),
    db: {
        emailLead: { findUnique: vi.fn(), upsert: vi.fn(), create: vi.fn() },
        userProfile: { findUnique: vi.fn() },
        emailSend: { create: vi.fn() },
    },
}));

vi.mock('resend', () => ({
    Resend: vi.fn().mockImplementation(() => ({
        emails: { send: h.resendSend },
        batch: { send: vi.fn() },
    })),
}));
vi.mock('@/lib/prisma', () => ({ prisma: h.db }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: vi.fn(async () => null) }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

import { brand } from '@/config/brand';
import { SALARY_GUIDE_EDITION_YEAR } from '@/app/api/salary-guide/pdf-availability';

const EDITION = Number(SALARY_GUIDE_EDITION_YEAR);
/** The first seconds of the year after the edition, and a later year again. */
const LATER_CLOCKS = [new Date(Date.UTC(EDITION + 1, 0, 1, 0, 0, 5)), new Date(Date.UTC(EDITION + 3, 6, 15, 12))];

function guideRequest(): NextRequest {
    return new NextRequest('http://localhost/api/salary-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'reader@clinic.example' }),
    });
}

/** Ask for the guide with the clock at `now`; the one message handed to Resend. */
async function requestGuideAt(now: Date): Promise<{ subject: string; html: string }> {
    vi.setSystemTime(now);
    const { POST } = await import('@/app/api/salary-guide/route');

    const res = await POST(guideRequest());

    expect(res.status).toBe(200);
    expect(h.resendSend).toHaveBeenCalledTimes(1);
    return h.resendSend.mock.calls[0][0] as { subject: string; html: string };
}

beforeAll(async () => {
    // The first import of the route is a cold transform of its module graph.
    await import('@/app/api/salary-guide/route');
}, 120_000);

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    process.env.RESEND_API_KEY = 'test-key';
    h.resendSend.mockResolvedValue({ data: { id: 'resend-fic-1' }, error: null });
    h.db.emailLead.findUnique.mockResolvedValue({ unsubscribeToken: 'tok-fic', isSuppressed: false });
    h.db.emailLead.upsert.mockResolvedValue({});
    h.db.userProfile.findUnique.mockResolvedValue(null);
    h.db.emailSend.create.mockResolvedValue({});
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the salary guide email names the edition of the PDF it sends', () => {
    it.each(LATER_CLOCKS.map((now) => [now.toISOString(), now] as const))(
        'keeps the edition year in the subject with the clock at %s',
        async (_label, now) => {
            const { subject } = await requestGuideAt(now);

            expect(subject).toBe(`Your ${SALARY_GUIDE_EDITION_YEAR} ${brand.niche.short} Salary Guide is Ready`);
            expect(subject).not.toContain(String(now.getUTCFullYear()));
        },
    );

    it('its heading and the year it logs name the same edition', async () => {
        const { html } = await requestGuideAt(LATER_CLOCKS[0]);

        expect(html).toContain(`Your ${SALARY_GUIDE_EDITION_YEAR} Salary Guide`);
        const logged = h.db.emailSend.create.mock.calls[0][0] as { data: { emailType: string; metadata: unknown } };
        expect(logged.data.emailType).toBe('salary_guide');
        expect(logged.data.metadata).toEqual({ year: EDITION });
    });

    it('the seeker welcome email links the same edition', async () => {
        vi.setSystemTime(LATER_CLOCKS[0]);
        const { sendSignupWelcomeEmail } = await import('@/lib/email-service');

        expect(await sendSignupWelcomeEmail('reader@clinic.example', 'Avery', 'job_seeker')).toEqual({ success: true });

        const { html } = h.resendSend.mock.calls[0][0] as { html: string };
        expect(html).toContain(`Download the ${SALARY_GUIDE_EDITION_YEAR} Salary Guide`);
    });

    it('so does the admin preview of that welcome email', async () => {
        const { v2Templates } = await import('@/app/api/email-preview/v2-templates');

        expect(v2Templates['signup-seeker'].fn()).toContain(`Download the ${SALARY_GUIDE_EDITION_YEAR} Salary Guide`);
    });
});
