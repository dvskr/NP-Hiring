'use client';

import Script from 'next/script';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { isProductionAnalyticsEnv } from '@/lib/analytics';
import { CONSENT_EVENT, getPrivacySignal, type ConsentCategories } from '@/lib/consent';

/**
 * Ahrefs Web Analytics: cookieless page analytics, and the only Ahrefs source
 * for visits from AI assistants (its "llm" source channel).
 *
 * The tag is a script from https://analytics.ahrefs.com/analytics.js, which
 * the middleware CSP admits in script-src and script-src-elem. The script
 * reads the project key from its tag's data-key attribute and posts its
 * events to its own host (/api/event, /api/error), which connect-src admits.
 *
 * Consent. It loads and sends only while analytics is allowed, read the way
 * Google Analytics and Speed Insights read it: the choice
 * components/consent/AnalyticsConsentBoundary takes from the consent mirror
 * cookie, then every choice announced on CONSENT_EVENT (the banner, Cookie
 * Settings in the footer, the Do Not Sell page). A GPC or DNT signal is a
 * binding opt-out, so with one it never loads, whatever the stored choice
 * says. Withdrawing analytics takes the key off the tag at once, and the
 * loaded script then drops every event. The tag itself stays in the page:
 * analytics.js keeps a reference to it, so removing it would lose the switch.
 *
 * Private addresses. Ahrefs stores page addresses with their parameters, so
 * it may only see public ones (isAhrefsSafeAddress). What analytics.js does,
 * read from the script on 2026-11-23, and how this component answers it:
 *   - It reports every history.pushState as a page view, and one on load.
 *     The tag carries data-no-pageview-auto, which turns both off, and page
 *     views are sent from here, for public addresses only.
 *   - It reports the page address from the tag's data-page-location when that
 *     is set, for every event. It is set to the address shown without its
 *     fragment, so each event carries an address this component approved.
 *   - It reports every link click, with the link's address, and every form
 *     submit, with the form's action, and has no switch for either. It reads
 *     data-key for each event, though, and drops the event while the tag has
 *     none. So the key is on the tag only while the page and its referrer are
 *     public, and it comes off for a click or submit aimed at a private address.
 */

/** This board's project key (Ahrefs project 10750377). Public by design: it ships in every page that loads the tag. */
export const AHREFS_ANALYTICS_KEY = 'M8UMmebCF6dIf8lZpEYQ4g';

/**
 * The one host the key belongs to. The tag loads there only, so a preview, a
 * local build or another site built from this code never reports into the
 * project, and never loads a script its own privacy policy does not name.
 */
export const AHREFS_SITE_HOST = 'nphiring.com';

export const AHREFS_SCRIPT_SRC = 'https://analytics.ahrefs.com/analytics.js';

/** The tag's id, which is how the key is put on and taken off. */
const AHREFS_SCRIPT_ID = 'ahrefs-analytics';

/** GoogleAnalytics waits as long before a page view, so document.title has settled. */
const PAGE_VIEW_DELAY_MS = 100;

/** The events analytics.js records on its own, guarded before they reach it. */
const GUARDED_EVENTS = ['click', 'auxclick', 'submit'] as const;

/** What analytics.js puts on window. */
interface AhrefsApi {
  sendEvent: (name: string) => void;
}

declare global {
  interface Window {
    AhrefsAnalytics?: AhrefsApi;
  }
}

/**
 * The query parameters Ahrefs may see: listing navigation (page, sort) and
 * the job filters whose values come from fixed choices (lib/filters.ts
 * parseFiltersFromParams), plus utm_* attribution (middleware 301s those away
 * before a page renders, so they rarely reach here). Free text stays out on
 * purpose: the search box (q), a typed location, and the city and employer
 * names deep links carry. Ahrefs stores whole addresses, so an address with
 * any parameter outside this list is not reported at all.
 */
export const AHREFS_ALLOWED_QUERY_PARAMS: ReadonlySet<string> = new Set([
  'page',
  'sort',
  'workMode',
  'jobType',
  'specialty',
  'experienceLevel',
  'newGrad',
  'minYears',
  'salaryMin',
  'postedWithin',
  'stateCode',
  'category',
  'recruitmentType',
]);

/**
 * Pages Ahrefs never sees, taken from the app/ tree on 2026-11-23: every
 * account, sign-in, employer and admin page, every page an emailed link opens
 * with its token, and the checkout and request pages. Each entry matches
 * itself and every path below it. API addresses are refused separately.
 * tests/analytics/ahrefs-2026-11-tag.test.ts holds the list to robots.txt and
 * to the app/ tree.
 */
