/**
 * Invariants of every email the senders produce.
 *
 * Body text stays in table cells. The V2 shell (lib/email-templates-v2.ts)
 * is one table: headerBlockV2, spacerV2 and the cards return rows, while
 * bodyTextV2 returns a bare <p>. Senders that put bodyTextV2 straight
 * between two rows sent a paragraph the HTML parser lifts out of the table,
 * so their opening line showed ABOVE the logo and the heading in every mail
 * client (about twelve emails). bodyRowV2 is the row form.
 *
 * The REAL senders run (tests/setup.ts mocks lib/email-service; this file
 * unmocks it). Resend is mocked, so nothing is sent.
 */
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

vi.unmock('@/lib/email-service');

const resendSendMock = vi.fn().mockResolvedValue({ data: { id: 'resend-fic-1' }, error: null });
vi.mock('resend', () => ({
    Resend: vi.fn().mockImplementation(() => ({
        emails: { send: resendSendMock },
        batch: { send: vi.fn().mockResolvedValue({ data: [], error: null }) },
    })),
}));

import type { GuidePurchase } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { config } from '@/lib/config';
import {
    bodyRowV2, bodyTextV2, closeContentV2, emailShellV2, headerBlockV2, spacerV2,
} from '@/lib/email-templates-v2';
import { rowStructureFaults } from '../helpers/email-html';

/** What a sender produced: the subject is null for a builder that returns HTML only. */
interface Produced {
    readonly subject: string | null;
    readonly html: string;
}

interface Case {
    readonly name: string;
    readonly produce: () => Promise<Produced>;
}

const SEEKER = 'seeker@clinic.example';
const EMPLOYER = 'owner@clinic.example';
const TITLE = 'Psychiatric Nurse Practitioner';
const DAY_MS = 24 * 60 * 60 * 1000;
const PROMO_ENDS = new Date(config.promoEndsAt);
const DURING_PROMO = new Date(PROMO_ENDS.getTime() - 30 * DAY_MS);
const AFTER_PROMO = new Date(PROMO_ENDS.getTime() + 30 * DAY_MS);
const INVOICE = {
    invoicePdfUrl: 'https://invoice.stripe.test/i/fic-1.pdf',
    hostedInvoiceUrl: 'https://invoice.stripe.test/i/fic-1',
    invoiceNumber: 'INV-0001',
};

const emailService = () => import('@/lib/email-service');

/** The one message a sender handed to Resend. */
async function viaResend(send: () => Promise<{ success: boolean }>): Promise<Produced> {
    resendSendMock.mockClear();
    const result = await send();
    expect(result).toEqual({ success: true });
    expect(resendSendMock).toHaveBeenCalledTimes(1);
    const message = resendSendMock.mock.calls[0][0] as { subject: string; html: string };
    return { subject: message.subject, html: message.html };
}

const htmlOnly = (html: string): Produced => ({ subject: null, html });

const expiryWarning = (options: Record<string, unknown>, now: Date) => () =>
    viaResend(async () =>
        (await emailService()).sendExpiryWarningEmail(EMPLOYER, TITLE, new Date(now.getTime() + 3 * DAY_MS), 40, 6, 'dash-fic', 'tok-fic', { ...options, now } as never),
    );

const candidate = (name: string) => ({
    name,
    headline: 'Outpatient psychiatric NP',
    profileUrl: 'https://example.test/candidates/fic',
    specialties: ['Adult psychiatry'],
    states: ['OH', 'PA'],
    experience: 4,
});

const savedJob = (id: string) => ({
    id,
    title: TITLE,
    employer: 'Northfield Clinic',
    location: 'Columbus, OH',
    slug: `psychiatric-nurse-practitioner-${id}`,
    minSalary: 120000,
    maxSalary: 140000,
    mode: 'Remote',
    jobType: 'Full Time',
});

const guidePurchase = (over: Partial<GuidePurchase>): GuidePurchase => ({
    source: 'stripe',
    productSlug: 'interview-prep-pack',
    guideSlugs: ['interview-prep-pack'],
    accessToken: 'f'.repeat(48),
    ...over,
}) as unknown as GuidePurchase;

