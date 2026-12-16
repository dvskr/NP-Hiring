/**
 * The applicants screen's rules, pure (unit A1). The list state is a reducer
 * so its promise can be tested: the order is worked out when the list loads
 * and when the employer changes the view, never when a status or a note is
 * saved, so a row that changes status stays where the employer left it.
 *
 * tests/lib/employer/applicants-view.test.ts
 */
import { isKnockoutRejection } from '@/lib/applications/knockout-note';
import { AUTO_REJECT_NOTE_PREFIX } from '@/lib/applications/auto-reject';
import { NOT_SCORED, statusWord } from './copy';
import type { Applicant, ApplicantJob, ApplicantPatch, ApplicantsView, EmptyKind } from './types';

/** The statuses an employer chooses from, in pipeline order. "Withdrawn" is the candidate's own act. */
export const EMPLOYER_STATUSES = ['applied', 'screening', 'interview', 'offered', 'hired', 'rejected'] as const;

/** Every status a row can show, in the order the chips and the status sort use. */
export const ALL_STATUSES = [...EMPLOYER_STATUSES, 'withdrawn'] as const;

/** The changes that email a decision the candidate cannot unread: they ask first. */
const ASKS_FIRST = new Set(['interview', 'offered', 'hired', 'rejected']);

export function asksFirst(status: string): boolean {
    return ASKS_FIRST.has(status);
}

/** Strong from 80, Good from 60, Possible below; null with no score. */
export function scoreBand(score: number | null): 'Strong' | 'Good' | 'Possible' | null {
    if (score === null || !Number.isFinite(score)) return null;
    if (score >= 80) return 'Strong';
    if (score >= 60) return 'Good';
    return 'Possible';
}

// ─── Arranging the list ─────────────────────────────────────────────────────

const time = (iso: string): number => new Date(iso).getTime() || 0;

function compare(sort: ApplicantsView['sort']): (a: Applicant, b: Applicant) => number {
    switch (sort) {
        case 'oldest':
            return (a, b) => time(a.appliedAt) - time(b.appliedAt);
        case 'name':
            return (a, b) => a.candidate.name.localeCompare(b.candidate.name);
        case 'status':
            return (a, b) => statusRank(a.status) - statusRank(b.status) || time(b.appliedAt) - time(a.appliedAt);
        case 'score':
            return (a, b) => (b.aiMatchScore ?? -1) - (a.aiMatchScore ?? -1) || time(b.appliedAt) - time(a.appliedAt);
        default:
            return (a, b) => time(b.appliedAt) - time(a.appliedAt);
    }
}

function statusRank(status: string): number {
    const rank = (ALL_STATUSES as readonly string[]).indexOf(status);
    return rank === -1 ? ALL_STATUSES.length : rank;
}

/** The ids the view shows, in its order. Never edits the rows it is given. */
export function arrangeApplicants(rows: readonly Applicant[], view: ApplicantsView): string[] {
    return rows
        .filter((row) => view.jobId === 'all' || row.job.id === view.jobId)
        .filter((row) => view.status === 'all' || row.status === view.status)
        .sort(compare(view.sort))
        .map((row) => row.id);
}

/** How many rows of the chosen job hold each status, for the chips. */
export function statusCounts(rows: readonly Applicant[], jobId: string): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const row of rows) {
        if (jobId !== 'all' && row.job.id !== jobId) continue;
        counts[row.status] = (counts[row.status] ?? 0) + 1;
    }
    return counts;
}

// ─── The list state ─────────────────────────────────────────────────────────

export interface ApplicantsState {
    phase: 'loading' | 'failed' | 'ready';
    rows: Applicant[];
    jobs: ApplicantJob[];
    view: ApplicantsView;
    /** The ids on screen, in order. Changes only on a load or a view change. */
    order: string[];
    /** The application the address names (?application=), kept in view when the list loads. */
    focusId: string | null;
}

