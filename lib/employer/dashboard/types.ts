/**
 * What the employer dashboard page hands its client: one row per post the
 * account owns, and the part of each post's checklist the job card prints.
 * Plain JSON (dates as ISO strings), so it crosses from the server page to the
 * client component as it is.
 */
import type { PostChecklist } from '@/lib/employer/post-checklist/types';

export interface DashboardJob {
    /** jobs.id */
    id: string;
    /** employer_jobs.id: the checklist's key and the post page's address. */
    employerJobId: string;
    title: string;
    slug: string | null;
    isPublished: boolean;
    isFeatured: boolean;
    /** Paused by the employer. Distinct from ended, which also clears isPublished. */
    isManuallyUnpublished: boolean;
    /** When the employer last paused it (jobs.unpublished_at). */
    pausedAt: string | null;
    archivedAt: string | null;
    /** Set when NP Hiring took the post down. The owner cannot resume or renew it. */
    adminHoldAt: string | null;
    expiresAt: string | null;
    /** jobs.created_at: "Posted {date}", and the anchor of the one-year renewal cap. */
    createdAt: string;
    /**
     * When it was last renewed (lib/employer/post-checklist/policy.ts renewedOn): "Renewed {date}" in place of
     * "Posted {date}", since its days left count from it. Absent or null for a post never renewed.
     */
    renewedAt?: string | null;
    /** Easy Apply. An external post sends candidates to the employer's own site. */
    applyOnPlatform: boolean;
    /**
     * People's views (jobs.human_view_count, lib/people-counting.ts): counted since 2026-12-16. The retired
     * jobs.view_count mixed crawlers in and never reaches the dashboard.
     */
    humanViewCount: number;
    /** Apply clicks (jobs.apply_click_count), which a bot's click never moves. */
    applyClickCount: number;
    /** Applications shared with the employer (consent given). */
    applicantCount: number;
    editToken: string;
    paymentStatus: string;
    pricingTier: string;
    /** 'credit_pack' when a prepaid credit published it. */
    fundingSource: string | null;
    /** A card payment exists (the post or a renewal), so the invoice and receipt exist. */
    hasCharge: boolean;
    /** "N invited, N read, N replied" once invitations went out, while invitations are on. */
    inviteSummary: string | null;
    /**
     * Invitations a plan's slot post may still send (the smaller of its own
     * figure and what the plan's pool has left), while invitations are on. A
     * slot post has no messages of its own, so its checklist never offers the
     * invitation step: the card draws the link from this figure instead.
     * Absent or null for every other post, whose step arrives with its checklist.
     */
    slotInvitesLeft?: number | null;
}

/**
 * The part of a post's checklist the dashboard card prints, and the post's
 * unread messages from candidates: the figure the checklist's Reply step is
 * built from (PostFacts.unreadMessages), already read with the post's facts,
 * which the desk's Unread replies instrument adds up. Absent when unknown.
 */
export type DashboardChecklist = Pick<
    PostChecklist,
    'employerJobId' | 'phase' | 'closing' | 'daysLeft' | 'progress' | 'nextStep' | 'allowance' | 'figures' | 'share'
> & { unreadMessages?: number | null };

export function toDashboardChecklist(checklist: PostChecklist, extra: { unreadMessages?: number | null } = {}): DashboardChecklist {
    const { employerJobId, phase, closing, daysLeft, progress, nextStep, allowance, figures, share } = checklist;
    const out: DashboardChecklist = { employerJobId, phase, closing, daysLeft, progress, nextStep, allowance, figures, share };
    return extra.unreadMessages === undefined ? out : { ...out, unreadMessages: extra.unreadMessages };
}
