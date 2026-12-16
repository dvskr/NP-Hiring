'use client';

/**
 * Browser facts for a product demo, read through useSyncExternalStore so the
 * server render and the hydrating render agree (both see the server value)
 * and the real value follows right after, with no setState inside an effect.
 * Moved here from Board Prep's landing demo, which re-exports it.
 */
import { useCallback, useSyncExternalStore } from 'react';

const noSubscription = () => () => {};

/** True once the page runs in the browser; false on the server and while hydrating. */
export function useIsClient(): boolean {
    return useSyncExternalStore(
        noSubscription,
        () => true,
        () => false,
    );
}

/** Whether a media query matches; false on the server and while hydrating. */
export function useMediaQuery(query: string): boolean {
    const subscribe = useCallback(
        (onChange: () => void) => {
            const list = window.matchMedia(query);
            list.addEventListener('change', onChange);
            return () => list.removeEventListener('change', onChange);
        },
        [query],
    );
    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(query).matches,
        () => false,
    );
}
