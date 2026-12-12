/**
 * The Privacy, Security, Sub-processors and Do Not Sell pages describe Google
 * Analytics and the consent banner as the code runs them.
 *
 * The pages used to say the analytics tag "loads only after explicit
 * analytics consent", that with GPC or DNT "no analytics fire" and
 * "analytics never load", and that IP anonymization was enabled. The code
 * does something else: components/consent/AnalyticsConsentBoundary.tsx
 * mounts components/GoogleAnalytics.tsx for every visitor whatever the
 * recorded choice, and the tag starts from Consent Mode defaults taken from
 * that choice, so with analytics denied its page views go out as cookieless
 * pings. components/CookieConsent.tsx#initialBannerDecision decides the
 * defaults: implied-consent regions get analytics on with no banner, strict
 * regions get a banner, and a GPC or DNT signal records everything declined
 * on every page load. The base config sends no anonymize_ip flag, so the only
 * IP sentence the pages may carry is Google's own statement about GA4.
 *
 * The first half of this file pins that behaviour; the second half checks the
 * pages say it. If the code starts gating the tag on consent, the first half
 * fails, and the copy should be revisited with it.
 *
 * Runs in the vitest 'node' environment (no DOM in this repo), so
 * lib/analytics gets faked browser globals the way
 * tests/regressions/ga-tag-correctness.test.ts does it, and the one wiring
 * fact a render cannot reach without a DOM (the loader never asks what the
 * visitor chose) is read from the component's code with comments blanked.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readCode } from '../helpers/source';

vi.mock('next/link', () => ({
    default: ({ href, children, prefetch, ...rest }: { href: string; children?: ReactNode; prefetch?: boolean }) => {
        // A real <a> takes no prefetch attribute.
        void prefetch;
        return createElement('a', { href, ...rest }, children);
    },
}));

/** What the consent mirror hands the analytics boundary on this page view. */
const mirror = vi.hoisted(() => ({
    consent: null as { analytics: boolean; marketing: boolean } | null,
}));
vi.mock('@/components/consent/useMirroredConsent', () => ({
    useMirroredConsent: () => mirror.consent,
}));

import { ALL_DENIED, ALL_GRANTED, ANALYTICS_ONLY, getConsentRegion, type ConsentCategories } from '@/lib/consent';
import { initConsentDefaults } from '@/lib/analytics';
import { initialBannerDecision } from '@/components/CookieConsent';
import AnalyticsConsentBoundary from '@/components/consent/AnalyticsConsentBoundary';
import GoogleAnalytics from '@/components/GoogleAnalytics';
import PrivacyPage from '@/app/privacy/page';
import SecurityPage from '@/app/security/page';
import SubProcessorsPage, { SUB_PROCESSORS } from '@/app/sub-processors/page';
import DoNotSellPage from '@/app/do-not-sell/page';

type Props = { children?: ReactNode; initialConsent?: ConsentCategories | null };

function elementsIn(node: ReactNode, out: ReactElement<Props>[] = []): ReactElement<Props>[] {
    if (Array.isArray(node)) {
        for (const child of node) elementsIn(child, out);
    } else if (isValidElement<Props>(node)) {
        out.push(node);
        elementsIn(node.props.children, out);
    }
    return out;
}

/** Fake the browser globals lib/analytics reads; returns the gtag calls. */
function fakeBrowser(): unknown[][] {
    const calls: unknown[][] = [];
    const url = new URL('https://example.test/jobs');
    (globalThis as Record<string, unknown>).window = {
        location: { href: url.href, pathname: url.pathname, host: url.host, origin: url.origin },
        dataLayer: [],
        gtag: (...args: unknown[]) => { calls.push(args); },
    };
    (globalThis as Record<string, unknown>).document = { title: 'Test page', cookie: '', referrer: '' };
    return calls;
}

/** The Consent Mode defaults the tag starts from for a recorded choice. */
function consentDefaultsFor(initial: ConsentCategories | null): Record<string, unknown> {
    const calls = fakeBrowser();
    initConsentDefaults(initial);
    const call = calls.find((args) => args[0] === 'consent' && args[1] === 'default');
    expect(call, 'no consent defaults were queued').toBeDefined();
    return call![2] as Record<string, unknown>;
}

/** The GoogleAnalytics element the boundary mounts for a recorded choice. */
function mountedTag(consent: ConsentCategories | null): ReactElement<Props> | undefined {
    mirror.consent = consent;
    return elementsIn(AnalyticsConsentBoundary()).find((element) => element.type === GoogleAnalytics);
}

afterEach(() => {
    vi.unstubAllEnvs();
    delete (globalThis as Record<string, unknown>).window;
    delete (globalThis as Record<string, unknown>).document;
    mirror.consent = null;
});

