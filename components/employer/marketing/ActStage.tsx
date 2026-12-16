'use client';

/**
 * The stage of "After you post" (./AfterYouPost.tsx): the three steps as coins on one path, and one scene window
 * where the step in front plays its act (./after-scenes.tsx, rendered on the server and handed in).
 *
 * The acts advance on their own, about four seconds each (./cycle.ts ACT_MS, run by ./useCycle.ts). The clock waits
 * while the stage is off screen, in a hidden tab, while a pointer is on the steps or the window and while focus is
 * inside them; the Pause key under the scene stops every motion in it, and it sits outside that watched part, so
 * pointing at it or pressing it never holds the clock. A press on a step plays that act from its start. The step in
 * front is marked aria-current and drawn larger, its coin ringed by a timer.
 *
 * Layout. Where script runs and motion is allowed, ./after-you-post.css lays the stage out to play from the first
 * paint (a media query, not a mark script sets), with the first act in front in the server's HTML, and the window is
 * as tall as its tallest scene by its own grid: nothing changes size when the page wakes up. Without script, under
 * reduced motion and in print there is no player: the steps are plain words and each act's scene stands beside its
 * step at rest, finished. The server's HTML holds every step's name and sentence either way.
 */
import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import type { AfterStep } from './copy';
import { ACT_MS } from './cycle';
import { useCycle } from './useCycle';

export interface ActStageProps {
    readonly steps: readonly AfterStep[];
    /** Each step's scene, in the steps' order. */
    readonly scenes: readonly ReactNode[];
}

export function ActStage({ steps, scenes }: ActStageProps) {
    const root = useRef<HTMLDivElement>(null);
    const acts = useRef<HTMLOListElement>(null);
    const [current, setCurrent] = useState(0);
    const onStep = useCallback((step: number) => setCurrent(step), []);
    const { enabled, paused, toggle, jump } = useCycle(root, { count: steps.length, stepMs: ACT_MS, onStep, watch: acts });

    return (
        <div ref={root} className="emk-stage" style={{ '--act-ms': `${ACT_MS}ms` } as CSSProperties}>
            <ol ref={acts} role="list" className="emk-acts">
                {steps.map((step, index) => {
                    // The first act is in front from the server's HTML on; the playing layout shows its scene.
                    const on = index === current;
                    return (
                        <li key={step.id} className="emk-act" data-act={step.id} data-on={on ? '' : undefined}>
                            <div className="emk-act-words">
                                <span className="emk-act-coin" aria-hidden="true">
                                    <svg className="emk-act-timer" viewBox="0 0 48 48" focusable="false">
                                        <circle cx="24" cy="24" r="22" pathLength={1} />
                                    </svg>
                                </span>
                                {enabled ? (
                                    <button type="button" className="emk-act-name emk-act-key" aria-current={on ? 'step' : undefined} onClick={() => jump(index)}>
                                        {step.lead}
                                    </button>
                                ) : (
                                    <span className="emk-act-name">{step.lead}</span>
                                )}
                                <p className="emk-act-text">{step.text}</p>
                                {index < steps.length - 1 ? (
                                    <svg className="emk-act-wire" viewBox="0 0 4 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                                        <path d="M2 0 V100" pathLength={1} />
                                    </svg>
                                ) : null}
                            </div>
                            <div className="emk-act-scene" data-scene={step.id} aria-hidden="true">
                                {scenes[index]}
                            </div>
                        </li>
                    );
                })}
            </ol>
            {/* The key needs script, so it arrives after the server's HTML. It stands over the window's corner, out of
                the flow, so it moves nothing when it comes; and outside the watched steps, so it never holds the clock. */}
            <div className="emk-stage-controls">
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
