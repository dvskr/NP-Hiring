'use client';

/*
 * The full package's tiles on /for-employers land as a wave, from the top
 * left tile to the bottom right one (tiles-diagonal-wave, Motion Library).
 * The server page draws every tile's words and drawing and passes them in;
 * this file adds only the entrance, so it carries no drawing of its own.
 *
 * Reduced motion: the tiles render at rest and never move (initial false),
 * and for-employers.css holds them at rest before this script has loaded
 * and in print. The tiles hold no picture, so they may move as well as fade.
 */
import type { ReactNode } from 'react';
import { LazyMotion, domAnimation, m, useReducedMotion, type Variants } from 'framer-motion';

/** How long after the step before it each step of the wave lands, in seconds. */
const WAVE_STEP_S = 0.09;

const tileIn: Variants = {
    hidden: { opacity: 0, y: 24, scale: 0.97 },
    visible: (wave: number) => ({
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { delay: wave * WAVE_STEP_S, duration: 0.55, ease: [0.2, 0.8, 0.2, 1] },
    }),
};

export interface WaveTile {
    /** Unique in the grid. */
    readonly id: string;
    readonly className: string;
    /** The tile's place in the wave: 0 lands first. */
    readonly wave: number;
    readonly content: ReactNode;
}

interface WaveGridProps {
    readonly className: string;
    readonly tiles: readonly WaveTile[];
}

export default function WaveGrid({ className, tiles }: WaveGridProps) {
    const reduceMotion = useReducedMotion();
    return (
        <LazyMotion features={domAnimation}>
            <m.ul
                className={className}
                initial={reduceMotion ? false : 'hidden'}
                whileInView="visible"
                viewport={{ once: true, margin: '-80px' }}
            >
                {tiles.map((tile) => (
                    <m.li key={tile.id} className={tile.className} variants={tileIn} custom={tile.wave}>
                        {tile.content}
                    </m.li>
                ))}
            </m.ul>
        </LazyMotion>
    );
}