export type ApplicantsAction =
    | { type: 'load_started' }
    | { type: 'load_failed' }
    | { type: 'loaded'; rows: Applicant[]; jobs: ApplicantJob[] }
    | { type: 'view_changed'; view: Partial<ApplicantsView> }
    | { type: 'rows_saved'; patches: Record<string, ApplicantPatch> };

export function initialApplicantsState(address?: { jobId?: string | null; focusId?: string | null } | null): ApplicantsState {
    return {
        phase: 'loading',
        rows: [],
        jobs: [],
        view: { status: 'all', jobId: address?.jobId || 'all', sort: 'newest' },
        order: [],
        focusId: address?.focusId ?? null,
    };
}

/** The view a load opens on: the named job when it is the employer's own and holds the named application. */
function viewOnLoad(state: ApplicantsState, rows: readonly Applicant[], jobs: readonly ApplicantJob[]): ApplicantsView {
    const known = jobs.some((job) => job.id === state.view.jobId);
    const focused = state.focusId ? rows.find((row) => row.id === state.focusId) : undefined;
    const hidesFocus = !!focused && focused.job.id !== state.view.jobId;
    return known && !hidesFocus ? state.view : { ...state.view, jobId: 'all' };
}

export function applicantsReducer(state: ApplicantsState, action: ApplicantsAction): ApplicantsState {
    switch (action.type) {
        case 'load_started':
            return { ...state, phase: 'loading' };
        case 'load_failed':
            return { ...state, phase: 'failed' };
        case 'loaded': {
            const view = viewOnLoad(state, action.rows, action.jobs);
            return { ...state, phase: 'ready', rows: action.rows, jobs: action.jobs, view, order: arrangeApplicants(action.rows, view) };
        }
        case 'view_changed': {
            const view = { ...state.view, ...action.view };
            return { ...state, view, order: arrangeApplicants(state.rows, view) };
        }
        case 'rows_saved':
            return {
                ...state,
                rows: state.rows.map((row) => (action.patches[row.id] ? { ...row, ...action.patches[row.id] } : row)),
            };
    }
}

/**
 * Whether the address named a job or an application that is not this
 * employer's to see. The list then opens in full, with a sentence saying so.
 */
export function addressRefused(state: Pick<ApplicantsState, 'phase' | 'rows' | 'jobs'>, address: { jobId: string | null; applicationId: string | null }): boolean {
    if (state.phase !== 'ready') return false;
    const jobRefused = address.jobId !== null && !state.jobs.some((job) => job.id === address.jobId);
    const applicationRefused = address.applicationId !== null && !state.rows.some((row) => row.id === address.applicationId);
    return jobRefused || applicationRefused;
}

// ─── The address the emails build ───────────────────────────────────────────

const ID = /^[A-Za-z0-9_-]{1,64}$/;

type Param = string | string[] | undefined;

function oneId(value: Param): string | null {
    const first = Array.isArray(value) ? value[0] : value;
    return typeof first === 'string' && ID.test(first) ? first : null;
}

export interface ApplicantsAddress {
    jobId: string | null;
    applicationId: string | null;
    openComposer: boolean;
}

/**
 * /employer/applicants?jobId=&application=&message=1, as the application
 * email builds it (lib/email-service.ts applicantReviewUrl). Anything that is
 * not an id is dropped; the composer opens only for a named application.
 */
export function readApplicantsAddress(params: { jobId?: Param; application?: Param; message?: Param }): ApplicantsAddress {
    const applicationId = oneId(params.application);
    const message = Array.isArray(params.message) ? params.message[0] : params.message;
    return { jobId: oneId(params.jobId), applicationId, openComposer: applicationId !== null && message === '1' };
}

// ─── A knockout rejection ───────────────────────────────────────────────────

/** The first line of the notes and the rest. */
function splitFirstLine(notes: string): [string, string] {
    const at = notes.indexOf('\n');
    return at === -1 ? [notes, ''] : [notes.slice(0, at), notes.slice(at + 1)];
}

