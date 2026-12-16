/**
 * The talent pool's sourcing workspace, as pure rules (unit T1, redesign of 2026-12-13): the list of rows and the
 * preview pane beside it. Nothing here fetches or edits what it is given.
 *
 *   - tokenTone: a person's name token takes one of seven clay tones from a stable hash of their id.
 *   - moveSelection, selectionAfter: the arrow keys move the selected row; a new list keeps the person if it can.
 *   - rowAccessOf: what a row offers (the same four cases the card had).
 *   - paneAccessFor, paneFacts: what the preview pane may show. The pane draws from the list's own answer, never
 *     from a profile read: GET /api/employer/candidates/[id] spends the employer's rate limit and, for an open
 *     person with a resume, writes a document access row, so it is read only when the employer opens the full
 *     profile. A locked person shows what the list sent and nothing else; contact details appear only from the
 *     answer of an unlock the employer pressed (that POST returns the profile).
 *   - gaugeFigures: the two allowances, counted by what is left.
 *   - nextEntrance: the rows rise in once per answer, never again when the same answer is drawn again.
 */
import { availabilityLabel, experienceLabel } from './candidate-format';
import {
    AVAILABLE,
    CERTIFICATIONS,
    EXPERIENCE_LABEL,
    LICENSE_STATES,
    MATCH_REASON_LABEL,
    SPECIALTIES_LABEL,
    WORK_MODE_LABEL,
} from './copy';
import type { Allowance, CandidateProfileData, TalentCandidate } from './types';
import type { UnlockOffer } from './unlock-terms';

/** How many clay tones a name token can take (talent-pool.css, .tp-token[data-tone]). */
export const TOKEN_TONES = 7;

/** A tone from 0 to TOKEN_TONES - 1, from an FNV-1a hash of the id: stable across visits and renders. */
export function tokenTone(id: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < id.length; i++) {
        hash ^= id.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash % TOKEN_TONES;
}

const MOVES = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End']);

/**
 * The row a key moves the selection to, or null when the key does not move it. The arrows stop at the ends of the
 * list (no wrap, so holding a key never loops past the last person).
 */
export function moveSelection(ids: readonly string[], current: string | null, key: string): string | null {
    if (!MOVES.has(key) || ids.length === 0) return null;
    const last = ids.length - 1;
    if (key === 'Home') return ids[0];
    if (key === 'End') return ids[last];
    const at = current === null ? -1 : ids.indexOf(current);
    if (at < 0) return key === 'ArrowDown' ? ids[0] : ids[last];
    return key === 'ArrowDown' ? ids[Math.min(last, at + 1)] : ids[Math.max(0, at - 1)];
}

/** After a new list arrives: the person still selected if they are in it, else the first, else nobody. */
export function selectionAfter(ids: readonly string[], current: string | null): string | null {
    if (current !== null && ids.includes(current)) return current;
    return ids[0] ?? null;
}

/** What a row offers the viewer now. */
export type RowAccess = 'applied' | 'unlocked' | 'can_unlock' | 'closed';

/** An applicant is free; someone unlocked is open; an unlock needs an offer and a way to spend it. */
export function rowAccessOf(candidate: TalentCandidate, unlocked: boolean, offer: UnlockOffer, canUnlock: boolean): RowAccess {
    if (candidate.application) return 'applied';
    if (unlocked) return 'unlocked';
    return offer.kind === 'offer' && canUnlock ? 'can_unlock' : 'closed';
}

/** How many licensed states a row names before it counts the rest. */
export const ROW_STATES = 3;

export function statesShown(states: readonly string[] | undefined, max: number = ROW_STATES): { shown: string[]; more: number } {
    const all = states ?? [];
    return { shown: all.slice(0, max), more: Math.max(0, all.length - max) };
}

