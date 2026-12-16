/**
 * The employer demo's sample practice and the people in it. Everything here
 * is invented so the demo can show the app in use (applicants, a talent pool,
 * a conversation, a shortlist), and the demo window says so in its bar
 * ("Sample practice"). Fiction as the repo does it: an "Example" practice,
 * "Sample" surnames, Jordan Avery (the repo's own sample clinician, lib/tools/
 * t4-resume-views.ts), example.com addresses and 555 01xx numbers. The home
 * page's "How employers hire" (components/employer-how/samples.ts) and the
 * scenes lower on /for-employers (components/employer/marketing/samples.ts)
 * read the same practice, its post, its first three applicants and its first
 * three candidates, so those keep their names, scores and fields.
 *
 * Each person wears one of the neutral clay avatars every member starts with
 * (lib/avatars/catalog.ts), as the real screens draw a person before a photo
 * is shared. What the screens say about the product comes from the code that
 * decides it: the knockout record from lib/applications/auto-reject.ts, the
 * statuses from the applicants view, prices and limits from lib/config.ts
 * where a screen draws them. No price or limit is written here.
 */
import { AUTO_REJECT_NOTE_PREFIX, requirementReason } from '@/lib/applications/auto-reject';
import type { ALL_STATUSES } from '@/components/employer/applicants/view';

export const PRACTICE = {
    name: 'Example Family & Specialty Care',
    initials: 'EB',
    city: 'Springfield',
    state: 'Illinois',
    email: 'hiring@example.com',
    website: 'www.example.com',
    /** No logo uploaded: the account wears a clay avatar, as an employer without one does. */
    avatarKey: 'compass',
} as const;

/** The post the demo follows from its form to its renewal. */
export const MAIN_POST_TITLE = 'Telehealth NP, Adults';
/** The practice's second live post. */
export const CHILD_POST_TITLE = 'NP, Outpatient Child and Adolescent';

/**
 * The screening questions on the post: two of the posting form's suggested
 * questions (components/screening-presets.ts). Neither declines anyone until
 * the employer turns a decline on; the tour turns it on for the DEA question,
 * which is why Drew's application was declined.
 */
export const CERT_QUESTION = 'Do you have an active FNP-C certification?';
export const DEA_QUESTION = 'Do you hold an active DEA license?';

export type ApplicantStatus = (typeof ALL_STATUSES)[number];

export interface DemoAnswer {
    readonly question: string;
    readonly answer: string;
}

export interface DemoApplicant {
    readonly id: string;
    readonly name: string;
    readonly initials: string;
    readonly avatarKey: string;
    readonly headline: string;
    readonly years: number;
    readonly status: ApplicantStatus;
    /** The match score, 0 to 100. */
    readonly score: number;
    /** Hours since the application came in (the list sorts by it, and "New" is three days). */
    readonly appliedHoursAgo: number;
    /** Which of the practice's posts they applied to. */
    readonly post: 'main' | 'child';
    readonly strengths: readonly string[];
    readonly gaps: readonly string[];
    readonly answers: readonly DemoAnswer[];
    readonly notes: string | null;
}

const answers = (cert: string, dea: string): readonly DemoAnswer[] => [
    { question: CERT_QUESTION, answer: cert },
    { question: DEA_QUESTION, answer: dea },
];

/**
 * Everyone who applied to the practice's two live posts. The first three are the
 * ones the lower scenes show, best match first; the screen arranges them all by
 * the applicants list's own sort (newest first).
 */
