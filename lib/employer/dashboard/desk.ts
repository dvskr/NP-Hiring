/**
 * The employer dashboard's desk, as pure functions: the instruments' figures
 * added up from the posts and their checklists, the life ring of one post,
 * the offer beside Post a job, and a figure split into its number and its
 * words. Records in, an answer out; nothing here is estimated or invented.
 * Pure: safe in client components (tests/lib/employer/dashboard-desk.test.ts).
 */
import { config } from '@/lib/config';
import { daysLeftOf, statusOf, type DashboardPostStatus } from './job-status';
import type { DashboardChecklist, DashboardJob } from './types';

/** Applicants waiting for review across the posts, out of every application, when the checklists say. */
export interface WaitingFigures {
    /** Applications still in status "applied", summed over the posts whose checklist counts them; null when unknown. */
    waiting: number | null;
    /** Applications shared with the employer, over every post (our records). */
    total: number;
}

export function waitingFigures(jobs: readonly DashboardJob[], checklists: Record<string, DashboardChecklist> | null): WaitingFigures {
    const total = jobs.reduce((sum, job) => sum + job.applicantCount, 0);
    if (!checklists) return { waiting: null, total };
    const waiting = jobs.reduce((sum, job) => sum + (checklists[job.employerJobId]?.figures.newApplications ?? 0), 0);
    return { waiting, total };
}

/** Unread messages from candidates about the posts, or null when no checklist could say. */
export function unreadFigure(checklists: Record<string, DashboardChecklist> | null): number | null {
    if (!checklists) return null;
    const known = Object.values(checklists).filter((checklist) => typeof checklist.unreadMessages === 'number');
    if (known.length === 0) return null;
    return known.reduce((sum, checklist) => sum + (checklist.unreadMessages as number), 0);
}

export type LifeTone = 'live' | 'closing' | 'paused' | 'ended' | 'quiet' | 'unpaid';

/** One post's life as a ring: the days it has left on its term, and how the ring is coloured. */
export interface LifeRing {
    /** The figure in the middle: days left, the term an unpaid post would run, or null with no end date. */
    days: number | null;
    /** The words under it. */
    caption: string;
    /** How much of the ring is drawn, 0 to 1. */
    fraction: number;
    tone: LifeTone;
}

const TONE_OF: Record<DashboardPostStatus, LifeTone> = {
    live: 'live',
    paused: 'paused',
    ended: 'ended',
    unpaid: 'unpaid',
    removed: 'quiet',
    archived: 'quiet',
};

/**
 * The ring of a post. The days are the dashboard's own count (daysLeftOf,
 * whole US Central days); the ring is drawn against the standard term
 * (config.durationDays), full when a renewal took it past that. An unpaid
 * post shows the term it would run once paid.
 */
export function lifeRing(job: DashboardJob, now: Date, closing: boolean = false): LifeRing {
    const status = statusOf(job, now);
    const term = config.durationDays;
    if (status === 'unpaid') return { days: term, caption: 'days once paid', fraction: 0, tone: 'unpaid' };
    const days = daysLeftOf(job, now);
    if (days === null) return { days: null, caption: 'No end date', fraction: status === 'live' ? 1 : 0, tone: TONE_OF[status] };
    const tone: LifeTone = status === 'live' && closing ? 'closing' : TONE_OF[status];
    return { days, caption: days === 1 ? 'day left' : 'days left', fraction: Math.max(0, Math.min(1, days / Math.max(term, days))), tone };
}

/** What the account holds toward its next post, as the post-price answer says (UsageWidget postingNote's order). */
export interface OfferQuota { eligible: boolean; remaining: number; creditsAvailable: number }

export function offerKindOf(quota: OfferQuota | null): { kind: 'first' | 'credits' | 'standard'; credits: number } {
    const credits = quota?.eligible === true ? quota.creditsAvailable ?? 0 : 0;
    if (credits > 0) return { kind: 'credits', credits };
    if (quota?.eligible === true && (quota.remaining ?? 0) > 0) return { kind: 'first', credits: 0 };
    return { kind: 'standard', credits: 0 };
}

/** "184 views" as its number and its words, so the number can stand larger; null when it does not start with one. */
export function splitFigure(text: string): { number: string; words: string } | null {
    const match = /^([\d,]+)\s(.+)$/.exec(text);
    return match ? { number: match[1], words: match[2] } : null;
}