const CASES: readonly Case[] = [
    { name: 'job alert welcome', produce: () => viaResend(async () => (await emailService()).sendWelcomeEmail(SEEKER)) },
    { name: 'employer signup welcome', produce: () => viaResend(async () => (await emailService()).sendSignupWelcomeEmail(EMPLOYER, 'Jordan', 'employer')) },
    { name: 'seeker signup welcome', produce: () => viaResend(async () => (await emailService()).sendSignupWelcomeEmail(SEEKER, 'Avery', 'job_seeker')) },
    { name: 'job confirmation, paid with an invoice', produce: () => viaResend(async () => (await emailService()).sendConfirmationEmail(EMPLOYER, TITLE, 'job-fic-1', undefined, undefined, config.durationDays, INVOICE, 'paid')) },
    { name: 'job confirmation, launch promo', produce: () => viaResend(async () => (await emailService()).sendConfirmationEmail(EMPLOYER, TITLE, 'job-fic-1', undefined, undefined, config.durationDays, 'promo')) },
    { name: 'job confirmation, pack post', produce: () => viaResend(async () => (await emailService()).sendConfirmationEmail(EMPLOYER, TITLE, 'job-fic-1', undefined, undefined, config.durationDays, undefined, 'pack', { remaining: 2, expiresAt: AFTER_PROMO })) },
    { name: 'renewal confirmation', produce: () => viaResend(async () => (await emailService()).sendRenewalConfirmationEmail(EMPLOYER, TITLE, AFTER_PROMO, 'dash-fic', 'tok-fic', { amountCents: 12345, ...INVOICE })) },
    { name: 'expiry warning with a renewal on sale', produce: expiryWarning({ paymentStatus: 'paid', renewalPurchasable: true, renewalPrice: config.renewalPrice, postingPurchasable: true, nextPostPrice: config.postingPrice }, AFTER_PROMO) },
    { name: 'expiry warning, free repost during the promo', produce: expiryWarning({ paymentStatus: 'promo' }, DURING_PROMO) },
    { name: 'expiry warning, paid repost after the promo', produce: expiryWarning({ paymentStatus: 'free', postingPurchasable: true }, AFTER_PROMO) },
    { name: 'expiry warning with no offer', produce: expiryWarning({ paymentStatus: 'free' }, AFTER_PROMO) },
    { name: 'full refund', produce: () => viaResend(async () => (await emailService()).sendRefundConfirmationEmail(EMPLOYER, TITLE, 12345, false, 'tok-fic')) },
    { name: 'partial refund', produce: () => viaResend(async () => (await emailService()).sendRefundConfirmationEmail(EMPLOYER, TITLE, 2345, true, null)) },
    { name: 'pack purchase with an invoice', produce: () => viaResend(async () => (await emailService()).sendPostPackPurchasedEmail(EMPLOYER, { posts: config.packPosts, expiresAt: AFTER_PROMO, hostedInvoiceUrl: INVOICE.hostedInvoiceUrl, invoiceNumber: INVOICE.invoiceNumber })) },
    { name: 'pack purchase without an invoice', produce: () => viaResend(async () => (await emailService()).sendPostPackPurchasedEmail(EMPLOYER, { posts: config.packPosts, expiresAt: AFTER_PROMO })) },
    { name: 'contact form confirmation', produce: async () => htmlOnly((await emailService()).buildContactConfirmationHtml('Avery Quinn', 'A question about posting')) },
    { name: 'contact form notification', produce: async () => htmlOnly((await emailService()).buildContactNotificationHtml('Avery Quinn', 'avery@clinic.example', 'A question about posting', 'Hello, how do I post a job?')) },
    { name: 'salary guide delivery', produce: async () => htmlOnly((await emailService()).buildSalaryGuideHtml('https://example.test/downloads/guide.pdf', 'tok-fic')) },
    { name: 'employer message to a candidate', produce: () => viaResend(async () => (await emailService()).sendEmployerMessageNotification(SEEKER, 'Avery', 'Jordan Lee', 'Northfield Clinic', 'An opening', 'We would like to talk with you.', TITLE)) },
    { name: 'employer message without a job', produce: () => viaResend(async () => (await emailService()).sendEmployerMessageNotification(SEEKER, null, 'Jordan Lee', null, 'An opening', 'We would like to talk with you.', null)) },
    { name: 'candidate inquiry to an employer', produce: () => viaResend(async () => (await emailService()).sendCandidateInquiryNotification(EMPLOYER, 'Jordan', 'Avery Quinn', 'A question', 'Is this role remote?', TITLE)) },
    { name: 'candidate inquiry without a job', produce: () => viaResend(async () => (await emailService()).sendCandidateInquiryNotification(EMPLOYER, null, 'Avery Quinn', 'A question', 'Is this role remote?', null)) },
    { name: 'new candidate alert, one candidate', produce: () => viaResend(async () => (await emailService()).sendNewCandidateAlertEmail(EMPLOYER, 'Northfield Clinic', [candidate('Avery Quinn')])) },
    { name: 'new candidate alert, several candidates', produce: () => viaResend(async () => (await emailService()).sendNewCandidateAlertEmail(EMPLOYER, 'Northfield Clinic', [candidate('Avery Quinn'), candidate('Riley Park')])) },
    { name: 'admin broadcast', produce: async () => htmlOnly((await emailService()).buildBroadcastHtml('A short note from the team.', '', 'tok-fic')) },
    { name: 'new application to the employer', produce: () => viaResend(async () => (await emailService()).sendNewApplicationEmail({ employerEmail: EMPLOYER, employerName: 'Jordan Lee', jobTitle: TITLE, candidateName: 'Avery Quinn', candidateHeadline: 'works in outpatient psychiatry', candidateExperience: 4, hasResume: true, hasCoverLetter: false })) },
    { name: 'application confirmation to the candidate', produce: () => viaResend(async () => (await emailService()).sendApplicationConfirmationEmail({ candidateEmail: SEEKER, candidateName: 'Avery Quinn', jobTitle: TITLE, employerName: 'Northfield Clinic', hasResume: true, hasCoverLetter: false })) },
    ...['screening', 'interview', 'offered', 'hired', 'rejected'].map((status): Case => ({
        name: `application status update: ${status}`,
        produce: () => viaResend(async () => (await emailService()).sendStatusUpdateEmail({ candidateEmail: SEEKER, candidateName: 'Avery Quinn', jobTitle: TITLE, employerName: 'Northfield Clinic', newStatus: status })),
    })),
    { name: 'performance report with applications', produce: () => viaResend(async () => (await emailService()).sendPerformanceReportEmail(EMPLOYER, 'Northfield Clinic', [{ title: TITLE, views: 40, applyClicks: 6, applications: 2, dashboardToken: 'dash-fic' }], 'Weekly')) },
    { name: 'performance report without applications', produce: () => viaResend(async () => (await emailService()).sendPerformanceReportEmail(EMPLOYER, 'Northfield Clinic', [{ title: TITLE, views: 40, applyClicks: 6, applications: 0, dashboardToken: 'dash-fic' }], 'Monthly')) },
    { name: 'saved job reminder, one job', produce: () => viaResend(async () => (await emailService()).sendSavedJobReminderEmail(SEEKER, 'Avery', [savedJob('fic-1')])) },
    { name: 'saved job reminder, several jobs', produce: () => viaResend(async () => (await emailService()).sendSavedJobReminderEmail(SEEKER, null, [savedJob('fic-1'), savedJob('fic-2')])) },
    { name: 'inactive account deletion warning', produce: () => viaResend(async () => (await emailService()).sendInactivityPurgeWarningEmail(SEEKER, 30)) },
    {
        name: 'job alert digest',
        produce: async () => {
            const { buildAlertHtml } = await import('@/lib/job-alerts-service');
            const jobs = [{ ...savedJob('fic-1'), createdAt: DURING_PROMO }, { ...savedJob('fic-2'), createdAt: DURING_PROMO }];
            return htmlOnly(buildAlertHtml(jobs, 'alert-tok-fic', 'Psychiatric NP in Ohio', 'https://example.test/jobs', 14));
        },
    },
    {
        name: 'weekly recommendation digest',
        produce: async () => {
            const { buildRecommendationDigestHtml, recommendationDigestHeadline } = await import('@/lib/email/recommendation-digest-template');
            const job = { id: 'fic-1', title: TITLE, slug: 'psychiatric-nurse-practitioner-fic-1', employer: 'Northfield Clinic', location: 'Columbus', state: 'OH', isRemote: false, displaySalary: '$120k to $140k', tier: 'easy_apply' as const };
            return { subject: recommendationDigestHeadline(1), html: buildRecommendationDigestHtml({ firstName: 'Avery', jobs: [job], unsubscribeToken: 'tok-fic', baseUrl: 'https://example.test' }) };
        },
    },
    {
        name: 'guide delivery, one guide',
        produce: async () => (await import('@/lib/guides/email')).guidePurchaseEmailContent(guidePurchase({})),
    },
    {
        name: 'guide delivery, a claimed bundle',
        produce: async () => {
            const { BUNDLES } = await import('@/lib/guides/catalog');
            return (await import('@/lib/guides/email')).guidePurchaseEmailContent(
                guidePurchase({ source: 'promo', productSlug: 'complete-library', guideSlugs: [...BUNDLES['complete-library'].guides] }),
            );
        },
    },
];

