/**
 * The talent pool's search, as pure functions (unit T1): the state the address carries, how each event changes it,
 * and the request each event asks for, if any.
 *
 *   - Typing alone sends nothing. Enter or the Search button runs the keyword search.
 *   - A filter change runs the plain browse at once, and never an AI request.
 *   - AI matching runs only from its own button, or from a link that asked for the matches (?postingId= while AI
 *     search is on), and never while AI search is off. It reads the post and the states filter only, and at most
 *     MATCH_STATES_MAX states (the route refuses more).
 *   - The address carries every filter, so ?states=TX,FL and ?postingId= from the post checklist work, and a reload
 *     keeps the search. A browse sends all the states however many; the browse has no cap.
 *
 * Nothing here edits the state it is given.
 */
import { CANONICAL_STATE_CODES } from '@/lib/us-states';

export const PAGE_SIZE = 20;
/** People in one AI match: the most the route returns. */
export const MATCH_SLATE_SIZE = 25;
/** States an AI match can read (the route's own cap). */
export const MATCH_STATES_MAX = 10;

export const SPECIALTY_PRESETS: readonly string[] = [
    'ADHD', 'Primary Care', 'Urgent Care', 'Addiction',
    'Pediatrics', 'Geriatric', 'Eating Disorders',
    'OCD', 'Internal Medicine', 'Schizophrenia', 'Family Practice',
];

export const WORK_MODES: readonly string[] = ['Remote', 'On-site', 'Hybrid', 'Telehealth', 'Any'];

export const EXPERIENCE_OPTIONS: ReadonlyArray<{ label: string; value: string }> = [
    { label: 'Any level', value: '' },
    { label: 'New graduate', value: '0' },
    { label: '1 year or more', value: '1' },
    { label: '3 years or more', value: '3' },
    { label: '5 years or more', value: '5' },
    { label: '10 years or more', value: '10' },
    { label: '15 years or more', value: '15' },
    { label: '20 years or more', value: '20' },
];

export type ResumeFilter = '' | 'true' | 'false';

export interface SearchState {
    /** The search that ran (the field's text is the bar's own until Enter or Search). */
    q: string;
    states: string[];
    specialties: string[];
    experience: string;
    workMode: string;
    hasResume: ResumeFilter;
    page: number;
    /** The post whose matches are showing. Read only while AI search is on. */
    postingId: string | null;
}

export const EMPTY_SEARCH: SearchState = Object.freeze({
    q: '',
    states: [],
    specialties: [],
    experience: '',
    workMode: '',
    hasResume: '',
    page: 1,
    postingId: null,
}) as SearchState;

export type FilterPatch = Partial<Pick<SearchState, 'states' | 'specialties' | 'experience' | 'workMode' | 'hasResume'>>;

export interface SearchContext {
    aiEnabled: boolean;
}

export type SearchEvent =
    | { type: 'load' }
    | { type: 'type' }
    | { type: 'submit' }
    | { type: 'filter' }
    | { type: 'page' }
    | { type: 'match' }
    | { type: 'clear' };

export type SearchRequest =
    | { kind: 'browse'; url: string }
    | { kind: 'match'; url: string; body: { postingId: string; states?: string[]; k: number } };

const STATE_CODES = new Set(CANONICAL_STATE_CODES);
const EXPERIENCE_VALUES = new Set(EXPERIENCE_OPTIONS.map((o) => o.value));
const SPECIALTIES = new Set(SPECIALTY_PRESETS);
const MODES = new Set(WORK_MODES);

/** A comma list, trimmed, each value once, keeping only those `keep` accepts. */
function listOf(raw: string | null, normalise: (v: string) => string, keep: (v: string) => boolean): string[] {
    const values = (raw ?? '').split(',').map((v) => normalise(v.trim())).filter((v) => v && keep(v));
    return [...new Set(values)];
}

function pageOf(raw: string | null): number {
    const n = Number.parseInt(raw ?? '', 10);
    return Number.isFinite(n) && n >= 1 ? n : 1;
}

/** The search the address describes. Anything it does not know is read as not set. */
export function parseSearchParams(params: { get(name: string): string | null }): SearchState {
    const resume = params.get('hasResume');
    const experience = params.get('experience') ?? '';
    const mode = params.get('workMode') ?? '';
    const postingId = (params.get('postingId') ?? '').trim();
    return {
        q: (params.get('q') ?? '').trim().slice(0, 200),
        states: listOf(params.get('states'), (v) => v.toUpperCase(), (v) => STATE_CODES.has(v)),
        specialties: listOf(params.get('specialties'), (v) => v, (v) => SPECIALTIES.has(v)),
        experience: EXPERIENCE_VALUES.has(experience) ? experience : '',
        workMode: MODES.has(mode) ? mode : '',
        hasResume: resume === 'true' || resume === 'false' ? resume : '',
        page: pageOf(params.get('page')),
        postingId: postingId && postingId.length <= 64 ? postingId : null,
    };
}