export const AHREFS_PRIVATE_ROUTES: readonly string[] = [
  '/admin',
  '/auth', // sign-in and password links land here with their tokens
  '/dashboard',
  '/data-request', // a privacy request, filled in with the account's email address
  '/email-preferences', // opened by an emailed link with its token
  '/employer', // the employer account, its sign-in and sign-up pages included
  '/forgot-password',
  '/guides/library', // a buyer's guides, by its access token
  '/guides/success', // a Checkout session id
  '/job-alerts/confirmed', // where an emailed confirm link lands
  '/job-alerts/manage', // opened by an emailed link with its token
  '/job-alerts/unsubscribe',
  '/jobs/edit', // the edit token is in the path
  '/login',
  '/messages',
  '/my-applications',
  '/oauth', // an AI assistant connection request
  '/onboarding',
  '/post-job/checkout', // robots.txt and the noindex list treat both as token pages
  '/post-job/preview',
  '/reset-password',
  '/saved',
  '/settings',
  '/signup',
  '/success', // a Checkout session id
  '/unauthorized',
  '/unsubscribe',
];

function isAllowedQueryParam(key: string): boolean {
  return AHREFS_ALLOWED_QUERY_PARAMS.has(key) || key.toLowerCase().startsWith('utm_');
}

/** decodeURIComponent that never throws: a malformed escape is checked as written. */
function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** An "@" written or escaped, in the address as written or decoded: an email address. */
function carriesAtSign(address: string): boolean {
  return [address, decodeURIComponentSafe(address)].some((text) => text.includes('@') || /%40/i.test(text));
}

/** An API address or one of AHREFS_PRIVATE_ROUTES, judged on the decoded path in lower case. */
function isPrivatePath(pathname: string): boolean {
  const path = decodeURIComponentSafe(pathname).toLowerCase();
  if (path === '/api' || path.startsWith('/api/')) return true;
  return AHREFS_PRIVATE_ROUTES.some((route) => path === route || path.startsWith(`${route}/`));
}

/**
 * Whether Ahrefs may see this absolute address: a web address with no "@"
 * anywhere (an email address), no key and value in its fragment (where
 * sign-in links carry their tokens), only allowed query parameters, and a path
 * that is neither an API address nor a private route.
 */
export function isAhrefsSafeAddress(address: string): boolean {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  if (carriesAtSign(address) || decodeURIComponentSafe(url.hash).includes('=')) return false;
  for (const key of url.searchParams.keys()) {
    if (!isAllowedQueryParam(key)) return false;
  }
  return !isPrivatePath(url.pathname);
}

/** The page address the script reports for every event (data-page-location): the address shown, without its fragment. */
export function ahrefsPageLocation(address: string): string {
  const hashStart = address.indexOf('#');
  return hashStart < 0 ? address : address.slice(0, hashStart);
}

export interface AhrefsSendState {
  /** The visitor's choice in force allows analytics, with no GPC or DNT signal. */
  readonly analyticsAllowed: boolean;
  /** The address shown (location.href). */
  readonly page: string;
  /** document.referrer, '' when there is none. */
  readonly referrer: string;
}

/** Whether the script may send anything. Every event carries the page address and the referrer. */
export function ahrefsMaySend({ analyticsAllowed, page, referrer }: AhrefsSendState): boolean {
  return analyticsAllowed && isAhrefsSafeAddress(page) && (referrer === '' || isAhrefsSafeAddress(referrer));
}

/** Whether the script may record one click or submit; `target` is its link's or form's address, null for any other click. */
export function ahrefsMayRecord(state: AhrefsSendState, target: string | null): boolean {
  return ahrefsMaySend(state) && (target === null || isAhrefsSafeAddress(target));
}

/**
 * The address analytics.js records for this event: the link's for a click on
 * a link, the form's action (or the page) for a submit, null for any other
 * click. An action that cannot be read counts as private ('').
 */
export function interactionTarget(event: Pick<Event, 'type' | 'target'>, pageAddress: string): string | null {
  const target = event.target as Partial<Pick<Element, 'closest' | 'getAttribute'>> | null;
  if (event.type === 'submit') {
    try {
      return new URL(target?.getAttribute?.('action') || pageAddress, pageAddress).href;
    } catch {
      return '';
    }
  }
  const link: unknown = target?.closest?.('a[href]');
  const href = (link as { href?: unknown } | null | undefined)?.href;
  return typeof href === 'string' ? href : null;
}

