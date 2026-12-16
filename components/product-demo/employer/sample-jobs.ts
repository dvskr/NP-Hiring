/**
 * The sample practice's three posts, as the dashboard, the analytics page and
 * Settings' billing show them. Invented, like the rest of the sample; what
 * they say about the product follows the app: each post runs
 * config.durationDays from the day it was posted, and the dashboard's own
 * rules (lib/employer/dashboard/job-status.ts, desk.ts, renewal-window.ts)
 * decide each one's state, days left, ring and whether Renew is offered, from
 * the dates these records carry. Every price comes from lib/config.ts. The
 * views and apply clicks are a fixed series, not random, so the server and
 * the browser draw the same figures.
 */
import { config } from '@/lib/config';
import type { DashboardJob } from '@/lib/employer/dashboard/types';
import { APPLICANTS, CHILD_POST_TITLE, MAIN_POST_TITLE } from '@/components/product-demo/employer/sample';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface DemoJob {
    readonly id: string;
    readonly title: string;
    readonly postedDaysAgo: number;
    readonly state: 'live' | 'paused';
    /** For a paused post: how long ago the pause began. */
    readonly pausedDaysAgo?: number;
    /** Days its renewals added to its term (a renewal adds config.durationDays). */
    readonly renewedDays?: number;
    /** What checkout charged for it. */
    readonly priceKind: 'first' | 'standard';
    /** Which applicants applied to it (sample.ts), for the posts that have any. */
    readonly applicantsOf?: 'main' | 'child';
    /** It sends candidates to the practice's own site: no applicant list, its apply clicks counted instead. */
    readonly external?: boolean;
    /** Views a day on a weekday, and the share of views that click Apply. */
    readonly baseViews: number;
    readonly clickRate: number;
}

/**
 * The practice's posts, each inside its one 60-day run, so its posted day and its days left always agree: the
 * main post, two days from its end (so Renew is its next step), a newer live post, and one paused that takes its
 * applications on the practice's own site. The dashboard lists the main post first, where the tour renews it
 * (the real list is newest first). Every date counts back from the page's own today, so they agree on any day.
 */
export const JOBS: readonly DemoJob[] = [
    { id: 'telehealth', title: MAIN_POST_TITLE, postedDaysAgo: 58, state: 'live', priceKind: 'first', applicantsOf: 'main', baseViews: 34, clickRate: 0.072 },
    { id: 'child', title: CHILD_POST_TITLE, postedDaysAgo: 10, state: 'live', priceKind: 'standard', applicantsOf: 'child', baseViews: 27, clickRate: 0.094 },
    { id: 'community', title: 'NP, Community Family Health', postedDaysAgo: 40, state: 'paused', pausedDaysAgo: 6, priceKind: 'standard', external: true, baseViews: 22, clickRate: 0.08 },
];

export interface DayActivity {
    readonly views: number;
    readonly clicks: number;
}

/** A week's shape: weekdays busier than the weekend. */
const WEEK = [1, 1.12, 1.18, 1.1, 0.96, 0.62, 0.55] as const;

/** A post's views and apply clicks on one day, `daysAgo` days back (0 is today). None before it went live or while paused. */
export function dayActivity(job: DemoJob, daysAgo: number): DayActivity {
    if (daysAgo >= job.postedDaysAgo) return { views: 0, clicks: 0 };
    if (job.pausedDaysAgo !== undefined && daysAgo < job.pausedDaysAgo) return { views: 0, clicks: 0 };
    const wave = ((daysAgo * 7) % 11) - 5;
    const views = Math.max(0, Math.round(job.baseViews * WEEK[daysAgo % 7] + wave));
    const lift = 1 + (((daysAgo * 3) % 5) - 2) * 0.08;
    return { views, clicks: Math.max(0, Math.round(views * job.clickRate * lift)) };
}

/** A post's views and apply clicks since it went live: what the dashboard and Analytics count. */
export function lifetime(job: DemoJob): DayActivity {
    let views = 0;
    let clicks = 0;
    for (let day = 0; day < job.postedDaysAgo; day += 1) {
        const a = dayActivity(job, day);
        views += a.views;
        clicks += a.clicks;
    }
    return { views, clicks };
}

/** The applications a post holds, and how many still wait for review (status Applied). */
export function applicationsOf(job: DemoJob): { total: number; fresh: number } {
    const rows = APPLICANTS.filter((a) => job.applicantsOf !== undefined && a.post === job.applicantsOf);
    return { total: rows.length, fresh: rows.filter((a) => a.status === 'applied').length };
}

/** A post in the dashboard's own record shape, its dates on the sample's clock, so the dashboard's rules read it. */
export function postRecord(job: DemoJob, now: Date, pausedNow: boolean = job.state === 'paused'): DashboardJob {
    const created = new Date(now.getTime() - job.postedDaysAgo * DAY_MS);
    const expires = new Date(created.getTime() + (config.durationDays + (job.renewedDays ?? 0)) * DAY_MS);
    const pausedAt = job.pausedDaysAgo !== undefined ? new Date(now.getTime() - job.pausedDaysAgo * DAY_MS) : now;
    const stats = lifetime(job);
    return {
        id: job.id,
        employerJobId: job.id,
        title: job.title,
        slug: null,
        isPublished: !pausedNow,
        isFeatured: true,
        isManuallyUnpublished: pausedNow,
        pausedAt: pausedNow ? pausedAt.toISOString() : null,
        archivedAt: null,
        adminHoldAt: null,
        expiresAt: expires.toISOString(),
        createdAt: created.toISOString(),
        applyOnPlatform: !job.external,
        humanViewCount: stats.views,
        applyClickCount: stats.clicks,
        applicantCount: applicationsOf(job).total,
        editToken: job.id,
        paymentStatus: 'paid',
        pricingTier: 'pro',
        fundingSource: null,
        hasCharge: true,
        inviteSummary: null,
    };
}

/** The day a post went live, on the sample's clock. */
export function postedOn(job: DemoJob, now: Date): Date {
    return new Date(now.getTime() - job.postedDaysAgo * DAY_MS);
}

/** What each post includes, and what the main post has used of it (the talent pool's unlock and message). */
export function allowanceOf(job: DemoJob, usage: { unlocks: number; inmails: number }) {
    const own = job.id === 'telehealth';
    return {
        unlocksUsed: own ? usage.unlocks : 0,
        unlocksLimit: config.limits.candidateUnlocksPerPosting,
        messagesUsed: own ? usage.inmails : 0,
        messagesLimit: config.limits.inmailsPerPosting,
    };
}