export const APPLICANTS: readonly DemoApplicant[] = [
    {
        id: 'jordan',
        name: 'Jordan Avery',
        initials: 'JA',
        avatarKey: 'leaf',
        headline: 'Board certified NP, outpatient and telehealth',
        years: 4,
        status: 'applied',
        score: 91,
        // The newest application, so Jordan heads the list (newest first) the tour opens.
        appliedHoursAgo: 20,
        post: 'main',
        strengths: [
            'Active FNP-C certification from the AANP',
            'Illinois APRN license, one of the license states on this post',
            'Four years of primary care and chronic disease management for adults, in clinic and by video',
        ],
        gaps: ['No Wisconsin license yet, the post\'s second state'],
        answers: answers('Yes', 'Yes'),
        notes: null,
    },
    {
        id: 'riley',
        name: 'Riley Sample',
        initials: 'RS',
        avatarKey: 'stethoscope',
        headline: 'NP, community family health',
        years: 6,
        status: 'screening',
        score: 84,
        appliedHoursAgo: 26,
        post: 'main',
        strengths: ['Six years with adults in community settings', 'Licensed in Illinois'],
        gaps: ['Little telehealth experience listed'],
        answers: answers('Yes', 'Yes'),
        notes: null,
    },
    {
        id: 'casey',
        name: 'Casey Sample',
        initials: 'CS',
        avatarKey: 'rainbow',
        headline: 'NP, adult primary care',
        years: 1,
        status: 'applied',
        score: 66,
        appliedHoursAgo: 98,
        post: 'main',
        strengths: ['Licensed in Illinois and Wisconsin'],
        gaps: ['One year of practice; the post asks for two'],
        answers: answers('Yes', 'Yes'),
        notes: null,
    },
    {
        id: 'drew',
        name: 'Drew Sample',
        initials: 'DS',
        avatarKey: 'mountain',
        headline: 'Family nurse practitioner, inpatient',
        years: 3,
        status: 'rejected',
        score: 47,
        appliedHoursAgo: 53,
        post: 'main',
        strengths: ['Three years on an adult inpatient unit'],
        gaps: ['No DEA registration', 'No telehealth experience listed'],
        answers: answers('Yes', 'No'),
        notes: `${AUTO_REJECT_NOTE_PREFIX}${requirementReason(DEA_QUESTION)}`,
    },
    {
        id: 'rowan',
        name: 'Rowan Sample',
        initials: 'RS',
        avatarKey: 'kite',
        headline: 'NP, child and adolescent outpatient',
        years: 8,
        status: 'interview',
        score: 79,
        appliedHoursAgo: 100,
        post: 'child',
        strengths: ['Eight years with children and teens in outpatient care', 'Licensed in Illinois'],
        gaps: ['No telehealth experience listed'],
        answers: answers('Yes', 'Yes'),
        notes: null,
    },
    {
        id: 'sage',
        name: 'Sage Sample',
        initials: 'SS',
        avatarKey: 'shell',
        headline: 'NP, outpatient pediatric care',
        years: 5,
        status: 'offered',
        score: 72,
        appliedHoursAgo: 118,
        post: 'child',
        strengths: ['Five years in school based clinics', 'Licensed in Illinois'],
        gaps: ['Has not managed pediatric well visits under 6'],
        answers: answers('Yes', 'Yes'),
        notes: null,
    },
];

/** The talent pool's specialty filters (components/employer/search/search-request.ts SPECIALTY_PRESETS). */
export interface DemoCandidate {
    readonly id: string;
    /** First name and last initial: what an employer sees, before and after an unlock. */
    readonly displayName: string;
    readonly initials: string;
    readonly avatarKey: string;
    readonly headline: string;
    readonly years: number;
    readonly certifications: readonly string[];
    readonly licenseStates: readonly string[];
    readonly workMode: string;
    readonly specialties: readonly string[];
    readonly hasResume: boolean;
    /** When they can start, in days from the sample's today (the row says it in the talent pool's words). */
    readonly availableInDays: number;
}

/** The talent pool for the sample post: candidates who chose to be found, newest first. */
export const TALENT: readonly DemoCandidate[] = [
    {
        id: 'morgan',
        displayName: 'Morgan S.',
        initials: 'MS',
        avatarKey: 'wave',
        headline: 'Telehealth NP, adult outpatient',
        years: 5,
        certifications: ['FNP-C'],
        licenseStates: ['IL', 'WI'],
        workMode: 'Telehealth',
        specialties: ['General Adult', 'Anxiety/Depression'],
        hasResume: true,
        availableInDays: 10,
    },
    {
        id: 'avery-s',
        displayName: 'Avery S.',
        initials: 'AS',
        avatarKey: 'lighthouse',
        headline: 'NP, adult primary care',
        years: 3,
        certifications: ['FNP-C'],
        licenseStates: ['IL'],
        workMode: 'Hybrid',
        specialties: ['General Adult', 'ADHD'],
        hasResume: true,
        availableInDays: 0,
    },
    {
        id: 'taylor',
        displayName: 'Taylor S.',
        initials: 'TS',
        avatarKey: 'paper-boat',
        headline: 'NP, community family health',
        years: 7,
        certifications: ['FNP-C'],
        licenseStates: ['IL', 'IN'],
        workMode: 'Remote',
        specialties: ['General Adult', 'Bipolar'],
        hasResume: true,
        availableInDays: 25,
    },
    {
        id: 'quinn',
        displayName: 'Quinn S.',
        initials: 'QS',
        avatarKey: 'cloud',
        headline: 'NP, integrated primary care',
        years: 2,
        certifications: ['FNP-C'],
        licenseStates: ['WI'],
        workMode: 'Telehealth',
        specialties: ['Anxiety/Depression', 'PTSD'],
        hasResume: false,
        availableInDays: 0,
    },
    {
        id: 'jamie',
        displayName: 'Jamie S.',
        initials: 'JS',
        avatarKey: 'sprout',
        headline: 'New graduate NP',
        years: 0,
        certifications: ['FNP-C'],
        licenseStates: ['IL'],
        workMode: 'On-site',
        specialties: ['General Adult'],
        hasResume: true,
        availableInDays: 40,
    },
    {
        id: 'reese',
        displayName: 'Reese S.',
        initials: 'RS',
        avatarKey: 'feather',
        headline: 'NP, child and adolescent',
        years: 4,
        certifications: ['FNP-C'],
        licenseStates: ['MO'],
        workMode: 'Telehealth',
        specialties: ['Child & Adolescent', 'ADHD'],
        hasResume: true,
        availableInDays: 12,
    },
];