/**
 * The reason a screening question declined this application, by the
 * knockout rule (lib/applications/knockout-note.ts), or null when it is not
 * a knockout rejection. The reason is the record's first line, as written.
 */
export function knockoutOf(row: Pick<Applicant, 'status' | 'notes'>): { reason: string } | null {
    if (!isKnockoutRejection(row) || !row.notes) return null;
    const [record] = splitFirstLine(row.notes);
    return { reason: record.slice(AUTO_REJECT_NOTE_PREFIX.length).trim() };
}

/** The employer's own notes: for a knockout row, everything under the record. */
export function ownNotesOf(row: Pick<Applicant, 'status' | 'notes'>): string {
    if (!row.notes) return '';
    return knockoutOf(row) ? splitFirstLine(row.notes)[1] : row.notes;
}

/** The notes to store after an edit: a knockout row keeps its record on top. Null clears them. */
export function notesToSave(row: Pick<Applicant, 'status' | 'notes'>, own: string): string | null {
    const text = own.trim();
    if (row.notes && knockoutOf(row)) {
        const [record] = splitFirstLine(row.notes);
        return text ? `${record}\n${text}` : record;
    }
    return text ? text : null;
}

// ─── Empty lists ────────────────────────────────────────────────────────────

/** Why the list is empty: no posts, posts that apply elsewhere, or a post still waiting. */
export function emptyKindFor(jobs: readonly ApplicantJob[], jobId: string): EmptyKind {
    const shown = jobId === 'all' ? jobs : jobs.filter((job) => job.id === jobId);
    if (shown.length === 0) return 'no_posts';
    return shown.some((job) => job.easyApply) ? 'applicants_none' : 'applicants_external';
}

/** The post an empty state hands over to: the chosen one, else the newest Easy Apply post, else the newest. */
export function emptyStatePost(jobs: readonly ApplicantJob[], jobId: string): ApplicantJob | null {
    if (jobId !== 'all') return jobs.find((job) => job.id === jobId) ?? null;
    return jobs.find((job) => job.easyApply) ?? jobs[0] ?? null;
}

// ─── An ended post ──────────────────────────────────────────────────────────

/**
 * The post whose applicants the list shows, when that post has ended: the
 * chosen post, or the employer's only post. The list then says so once, at
 * its top. Null for a live post, and for several posts shown together.
 */
export function endedPostShown(jobs: readonly ApplicantJob[], jobId: string): ApplicantJob | null {
    const shown = jobId === 'all' ? (jobs.length === 1 ? jobs[0] : undefined) : jobs.find((job) => job.id === jobId);
    return shown?.ended === true ? shown : null;
}

/** Where Renew leads: the dashboard opens its renew dialog for ?renew={job id}, as the post checklist's renew step does. */
export function renewHrefOf(jobId: string): string {
    return `/employer/dashboard?renew=${encodeURIComponent(jobId)}`;
}

// ─── The CSV ────────────────────────────────────────────────────────────────

function answersText(row: Applicant): string {
    return (row.screeningAnswers ?? []).map((a) => `${a.questionText} ${a.answer}`.trim()).join(' | ');
}

/** One CSV row per applicant: what the screen shows, plus the score, the answers and the notes. */
export function applicantCsvRows(rows: readonly Applicant[]): Record<string, string>[] {
    return rows.map((row) => ({
        Name: row.candidate.name,
        Job: row.job.title,
        Status: statusWord(row.status),
        'Applied date': row.appliedAt.slice(0, 10),
        'Match score': row.aiMatchScore === null ? NOT_SCORED : String(row.aiMatchScore),
        'Screening answers': answersText(row),
        Notes: row.notes ?? '',
        'Cover letter': row.coverLetter?.replace(/[\n\r]+/g, ' ') ?? '',
        'Has resume': row.resumeUrl ? 'Yes' : 'No',
        'Has cover letter PDF': row.coverLetterUrl ? 'Yes' : 'No',
    }));
}
