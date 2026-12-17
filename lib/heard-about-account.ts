/**
 * "How did you hear about us?" at job seeker sign-up (optional).
 *
 * Employers answer lib/employer/heard-about.ts on their first post; this list is
 * the job seeker's. Values are stored on UserProfile.heardAbout and labels are
 * shown: rename a label freely, never a value.
 */
export const ACCOUNT_HEARD_ABOUT_OPTIONS = [
    { value: 'google', label: 'Google' },
    { value: 'ai_assistant', label: 'ChatGPT or another AI assistant' },
    { value: 'linkedin', label: 'LinkedIn' },
    { value: 'job_board', label: 'Indeed or another job board' },
    { value: 'colleague', label: 'A colleague' },
    { value: 'our_email', label: 'An email from us' },
    { value: 'other', label: 'Other' },
] as const;

export type AccountHeardAbout = (typeof ACCOUNT_HEARD_ABOUT_OPTIONS)[number]['value'];

export const ACCOUNT_HEARD_ABOUT_VALUES = ACCOUNT_HEARD_ABOUT_OPTIONS.map((o) => o.value) as [
    AccountHeardAbout,
    ...AccountHeardAbout[],
];

/** Longest "Other" answer kept (the column is VARCHAR(120)). */
export const ACCOUNT_HEARD_ABOUT_DETAIL_MAX = 120;

export function parseAccountHeardAbout(value: unknown): AccountHeardAbout | null {
    return typeof value === 'string' && (ACCOUNT_HEARD_ABOUT_VALUES as readonly string[]).includes(value)
        ? (value as AccountHeardAbout)
        : null;
}
