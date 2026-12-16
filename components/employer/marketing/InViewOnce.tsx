'use client';

/**
 * Tells CSS when a part of the employer's entry pages has scrolled into view, so its entrance plays once, on its own
 * clock, instead of being scrubbed by the scroll bar. A copy of Board Prep's InView
 * (components/board-prep/landing/sections/InView.tsx) on the device's own reduced motion setting, the only one
 * these pages have.
 *
 * Two marks on the element, written straight to the DOM so nothing re-renders:
 * - data-armed: script runs, motion is allowed and the part started below the screen, so there is something to
 *   play. CSS hides what will enter only under this mark.
 * - data-live: the part has come into view. CSS plays the entrance, and the watcher stops.
 *
 * Without script, under reduced motion, or when the part is already on screen at load, neither mark is set and the
 * server's HTML shows at rest. Nothing is hidden in the server render. A page about to print takes both marks off.
 */
import { useEffect, useRef, type ReactNode } from 'react';

/** The part counts as in view once this share of it shows. */
const SHARE = 0.3;
/** A part whose top is above this share of the screen at load is already being read. */
const ALREADY_SEEN_SHARE = 0.92;
/** For a part taller than the screen: this much of a screen of it counts as in view. */
const TALL_PART_SCREEN_SHARE = 0.55;

export interface InViewOnceProps {
    readonly children: ReactNode;
    readonly className?: string;
}

export function InViewOnce({ children, className }: InViewOnceProps) {
    const ref = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
        const element = ref.current;
        if (!element || typeof IntersectionObserver === 'undefined') return;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        const box = element.getBoundingClientRect();
        if (box.top < window.innerHeight * ALREADY_SEEN_SHARE) return;
        element.setAttribute('data-armed', '');
        // A part taller than the screen can never show its full share: ask for no more than most of a screen of it.
        const reachable = (window.innerHeight * TALL_PART_SCREEN_SHARE) / Math.max(1, box.height);
        const threshold = Math.max(0.01, Math.min(SHARE, reachable));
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
    }, []);
    return (
        <div ref={ref} className={className}>
            {children}
        </div>
    );
}
