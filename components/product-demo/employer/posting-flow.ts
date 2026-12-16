import { employerPricing } from '@/lib/employer/pricing-bridge';
/**
 * "Post a job" in the employer demo, as the post form runs it today
 * (2026-12-15): three steps (The role, Pay and applying, Description), each a
 * white sheet under its own tinted head, then checkout ("Confirm and pay",
 * the step bar's Review and pay), then the post's checklist once it is live.
 *
 * The step names, the choices and their words are the form's own where a
 * constants module holds them (components/post-job/wizard-steps.ts, the one
 * post-job module a demo may import, and lib/posting-options.ts); the
 * description is the app's own template (lib/jd-templates.ts) filled with
 * what the first two steps said. The rest of the form's words live inside its
 * components (wizard-fields.tsx, RoleStep.tsx, jd-starter/copy.ts,
 * checkout/page.tsx, price-ticket.ts), which a demo must not import (the
 * form's code would come into the page's bundle,
 * tests/regressions/product-demo-static.test.ts): FORM_WORDS repeats them,
 * each with where it lives, and every price and count in them comes from
 * lib/config.ts.
 *
 * Pure: the screen (ScreenPost.tsx) draws these, the tests read them.
 */
import { config } from '@/lib/config';
import { JD_TEMPLATES, renderTemplate, type JdTemplateId } from '@/lib/jd-templates';
function withSalaryLine(html: string, p: { min: number; max: number; jobType: string; mode: string }): string {
  const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
  return html + '<p><strong>Compensation:</strong> ' + fmt(p.min) + ' to ' + fmt(p.max) + ' a year (' + p.jobType + ', ' + p.mode + ').</p>';
}
import { moneyText } from '@/lib/employer/post-checklist/copy-format';
import type { PostFacts } from '@/lib/employer/post-checklist/types';
import { EMPLOYMENT_CLASS_OPTIONS, JOB_TYPES, SALARY_PERIODS, STEPS, WORK_MODES } from '@/components/post-job/wizard-steps';
import { CERT_QUESTION, DEA_QUESTION, MAIN_POST_TITLE, PRACTICE } from '@/components/product-demo/employer/sample';

export interface PayRange {
    readonly min: number;
    readonly max: number;
}

const [ROLE_STEP, PAY_STEP, DESCRIPTION_STEP, REVIEW_STEP] = STEPS;

/** The four steps, each with the line its head prints under its title (the fourth, checkout's lede). */
export const POSTING_STEPS = [
    { id: 'role', label: ROLE_STEP.label, intro: 'The job title, location and schedule candidates look for first.' },
    { id: 'pay', label: PAY_STEP.label, intro: 'Pay is required. Candidates filter by it, and many states require it in the posting.' },
    { id: 'description', label: DESCRIPTION_STEP.label, intro: 'A description template uses these answers.' },
    { id: 'review', label: REVIEW_STEP.label, intro: 'Check the details of your post, then pay to publish it.' },
] as const;

/** The form's choices, in the words it shows them in. */
export const WORK_MODE_CHOICES = WORK_MODES.map((m) => m.label);
export const POSTING_JOB_TYPES = JOB_TYPES;
export const EMPLOYMENT_CHOICES = EMPLOYMENT_CLASS_OPTIONS.map((o) => o.label);
export const PAY_PERIOD_CHOICES = SALARY_PERIODS.map((p) => p.label);
export const CLOSE_CHOICES = ['Open until filled', 'On a date'] as const;
export const START_CHOICES = ['As soon as possible', 'On a date', 'Flexible'] as const;

export type WorkModeChoice = (typeof WORK_MODE_CHOICES)[number];
export type EmploymentChoice = (typeof EMPLOYMENT_CHOICES)[number];
export type JobTypeChoice = (typeof POSTING_JOB_TYPES)[number];
export type PayPeriodChoice = (typeof PAY_PERIOD_CHOICES)[number];

/** The remote work mode, as the form labels it. */
export const REMOTE_CHOICE: WorkModeChoice = WORK_MODES[0].label;

/** The form's words under each field (RoleStep, PayStep, CompanyDetails, posting-fields). */
export const FIELD_HINTS = {
    title: 'The role and one detail, such as setting or patients. Leave out pay, company and location: we show those.',
    licenseStates: 'A remote role is listed as Remote. Tell us which state licenses it accepts.',
    mustReside: 'The clinician must live in one of these states',
    employment: 'How will you pay this clinician?',
    schedule: 'Days, hours, and any call or weekends.',
    contactEmail: 'Where applications and your receipt are sent.',
    pay: 'Pay at hire, before bonuses.',
    payOneFigure: 'This role pays one figure',
    benefits: 'Pick all that apply, or No benefits for this role.',
} as const;

