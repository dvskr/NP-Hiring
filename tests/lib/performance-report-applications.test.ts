/**
 * The employer hiring report names applications only when there are some,
 * and views only when there are some.
 *
 * Most applicants apply on the employer's own site, which the apply clicks
 * count, so a report that says "0 applications" beside real clicks reads as a
 * failure it is not. With no applications the report shows views and apply
 * clicks alone: in the figures, the preview line and the subject. The subject
 * carries no emoji.
 *
 * Views count people only since 2026-12-16, so a quiet posting can have none:
 * with no views the report leaves out the Views figure, the line that says
 * what Views count, and views in the preview line and the subject (owner,
 * 2026-12-16: "hide views when 0"). Apply clicks always show.
 *
 * The REAL email service runs (the global setup mocks it); Resend is mocked to
 * capture what would be sent. Every address and name is fictional.
 */
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

vi.unmock('@/lib/email-service');

const { resendSendMock } = vi.hoisted(() => ({ resendSendMock: vi.fn() }));
vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({ emails: { send: resendSendMock } })),
}));

import { prisma } from '@/lib/prisma';
import { rowStructureFaults } from '../helpers/email-html';

const TO = 'reader@northfield.example';
const LEAD_TOKEN = 'lead-unsub-token-report';

interface Sent {
  subject: string;
  html: string;
}

function lastSent(): Sent {
  expect(resendSendMock).toHaveBeenCalled();
  return resendSendMock.mock.calls.at(-1)![0] as Sent;
}

