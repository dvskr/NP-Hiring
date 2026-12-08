'use client';

import { useEffect, useRef, useState, type ElementType, type HTMLAttributes, type ReactNode } from 'react';

type InViewTag = 'div' | 'section' | 'ol' | 'ul';

interface InViewClassProps extends HTMLAttributes<HTMLElement> {
    /** The element to render. */
    as?: InViewTag;
    children: ReactNode;
}

/**
 * Adds the class "is-in" to its element the first time the element's top
 * comes a little way into the window, so the section's own static CSS can
 * run a one-time entrance (the Motion Library's `.is-in` effects).
 *
 * The waiting state belongs in the section's CSS inside
 * `@media screen and (scripting: enabled) and (prefers-reduced-motion: no-preference)`,
 * so a page without script, a reader who asks for less motion and a
 * printout all see every part at rest. The trigger is the element's top
 * edge rather than a share of its area, so a band taller than the window
 * still arrives.
 */
export default function InViewClass({ as = 'div', className, children, ...rest }: InViewClassProps) {
    const ref = useRef<HTMLElement | null>(null);
    const [isIn, setIsIn] = useState(false);

    useEffect(() => {
        const node = ref.current;
        if (!node || isIn) return undefined;
        if (typeof IntersectionObserver === 'undefined') {
            // No observer to ask: show the part at once, on the next frame.
            const frame = window.requestAnimationFrame(() => setIsIn(true));
            return () => window.cancelAnimationFrame(frame);
        }
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setIsIn(true);
                    observer.disconnect();
                }
            },
            { threshold: 0, rootMargin: '0px 0px -12% 0px' },
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, [isIn]);

    const Tag = as as ElementType;
    const classes = [className, isIn ? 'is-in' : null].filter(Boolean).join(' ');
    return (
        <Tag ref={ref} data-inview="" className={classes || undefined} {...rest}>
            {children}
        </Tag>
    );
}