/** How candidates apply: the form's two answers, Easy Apply first and the default (PayStep). */
export const APPLY_CHOICES = [
    {
        id: 'platform',
        title: 'Easy Apply on NP Hiring',
        detail: 'Candidates apply here with a name, an email and a resume. No account is needed. Each application is emailed to you and listed under Applicants with a match score.',
    },
    {
        id: 'external',
        title: 'A link to your own site',
        detail: 'Candidates leave for your site or applicant system. We count the clicks. We cannot see who applies, so this post has no applicant list, no match scores and no application emails.',
    },
] as const;

const dollars = (n: number): string => moneyText(n);

/**
 * The form's other words, repeated from the components that hold them (a demo may not import those). Prices,
 * savings and days are read from lib/config.ts here, never typed.
 */
export const FORM_WORDS = {
    /** wizard-chrome.tsx: the saved status of a signed in employer's draft. */
    savedStatus: 'Changes save as you type',
    /** wizard-fields.tsx REQUIRED_NOTE, the pill under every step's head. */
    requiredNote: 'Everything here is needed unless it says optional.',
    /** wizard-fields.tsx STEP_ART and RoleStep.tsx MODE_ART. */
    stepArt: {
        role: '/illustrations/post-job/step-role.webp',
        pay: '/illustrations/post-job/step-pay.webp',
        description: '/illustrations/post-job/step-description.webp',
    },
    modeArt: ['/illustrations/post-job/mode-remote.webp', '/illustrations/post-job/mode-hybrid.webp', '/illustrations/post-job/mode-in-person.webp'],
    /** RoleStep.tsx: step 3's first head, and DescriptionStep.tsx with jd-starter/copy.ts STEP_LINE its second. */
    experienceHead: 'Experience and setting',
    descriptionHead: 'Description',
    descriptionLine: 'Start one of three ways, then edit the text below. Candidates read it on your post.',
    /** jd-starter/copy.ts: the three ways a description starts, and the row that replaces them. */
    starters: [
        { id: 'template', title: 'Start from a NP template', text: 'We fill in what you told us. Replace anything in [brackets].', key: 'Choose a template' },
        { id: 'ai', title: 'Draft it with AI', text: 'Give us the facts you have and we write a full draft for you to edit.', key: 'Write with AI' },
        { id: 'own', title: 'Write from scratch', text: 'Type or paste your own description into the editor.', key: 'Start writing' },
    ],
    useTemplate: 'Use a template',
    writeWithAi: 'Write with AI',
    saveAsTemplate: 'Save as template',
    undoTemplate: 'Undo the template',
    editorLabel: 'Job description',
    editorHint: 'Use the toolbar for headings and lists. Replace anything in [brackets] before you continue.',
    /** CompanyDetails.tsx and LogoUpload.tsx: the company fields of a first post. */
    companyHead: 'Your company',
    companyLine: 'The name on your post, and where applications go.',
    logoLabel: 'Company logo',
    uploadLogo: 'Upload logo',
    logoHint: 'PNG, JPEG or WebP, up to 2 MB.',
    /** ScreeningQuestionsBuilder.tsx. */
    screeningHead: 'Screening questions',
    screeningHint: 'Ask up to 5. Answers arrive with each application.',
    required: 'Required',
    declineSwitch: 'Decline automatically on this answer',
    declineAnswer: 'Answer that declines',
    suggested: 'Choose from suggested questions',
    /** posting-fields.tsx: the dates. */
    closesLabel: 'Applications close',
    startLabel: 'Start',
    /** wizard-chrome.tsx: the foot's keys. */
    back: 'Back',
    clearDraft: 'Clear draft',
    continue: 'Continue',
    continueToReview: 'Continue to review',
    /** app/post-job/checkout/page.tsx and price-ticket.ts. */
    checkoutTitle: 'Confirm and pay',
    yourPost: 'Your post',
    facts: { licenseStates: 'License states', workMode: 'Work mode', jobType: 'Job type', pay: 'Pay', schedule: 'Schedule', contactEmail: 'Contact email' },
    howTheyApply: 'How candidates apply',
    change: 'Change',
    ticketEyebrow: `First post: ${dollars(employerPricing.firstPostDiscountDollars())} off`,
    oneTime: 'one-time',
    liveFor: 'Live for',
    days: 'days',
    priceSentence: `First post ${dollars(employerPricing.firstPostPrice)}: ${dollars(employerPricing.firstPostDiscountDollars())} off the standard ${dollars(config.postingPrice)}, for ${config.durationDays} days.`,
    payKey: `Pay ${dollars(employerPricing.firstPostPrice)}`,
    termsLead: 'By paying, you agree to our ',
    termsLink: 'Terms of Service',
    termsTail: '. Posts are not refundable.',
    stripeLine: 'Secure payment by Stripe. Your card details are never stored on our servers.',
    editPost: 'Edit post',
} as const;

