'use client';

import GoogleAnalytics from '@/components/GoogleAnalytics';
import AhrefsAnalytics from '@/components/AhrefsAnalytics';
import ConsentGatedTelemetry from '@/components/ConsentGatedTelemetry';
import { useMirroredConsent } from '@/components/consent/useMirroredConsent';

/**
 * Client boundary that initializes analytics (GA4, Ahrefs Web Analytics and
 * Speed Insights) from the middleware-mirrored consent cookie instead of a
 * server-side `cookies()` read in the root layout (ISR fix F5).
 *
 * Renders nothing until the mirror has been read on the client: every
 * child is runtime-only (afterInteractive scripts / SpeedInsights),
 * so deferring their mount by one effect tick changes no user-visible
 * behavior and keeps SSR markup consent-independent (cacheable).
 *
 * Ahrefs Web Analytics is rendered here and nowhere else, so its tag is
 * injected once; it loads only while analytics is allowed.
 */
export default function AnalyticsConsentBoundary() {
    const consent = useMirroredConsent();
    if (consent === undefined) return null;

    return (
        <>
            <GoogleAnalytics initialConsent={consent} />
            <AhrefsAnalytics initialConsent={consent} />
            <ConsentGatedTelemetry initialConsent={consent} />
        </>
    );
}
