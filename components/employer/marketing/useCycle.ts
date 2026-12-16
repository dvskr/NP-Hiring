'use client';

/**
 * Runs a scene's clock (./cycle.ts) in the page and writes where it is onto the scene's element, so the server's
 * markup never re-renders and CSS plays what the marks say:
 *
 * - data-player: script runs and motion is allowed, so the scene's motion may play. Where a scene's playing layout
 *   differs from its rest, its sheet lays it out from the first paint under a media query (scripting enabled and
 *   motion allowed), never under this mark, so nothing moves when the page wakes up.
 * - data-live: the scene has been on screen; the first step's entrance plays from here.
 * - data-step: the step playing, 0 based.
 * - data-hold: the clock is held (paused, pointed at, focused, off screen or in a hidden tab): timers and loops wait.
 * - data-stopped: the visitor pressed pause: every motion in the scene waits.
 *
 * The clock is held while a pointer (not a finger) is on the watched area, while focus is inside it, while less than a
 * share of the scene shows, while the page is hidden, and while the visitor's pause is on. The watched area is the
 * scene itself unless the scene names a narrower one: a scene's Pause key sits outside it, so pointing at the key or
 * pressing it never holds the clock (design review of 2026-12-13: Play did nothing while the pointer or the focus was
 * on it). One timer runs at a time, set for what is left of the step.
 *
 * Once at rest for good (reduced motion switched on, a page about to print) the scene hears nothing more: every
 * listener goes and any late event is ignored, so a later hover cannot start the clock again.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { createCycle, cycleEnabled, isRunning, reduceCycle, remainingMs, type CycleEvent, type CycleState } from './cycle';

/** The scene counts as on screen while this share of it shows (of the screen, for a scene taller than it). */
const SHOWN_SHARE = 0.35;
/** The observer reports at these shares, so both sides of SHOWN_SHARE are seen. */
const STEPS = [0, 0.15, 0.25, 0.35, 0.5, 0.75, 1];
const MARKS = ['data-player', 'data-live', 'data-step', 'data-hold', 'data-stopped'] as const;

export interface CycleOptions {
    readonly count: number;
    readonly stepMs: number;
    /** Called with each new step, to mark the step's own controls (aria-current, aria-pressed). */
    readonly onStep?: (step: number) => void;
    /**
     * The area whose pointer and focus hold the clock, when it is narrower than the scene (the part that plays,
     * without the Pause key). The scene's element by default.
     */
    readonly watch?: RefObject<HTMLElement | null>;
}

export interface CycleControls {
    /** False until script has checked that the scene may play. */
    readonly enabled: boolean;
    /** The visitor's pause is on. */
    readonly paused: boolean;
    readonly toggle: () => void;
    readonly jump: (step: number) => void;
}

/** How much of the scene shows, as a share of it or of the screen, whichever is smaller. */
function shareShown(entry: IntersectionObserverEntry): number {
    return entry.intersectionRect.height / Math.max(1, Math.min(entry.boundingClientRect.height, window.innerHeight));
}

/** Adds the listeners and returns what takes them all away again. */
function listen(target: EventTarget, handlers: Record<string, EventListener>): () => void {
    for (const [type, handler] of Object.entries(handlers)) target.addEventListener(type, handler);
    return () => {
        for (const [type, handler] of Object.entries(handlers)) target.removeEventListener(type, handler);
    };
}

