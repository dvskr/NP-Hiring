'use client';

/**
 * The scene of "Where your post appears" (./WhereYourPostAppears.tsx): one post, five places. The employer's post
 * stands as its job card, and the five places it appears in stand round it (from 1100px) or as stops on a route down
 * from it (under 1100px), each a small screen with its clay icon and its sentence. A line joins the post to every
 * place (./useRouteLines.ts).
 *
 * The places come forward in turn (./cycle.ts PLACE_MS, run by ./useCycle.ts): a pulse travels the line to the place,
 * which lights up while its sentence shows in full ink. The clock waits off screen, under a pointer and while focus
 * is inside; the Pause key under the scene stops it. Pointing at a place, focusing its sentence or pressing it brings
 * that place forward.
 *
 * Without script, and under reduced motion, nothing plays: every place shows in full, and the five sentences are in
 * the server's HTML either way, word for word.
 */
import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { PLACE_MS, activeOf } from './cycle';
import { useCycle } from './useCycle';
import { useRouteLines } from './useRouteLines';

export interface ScenePlace {
    readonly id: string;
    /** The sentence's opening words, set in bold. */
    readonly lead: string;
    /** The rest of the sentence, as written after the opening words. */
    readonly rest: string;
}

export interface PlaceSceneProps {
    readonly places: readonly ScenePlace[];
    /** Each place's screen and clay icon, in the places' order. */
    readonly screens: readonly ReactNode[];
    readonly post: ReactNode;
}

export function PlaceScene({ places, screens, post }: PlaceSceneProps) {
    const root = useRef<HTMLDivElement>(null);
    const [step, setStep] = useState(0);
    const [hovered, setHovered] = useState<number | null>(null);
    const [focused, setFocused] = useState<number | null>(null);
    const onStep = useCallback((next: number) => setStep(next), []);
    const { enabled, paused, toggle, jump } = useCycle(root, { count: places.length, stepMs: PLACE_MS, onStep });
    useRouteLines(root);
    const active = enabled ? activeOf({ hovered, focused, pinned: null, step }) : null;

    return (
        <div className="emk-where-wrap">
            <div ref={root} className="emk-where" data-active={active ?? undefined}>
                <div className="emk-where-post" data-post-card="" aria-hidden="true">
                    {post}
                </div>
                <ul role="list" className="emk-places" data-places="">
                    {places.map((place, index) => {
                        const on = active === index;
                        const sentence = (
                            <>
                                <strong>{place.lead}</strong>
                                {place.rest}
                            </>
                        );
                        return (
                            <li
                                key={place.id}
                                className="emk-place"
                                data-place={place.id}
                                data-on={on ? '' : undefined}
                                style={{ '--i': index } as CSSProperties}
                                onPointerEnter={(event) => {
                                    if (enabled && event.pointerType !== 'touch') setHovered(index);
                                }}
                                onPointerLeave={(event) => {
                                    if (event.pointerType !== 'touch') setHovered((current) => (current === index ? null : current));
                                }}
                            >
                                <div className="emk-place-screen" data-pin={index} aria-hidden="true">
                                    {screens[index]}
                                </div>
                                {enabled ? (
                                    <button
                                        type="button"
                                        className="emk-place-text emk-place-key"
                                        aria-current={on ? 'true' : undefined}
                                        onClick={() => jump(index)}
                                        onFocus={(event) => {
                                            if (event.currentTarget.matches(':focus-visible')) setFocused(index);
                                        }}
                                        onBlur={() => setFocused((current) => (current === index ? null : current))}
                                    >
                                        {sentence}
                                    </button>
                                ) : (
                                    <p className="emk-place-text">{sentence}</p>
                                )}
                            </li>
                        );
                    })}
                </ul>
                <svg className="emk-where-lines" data-lines="" aria-hidden="true" focusable="false">
                    {places.map((place, index) => (
                        <g key={place.id} data-line={index} data-on={active === index ? '' : undefined} style={{ '--i': index } as CSSProperties}>
                            <path className="emk-where-line" pathLength={1} />
                            <path className="emk-where-lit" pathLength={1} />
                            <path className="emk-where-pulse" pathLength={1} />
                            <circle className="emk-where-end" r={5} />
                        </g>
                    ))}
                </svg>
            </div>
            <div className="emk-where-controls">
                {enabled ? (
                    <button type="button" className="emk-pause" onClick={toggle}>
                        {paused ? <Play size={16} strokeWidth={2.6} aria-hidden="true" /> : <Pause size={16} strokeWidth={2.6} aria-hidden="true" />}
                        {paused ? 'Play' : 'Pause'}
                    </button>
                ) : null}
            </div>
        </div>
    );
}