/** What an unlock opens on Morgan's profile: the email, the resume and the pay wanted. The surname stays an initial. */
export const UNLOCKED = {
    id: 'morgan',
    displayName: 'Morgan S.',
    firstName: 'Morgan',
    email: 'morgan.sample@example.com',
    resume: 'Morgan_Sample_Resume.pdf',
} as const;

/** The message the employer sends Morgan from the talent pool, Morgan's reply, and the answer the employer has typed. */
export const THREAD = {
    subject: `${MAIN_POST_TITLE} at ${PRACTICE.name}`,
    message:
        'Hi Morgan, we are hiring a full time telehealth NP for adults, licensed in Illinois or Wisconsin. ' +
        'Your background looks like a close fit. Would you have 20 minutes this week to talk?',
    reply: 'Thanks for reaching out. I am interested, and Thursday afternoon works for me. Should I send a few times?',
    answer: 'Thursday at 2 works well. I will email you the details today.',
} as const;

export interface DemoConversation {
    readonly id: string;
    readonly name: string;
    readonly avatarKey: string;
    readonly subject: string;
    /** The last message's words, and whether the employer wrote it. */
    readonly preview: string;
    readonly mine: boolean;
    readonly unread: number;
    /** When the last message came: a time today, or days ago. */
    readonly when: { readonly time: string } | { readonly daysAgo: number };
}

/**
 * The practice's inbox, newest first: Morgan's reply (unread), the employer's note this morning to Jordan, who
 * applied yesterday, and an applicant's question from yesterday (unread).
 */
export const CONVERSATIONS: readonly DemoConversation[] = [
    { id: 'morgan', name: 'Morgan S.', avatarKey: 'wave', subject: THREAD.subject, preview: THREAD.reply, mine: false, unread: 1, when: { time: '2:45 PM' } },
    {
        id: 'jordan',
        name: 'Jordan Avery',
        avatarKey: 'leaf',
        subject: `Regarding: ${MAIN_POST_TITLE}`,
        preview: 'Thank you for applying. Are you free for a short call this week?',
        mine: true,
        unread: 0,
        when: { time: '9:20 AM' },
    },
    {
        id: 'casey',
        name: 'Casey Sample',
        avatarKey: 'rainbow',
        subject: `Regarding: ${MAIN_POST_TITLE}`,
        preview: 'Could you share the schedule for the first month of training?',
        mine: false,
        unread: 1,
        when: { daysAgo: 1 },
    },
];

/** The saved list's tags, in colours from the tag chooser (components/employer/search/tag-colors.ts). */
export const TAGS = [
    { name: 'Strong fit', color: '#115E59' },
    { name: 'Phone screen', color: '#7C3AED' },
    { name: 'Follow up', color: '#2563EB' },
] as const;

export type TagName = (typeof TAGS)[number]['name'];

export interface DemoSaved {
    readonly id: string;
    readonly tags: readonly TagName[];
    readonly note: string | null;
    /** Days since the employer saved them. */
    readonly savedDaysAgo: number;
}

/** The shortlist, each saved for the main post: three people from the talent pool. */
// Two saved before the tour: the talent pool's bookmark fills only for them (Morgan heads its list), the rest outline.
export const SAVED: readonly DemoSaved[] = [
    { id: 'morgan', tags: ['Strong fit'], note: 'Both state licenses. Ask about a start date.', savedDaysAgo: 1 },
    { id: 'jamie', tags: ['Phone screen', 'Follow up'], note: 'Asks about mentoring in the first year.', savedDaysAgo: 4 },
];

/**
 * Where the post's allowance stands as the story goes, counted as the post
 * counts it (used, against config.ts's limits): nothing spent until the talent
 * pool unlocks Morgan, then one message to Morgan. Every place after the
 * talent pool opens where it left them, so the meters never jump back.
 */
export const USAGE = {
    start: { unlocks: 0, inmails: 0 },
    afterUnlock: { unlocks: 1, inmails: 0 },
    afterInMail: { unlocks: 1, inmails: 1 },
} as const;

/** The candidate alert the employer sets up in Settings: one specialty and two states. */
export const ALERT = {
    specialties: ['General Adult'],
    states: ['IL', 'WI'],
    minExperience: '3',
    workMode: 'Telehealth',
} as const;