/** What the pane may show about reaching the person. */
export type PaneAccess =
    | { kind: 'applied'; application: { jobId: string; applicationId: string } }
    | { kind: 'unlocked'; profile: CandidateProfileData | null }
    | { kind: 'offer'; offer: Extract<UnlockOffer, { kind: 'offer' }> }
    | { kind: 'no_post' }
    | { kind: 'all_used'; limit: number }
    | { kind: 'checking' }
    | { kind: 'usage_failed' };

export interface PaneAccessInput {
    candidate: TalentCandidate;
    /** This employer has unlocked the person (from the list's answers or an unlock just made). */
    unlocked: boolean;
    /** The profile an unlock POST returned for this person, if one did. */
    opened: CandidateProfileData | null;
    offer: UnlockOffer;
    /** The usage answer: still loading, failed, or in. */
    usage: 'loading' | 'failed' | 'ready';
}

export function paneAccessFor({ candidate, unlocked, opened, offer, usage }: PaneAccessInput): PaneAccess {
    if (candidate.application) return { kind: 'applied', application: candidate.application };
    if (unlocked) {
        const profile = opened && opened.id === candidate.id && opened.hasFullAccess ? opened : null;
        return { kind: 'unlocked', profile };
    }
    if (usage === 'loading') return { kind: 'checking' };
    if (usage === 'failed') return { kind: 'usage_failed' };
    if (offer.kind === 'offer') return { kind: 'offer', offer };
    if (offer.kind === 'all_used') return { kind: 'all_used', limit: offer.limit };
    return { kind: 'no_post' };
}

export interface PaneFact {
    label: string;
    value: string;
}

/**
 * The facts the pane lists, in the profile page's words, from the list's answer only. A field the server kept back
 * is absent and leaves no row. Pay, email and LinkedIn are never read here: the list does not carry them for a
 * locked person, and an open person's come from the unlock answer.
 */
export function paneFacts(candidate: TalentCandidate): PaneFact[] {
    const facts: Array<[string, string | null | undefined]> = [
        [EXPERIENCE_LABEL, experienceLabel(candidate.yearsExperience)],
        [WORK_MODE_LABEL, candidate.preferredWorkMode],
        [SPECIALTIES_LABEL, candidate.specialties.join(', ')],
        [CERTIFICATIONS, candidate.certifications?.join(', ')],
        [LICENSE_STATES, candidate.licenseStates?.join(', ')],
        [AVAILABLE, availabilityLabel(candidate.availableDate)],
        [MATCH_REASON_LABEL, candidate.reason],
    ];
    return facts.filter((fact): fact is [string, string] => typeof fact[1] === 'string' && fact[1] !== '').map(([label, value]) => ({ label, value }));
}

export interface GaugeFigures {
    /** What is left; null with no limit. */
    left: number | null;
    limit: number | null;
    unlimited: boolean;
    /** One segment per unlock or message while the allowance is short enough to count; else one arc. */
    segments: number | null;
    /** The share left, 0 to 1. */
    fraction: number;
}

/** Allowances longer than this draw as one arc: segments would be thinner than a hairline. */
export const GAUGE_MAX_SEGMENTS = 40;

/** An allowance as a gauge draws it; null when there is none to show (a limit of 0). */
export function gaugeFigures(allowance: Allowance | null | undefined): GaugeFigures | null {
    if (!allowance || allowance.limit === 0) return null;
    if (allowance.limit < 0) return { left: null, limit: null, unlimited: true, segments: null, fraction: 1 };
    const left = Math.max(0, allowance.limit - allowance.used);
    return {
        left,
        limit: allowance.limit,
        unlimited: false,
        segments: allowance.limit <= GAUGE_MAX_SEGMENTS ? allowance.limit : null,
        fraction: left / allowance.limit,
    };
}

/** Which answer the rows last rose in for, and the key that restarts the entrance. */
export interface EntranceState {
    results: unknown;
    key: number;
}

/** A new answer starts a new entrance; the same answer drawn again (a selection, a save) keeps the state as it is. */
export function nextEntrance(state: EntranceState, results: unknown): EntranceState {
    if (results === null || results === undefined || results === state.results) return state;
    return { results, key: state.key + 1 };
}
