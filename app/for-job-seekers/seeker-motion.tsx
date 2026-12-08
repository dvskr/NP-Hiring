'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';

/* The entrances on /for-job-seekers (Berry Editorial, 2026-12-08). Each plays
   once, when its block comes into view, and not at all for a reader who
   prefers reduced motion. Words rise; a picture's frame only fades, because
   a transform on a picture's ancestor can leave Chrome holding a blurred
   copy of it. Every wrapper carries the sk-in class.

   Reduced motion: the server cannot know the preference, so it draws every
   part at the start of its entrance (initial "hidden"), and the browser's
   first render must draw the same, or React reports a hydration mismatch on
   the style attribute (initial false drew the part at rest where the server
   drew opacity 0). So `initial` never depends on the preference. Instead
   for-job-seekers.css holds every sk-in part at rest under the preference
   and in print, with !important (the one thing that outranks the inline
   style), from the first paint; and once the preference is known, `animate`
   settles the parts at once instead of waiting for a scroll. */

const rise = {
    hidden: { opacity: 0, y: 18 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.45 } },
};
const fade = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.55 } },
};
const stagger = {
    visible: { transition: { staggerChildren: 0.09 } },
};
/* Motion Library tiles-diagonal-wave: a tile's delay is its column plus its
   row, so the tiles on one diagonal arrive together. */
const wave = {
    hidden: { opacity: 0, y: 26, scale: 0.97 },
    visible: (step: number) => ({
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.5, delay: step * 0.11 },
    }),
};
/* Motion Library steps-stones-pop: a numbered stone springs into place. */
const pop = {
    hidden: { opacity: 0, scale: 0.4 },
    visible: { opacity: 1, scale: 1, transition: { type: 'spring' as const, stiffness: 420, damping: 17 } },
};

const inViewOnce = { once: true, margin: '-60px' } as const;

interface WrapProps {
    children: ReactNode;
    className?: string;
}

const withIn = (className?: string): string => (className ? `sk-in ${className}` : 'sk-in');

/** Under reduced motion, the entrance's end state as soon as the preference is known. */
const settleAt = (reduceMotion: boolean | null): 'visible' | undefined => (reduceMotion ? 'visible' : undefined);

/** The page's one LazyMotion root: every m.* below it loads the same small feature set. */
export function MotionRoot({ children }: { children: ReactNode }) {
    return <LazyMotion features={domAnimation}>{children}</LazyMotion>;
}

/** A block of words that rises into place. */
export function Rise({ children, className }: WrapProps) {
    const reduceMotion = useReducedMotion();
    return (
        <m.div className={withIn(className)} initial="hidden" animate={settleAt(reduceMotion)} whileInView="visible" viewport={inViewOnce} variants={rise}>
            {children}
        </m.div>
    );
}

/** A picture's frame: it fades in, with no transform. */
export function Fade({ children, className }: WrapProps) {
    const reduceMotion = useReducedMotion();
    return (
        <m.div className={withIn(className)} initial="hidden" animate={settleAt(reduceMotion)} whileInView="visible" viewport={inViewOnce} variants={fade}>
            {children}
        </m.div>
    );
}

/** The bento: its tiles arrive as a diagonal wave. */
export function WaveGrid({ children, className }: WrapProps) {
    const reduceMotion = useReducedMotion();
    return (
        <m.div className={withIn(className)} initial="hidden" animate={settleAt(reduceMotion)} whileInView="visible" viewport={{ once: true, amount: 0.15 }}>
            {children}
        </m.div>
    );
}

/** One bento cell; `step` is its column plus its row, counted from 0. */
export function WaveCell({ children, className, step }: WrapProps & { step: number }) {
    return (
        <m.div className={withIn(className)} custom={step} variants={wave}>
            {children}
        </m.div>
    );
}

/** A list whose rows rise into place one after another. */
export function RevealList({ children, className, ordered = false }: WrapProps & { ordered?: boolean }) {
    const reduceMotion = useReducedMotion();
    const animate = settleAt(reduceMotion);
    if (ordered) {
        return (
            <m.ol className={withIn(className)} initial="hidden" animate={animate} whileInView="visible" viewport={{ once: true, amount: 0.15 }} variants={stagger}>
                {children}
            </m.ol>
        );
    }
    return (
        <m.ul className={withIn(className)} initial="hidden" animate={animate} whileInView="visible" viewport={{ once: true, amount: 0.15 }} variants={stagger}>
            {children}
        </m.ul>
    );
}

/** One row of a RevealList: its words rise. */
export function RevealItem({ children, className }: WrapProps) {
    return (
        <m.li className={withIn(className)} variants={rise}>
            {children}
        </m.li>
    );
}

/** A numbered stone that pops into place with its row. Decoration: the list's order says the same. */
export function Stone({ children, className }: WrapProps) {
    return (
        <m.span className={withIn(className)} variants={pop} aria-hidden="true">
            {children}
        </m.span>
    );
}

/**
 * The comparison table's card. Motion Library band-checklist: our ticks
 * draw themselves one row after another, once, when the table comes into
 * view (the strokes live in seeker-sections.css). The server's HTML shows
 * every tick drawn, and so does the page for a reader who prefers reduced
 * motion: the card is only armed (data-ticks="wait") after hydration, when
 * motion is allowed and the observer's first report finds the table not yet
 * in view. A table already on screen keeps its ticks drawn.
 */
const TICKS_SEEN_SHARE = 0.3;

export function TickDraw({ children, className }: WrapProps) {
    const reduceMotion = useReducedMotion();
    const cardRef = useRef<HTMLDivElement>(null);
    const [ticks, setTicks] = useState<'wait' | 'in' | undefined>(undefined);

    useEffect(() => {
        const card = cardRef.current;
        if (!card || reduceMotion !== false || typeof IntersectionObserver === 'undefined') return undefined;
        let isFirstReport = true;
        const observer = new IntersectionObserver(([entry]) => {
            const isSeen = entry.isIntersecting && entry.intersectionRatio >= TICKS_SEEN_SHARE;
            if (isFirstReport) {
                isFirstReport = false;
                if (isSeen) observer.disconnect();
                else setTicks('wait');
                return;
            }
            if (!isSeen) return;
            setTicks('in');
            observer.disconnect();
        }, { threshold: [0, TICKS_SEEN_SHARE] });
        observer.observe(card);
        return () => observer.disconnect();
    }, [reduceMotion]);

    return (
        <div ref={cardRef} className={className} data-ticks={ticks}>
            {children}
        </div>
    );
}
