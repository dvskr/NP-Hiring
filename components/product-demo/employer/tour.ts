/**
 * The employer demo's tour (owner, 2026-12-11): seven places, the caption
 * shown while each is open and, step by step, what the cursor does there
 * when the demo plays itself. Every step presses a real control in the
 * window, marked data-tour in its screen, so the tour can only do what a
 * visitor can do; the director passes over a step whose control is missing.
 * Shapes and helpers from the shared engine (components/product-demo/tour.ts).
 *
 * Captions take every number from lib/config.ts and describe what is live
 * for every account: AI matching, candidate invitations and employer plans
 * sit behind switches that are off by default (lib/ai/feature-flags.ts,
 * lib/employer-plans/flag.ts), and are not shown. The places are the pages an
 * employer finds in the app (2026-12-15): the saved list is the dashboard's
 * Saved candidates tab now, and candidate alerts and billing live in Settings.
 */
import { config } from '@/lib/config';
import { tourOf, type Chapter } from '@/components/product-demo/tour';

export const EMPLOYER_PLACES = ['post', 'applicants', 'talent', 'messages', 'analytics', 'dashboard', 'settings'] as const;
export type EmployerPlace = (typeof EMPLOYER_PLACES)[number];

/** The selector of a control a screen marks for the tour. */
export function mark(name: string): string {
    return `[data-tour="${name}"]`;
}

export const CHAPTERS: readonly Chapter<EmployerPlace>[] = [
    {
        id: 'post',
        title: 'Post a job in minutes',
        line: 'A NP template and screening questions, then three next steps once your post is live.',
        steps: [
            // The role step stands long enough to read its fields; then the pay step, where the tour turns on
            // the one automatic decline (the form starts with none) so its consequence sentence shows.
            { target: mark('post-continue'), action: 'click', before: 2600, after: 1300 },
            { target: mark('post-decline'), nth: 1, action: 'click', before: 1200, after: 2200 },
            { target: mark('post-continue'), action: 'click', after: 1300 },
            { target: mark('post-template'), action: 'click', before: 900, after: 2000 },
            { target: mark('post-continue'), action: 'click', after: 2600 },
            { target: mark('post-pay'), action: 'click', before: 600, after: 3800 },
        ],
    },
    {
        id: 'applicants',
        title: 'Every applicant, scored for fit',
        line: 'Each applicant has a match score. Opening their profile and messaging them cost zero credits, and a new status can email them.',
        steps: [
            { target: mark('applicant-match'), action: 'look', before: 1600, after: 1200 },
            { target: mark('applicant-open'), action: 'click', after: 1700 },
            // Interview asks first: the confirmation names the email the candidate will get.
            { target: mark('applicant-status'), action: 'choose', value: 'interview', after: 2000 },
            { target: mark('applicant-move'), action: 'click', after: 1600 },
            { target: mark('applicant-stop'), action: 'look', after: 2200 },
        ],
    },
    {
        id: 'talent',
        title: 'Find and reach candidates',
        line: `Unlock a profile to see the email, resume and pay wanted, then message them. Each post includes ${config.limits.candidateUnlocksPerPosting} profile unlocks and ${config.limits.inmailsPerPosting} messages.`,
        steps: [
            { target: mark('talent-mode'), action: 'choose', value: 'Telehealth', before: 1700, after: 1500 },
            { target: mark('talent-unlock'), action: 'click', after: 2100 },
            { target: mark('talent-message'), action: 'click', after: 1100 },
            // Two live posts: the composer asks which one the message is about, then says what it uses.
            { target: mark('talent-post'), action: 'choose', value: 'telehealth', after: 2200 },
            { target: mark('talent-send'), action: 'click', after: 2600 },
        ],
    },
    {
        id: 'messages',
        title: 'Replies arrive in Messages',
        line: `Every conversation in one inbox. Replies, and messages to people who applied, do not count against a post's ${config.limits.inmailsPerPosting} messages.`,
        steps: [
            { target: mark('msg-open'), action: 'click', before: 1700, after: 1300 },
            { target: mark('msg-reply'), action: 'look', after: 2100 },
            { target: mark('msg-send'), action: 'click', after: 2600 },
        ],
    },
    {
        id: 'analytics',
        title: 'See what each post does',
        line: 'Views, applications and apply clicks for each post, counted from the day it went live, and a report every month.',
        steps: [
            { target: mark('analytics-views'), action: 'look', before: 1600, after: 1400 },
            { target: mark('analytics-bar'), action: 'look', after: 1900 },
            { target: mark('analytics-table'), action: 'click', after: 2800 },
        ],
    },
    {
        id: 'dashboard',
        title: 'Every post in one place',
        line: 'Renew a post as its end nears, pause one, and keep a shortlist under Saved candidates.',
        steps: [
            // The main post is two days from its end, so Renew is its next step: the dialog says what a renewal buys.
            { target: mark('job-renew'), action: 'click', before: 1800, after: 2600 },
            { target: mark('dialog-cancel'), action: 'click', after: 700 },
            { target: mark('job-pause'), action: 'click', after: 2200 },
            { target: mark('dialog-cancel'), action: 'click', after: 700 },
            { target: mark('dash-saved'), action: 'click', after: 1500 },
            { target: mark('saved-tag-filter'), action: 'choose', value: 'Strong fit', after: 2400 },
        ],
    },
    {
        id: 'settings',
        title: 'Candidate alerts and billing',
        line: 'Get an email when new candidates match, at most once a day. Every invoice and receipt is under Billing.',
        steps: [
            { target: mark('alert-on'), action: 'click', before: 1600, after: 1100 },
            { target: mark('alert-specialty'), action: 'click', after: 1000 },
            { target: mark('alert-save'), action: 'click', after: 1700 },
            { target: mark('settings-billing'), action: 'click', after: 2800 },
        ],
    },
];

/** chapterOf, chapterIndex and neighbour over the employer demo's seven places. */
export const EMPLOYER_TOUR = tourOf(CHAPTERS);
