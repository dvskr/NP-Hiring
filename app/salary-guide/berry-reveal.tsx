'use client';

/* In-view entrances for the salary guide, its specialty guides and the data
   reports (Berry Editorial, 2026-12-08). The pages are server components;
   these wrappers are the one client part of a band.

   A group brings its parts in one after another as it scrolls into view
   (Motion Library page-stagger): words rise a few pixels, a frame that holds
   a picture fades with opacity only (a transform on a picture's ancestor
   blurs the picture), and a chart bar grows from its start (cards-bars).
   Nothing cycles. Under prefers-reduced-motion everything is served at rest:
   `initial={false}` renders the resting state, so the in-view trigger has
   nothing to do. Every part carries data-reveal, so print shows it at rest
   whether or not it ever reached the screen (salary-berry.css). */
import type { CSSProperties, ReactNode } from 'react';
import { LazyMotion, domAnimation, m, useReducedMotion, type Variants } from 'framer-motion';

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const GROUP: Variants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.08, delayChildren: 0.04 } },
};
const RISE: Variants = {
    hidden: { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
};
const FADE: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.7, ease: 'easeOut' } },
};
const GROW: Variants = {
    hidden: { scaleX: 0 },
    visible: { scaleX: 1, transition: { duration: 0.8, ease: EASE_OUT } },
};

const GROUP_TAGS = { div: m.div, ul: m.ul, ol: m.ol } as const;
const ITEM_TAGS = { div: m.div, li: m.li, p: m.p } as const;

interface GroupProps {
    readonly as?: keyof typeof GROUP_TAGS;
    readonly className?: string;
    readonly id?: string;
    /** The share of the group that must be on screen before it plays. */
    readonly amount?: number;
    readonly children: ReactNode;
}

/** A band part whose children arrive in turn when it scrolls into view. */
export function RevealGroup({ as = 'div', className, id, amount = 0.12, children }: GroupProps) {
    const reduceMotion = useReducedMotion();
    const Tag = GROUP_TAGS[as] as typeof m.div;
    return (
        <LazyMotion features={domAnimation}>
            <Tag
                id={id}
                className={className}
                initial={reduceMotion ? false : 'hidden'}
                whileInView="visible"
                viewport={{ once: true, amount }}
                variants={GROUP}
            >
                {children}
            </Tag>
        </LazyMotion>
    );
}

interface ItemProps {
    readonly as?: keyof typeof ITEM_TAGS;
    readonly className?: string;
    readonly id?: string;
    readonly children: ReactNode;
}

/** Words that rise into place (inside a RevealGroup). */
export function Rise({ as = 'div', className, id, children }: ItemProps) {
    const Tag = ITEM_TAGS[as] as typeof m.div;
    return (
        <Tag id={id} className={className} variants={RISE} data-reveal="">
            {children}
        </Tag>
    );
}

/** A frame holding a picture: it fades in, and never moves (inside a RevealGroup). */
export function Fade({ as = 'div', className, id, children }: ItemProps) {
    const Tag = ITEM_TAGS[as] as typeof m.div;
    return (
        <Tag id={id} className={className} variants={FADE} data-reveal="">
            {children}
        </Tag>
    );
}

/** A chart bar that grows from its start to its length (inside a RevealGroup). */
export function GrowBar({ className, style }: { readonly className?: string; readonly style?: CSSProperties }) {
    return <m.span aria-hidden="true" className={className} style={style} variants={GROW} data-reveal="" />;
}
