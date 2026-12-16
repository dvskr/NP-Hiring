/**
 * The applicants screen as a decision desk (redesign of 2026-12-13), its pure rules. Nothing here fetches or edits
 * what it is given.
 *
 *   - trackStops: the hiring track on the band. One stop per status of the pipeline, rejected and withdrawn to one
 *     side; each stop is the status filter, with its count and the people at it (newest first, three drawn).
 *   - countFigure: the figure a stop shows. None at zero: an employer figure names applications only when there are
 *     some (the owner's rule, 2026-11-22), so an empty stop is drawn hollow, with its word.
 *   - isNewApplicant: an application nobody has moved yet, made in the last NEW_WITHIN_DAYS days.
 *   - statusTone: the colour a status is drawn in (desk-band.css, data-tone).
 *   - deskSelection: which applicant the preview pane shows (from 1100px) and which row opens in place (under it).
 *
 * tests/lib/employer/applicants-desk.test.ts
 */
import { selectionAfter } from '@/components/employer/search/workspace';
import { ALL_STATUSES } from './view';
import type { Applicant, ApplicantsView } from './types';

/** The pipeline, in order: the track's line runs through these. */
export const TRACK_STATUSES = ['applied', 'screening', 'interview', 'offered', 'hired'] as const;

/** Off the line: a decision against, and the candidate's own withdrawal. */
export const SIDE_STATUSES = ['rejected', 'withdrawn'] as const;

/** People drawn at one stop; the rest are counted. */
export const STOP_PEOPLE = 3;

/** Days an unmoved application reads as new. */
export const NEW_WITHIN_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

export type StatusTone = (typeof ALL_STATUSES)[number] | 'other';

/** The status itself when it is one of ours; anything else is drawn quietly. Own-property checked. */
export function statusTone(status: string): StatusTone {
    return (ALL_STATUSES as readonly string[]).includes(status) ? (status as StatusTone) : 'other';
}

export interface StopPerson {
    /** The candidate's id: their name token's tone, the same as in the talent pool. */
    id: string;
    initials: string;
    /** Their avatar and, since they applied, their photo (the server sends it only then). */
    avatarKey?: string | null;
    avatarUrl?: string | null;
}

export interface TrackStop {
    status: string;
    count: number;
    people: StopPerson[];
    more: number;
}

export interface Track {
    /** Applications to the chosen post (or every post). */
    all: number;
    route: TrackStop[];
    side: TrackStop[];
}

const time = (iso: string): number => new Date(iso).getTime() || 0;

function stopOf(status: string, rows: readonly Applicant[]): TrackStop {
    const at = rows.filter((row) => row.status === status).sort((a, b) => time(b.appliedAt) - time(a.appliedAt));
    const people = at.slice(0, STOP_PEOPLE).map((row) => ({
        id: row.candidate.id,
        initials: row.candidate.initials,
        avatarKey: row.candidate.avatarKey ?? null,
        avatarUrl: row.candidate.avatarUrl,
    }));
    return { status, count: at.length, people, more: Math.max(0, at.length - STOP_PEOPLE) };
}

/** The track for the view's post. Withdrawn shows only when someone withdrew or it is the chosen filter. */
export function trackStops(rows: readonly Applicant[], view: ApplicantsView): Track {
    const ofJob = rows.filter((row) => view.jobId === 'all' || row.job.id === view.jobId);
    const side = SIDE_STATUSES.map((status) => stopOf(status, ofJob)).filter(
        (stop) => stop.status !== 'withdrawn' || stop.count > 0 || view.status === 'withdrawn',
    );
    return { all: ofJob.length, route: TRACK_STATUSES.map((status) => stopOf(status, ofJob)), side };
}

/** The figure a stop shows: the count, or nothing at zero. */
export function countFigure(count: number): string | null {
    return count > 0 ? String(count) : null;
}

/** Unmoved (still Applied, never changed) and made within NEW_WITHIN_DAYS of `now`. */
export function isNewApplicant(row: Pick<Applicant, 'status' | 'statusUpdatedAt' | 'appliedAt'>, now: Date): boolean {
    if (row.status !== 'applied' || row.statusUpdatedAt) return false;
    const at = new Date(row.appliedAt).getTime();
    if (!Number.isFinite(at)) return false;
    return now.getTime() - at <= NEW_WITHIN_DAYS * DAY_MS;
}

export interface DeskSelection {
    /** The applicant in the preview pane (wide screens). */
    activeId: string | null;
    /** The row open in place (phones and tablets). */
    expandedId: string | null;
}

/**
 * Wide: the pane always shows someone, the chosen applicant while they are on screen, else the first. Narrow: only
 * a row the employer opened is open, so a phone starts with the list.
 */
export function deskSelection(order: readonly string[], chosen: string | null, wide: boolean): DeskSelection {
    if (wide) return { activeId: selectionAfter(order, chosen), expandedId: null };
    return { activeId: null, expandedId: chosen !== null && order.includes(chosen) ? chosen : null };
}