beforeAll(async () => {
    // The first import of the senders is a cold transform of their module graph.
    await Promise.all([
        import('@/lib/email-service'),
        import('@/lib/job-alerts-service'),
        import('@/app/api/email-preview/v2-templates'),
    ]);
}, 120_000);

beforeEach(() => {
    process.env.RESEND_API_KEY = 'test-key';
    resendSendMock.mockResolvedValue({ data: { id: 'resend-fic-1' }, error: null });
    vi.mocked(prisma.emailLead.findUnique).mockResolvedValue({ unsubscribeToken: 'tok-fic' } as never);
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue(null as never);
    vi.mocked(prisma.emailSend.create).mockResolvedValue({} as never);
});

describe('the structure check', () => {
    const page = (rows: string): string =>
        emailShellV2(`${headerBlockV2('A heading', '')}${spacerV2(12)}${rows}${spacerV2(20)}${closeContentV2()}`);

    it('flags a paragraph written between two rows, the shape that showed above the heading', () => {
        expect(rowStructureFaults(page(bodyTextV2('Lifted out of the table')))).not.toEqual([]);
    });

    it('passes the same paragraph in a row of its own', () => {
        expect(rowStructureFaults(page(bodyRowV2('Kept in place')))).toEqual([]);
        expect(bodyRowV2('Kept in place')).toContain(bodyTextV2('Kept in place'));
    });

    it('flags each bare shape: a block after a row, a paragraph opening a table, a row after a paragraph', () => {
        for (const html of [
            '<table><tr><td>a</td></tr><div>b</div></table>',
            '<table><tr><td>a</td></tr><h2>b</h2></table>',
            '<table><tbody><p>b</p><tr><td>a</td></tr></tbody></table>',
            '<table role="presentation"><p>b</p></table>',
            '<table><tr><td>a</td></tr> loose text <tr><td>c</td></tr></table>',
        ]) {
            expect(rowStructureFaults(html), html).not.toEqual([]);
        }
    });

    it('leaves cell content and Outlook-only comments alone', () => {
        expect(rowStructureFaults('<table><!--[if mso]><p>x</p><![endif]--><tr><td><p>a</p><div>b</div><table><tr><td>c</td></tr></table></td></tr></table>')).toEqual([]);
    });
});

describe('every email keeps its body inside table cells', () => {
    it.each(CASES.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
        const { html } = await c.produce();

        expect(html).toMatch(/<h1\b/);
        expect(rowStructureFaults(html)).toEqual([]);
    });

    it('so do the admin previews and test sends of every template', async () => {
        const { v2Templates } = await import('@/app/api/email-preview/v2-templates');
        const entries = Object.entries(v2Templates);
        expect(entries.length).toBeGreaterThan(10);
        for (const [key, entry] of entries) {
            expect(rowStructureFaults(entry.fn()), key).toEqual([]);
        }
    });
});
