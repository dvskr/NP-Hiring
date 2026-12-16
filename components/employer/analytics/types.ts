/**
 * The employer analytics contract (unit X1): what GET /api/employer/analytics
 * returns and the screen reads. Every figure is a count from our records
 * about the employer's own posts; a figure we do not have is left out or
 * null, never 0.
 */

/** Easy Apply on NP Hiring, or a link to the employer's own site. */
export type ApplyMethod = 'easy_apply' | 'external';

/** The states of a post, as the employer dashboard names them. */
export type AnalyticsPostStatus = 'live' | 'paused' | 'ended' | 'unpaid' | 'removed' | 'archived';

export type ComparisonVerdict = 'above' | 'about' | 'below';

/**
 * A post's rate beside the typical rate of other posts that take
 * applications the same way.
 *   waiting  live for under 7 days: "Comparison starts after 7 days live."
 *   ready    both rates known
 *   none     nothing to say (no views, too few posts to compare with, or a
 *            post that stopped before day 7)
 */
export type PostComparison =
    | { state: 'waiting' }
    | { state: 'ready'; rate: number; typical: number; verdict: ComparisonVerdict }
    | { state: 'none' };

export interface AnalyticsPost {
    /** The job's id (jobs.id). */
    id: string;
    /** The posting's id (employer_jobs.id): its post checklist page. */
    employerJobId: string;
    title: string;
    applyMethod: ApplyMethod;
    status: AnalyticsPostStatus;
    /** When the post was made (employer_jobs.created_at) as ISO; null when unknown. */
    postedAt: string | null;
    /** People who scrolled, tapped or typed on the job page, since 2026-12-16 (jobs.human_view_count). */
    views: number;
    /** Easy Apply only: applications received (consent given, not withdrawn). */
    applications?: number;
    /** Easy Apply only: applications per 100 views, to one decimal; null with no views. */
    viewsToApplications?: number | null;
    /** On the employer's site only: presses of Apply that went to the employer's site. */
    clicks?: number;
    /** On the employer's site only: apply clicks per 100 views, to one decimal; null with no views. */
    ctr?: number | null;
    comparison: PostComparison;
}

/** Totals over every post, kept for older readers of the route. */
export interface AnalyticsSummary {
    totalViews: number;
    totalClicks: number;
    /**
     * Apply clicks per 100 views over every post; null while a post that went live before 2026-12-16 is among them,
     * as its views start that day and its clicks do not (lib/employer/people-views.ts).
     */
    ctr: number | null;
}

export interface AnalyticsResponse {
    tier?: string;
    summary: AnalyticsSummary;
    /** The account has at least one post whose checkout finished. */
    hasPosts: boolean;
    /** Figures for each post show while the account has a live post. */
    hasLivePost: boolean;
    /** Each post, live posts first; empty when there are none or none is live. */
    jobs: AnalyticsPost[];
    /** Admin only. */
    exportUrl?: string;
}

/** The typical rate for each way to apply; null when too few posts make one. */
export interface TypicalRates {
    easyApply: number | null;
    external: number | null;
}
