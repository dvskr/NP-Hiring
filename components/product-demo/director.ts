'use client';

/**
 * Plays one chapter of a demo's tour (tour.ts) inside the demo window: a
 * drawn cursor glides to each control and presses it. The press is a real
 * click on the real control, so the window reacts exactly as it does for a
 * visitor; a choose step sets a dropdown the way a visitor's choice reaches
 * React (its value, then a bubbling change event). When a control is outside
 * the screen the press still happens (the demo keeps playing, like a video
 * scrolled half out of view) but the cursor stays hidden, and the page is
 * never scrolled. The cursor moves through its element's style, so playing
 * does not re-render the demo.
 *
 * playChapter is the step runner on its own, on stand-in shapes for the
 * window, its controls and the cursor, so it can be tested without a DOM;
 * useDirector runs it in the browser. Shared by Board Prep's landing demo and
 * the job board's demos.
 */
import { useEffect, useRef, type RefObject } from 'react';
import type { TourStep } from '@/components/product-demo/tour';

/** How long the cursor takes to reach a control (matches the CSS transition), and how long a press shows. */
const MOVE_MS = 640;
const PRESS_MS = 160;
const DEFAULT_BEFORE_MS = 500;
/** A missing control is passed over quickly. */
const SKIP_MS = 450;
/** On a wide control the cursor lands this far in from its left edge, not in the far middle. */
const MAX_INSET_PX = 132;
/** A control this close to the screen's edge counts as off screen. */
const EDGE_PX = 8;

export interface BoxLike {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
    readonly bottom: number;
}

/** What the director needs of a control: its tag, whether it is switched off, its box and a press. */
export interface TargetLike {
    readonly tagName: string;
    readonly disabled?: boolean;
    getBoundingClientRect(): BoxLike;
    click(): void;
}

/** A dropdown, as choose needs it. */
interface ChoiceLike extends TargetLike {
    value: string;
    readonly options: ArrayLike<{ readonly value: string }>;
    dispatchEvent(event: Event): boolean;
}

/** The demo window: lookups inside it, and its box for placing the cursor. */
export interface RootLike {
    querySelector(selector: string): TargetLike | null;
    querySelectorAll(selector: string): ArrayLike<TargetLike>;
    getBoundingClientRect(): BoxLike;
}

export interface CursorLike {
    readonly style: { transform: string };
    setAttribute(name: string, value: string): void;
    removeAttribute(name: string): void;
}

/** A button or dropdown that is switched off cannot be pressed by a visitor, so the tour passes it over. */
function isSwitchedOff(target: TargetLike): boolean {
    return (target.tagName === 'BUTTON' || target.tagName === 'SELECT') && target.disabled === true;
}

/** The control a step names: a place's tab through the demo's tab selector, or the nth match of its selector. */
export function findTarget(root: RootLike, step: TourStep, tabSelector: (id: string) => string): TargetLike | null {
    if (step.tab) return root.querySelector(tabSelector(step.tab));
    if (!step.target) return null;
    const found = root.querySelectorAll(step.target)[step.nth ?? 0] ?? null;
    if (found && isSwitchedOff(found)) return null;
    return found;
}

function isChoice(target: TargetLike): target is ChoiceLike {
    return target.tagName === 'SELECT' && 'options' in target && 'dispatchEvent' in target;
}

/**
 * Sets a dropdown to one of its options and tells React, as a visitor's
 * choice does. Nothing happens for a value the dropdown does not offer, the
 * value already chosen, or a control that is not a dropdown.
 */
export function chooseValue(target: TargetLike, value: string | undefined): boolean {
    if (value === undefined || !isChoice(target)) return false;
    if (target.value === value || !Array.from(target.options).some((option) => option.value === value)) return false;
    target.value = value;
    target.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
}

function isOnScreen(box: BoxLike, viewportHeight: number): boolean {
    return box.width > 0 && box.top >= EDGE_PX && box.bottom <= viewportHeight - EDGE_PX;
}

/** Where on the control the cursor's tip lands, in the window's own coordinates. */
function landingPoint(box: BoxLike, frame: BoxLike): { x: number; y: number } {
    return { x: box.left - frame.left + Math.min(box.width / 2, MAX_INSET_PX), y: box.top - frame.top + box.height / 2 };
}

