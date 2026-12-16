'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Lightweight privacy-safe tool usage counter: records one anonymous tool slug
 * hit per navigation inside /tools/* for the Admin Tools Usage overview.
 */
export function ToolUsageBeacon() {
    const pathname = usePathname();
    const sentRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        if (!pathname || !pathname.startsWith('/tools/')) return;
        const slug = pathname.slice('/tools/'.length).split('/')[0]?.trim();
        if (!slug || sentRef.current.has(slug)) return;
        if (typeof navigator !== 'undefined' && navigator.doNotTrack === '1') return;
        sentRef.current.add(slug);

        const body = JSON.stringify({ tool: slug });
        try {
            if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
                navigator.sendBeacon('/api/tools/usage', new Blob([body], { type: 'application/json' }));
                return;
            }
            void fetch('/api/tools/usage', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body,
                keepalive: true,
            });
        } catch {
            // telemetry never interrupts the tool
        }
    }, [pathname]);

    return null;
}