/** True when the browser sends GPC or DNT: read from the browser, and from the cookie middleware sets when a request carried either header. */
export function browserSendsPrivacySignal(): boolean {
  if (typeof navigator !== 'undefined') {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.globalPrivacyControl === true || nav.doNotTrack === '1') return true;
  }
  return getPrivacySignal() !== null;
}

/** The consent rule: the visitor's choice allows analytics, and no GPC or DNT signal (a binding opt-out) overrides it. */
export function ahrefsConsentAllows(consent: ConsentCategories | null, sendsPrivacySignal: boolean): boolean {
  return !sendsPrivacySignal && consent?.analytics === true;
}

/**
 * Whether this deployment reports to Ahrefs: the live site, as Google
 * Analytics decides it (lib/analytics.ts isProductionAnalyticsEnv), and only
 * on the host the key belongs to.
 */
export function isAhrefsDeployment(host: string): boolean {
  const siteHost = host.trim().toLowerCase().replace(/^www\./, '');
  return (
    siteHost === AHREFS_SITE_HOST &&
    isProductionAnalyticsEnv({ vercelEnv: process.env.NEXT_PUBLIC_VERCEL_ENV, nodeEnv: process.env.NODE_ENV, host })
  );
}

/** The parts of the page the controller reads and drives, passed in so tests can stand in for them. */
export interface AhrefsPage {
  readonly address: () => string;
  readonly referrer: () => string;
  /** The tag, once next/script has added it. */
  readonly tag: () => Pick<Element, 'setAttribute' | 'removeAttribute'> | null;
  /** The script's API, once it has run. */
  readonly api: () => AhrefsApi | undefined;
  /** True while the browser prerenders the page before anyone has seen it. */
  readonly isPrerendering: () => boolean;
  readonly whenShown: (run: () => void) => void;
  /** Runs `run` once the current event has reached every listener. */
  readonly afterEvent: (run: () => void) => void;
  /** Adds the tag to the page. */
  readonly loadScript: () => void;
}

export interface AhrefsController {
  setAnalyticsAllowed(allowed: boolean): void;
  /** Puts the key and the page address on the tag, or takes them off, for the address shown now. Returns whether the key is on. */
  sync(): boolean;
  /** Reports the address shown now, once, when Ahrefs may see it. */
  pageView(): void;
  /** Runs before a click or submit reaches the script, with interactionTarget's address. */
  beforeInteraction(target: string | null): void;
}

/**
 * The decisions, kept out of React so they can be tested. The tag is added
 * the first time sending is allowed, so a visit that never reaches a public
 * page with analytics allowed never loads it.
 */
export function createAhrefsController(page: AhrefsPage): AhrefsController {
  let analyticsAllowed = false;
  let scriptRequested = false;
  let waitingToBeShown = false;
  let lastPageView: string | null = null;

  const state = (): AhrefsSendState => ({
    analyticsAllowed,
    page: page.address(),
    referrer: page.referrer(),
  });

  // A page the browser prerenders may never be opened: fetching analytics.js
  // now would show Ahrefs a visit that did not happen.
  const syncWhenShown = () => {
    if (waitingToBeShown) return;
    waitingToBeShown = true;
    page.whenShown(() => {
      waitingToBeShown = false;
      controller.sync();
    });
  };

  const switchOn = () => {
    if (!scriptRequested) {
      scriptRequested = true;
      page.loadScript();
    }
    const tag = page.tag();
    tag?.setAttribute('data-page-location', ahrefsPageLocation(page.address()));
    tag?.setAttribute('data-key', AHREFS_ANALYTICS_KEY);
  };

  const switchOff = () => {
    const tag = page.tag();
    tag?.removeAttribute('data-key');
    tag?.removeAttribute('data-page-location');
  };

  const controller: AhrefsController = {
    setAnalyticsAllowed(allowed) {
      analyticsAllowed = allowed;
      controller.sync();
    },
    sync() {
      const allowed = ahrefsMaySend(state());
      if (allowed && !scriptRequested && page.isPrerendering()) {
        syncWhenShown();
        return false;
      }
      if (allowed) switchOn();
      else switchOff();
      return allowed;
    },
    pageView() {
      // analytics.js holds its own page view back the same way.
      if (page.isPrerendering()) {
        page.whenShown(() => controller.pageView());
        return;
      }
      // One page view per address shown, counted only when Ahrefs may see it,
      // so a return from a private page to the last public one counts again.
      const api = page.api();
      const shown = ahrefsPageLocation(page.address());
      if (!api || shown === lastPageView) return;
      lastPageView = shown;
      if (controller.sync()) api.sendEvent('pageview');
    },
    beforeInteraction(target) {
      if (ahrefsMayRecord(state(), target)) {
        // The address can change before the route effect runs: report this one.
        controller.sync();
        return;
      }
      switchOff();
      page.afterEvent(() => {
        controller.sync();
      });
    },
  };
  return controller;
}

