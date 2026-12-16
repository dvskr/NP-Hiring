'use client';

/**
 * Being on screen, the one way every employer screen asks it (the house pattern of
 * components/board-prep/landing/sections/InView.tsx).
 *
 *   useInView  whether an element is on screen, for a scene whose loop must pause off screen (the dashboard's launch
 *              route reads it as data-live). False on the server and in the first paint, so the server's markup and
 *              the first client render agree; the observer then says so once it has looked. Without
 *              IntersectionObserver the element counts as on screen.
 *   InView     an element that tells CSS once when it comes into view, so its marks (the analytics bars, rate dots)
 *              grow once on their own clock while words and figures show at once. Two marks, written straight to
 *              the DOM so nothing re-renders: data-armed (script runs and motion is allowed: CSS holds the marks at
 *              their start) and data-live (in view: CSS plays them). Without script, under reduced motion, or about
 *              to print, neither mark is set and the server's drawing shows at rest; nothing is ever hidden in it.
 */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin: string = '0px'): boolean {
    const [inView, setInView] = useState(false);
    useEffect(() => {
        const node = ref.current;
        if (!node) return;
        if (typeof IntersectionObserver === 'undefined') {
            // Said on the next frame, as an observer would say it, never during the effect itself.
            const frame = requestAnimationFrame(() => setInView(true));
            return () => cancelAnimationFrame(frame);
        }
        const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin, threshold: 0.2 });
        observer.observe(node);
        return () => observer.disconnect();
    }, [ref, rootMargin]);
    return inView;
}

/** The element counts as in view once this share of it shows (or this share of a screen, for a tall one). */
const SHARE = 0.12;

export function InView({ className, children }: { className: string; children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const element = ref.current;
        if (!element || typeof IntersectionObserver === 'undefined') return;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        element.setAttribute('data-armed', '');
        const box = element.getBoundingClientRect();
        const threshold = Math.max(0.01, Math.min(SHARE, (window.innerHeight * SHARE) / Math.max(1, box.height)));
        const watcher = new IntersectionObserver(
            (entries) => {
                if (!entries.some((entry) => entry.isIntersecting)) return;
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