/** The width of each figure block in the stats row, in order. */
function statWidths(html: string): string[] {
  return [...html.matchAll(/<td width="(\d+%)" style="padding:16px 12px;/g)].map((m) => m[1]);
}

function job(views: number, applyClicks: number, applications: number) {
  return { title: 'Outpatient Role (Fictional Fixture)', views, applyClicks, applications, dashboardToken: 'dash-fic' };
}

// The first import of the real email service is a cold transform of its
// whole module graph; pay for it once, in a hook with its own budget.
beforeAll(async () => {
  await import('@/lib/email-service');
}, 120_000);

beforeEach(() => {
  vi.clearAllMocks();
  resendSendMock.mockResolvedValue({ data: { id: 'resend-msg-report' }, error: null });
  vi.mocked(prisma.emailLead.findUnique).mockResolvedValue({ unsubscribeToken: LEAD_TOKEN } as never);
  vi.mocked(prisma.emailSend.create).mockResolvedValue({} as never);
});

describe('the hiring report with no applications', () => {
  const jobs = [job(120, 9, 0), job(30, 2, 0)];

  it('shows views and apply clicks only, sharing the row', async () => {
    const { sendPerformanceReportEmail } = await import('@/lib/email-service');
    const result = await sendPerformanceReportEmail(TO, 'Northfield Example Group', jobs, 'Monthly');
    const { html } = lastSent();

    expect(result.success).toBe(true);
    expect(html).toContain('>150<');
    expect(html).toContain('>11<');
    expect(html).toContain('Views');
    expect(html).toContain('Apply Clicks');
    expect(html).not.toContain('>Applications<');
    expect(statWidths(html)).toEqual(['50%', '50%']);
  });

  it('leaves applications out of the preview line and puts apply clicks in the subject', async () => {
    const { sendPerformanceReportEmail } = await import('@/lib/email-service');
    await sendPerformanceReportEmail(TO, 'Northfield Example Group', jobs, 'Monthly');
    const { html, subject } = lastSent();

    expect(html).toContain('Your monthly report: 150 views, 11 clicks');
    expect(html).not.toContain('11 clicks, 0 applications');
    expect(subject).toBe('Monthly Report for Northfield Example Group: 150 views, 11 apply clicks');
  });
});

describe('the hiring report with applications', () => {
  const jobs = [job(120, 9, 3), job(30, 2, 0)];

  it('adds the applications figure as a third block and keeps it in the subject', async () => {
    const { sendPerformanceReportEmail } = await import('@/lib/email-service');
    await sendPerformanceReportEmail(TO, 'Northfield Example Group', jobs, 'Monthly');
    const { html, subject } = lastSent();

    expect(html).toContain('>Applications<');
    expect(html).toContain('>3<');
    expect(statWidths(html)).toEqual(['33%', '33%', '33%']);
    expect(html).toContain('Your monthly report: 150 views, 11 clicks, 3 applications');
    expect(subject).toBe('Monthly Report for Northfield Example Group: 150 views, 3 applications');
  });

  it('starts the subject with words, not an emoji', async () => {
    const { sendPerformanceReportEmail } = await import('@/lib/email-service');
    await sendPerformanceReportEmail(TO, 'Northfield Example Group', jobs, 'Monthly');

    expect(lastSent().subject).toMatch(/^[A-Za-z]/);
    expect(lastSent().subject).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe("the hiring report's views are people's views", () => {
  it('says what its Views figure counts, right under the figures, inside the content table', async () => {
    const { sendPerformanceReportEmail } = await import('@/lib/email-service');
    const { employerViewsNote } = await import('@/lib/admin/job-views-context');
    await sendPerformanceReportEmail(TO, 'Northfield Example Group', [job(120, 9, 0)], 'Monthly');
    const { html } = lastSent();

    const note = employerViewsNote();
    expect(note).toMatch(/^Views count people who scrolled, tapped or typed on a job page, since [A-Z][a-z]{2} \d{1,2}, \d{4}\. Earlier views, which mixed in crawlers, are kept and not shown\.$/);
    expect(html).toContain(note);
    expect(html.indexOf(note)).toBeGreaterThan(html.indexOf('Apply Clicks'));
    expect(html.indexOf(note)).toBeLessThan(html.indexOf('View Full Report'));
    expect(rowStructureFaults(html)).toEqual([]);
  });
});

describe('the hiring report with no views', () => {
  it('leaves out the Views figure and its line, and keeps apply clicks on a row of their own', async () => {
    const { sendPerformanceReportEmail } = await import('@/lib/email-service');
    const { employerViewsNote } = await import('@/lib/admin/job-views-context');
    const result = await sendPerformanceReportEmail(TO, 'Northfield Example Group', [job(0, 9, 0), job(0, 2, 0)], 'Monthly');
    const { html, subject } = lastSent();

    expect(result.success).toBe(true);
    expect(html).not.toContain('>Views<');
    expect(html).not.toContain(employerViewsNote());
    expect(html).toContain('>Apply Clicks<');
    expect(html).toContain('>11<');
    expect(statWidths(html)).toEqual(['100%']);
    expect(rowStructureFaults(html)).toEqual([]);
    expect(subject).toBe('Monthly Report for Northfield Example Group: 11 apply clicks');
  });

  it('leaves views out of the preview line', async () => {
    const { sendPerformanceReportEmail } = await import('@/lib/email-service');
    await sendPerformanceReportEmail(TO, 'Northfield Example Group', [job(0, 9, 0), job(0, 2, 0)], 'Monthly');
    const { html } = lastSent();

    expect(html).toContain('Your monthly report: 11 clicks');
    expect(html).not.toMatch(/\b0 views\b/);
  });

  it('with applications: apply clicks and applications share the row, and the subject names applications', async () => {
    const { sendPerformanceReportEmail } = await import('@/lib/email-service');
    await sendPerformanceReportEmail(TO, 'Northfield Example Group', [job(0, 9, 3)], 'Monthly');
    const { html, subject } = lastSent();

    expect(html).not.toContain('>Views<');
    expect(statWidths(html)).toEqual(['50%', '50%']);
    expect(html).toContain('Your monthly report: 9 clicks, 3 applications');
    expect(subject).toBe('Monthly Report for Northfield Example Group: 3 applications');
  });
});

describe('the hiring report reads one of each in the singular', () => {
  it('says 1 view, 1 click and 1 application', async () => {
    const { sendPerformanceReportEmail } = await import('@/lib/email-service');
    await sendPerformanceReportEmail(TO, 'Northfield Example Group', [job(1, 1, 1)], 'Monthly');
    const { html, subject } = lastSent();

    expect(html).toContain('Your monthly report: 1 view, 1 click, 1 application');
    expect(subject).toBe('Monthly Report for Northfield Example Group: 1 view, 1 application');
  });

  it('says 1 apply click in the subject when there are no applications', async () => {
    const { sendPerformanceReportEmail } = await import('@/lib/email-service');
    await sendPerformanceReportEmail(TO, 'Northfield Example Group', [job(4, 1, 0)], 'Monthly');

    expect(lastSent().subject).toBe('Monthly Report for Northfield Example Group: 4 views, 1 apply click');
  });
});
