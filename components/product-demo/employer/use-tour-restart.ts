'use client';

/**
 * A screen goes back to its start each time the tour starts playing it
 * again. The director plays a place from its first step whenever the tour
 * starts (Play after a pause or after the visitor took over, or the stage
 * coming back into view), and those steps expect the screen as it opened: a
 * toggle pressed twice would close what the tour means to open. The tour
 * plays exactly while `autoplay` is true, so the screen restarts when it
 * turns true. On a screen still at its start, setting the same values again
 * changes nothing.
 */
import { useEffect, useRef } from 'react';

export function useTourRestart(autoplay: boolean, restart: () => void): void {
    const previous = useRef(autoplay);
    const latest = useRef(restart);

    useEffect(() => {
        latest.current = restart;
    });

    useEffect(() => {
        const started = autoplay && !previous.current;
        previous.current = autoplay;
        if (started) latest.current();
    }, [autoplay]);
}
