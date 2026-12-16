/**
 * The clock of the scenes on /for-employers that play on their own: "After you post" plays its three acts in turn
 * (./ActStage.tsx) and "Where your post appears" lights its five places in turn (./PlaceScene.tsx). Pure, so its
 * rules are tested without a browser (tests/components/employer-cycle.test.ts); ./useCycle.ts runs it in the page.
 *
 * - One step per stepMs of running time, in order, wrapping round. A long tick (a tab in the background) moves on
 *   one step, never several.
 * - Five things hold the clock where it is: the visitor's pause key, a pointer on the scene, focus inside it, the scene
 *   being off screen, and the page being hidden (a background tab). Letting go resumes from where it stopped, so
 *   nothing restarts under a reader.
 * - A step the visitor chooses plays from its start, whether the clock runs or not.
 * - Under reduced motion, or with no observer to say when the scene shows, nothing plays: the scene stays at rest.
 */

/** How long each act of "After you post" plays (the stage's timer ring and its CSS read the same figure). */
export const ACT_MS = 4600;

/** How long each place of "Where your post appears" stays in front. */
export const PLACE_MS = 2800;

export type Hold = 'user' | 'hover' | 'focus' | 'offscreen' | 'hidden';

export interface CycleState {
    readonly count: number;
    readonly stepMs: number;
    /** The step playing, 0 based. */
    readonly step: number;
    /** Running time spent in the step, in ms. */
    readonly elapsed: number;
    readonly holds: Readonly<Record<Hold, boolean>>;
}

export type CycleEvent =
    | { readonly type: 'tick'; readonly dt: number }
    | { readonly type: 'jump'; readonly step: number }
    | { readonly type: 'hold'; readonly hold: Hold; readonly on: boolean }
    | { readonly type: 'toggle' };

/** A clock at its first step, held only by being off screen until the scene is seen. */
export function createCycle(count: number, stepMs: number): CycleState {
    return {
        count: Math.max(1, Math.floor(count)),
        stepMs: Math.max(1, stepMs),
        step: 0,
        elapsed: 0,
        holds: { user: false, hover: false, focus: false, offscreen: true, hidden: false },
    };
}

export function isRunning(state: CycleState): boolean {
    return !state.holds.user && !state.holds.hover && !state.holds.focus && !state.holds.offscreen && !state.holds.hidden;
}

export function remainingMs(state: CycleState): number {
    return Math.max(0, state.stepMs - state.elapsed);
}

function stepWithin(step: number, count: number): number {
    if (!Number.isFinite(step)) return 0;
    return Math.min(count - 1, Math.max(0, Math.round(step)));
}

export function reduceCycle(state: CycleState, event: CycleEvent): CycleState {
    switch (event.type) {
        case 'tick': {
            if (!isRunning(state) || !(event.dt > 0)) return state;
            const elapsed = state.elapsed + event.dt;
            if (elapsed < state.stepMs) return { ...state, elapsed };
            return { ...state, step: (state.step + 1) % state.count, elapsed: 0 };
        }
        case 'jump':
            return { ...state, step: stepWithin(event.step, state.count), elapsed: 0 };
        case 'hold':
            if (state.holds[event.hold] === event.on) return state;
            return { ...state, holds: { ...state.holds, [event.hold]: event.on } };
        case 'toggle':
            return { ...state, holds: { ...state.holds, user: !state.holds.user } };
        default:
            return state;
    }
}

/** Whether a scene may play at all in this browser. */
export function cycleEnabled({ reducedMotion, canObserve }: { reducedMotion: boolean; canObserve: boolean }): boolean {
    return !reducedMotion && canObserve;
}

/** The place in front: the one pointed at, then the focused one, then the tapped one, then the clock's. */
export function activeOf({ hovered, focused, pinned, step }: { hovered: number | null; focused: number | null; pinned: number | null; step: number }): number {
    return hovered ?? focused ?? pinned ?? step;
}