export interface PlayPorts {
    readonly root: RootLike;
    readonly cursor: CursorLike;
    readonly sleep: (ms: number) => Promise<void>;
    /** True once the chapter should stop (the place changed, the tour paused, the page left). */
    readonly cancelled: () => boolean;
    readonly viewportHeight: () => number;
    readonly tabSelector: (id: string) => string;
}

/** Plays a chapter's steps in order. True when every step ran; false when it was cancelled on the way. */
export async function playChapter(steps: readonly TourStep[], ports: PlayPorts): Promise<boolean> {
    const { root, cursor, sleep, cancelled } = ports;
    for (const step of steps) {
        await sleep(step.before ?? DEFAULT_BEFORE_MS);
        if (cancelled()) return false;
        cursor.removeAttribute('data-ping');
        const target = findTarget(root, step, ports.tabSelector);
        if (!target) {
            await sleep(SKIP_MS);
            if (cancelled()) return false;
            continue;
        }
        const seen = isOnScreen(target.getBoundingClientRect(), ports.viewportHeight());
        if (seen) {
            const { x, y } = landingPoint(target.getBoundingClientRect(), root.getBoundingClientRect());
            cursor.style.transform = `translate(${x}px, ${y}px)`;
            cursor.setAttribute('data-on', '');
            await sleep(MOVE_MS + 90);
            if (cancelled()) return false;
        } else {
            cursor.removeAttribute('data-on');
        }
        if (step.action !== 'look') {
            if (seen) {
                cursor.setAttribute('data-press', '');
                cursor.setAttribute('data-ping', '');
                await sleep(PRESS_MS);
                if (cancelled()) return false;
                cursor.removeAttribute('data-press');
            }
            if (step.action === 'choose') chooseValue(target, step.value);
            else target.click();
        }
        await sleep(step.after);
        if (cancelled()) return false;
    }
    return true;
}

export interface DirectorOptions {
    /** The demo window: targets are looked up inside it and the cursor is placed in its coordinates. */
    readonly rootRef: RefObject<HTMLElement | null>;
    readonly cursorRef: RefObject<HTMLElement | null>;
    /** Play, or stand still with the cursor hidden. */
    readonly enabled: boolean;
    /** The open place; a new place plays its own steps from the start. */
    readonly chapter: string;
    /** The open place's steps. Read when the chapter starts, so a new array each render restarts nothing. */
    readonly steps: readonly TourStep[];
    /** The selector of a place's tab in this demo's rail, e.g. id => `#bpd-tab-${id}`. */
    readonly tabSelector: (id: string) => string;
    /** Changes when the same chapter should play again from its start. */
    readonly restartKey: number;
    /** Called when a chapter's steps ran out without opening the next place. */
    readonly onFinish: () => void;
}

export function useDirector({ rootRef, cursorRef, enabled, chapter, steps, tabSelector, restartKey, onFinish }: DirectorOptions): void {
    const finish = useRef(onFinish);
    const script = useRef({ steps, tabSelector });
    // Declared before the player below, so a chapter that starts in this commit reads this render's script.
    useEffect(() => {
        finish.current = onFinish;
        script.current = { steps, tabSelector };
    });

    useEffect(() => {
        const root = rootRef.current;
        const cursor = cursorRef.current;
        if (!root || !cursor) return;
        if (!enabled) {
            cursor.removeAttribute('data-on');
            return;
        }

        let cancelled = false;
        const timers: number[] = [];
        const sleep = (ms: number) =>
            new Promise<void>((resolve) => {
                timers.push(window.setTimeout(resolve, ms));
            });

        // An HTMLElement answers querySelector with Element; every target a script names is an HTMLElement.
        void playChapter(script.current.steps, {
            root: root as unknown as RootLike,
            cursor,
            sleep,
            cancelled: () => cancelled,
            viewportHeight: () => window.innerHeight,
            tabSelector: script.current.tabSelector,
        }).then((done) => {
            if (done && !cancelled) finish.current();
        });

        return () => {
            cancelled = true;
            for (const timer of timers) window.clearTimeout(timer);
            cursor.removeAttribute('data-press');
        };
    }, [rootRef, cursorRef, enabled, chapter, restartKey]);
}
