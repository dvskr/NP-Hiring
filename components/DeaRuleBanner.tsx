'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DEA_RULE_BANNER, deaRuleBannerLive, deaRuleBannerShowsOn } from '@/lib/dea-rule-banner';

/**
 * A slim notice under the site header on the public job seeker pages: the
 * date DEA's telemedicine rule takes effect, with a link to this board's
 * article on it and one to the guide that covers it. lib/dea-rule-banner.ts
 * holds the words, the pages and the day it comes down.
 *
 * It sits in the page's flow between the header's spacer and <main>, so it
 * scrolls away with the page and never covers anything: no fixed or sticky
 * position, no close button, nothing stored in the browser. A hero that pulls
 * up under the header (.page-hero, .ed-page) slides under the strip the same
 * way it slides under the header, which is why the strip is opaque and sits
 * above the page (and below the header's z-index of 100 and every overlay).
 *
 * The root layout leaves the strip out once the end date has passed. A page
 * built before that date can still be served after it, so the visitor's own
 * clock is read once the page is live and the strip is taken out then.
 */

const subscribe = () => () => {};
const liveNow = () => deaRuleBannerLive();
/* The server's copy and the first paint agree: the layout only mounts the
   strip while it is live. */
const liveOnServer = () => true;

const linkStyle = { color: 'var(--be-berry-hover)', fontWeight: 700 } as const;

export default function DeaRuleBanner() {
    const pathname = usePathname();
    const live = useSyncExternalStore(subscribe, liveNow, liveOnServer);

    if (!live || !deaRuleBannerShowsOn(pathname)) return null;

    return (
        <aside
            aria-label={DEA_RULE_BANNER.label}
            style={{
                position: 'relative',
                zIndex: 40,
                flexShrink: 0,
                background: 'var(--be-blush)',
                borderBottom: '1px solid var(--be-hairline)',
                color: 'var(--be-ink)',
                padding: '9px 16px',
                textAlign: 'center',
                fontSize: 14,
                lineHeight: 1.5,
            }}
        >
            <p style={{ margin: 0 }}>
                <strong>{DEA_RULE_BANNER.message}</strong>{' '}
                <Link href={DEA_RULE_BANNER.article.href} style={linkStyle}>
                    {DEA_RULE_BANNER.article.label}
                </Link>
                {', or read '}
                <Link href={DEA_RULE_BANNER.guide.href} style={linkStyle}>
                    {DEA_RULE_BANNER.guide.label}
                </Link>
                .
            </p>
        </aside>
    );
}