export function useCycle(ref: RefObject<HTMLElement | null>, { count, stepMs, onStep, watch }: CycleOptions): CycleControls {
    const state = useRef<CycleState>(createCycle(count, stepMs));
    const timer = useRef(0);
    /** When the clock last started running, for the time it has run since. */
    const since = useRef(0);
    /** At rest for good: nothing it hears moves it again. */
    const stilled = useRef(false);
    const stepHook = useRef(onStep);
    const [enabled, setEnabled] = useState(false);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        stepHook.current = onStep;
    }, [onStep]);

    const send = useCallback(
        function send(event: CycleEvent): void {
            const element = ref.current;
            if (stilled.current) return;
            const previous = state.current;
            // The time run in the step so far counts before a hold or a jump changes it (never a whole step).
            const base =
                event.type !== 'tick' && isRunning(previous)
                    ? { ...previous, elapsed: Math.min(previous.stepMs - 1, previous.elapsed + performance.now() - since.current) }
                    : previous;
            const next = reduceCycle(base, event);
            state.current = next;
            if (!element) return;
            if (next.step !== previous.step || !element.hasAttribute('data-step')) {
                element.setAttribute('data-step', String(next.step));
                stepHook.current?.(next.step);
            }
            element.toggleAttribute('data-hold', !isRunning(next));
            element.toggleAttribute('data-stopped', next.holds.user);
            window.clearTimeout(timer.current);
            if (!isRunning(next)) return;
            since.current = performance.now();
            timer.current = window.setTimeout(() => send({ type: 'tick', dt: performance.now() - since.current }), remainingMs(next));
        },
        [ref],
    );

    useEffect(() => {
        const element = ref.current;
        const area = watch?.current ?? element;
        if (!element || !area) return;
        const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
        const canObserve = typeof IntersectionObserver !== 'undefined';
        if (!cycleEnabled({ reducedMotion: Boolean(motion?.matches), canObserve })) return;

        stilled.current = false;
        state.current = createCycle(count, stepMs);
        element.setAttribute('data-player', '');
        // Held off screen until the observer's first report, and held from the start in a tab opened in the background.
        send({ type: 'hold', hold: 'offscreen', on: true });
        send({ type: 'hold', hold: 'hidden', on: document.visibilityState === 'hidden' });
        const ready = window.setTimeout(() => setEnabled(true), 0);

        const seen = new IntersectionObserver(
            (entries) => {
                const entry = entries[entries.length - 1];
                const shown = entry.isIntersecting && shareShown(entry) >= SHOWN_SHARE;
                if (shown) element.setAttribute('data-live', '');
                send({ type: 'hold', hold: 'offscreen', on: !shown });
            },
            { threshold: STEPS },
        );
        seen.observe(element);

        const unwatch = listen(area, {
            pointerenter: (event) => {
                if ((event as PointerEvent).pointerType !== 'touch') send({ type: 'hold', hold: 'hover', on: true });
            },
            pointerleave: (event) => {
                if ((event as PointerEvent).pointerType !== 'touch') send({ type: 'hold', hold: 'hover', on: false });
            },
            focusin: () => send({ type: 'hold', hold: 'focus', on: true }),
            focusout: (event) => {
                const next = (event as FocusEvent).relatedTarget;
                if (!(next instanceof Node && area.contains(next))) send({ type: 'hold', hold: 'focus', on: false });
            },
        });
        const unwatchPage = listen(document, {
            visibilitychange: () => send({ type: 'hold', hold: 'hidden', on: document.visibilityState === 'hidden' }),
        });

        const rest = () => {
            stilled.current = true;
            window.clearTimeout(timer.current);
            seen.disconnect();
            unwatch();
            unwatchPage();
            for (const mark of MARKS) element.removeAttribute(mark);
        };
        const stillNow = () => {
            if (!motion?.matches) return;
            rest();
            setEnabled(false);
        };
        motion?.addEventListener?.('change', stillNow);
        window.addEventListener('beforeprint', rest);

        return () => {
            window.clearTimeout(ready);
            motion?.removeEventListener?.('change', stillNow);
            window.removeEventListener('beforeprint', rest);
            rest();
        };
    }, [ref, watch, count, stepMs, send]);

    const toggle = useCallback(() => {
        send({ type: 'toggle' });
        setPaused(state.current.holds.user);
    }, [send]);

    const jump = useCallback((step: number) => send({ type: 'jump', step }), [send]);

    return { enabled, paused, toggle, jump };
}
