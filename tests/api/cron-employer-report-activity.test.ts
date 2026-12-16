/**
 * Who the monthly hiring report goes to.
 *
 * The report went only to employers whose live posts had at least one view.
 * Views count people only since 2026-12-16 (lib/people-counting.ts), so a
 * post with apply clicks or applications can have none, and the report now
 * leaves a zero views figure out (owner, 2026-12-16: "hide views when 0"). It
 * goes to every employer with any activity: a view, an apply click or an
 * application. An employer with none of the three gets no report.
 *
 * Every address and name is fictional.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

interface EmployerJobRow {
    contactEmail: string;
    employerName: string;
    dashboardToken: string;
    jobId: string;
    job: { title: string; humanViewCount: number; applyClickCount: number };
}

const mocks = vi.hoisted(() => ({
    rows: [] as EmployerJobRow[],
    applications: new Map<string, number>(),
    sendPerformanceReportEmail: vi.fn(),
}));

vi.mock('@/lib/auth/verify-cron-or-admin', () => ({ verifyCronOrAdmin: vi.fn().mockResolvedValue(null) }));
vi.mock('@/lib/cron/track', () => ({
    withCronTracking: async (_name: string, body: () => Promise<{ response: Response }>) => (await body()).response,
}));
vi.mock('@/lib/discord-notifier', () => ({ sendCronFailureAlert: vi.fn(), sendDiscordMessage: vi.fn() }));
vi.mock('@/lib/email-service', () => ({
    sendPerformanceReportEmail: mocks.sendPerformanceReportEmail,
    isEmailSuppressed: async () => false,
}));
vi.mock('@/lib/prisma', () => ({
    prisma: {
        employerJob: { findMany: async () => mocks.rows },
        jobApplication: { count: async ({ where }: { where: { jobId: string } }) => mocks.applications.get(where.jobId) ?? 0 },
        emailSend: { findFirst: async () => null },
    },
}));

import { GET } from '@/app/api/cron/employer-report/route';

function employer(name: string, figures: { views: number; applyClicks: number; applications?: number }): EmployerJobRow {
    const jobId = `job-${name}`;
    mocks.applications.set(jobId, figures.applications ?? 0);
    return {
        contactEmail: `${name}@clinic.example`,
        employerName: `${name} Clinic (Fictional)`,
        dashboardToken: `dash-${name}`,
        jobId,
        job: { title: `Nurse Practitioner, ${name}`, humanViewCount: figures.views, applyClickCount: figures.applyClicks },
    };
}

async function runReport(): Promise<{ reportsSent: number; employersFound: number }> {
    const res = await GET(new NextRequest('https://example.com/api/cron/employer-report'));
    return res.json();
}

/** The addresses a report went to. */
function mailedTo(): string[] {
    return mocks.sendPerformanceReportEmail.mock.calls.map((call) => call[0] as string).sort();
}

beforeEach(() => {
    delete process.env.OUTBOUND_MESSAGING_PAUSED;
    mocks.applications.clear();
    mocks.sendPerformanceReportEmail.mockReset();
    mocks.sendPerformanceReportEmail.mockResolvedValue({ success: true });
});

describe('the monthly report goes to every employer with any activity', () => {
    it('a view, an apply click or an application is enough', async () => {
        mocks.rows = [
            employer('viewed', { views: 5, applyClicks: 0 }),
            employer('clicked', { views: 0, applyClicks: 4 }),
            employer('applied', { views: 0, applyClicks: 0, applications: 2 }),
        ];

        const body = await runReport();

        expect(mailedTo()).toEqual(['applied@clinic.example', 'clicked@clinic.example', 'viewed@clinic.example']);
        expect(body.reportsSent).toBe(3);
    });

    it("hands the email the post's real figures, a zero views figure included, for the email to leave out", async () => {
        mocks.rows = [employer('clicked', { views: 0, applyClicks: 4 })];

        await runReport();

        const [, , jobs, period] = mocks.sendPerformanceReportEmail.mock.calls[0];
        expect(jobs).toEqual([expect.objectContaining({ views: 0, applyClicks: 4, applications: 0 })]);
        expect(period).toBe('Monthly');
    });

    it('an employer with no views, apply clicks or applications gets no report', async () => {
        mocks.rows = [employer('quiet', { views: 0, applyClicks: 0, applications: 0 })];

        const body = await runReport();

        expect(mocks.sendPerformanceReportEmail).not.toHaveBeenCalled();
        expect(body.employersFound).toBe(1);
        expect(body.reportsSent).toBe(0);
    });
});
