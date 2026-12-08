'use client';

import type { ReactNode } from 'react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';

/* Entrances for /for-programs (Berry Editorial, 2026-12-08).

   One part of a band arrives as the band scrolls in, once:
     rise  words and cards come up a little while they fade in;
     fade  a part that holds a picture only fades (a transform on a
           picture's ancestor can leave Chrome holding a stale low
           resolution raster of it);
     pop   a round step mark springs from a little smaller, for the
           stones of the route, in step order ("steps-path-draw").
   A delay staggers the parts of one band. Under prefers-reduced-motion
   initial is false, so every part renders at rest and nothing moves.
   Printing shows every part at rest too (for-programs.css). */

const VARIANTS = {
    rise: {
        hidden: { opacity: 0, y: 18 },
        visible: { opacity: 1, y: 0 },
    },
    fade: {
        hidden: { opacity: 0 },
        visible: { opacity: 1 },
    },
    pop: {
        hidden: { opacity: 0, scale: 0.72 },
        visible: { opacity: 1, scale: 1 },
    },
} as const;

const DURATION = { rise: 0.45, fade: 0.55, pop: 0.6 } as const;
const POP_EASE = [0.2, 1.3, 0.4, 1] as const;

interface FpRevealProps {
    children: ReactNode;
    className?: string;
    kind?: keyof typeof VARIANTS;
    /** Seconds after the part comes into view. */
    delay?: number;
    /** Left out on a phone (app/globals.css, data-phone-hide). */
    phoneHide?: boolean;
}

export default function FpReveal({ children, className, kind = 'rise', delay = 0, phoneHide = false }: FpRevealProps) {
    const reduceMotion = useReducedMotion();
    return (
        <LazyMotion features={domAnimation}>
            <m.div
                className={className ? `fp-reveal ${className}` : 'fp-reveal'}
                data-phone-hide={phoneHide ? '' : undefined}
                variants={VARIANTS[kind]}
                initial={reduceMotion ? false : 'hidden'}
                whileInView="visible"
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                    duration: DURATION[kind],
                    delay,
                    ease: kind === 'pop' ? [...POP_EASE] : 'easeOut',
                }}
            >
                {children}
            </m.div>
        </LazyMotion>
    );
}
