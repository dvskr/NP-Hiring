'use client';

/**
 * Tells CSS when a part of Review has scrolled into view, so its entrance
 * plays once, on its own clock (the tokens dropping into the package tray, the
 * facts of the set-up sheet rising, the price ticket settling), instead of
 * being scrubbed by the scroll bar. The house pattern of Board Prep's InView
 * (components/board-prep/landing/sections/InView.tsx), on the device's own
 * reduced motion setting.
 *
 * Two marks on the element, written straight to the DOM so nothing re-renders:
 * - data-armed: script is running, motion is allowed and the part started
 *   below the screen, so there is something to play. CSS hides what will
 *   animate in only under this mark (components/post-job/post-job-review-objects.css).
 * - data-live: the part has come into view. CSS plays the entrance.
 *
 * Without script, under reduced motion, or when the part is already on screen
 * at load, neither mark is set and the server's HTML simply shows at rest.
 * Nothing is ever hidden in the server render. A page about to print takes
 * both marks off, so a part never scrolled to prints as it rests.
 */
import { useEffect, useRef, type HTMLAttributes, type ReactNode, type RefObject } from 'react';

/** The part counts as in view once this share of it shows. */
export const IN_VIEW_SHARE = 0.25;
/** A part whose top is above this share of the screen at load is already being read. */
export const ALREADY_SEEN_SHARE = 0.92;
/** For a part taller than the screen: this much of a screen of it counts as in view. */
export const TALL_PART_SCREEN_SHARE = 0.55;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Whether a part should wait for its entrance, and the share of it that must
 * show to play it. Null leaves the part at rest: its top is already on screen.
 */
export function armingFor(top: number, height: number, screenHeight: number, share: number = IN_VIEW_SHARE): number | null {
    if (top < screenHeight * ALREADY_SEEN_SHARE) return null;
    // A part taller than the screen can never show its full share: ask for no more than most of a screen of it.
    const reachable = (screenHeight * TALL_PART_SCREEN_SHARE) / Math.max(1, height);
    return Math.max(0.01, Math.min(share, reachable));
}

/** True when the device asks for no motion, or cannot be asked. */
function motionIsUnwelcome(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** Marks `ref`'s element data-armed, then data-live the first time it comes into view. */
export function useInViewOnce(ref: RefObject<HTMLElement | null>, share: number = IN_VIEW_SHARE): void {
    useEffect(() => {
        const element = ref.current;
        if (!element || typeof IntersectionObserver === 'undefined' || motionIsUnwelcome()) return;
        const box = element.getBoundingClientRect();
        const threshold = armingFor(box.top, box.height, window.innerHeight, share);
        if (threshold === null) return;
        element.setAttribute('data-armed', '');
        const watcher = new IntersectionObserver(
            (entries) => {
                if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= threshold)) return;
                element.setAttribute('data-live', '');
                watcher.disconnect();
            },
            { threshold },
        );
        watcher.observe(element);
        const rest = () => {
            watcher.disconnect();
            element.removeAttribute('data-armed');
            element.removeAttribute('data-live');
        };
        window.addEventListener('beforeprint', rest);
        return () => {
            window.removeEventListener('beforeprint', rest);
            rest();
        };
    }, [ref, share]);
}

export type InViewOnceProps = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
    readonly as?: 'div' | 'section';
    readonly children: ReactNode;
};

/** A wrapper that carries the two marks around its children. */
export function InViewOnce({ as = 'div', children, ...rest }: InViewOnceProps) {
    const ref = useRef<HTMLDivElement | null>(null);
    useInViewOnce(ref);
    // Both tags take the same props and a ref to their element; one spelling keeps the types simple.
    const Tag = as as 'div';
    return (
        <Tag ref={ref} {...rest}>
            {children}
        </Tag>
    );
}

export default InViewOnce;
