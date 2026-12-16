'use client';

/**
 * The site kit's one script (2026-12-14): entrances that play once as a part scrolls into view, on their own clock.
 * The lightest of the nine helpers that came before it (components/home/world/HomeInView.tsx, the employer pages'
 * InViewOnce and seven more): an empty marker placed last inside a room (Room does it for you with `play`), one
 * IntersectionObserver for every part of that room, no state and no re-render. It imports nothing but React.
 *
 * site-kit.css hides a part's .sk-in children from the first paint where script runs and motion is welcome, so
 * nothing jumps when the page wakes. Once awake this marks each part data-sk-armed (it is being watched) and, as the
 * part comes into view (its top past the lowest eighth of the screen), data-sk-live, and its entrance plays. A part
 * already on screen plays at once. Under reduced motion it does nothing: the CSS never hid anything there. Without
 * IntersectionObserver every part plays at once; printed, the sheet shows every part. tests/components/kit-play.test.ts
 * holds that every part a person or a renderer can see is shown.
 */
import { useEffect, useRef } from 'react';

/** The most the watcher's bottom margin takes off the screen: 12% of a screen 1,333px tall. */
export const KIT_PLAY_MARGIN_MAX_PX = 160;

/**
 * A part counts as in view once its top has passed the lowest eighth of the screen (12% of its height), never more
 * than 160px. Written in px from the screen's height when the room wakes: a percentage is of the screen's current
 * height, and a renderer that lays the page out on a screen as tall as the page (as a search engine's does) would
 * otherwise never report the parts in the page's last eighth, which would stay hidden.
 */
export function kitPlayRootMargin(screenHeight: number): string {
    const px = Math.round(Math.min(Math.max(screenHeight, 0) * 0.12, KIT_PLAY_MARGIN_MAX_PX));
    return `0px 0px -${px}px 0px`;
}

/** What the watcher reads from the window: a test passes its own. */
export interface KitPlayView {
    readonly matchMedia?: (query: string) => { readonly matches: boolean };
    readonly innerHeight: number;
    readonly IntersectionObserver?: typeof IntersectionObserver;
}

/** Watches a room's parts and plays each as it comes into view. Returns the clean-up, when there is one. */
export function armKitPlay(room: Element, view: KitPlayView): (() => void) | undefined {
    if (view.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const parts = [...room.querySelectorAll<HTMLElement>('[data-sk-play]')];
    const play = (part: Element) => part.setAttribute('data-sk-live', '');
    const Watcher = view.IntersectionObserver;
    if (typeof Watcher === 'undefined') {
        parts.forEach(play);
        return undefined;
    }
    const watcher = new Watcher(
        (entries) => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                play(entry.target);
                watcher.unobserve(entry.target);
            }
        },
        { rootMargin: kitPlayRootMargin(view.innerHeight), threshold: 0 },
    );
    // A part with no box of its own (display: contents, or none at this width) is never reported by an observer:
    // left unarmed, the sheet's own reveal shows it after 3 seconds.
    const watched = parts.filter((part) => part.getClientRects().length > 0);
    for (const part of watched) {
        part.setAttribute('data-sk-armed', '');
        watcher.observe(part);
    }
    return () => {
        watcher.disconnect();
        // Unwatched, a part falls back to the stylesheet's own reveal: it can never stay hidden.
        for (const part of watched) part.removeAttribute('data-sk-armed');
    };
}

export function KitPlay() {
    const marker = useRef<HTMLSpanElement | null>(null);
    useEffect(() => {
        const room = marker.current?.closest<HTMLElement>('.sk-room') ?? marker.current?.parentElement;
        if (!room) return;
        return armKitPlay(room, window);
    }, []);
    return <span ref={marker} hidden data-sk-marker="" />;
}