/** The sample practice's first post, as the form holds it before the tour changes anything. */
export const SAMPLE_POST = {
    title: MAIN_POST_TITLE,
    workMode: REMOTE_CHOICE,
    licenseStates: ['Illinois', 'Wisconsin'],
    licenseCodes: ['IL', 'WI'],
    jobType: 'Full-Time' as JobTypeChoice,
    employment: EMPLOYMENT_CLASS_OPTIONS[0].label as EmploymentChoice,
    schedule: 'Monday to Friday, 8 a.m. to 5 p.m.',
    payPeriod: 'Annual' as PayPeriodChoice,
    setting: 'Telehealth',
    population: 'Adults',
    /** One of the form's experience choices (lib/experience-label.ts EXPERIENCE_BUCKETS). */
    experience: '2-4 years',
    benefits: ['Health Insurance', 'Dental & Vision', 'PTO / Vacation', 'CME Allowance', 'Malpractice Coverage', '401k / Retirement'],
    /** Two of the form's suggested questions. A suggestion declines no one until the employer turns it on. */
    screening: [
        { id: 'cert', text: CERT_QUESTION },
        { id: 'dea', text: DEA_QUESTION },
    ],
    closes: 'Open until filled',
    start: 'As soon as possible',
} as const;

export interface LiveInput {
    readonly today: Date;
    readonly endsOn: Date;
    readonly pay: PayRange | null;
    readonly easyApply: boolean;
    /** Screening questions the employer set to decline on an answer. */
    readonly knockouts: number;
}

/**
 * What the post checklist knows about the sample post the moment it is paid, in the shape the real live page
 * builds from (lib/employer/post-checklist buildChecklist): published, featured, nothing used, nobody yet.
 */
export function sampleLiveFacts({ today, endsOn, pay, easyApply, knockouts }: LiveInput): PostFacts {
    return {
        employerJobId: 'sample-post',
        jobId: 'sample-job',
        jobTitle: SAMPLE_POST.title,
        paymentStatus: 'paid',
        postedAt: today,
        cycleStartedAt: today,
        jobCreatedAt: today,
        isPublished: true,
        isManuallyUnpublished: false,
        expiresAt: endsOn,
        applyOnPlatform: easyApply,
        minSalary: pay?.min ?? null,
        maxSalary: pay?.max ?? null,
        isFeatured: true,
        humanViewCount: 0,
        applyClickCount: 0,
        isRemote: true,
        licenseStates: SAMPLE_POST.licenseCodes,
        contactEmail: PRACTICE.email,
        notifyOnApplication: true,
        companyLogoUrl: null,
        companyDescription: null,
        screeningQuestions: easyApply ? SAMPLE_POST.screening.length : 0,
        screeningKnockouts: easyApply ? knockouts : 0,
        applications: 0,
        newApplications: 0,
        countedApplications: 0,
        savedCandidates: 0,
        unlocksInCycle: 0,
        inmailsInCycle: 0,
        allowanceApplies: true,
        outreachConversations: 0,
        invites: null,
        shareVisits: 0,
        unreadMessages: 0,
    };
}

/** The templates this role would start from, its own first. Each is one of the app's. */
export const DEMO_TEMPLATE_IDS: readonly JdTemplateId[] = JD_TEMPLATES.slice(0, 3).map((t) => t.id);

export function templateLabel(id: JdTemplateId): string {
    return JD_TEMPLATES.find((t) => t.id === id)?.label ?? id;
}

/** The app's template with the practice, its city and state and the pay range filled in, as the description step loads it. */
export function filledTemplate(id: JdTemplateId, pay: PayRange | null): string {
    const template = JD_TEMPLATES.find((t) => t.id === id);
    if (!template) return '';
    const html = renderTemplate(template, { employer: PRACTICE.name, city: PRACTICE.city, state: PRACTICE.state });
    return pay ? withSalaryLine(html, { min: pay.min, max: pay.max, jobType: SAMPLE_POST.jobType, mode: 'Remote' }) : html;
}

export interface TemplateBlock {
    readonly kind: 'h2' | 'h3' | 'p' | 'li';
    readonly text: string;
}

const ENTITIES: Readonly<Record<string, string>> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };

/** The template's headings, paragraphs and list items as plain text, so the editor draws them without injecting HTML. */
export function templateBlocks(html: string): TemplateBlock[] {
    return [...html.matchAll(/<(h2|h3|p|li)>([\s\S]*?)<\/\1>/g)].map(([, kind, inner]) => ({
        kind: kind as TemplateBlock['kind'],
        text: inner.replace(/<[^>]+>/g, '').replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]),
    }));
}