describe('Google Analytics as the code runs it', () => {
    it('mounts the tag for a visitor who has made no choice and for one who declined', () => {
        expect(mountedTag(null)?.props.initialConsent).toBeNull();
        expect(mountedTag({ ...ALL_DENIED })?.props.initialConsent).toEqual(ALL_DENIED);
    });

    it('renders the loader without asking what the visitor chose', () => {
        const code = readCode('components/GoogleAnalytics.tsx');
        expect(code).toContain('googletagmanager.com/gtag/js');
        // A consent gate on the loader would have to read the analytics choice.
        expect(code).not.toMatch(/\.analytics\b|hasAnalyticsConsent|hasMarketingConsent/);
    });

    it('starts a visitor with no choice, and one who declined, with analytics and advertising storage denied', () => {
        for (const initial of [null, { ...ALL_DENIED }]) {
            expect(consentDefaultsFor(initial)).toMatchObject({ analytics_storage: 'denied', ad_storage: 'denied' });
        }
    });

    it('grants analytics storage, and nothing for advertising, once analytics is allowed', () => {
        expect(consentDefaultsFor({ ...ANALYTICS_ONLY })).toMatchObject({
            analytics_storage: 'granted',
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
        });
    });

    it('sends no anonymize_ip flag, and keeps Google Signals and ad personalization off', async () => {
        vi.resetModules();
        vi.stubEnv('NEXT_PUBLIC_GA_MEASUREMENT_ID', 'G-TESTCOPY01');
        const calls = fakeBrowser();
        const { initGaBase } = await import('@/lib/analytics');
        initGaBase();
        const config = calls.find((args) => args[0] === 'config');
        expect(config, 'no base config was queued').toBeDefined();
        const options = config![2] as Record<string, unknown>;
        expect(options).not.toHaveProperty('anonymize_ip');
        expect(options.allow_google_signals).toBe(false);
        expect(options.allow_ad_personalization_signals).toBe(false);
    });
});

describe('the consent defaults the pages describe', () => {
    it('turns analytics on with no banner in an implied-consent region (the US)', () => {
        expect(initialBannerDecision({ privacySignal: false, initialConsent: null, region: 'implied' })).toBe('analytics-only');
    });

    it('shows the banner, with nothing recorded, in a strict region', () => {
        expect(initialBannerDecision({ privacySignal: false, initialConsent: null, region: 'strict' })).toBe('show-banner');
    });

    it('treats a visitor whose region is unknown as strict', () => {
        fakeBrowser();
        expect(getConsentRegion()).toBe('strict');
    });

    it('records everything declined for a GPC or DNT signal on every page load, even over an earlier Accept', () => {
        for (const region of ['implied', 'strict'] as const) {
            for (const initialConsent of [null, { ...ALL_GRANTED }]) {
                expect(initialBannerDecision({ privacySignal: true, initialConsent, region })).toBe('deny-all');
            }
        }
    });
});

describe('the pages say what the code does', () => {
    const privacy = renderToStaticMarkup(createElement(PrivacyPage));
    const security = renderToStaticMarkup(createElement(SecurityPage));
    const subProcessors = renderToStaticMarkup(createElement(SubProcessorsPage));
    const doNotSell = renderToStaticMarkup(createElement(DoNotSellPage));

    it('Privacy: the tag loads for everyone and sends cookieless pings while analytics is off', () => {
        expect(privacy).not.toContain('Loads only after explicit analytics consent');
        expect(privacy).toContain('The Google tag loads on every page, for every visitor.');
        expect(privacy).toContain('sends Google only cookieless pings');
        expect(privacy).toContain('Elsewhere, including the US, analytics is on by default');
        expect(privacy).toContain('Speed Insights, only while analytics is allowed');
    });

    it('Security: no "only after the visitor explicitly accepts" and no "no analytics fire"', () => {
        expect(security).not.toMatch(/only\s+after the visitor explicitly accepts/);
        expect(security).not.toContain('no analytics fire');
        expect(security).toContain('The Google Analytics tag loads on every page.');
        expect(security).toContain('cookieless pings');
        expect(security).toContain('including the US, start with analytics on');
    });

    it('Sub-processors: the Google row describes the cookieless mode', () => {
        const google = SUB_PROCESSORS.find((sp) => sp.name.includes('Google Analytics'));
        expect(google?.dataShared).not.toContain('Loaded only after explicit analytics consent');
        expect(google?.dataShared).toContain('cookieless pings');
        expect(subProcessors).toContain('The tag loads on every page');
    });

    it('Do Not Sell: GPC does not stop the tag loading, so the page does not say analytics never load', () => {
        expect(doNotSell).not.toContain('analytics never load');
        expect(doNotSell).toContain('sends only cookieless pings');
    });

    it('no page claims an IP setting the tag does not send; the IP sentence is Google\'s own', () => {
        for (const [name, html] of [['privacy', privacy], ['security', security], ['sub-processors', subProcessors], ['do-not-sell', doNotSell]] as const) {
            expect(html, name).not.toMatch(/IP anonymization|Anonymized IP/i);
        }
        const google = SUB_PROCESSORS.find((sp) => sp.name.includes('Google Analytics'));
        expect(google?.transferMechanism).not.toMatch(/IP anonymization/i);
        expect(privacy).toContain('Google states that Google Analytics 4 does not log or store IP addresses');
        expect(google?.dataShared).toContain('Google states that Google Analytics 4 does not log or store IP addresses');
    });
});