/** The filters as query values, defaults left out (shared by the address and the browse). */
function filterParams(state: SearchState): URLSearchParams {
    const out = new URLSearchParams();
    if (state.q) out.set('q', state.q);
    if (state.states.length) out.set('states', state.states.join(','));
    if (state.specialties.length) out.set('specialties', state.specialties.join(','));
    if (state.experience) out.set('experience', state.experience);
    if (state.workMode) out.set('workMode', state.workMode);
    if (state.hasResume) out.set('hasResume', state.hasResume);
    return out;
}

/** The address of a search. Defaults are left out, so a bare search has a bare address. */
export function toSearchParams(state: SearchState): URLSearchParams {
    const out = filterParams(state);
    if (state.page > 1) out.set('page', String(state.page));
    if (state.postingId) out.set('postingId', state.postingId);
    return out;
}

export function searchHref(pathname: string, state: SearchState): string {
    const query = toSearchParams(state).toString();
    return query ? `${pathname}?${query}` : pathname;
}

/**
 * The address the page writes: every filter, never the typed search word. A search word can be a candidate's first
 * name, and a page address reaches analytics and error reports; lib/private-url.ts keeps `q` private on the search
 * API only, not on this page. A link that carries ?q= is still read.
 */
export function publicSearchHref(pathname: string, state: SearchState): string {
    return searchHref(pathname, { ...state, q: '' });
}

/** Whether AI matches for a post are what the page shows. */
export function isMatchView(state: SearchState, ctx: SearchContext): boolean {
    return ctx.aiEnabled && state.postingId !== null;
}

/** Whether an AI match can read every chosen state. */
export function matchStatesFit(state: SearchState): boolean {
    return state.states.length <= MATCH_STATES_MAX;
}

function browseRequest(state: SearchState, page: number): SearchRequest {
    const query = filterParams(state);
    query.set('page', String(page));
    query.set('limit', String(PAGE_SIZE));
    return { kind: 'browse', url: `/api/employer/candidates?${query.toString()}` };
}

function matchRequest(state: SearchState): SearchRequest | null {
    if (!state.postingId || !matchStatesFit(state)) return null;
    const states = state.states.length > 0 ? { states: state.states } : {};
    return {
        kind: 'match',
        url: '/api/employer/talent/search',
        body: { postingId: state.postingId, ...states, k: MATCH_SLATE_SIZE },
    };
}

/**
 * The request an event asks for, if any. Only 'match', and 'load' on a link that asked for the matches, can ask
 * for an AI request, and only while AI search is on.
 */
export function searchRequestFor(state: SearchState, event: SearchEvent, ctx: SearchContext): SearchRequest | null {
    switch (event.type) {
        case 'type':
            return null;
        case 'match':
            return ctx.aiEnabled ? matchRequest(state) : null;
        case 'load':
            return (isMatchView(state, ctx) ? matchRequest(state) : null) ?? browseRequest(state, state.page);
        case 'page':
            return browseRequest(state, state.page);
        case 'submit':
        case 'filter':
        case 'clear':
            return browseRequest(state, 1);
    }
}

/** A new search word: page 1, and out of the matches. */
export function withQuery(state: SearchState, q: string): SearchState {
    return { ...state, q: q.trim().slice(0, 200), page: 1, postingId: null };
}

/** Changed filters: page 1, and out of the matches. */
export function withFilters(state: SearchState, patch: FilterPatch): SearchState {
    return {
        ...state,
        ...patch,
        states: [...(patch.states ?? state.states)],
        specialties: [...(patch.specialties ?? state.specialties)],
        page: 1,
        postingId: null,
    };
}

export function withPage(state: SearchState, page: number): SearchState {
    return { ...state, page: Math.max(1, Math.floor(page)) };
}

/** The matches for a post. The filters stay set; the match reads the states only. */
export function withMatch(state: SearchState, postingId: string): SearchState {
    return { ...state, page: 1, postingId };
}

export function withoutMatch(state: SearchState): SearchState {
    return { ...state, page: 1, postingId: null };
}

/** Every filter and the search word cleared, and out of the matches. */
export function withoutFilters(state: SearchState): SearchState {
    return { ...state, ...EMPTY_SEARCH, states: [], specialties: [] };
}

/** How many filters are set (the search word is not a filter). */
export function activeFilterCount(state: SearchState): number {
    return [state.states.length > 0, state.specialties.length > 0, state.experience, state.workMode, state.hasResume]
        .filter(Boolean).length;
}

/** Toggles a value in a list, returning a new list. */
export function toggled(list: readonly string[], value: string): string[] {
    return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}
