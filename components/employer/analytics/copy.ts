/**
 * Every sentence of the employer analytics screen (unit X1), so a part and
 * its test read the same words. The spec's own words, word for word:
 * "Comparison starts after 7 days live." and "Analytics did not load. Try
 * again." The no-posts words are the post checklist's (lib/employer/
 * post-checklist), as on the other employer screens.
 *
 * Plain words: no long dashes, no emoji, no exclamation marks, no audience
 * counts. Pure: safe in client and server code.
 */
import { formatShortDay, noPostsWords } from '@/lib/employer/post-checklist';
import { ABOUT_TYPICAL_BAND, COMPARISON_AFTER_DAYS, toDate } from './metrics';
import type { AnalyticsPostStatus, ApplyMethod, ComparisonVerdict } from './types';

export const ANALYTICS_TITLE = 'Analytics';
export const ANALYTICS_EYEBROW = 'How your posts are doing';
export const ANALYTICS_LEDE = 'Views, applications and apply clicks for each post, counted from the day it went live.';
export const LOADING_LABEL = 'Loading analytics';
export const LOAD_FAILED = { title: 'Analytics did not load', text: 'Try again.', action: 'Try again' } as const;
export const EXPORT_LABEL = 'Export CSV';
export const TOTALS_HEADING = 'Across your posts';

export const NO_POSTS = noPostsWords();

export const NO_LIVE_POST = {
    title: 'None of your posts is live',
    text: 'Post or renew a job to see the figures for each post.',
    action: 'Post a job',
} as const;

export const FIGURE_WORDS = {
    post: 'Post',
    views: 'Views',
    applications: 'Applications',
    siteClicks: 'Apply clicks to your site',
    viewsToApplications: 'Views to applications',
    viewsToClicks: 'Views to apply clicks',
    comparison: 'Compared with similar posts',
} as const;

export const SECTION_WORDS: Readonly<Record<ApplyMethod, { title: string; description: string }>> = {
    easy_apply: {
        title: 'Easy Apply posts',
        description: 'Each application reaches your applicants list.',
    },
    external: {
        title: 'Posts that take applications on your site',
        description: 'We cannot see who applies on your own site, so we count apply clicks.',
    },
};

export const VERDICT_WORDS: Readonly<Record<ComparisonVerdict, string>> = {
    above: 'Above typical',
    about: 'About typical',
    below: 'Below typical',
};

/** The words of each state, as the kit's status pill prints them. */
export const STATUS_WORDS: Readonly<Record<AnalyticsPostStatus, string>> = {
    live: 'Live',
    paused: 'Paused',
    ended: 'Ended',
    unpaid: 'Unpaid',
    removed: 'Removed',
    archived: 'Archived',
};

export const APPLY_METHOD_WORDS: Readonly<Record<ApplyMethod, string>> = {
    easy_apply: 'Easy Apply',
    external: 'Your site',
};

/**
 * What a screen reader hears where a post's views would be: a figure is printed only above zero, so a post with none
 * shows its bar with no figure, and the next step under it speaks for the eye.
 */
export const NO_VIEWS_YET = 'No views yet';

export const HOW_WE_COMPARE_SUMMARY = 'How we compare';
export const TABLE_VIEW = 'The same figures as a table';

/** The key under each section's heading: the marks of a post's row, named in words. */
export const LEGEND_WORDS = {
    label: 'How to read each post',
    views: 'Views, on one scale for every post',
    post: 'This post',
    typical: 'Typical',
    band: 'About typical',
} as const;

/**
 * What to do about a post (next-step.ts). The words name the post checklist's own steps ("Share the post", "Invite
 * your best matches", lib/employer/post-checklist/copy.ts) and say no count, so a quiet post never reads as a nought.
 */
export const NEXT_STEP_WORDS = {
    openApplicants: 'Open applicants',
    openChecklist: 'Open checklist',
    shareOrInvite: 'Share the post, or invite your best matches from its checklist.',
    firstViews: 'Share the post to get its first views.',
} as const;

export function howWeCompareText(): string[] {
    const band = Math.round(ABOUT_TYPICAL_BAND * 100);
    return [
        `We set each post's rate beside the median for other posts on NP Hiring that take applications the same way and have been live at least ${COMPARISON_AFTER_DAYS} days.`,
        `Your own posts are not part of that median. About typical means within ${band} percent of it, either way.`,
    ];
}

/** "Comparison starts after 7 days live." */
export function comparisonWaitingText(): string {
    return `Comparison starts after ${COMPARISON_AFTER_DAYS} days live.`;
}

/** "1,240" */
export function figureText(value: number): string {
    return value.toLocaleString('en-US');
}

/** "1.5%", "12%" */
export function percentText(value: number): string {
    return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;
}

/** "Typical: 1.2%" */
export function typicalText(rate: number): string {
    return `Typical: ${percentText(rate)}`;
}

/** "Posted Dec 2", or nothing when the date is unknown. */
export function postedText(postedAt: string | null): string | null {
    const date = toDate(postedAt);
    return date ? `Posted ${formatShortDay(date)}` : null;
}