interface AhrefsAnalyticsProps {
  /** The consent AnalyticsConsentBoundary read from the mirror cookie; null when no choice is recorded. */
  initialConsent: ConsentCategories | null;
}

/** Ahrefs Web Analytics, in production builds only. Render it once, from AnalyticsConsentBoundary. */
export default function AhrefsAnalytics(props: AhrefsAnalyticsProps) {
  if (process.env.NODE_ENV !== 'production') return null;
  return <AhrefsTag {...props} />;
}

/** The tag. It never carries the key itself: the controller puts it on once sending is allowed. */
export function AhrefsScript({ onLoad }: { onLoad: () => void }) {
  return (
    <Script
      id={AHREFS_SCRIPT_ID}
      src={AHREFS_SCRIPT_SRC}
      strategy="afterInteractive"
      data-no-pageview-auto=""
      onLoad={onLoad}
    />
  );
}

/** The browser behind AhrefsPage. */
function browserPage(loadScript: () => void): AhrefsPage {
  return {
    address: () => window.location.href,
    referrer: () => document.referrer,
    tag: () => document.getElementById(AHREFS_SCRIPT_ID),
    api: () => window.AhrefsAnalytics,
    isPrerendering: () => (document as Document & { prerendering?: boolean }).prerendering === true,
    whenShown: (run) => document.addEventListener('prerenderingchange', run, { once: true }),
    afterEvent: (run) => {
      window.setTimeout(run, 0);
    },
    loadScript,
  };
}

function AhrefsTag({ initialConsent }: AhrefsAnalyticsProps) {
  const [scriptRequested, setScriptRequested] = useState(false);
  const [controller] = useState(() => createAhrefsController(browserPage(() => setScriptRequested(true))));

  // The choice the boundary read, then every choice announced since.
  useEffect(() => {
    // The deployment gate GoogleAnalytics applies, held to the key's own host.
    if (!isAhrefsDeployment(window.location.host)) return;
    const allows = (consent: ConsentCategories | null) => ahrefsConsentAllows(consent, browserSendsPrivacySignal());
    const onChange = (event: Event) => {
      controller.setAnalyticsAllowed(allows((event as CustomEvent<ConsentCategories | null>).detail ?? null));
    };
    window.addEventListener(CONSENT_EVENT, onChange);
    controller.setAnalyticsAllowed(allows(initialConsent));
    return () => {
      window.removeEventListener(CONSENT_EVENT, onChange);
      // Nothing guards the tag once this is gone, so it is switched off.
      controller.setAnalyticsAllowed(false);
    };
  }, [controller, initialConsent]);

  // Capture on document runs ahead of the listeners analytics.js puts on each link and form.
  useEffect(() => {
    const guard = (event: Event) => controller.beforeInteraction(interactionTarget(event, window.location.href));
    for (const type of GUARDED_EVENTS) document.addEventListener(type, guard, true);
    return () => {
      for (const type of GUARDED_EVENTS) document.removeEventListener(type, guard, true);
    };
  }, [controller]);

  return (
    <>
      {scriptRequested && <AhrefsScript onLoad={controller.pageView} />}
      <Suspense fallback={null}>
        <RoutePageViews controller={controller} />
      </Suspense>
    </>
  );
}

/** A page view for each address the router shows, as GoogleAnalytics' RouteChangeTracker does. */
function RoutePageViews({ controller }: { controller: AhrefsController }) {
  const pathname = usePathname();
  const search = useSearchParams()?.toString() ?? '';

  useEffect(() => {
    // The key comes off at once on a private address; the page view waits for the title.
    controller.sync();
    const timer = window.setTimeout(controller.pageView, PAGE_VIEW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [controller, pathname, search]);

  return null;
}
