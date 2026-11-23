/**
 * Ahrefs Web Analytics (components/AhrefsAnalytics.tsx): what reaches Ahrefs,
 * and when.
 *
 * Ahrefs stores page addresses with their parameters, and analytics.js on its
 * own reports every history change, link click and form submit. The component
 * turns the automatic page views off (data-no-pageview-auto), sends page views
 * itself, pins the reported address (data-page-location) to the address shown
 * without its fragment, and keeps data-key on the tag only while Ahrefs may
 * see the page: analytics allowed, no account page or private link
 * (AHREFS_PRIVATE_ROUTES), only allowlisted query parameters, no private
 * referrer. The stand-in script below keeps the behaviour of the real
 * analytics.js this rests on, read from the script on 2026-11-23: every event
 * reads data-key from the tag and is dropped while the tag has none, and
 * reports data-page-location as the page when the tag carries it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { isValidElement } from 'react';
import Script from 'next/script';
import robots from '@/app/robots';
import { brand } from '@/config/brand';
import { PRIVACY_SIGNAL_COOKIE } from '@/lib/consent';
import { parseFiltersFromParams } from '@/lib/filters';
import { PRIVATE_QUERY_PARAMS } from '@/lib/private-url';
import AhrefsAnalytics, {
  AHREFS_ALLOWED_QUERY_PARAMS,
  AHREFS_ANALYTICS_KEY,
  AHREFS_PRIVATE_ROUTES,
  AHREFS_SCRIPT_SRC,
  AHREFS_SITE_HOST,
  AhrefsScript,
  ahrefsConsentAllows,
  ahrefsMaySend,
  ahrefsPageLocation,
  browserSendsPrivacySignal,
  createAhrefsController,
  interactionTarget,
  isAhrefsDeployment,
  isAhrefsSafeAddress,
  type AhrefsPage,
} from '@/components/AhrefsAnalytics';

const ROOT = process.cwd();
const SITE = brand.baseUrl;

interface Sent {
  name: string;
  page: string;
  href?: string;
}

/** A browser tab with the component's controller, and analytics.js once the tag has loaded. */
function tab(start: { path: string; referrer?: string; prerendering?: boolean }) {
  let address = `${SITE}${start.path}`;
  let prerendering = start.prerendering ?? false;
  let scriptRan = false;
  let loads = 0;
  const attributes = new Map<string, string>();
  const whenShown: Array<() => void> = [];
  const afterEvent: Array<() => void> = [];
  const sent: Sent[] = [];

  // The stand-in for analytics.js: no key on the tag, no event; the page it
  // reports is data-page-location when the tag carries one.
  const record = (event: Omit<Sent, 'page'>) => {
    if (attributes.has('data-key')) sent.push({ ...event, page: attributes.get('data-page-location') ?? address });
  };

  const page: AhrefsPage = {
    address: () => address,
    referrer: () => start.referrer ?? '',
    tag: () =>
      loads > 0
        ? {
            setAttribute: (name: string, value: string) => {
              attributes.set(name, value);
            },
            removeAttribute: (name: string) => {
              attributes.delete(name);
            },
          }
        : null,
    api: () => (scriptRan ? { sendEvent: (name: string) => record({ name }) } : undefined),
    isPrerendering: () => prerendering,
    whenShown: (run) => whenShown.push(run),
    afterEvent: (run) => afterEvent.push(run),
    loadScript: () => {
      loads += 1;
    },
  };
  const controller = createAhrefsController(page);

  return {
    controller,
    sent,
    key: () => attributes.get('data-key'),
    pageLocation: () => attributes.get('data-page-location'),
    loads: () => loads,
    /** next/script has added the tag and analytics.js has run: the component's onLoad. */
    scriptLoads() {
      scriptRan = true;
      controller.pageView();
    },
    /** A client-side navigation, as RoutePageViews handles it. */
    navigate(to: string) {
      address = `${SITE}${to}`;
      controller.sync();
      controller.pageView();
    },
    /** A click on a link: the capture guard first, then analytics.js's own listener on the link. */
    clickLink(href: string) {
      controller.beforeInteraction(href);
      if (scriptRan) record({ name: 'x-link-click', href });
      afterEvent.splice(0).forEach((run) => run());
    },
    /** The prerendered page is shown to the visitor. */
    show() {
      prerendering = false;
      whenShown.splice(0).forEach((run) => run());
    },
  };
}

/** A visitor with analytics allowed whose tag has loaded on `at`. */
function measuredTab(at: string) {
  const t = tab({ path: at });
  t.controller.setAnalyticsAllowed(true);
  t.scriptLoads();
  return t;
}

/** Source with comments blanked ([^\n]* so a CRLF file is blanked too), so a comment can neither satisfy nor trip a check. */
function codeOf(rel: string): string {
  return fs
    .readFileSync(path.join(ROOT, rel), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

/** Every app/ route with a file of this name, as its path ('/jobs/[slug]'), API routes left out. */
function appRoutes(fileName: 'page.tsx' | 'route.ts'): string[] {
  const routes: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        if (rel !== 'app/api') walk(rel);
      } else if (entry.name === fileName) {
        const segments = dir.split('/').slice(1).filter((segment) => !/^\(.*\)$/.test(segment));
        routes.push(`/${segments.join('/')}`);
      }
    }
  };
  walk('app');
  return routes;
}

/** A route path with each [param] filled in, as a visitor's address would carry it. */
const sampleAddress = (route: string) => `${SITE}${route.replace(/\[[^\]]+\]/g, 'abc123def456')}`;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('which addresses Ahrefs may see', () => {
  it.each([
    `${SITE}/`,
    `${SITE}/jobs?stateCode=TX&workMode=Remote&page=2`,
    `${SITE}/jobs?utm_source=chatgpt.com`,
    `${SITE}/blog/np-salary-guide#faq`,
    `${SITE}/companies/acme-health`,
    `${SITE}/for-employers`,
    `${SITE}/post-job`,
    `${SITE}/job-alerts`,
    `${SITE}/jobs/edit-and-review-np-role`,
    'https://chatgpt.com/',
  ])('a public address: %s', (address) => {
    expect(isAhrefsSafeAddress(address)).toBe(true);
  });

  it.each([...AHREFS_PRIVATE_ROUTES])('nothing on or under the private route %s, in any case', (route) => {
    expect(isAhrefsSafeAddress(`${SITE}${route}`)).toBe(false);
    expect(isAhrefsSafeAddress(`${SITE}${route}/abc123def456`)).toBe(false);
    expect(isAhrefsSafeAddress(`${SITE}${route.toUpperCase()}`)).toBe(false);
  });

  it('a private route spelled with an escape is still private', () => {
    expect(isAhrefsSafeAddress(`${SITE}/%61dmin`)).toBe(false);
    expect(isAhrefsSafeAddress(`${SITE}/jobs/%65dit/tok_secret`)).toBe(false);
  });

  it.each([...PRIVATE_QUERY_PARAMS])('no address carrying the private parameter %s', (key) => {
    expect(isAhrefsSafeAddress(`${SITE}/jobs?${key}=abc123`)).toBe(false);
    expect(isAhrefsSafeAddress(`${SITE}/jobs?${key.toUpperCase()}=abc123`)).toBe(false);
  });

  it('no free-text or unknown query parameter', () => {
    for (const key of ['q', 'location', 'cityExact', 'employer', 'ref', 'resume', 'status']) {
      expect(isAhrefsSafeAddress(`${SITE}/jobs?${key}=Austin`), key).toBe(false);
    }
  });

  it('no "@" anywhere, written or escaped', () => {
    expect(isAhrefsSafeAddress(`${SITE}/jobs/someone@example.com`)).toBe(false);
    expect(isAhrefsSafeAddress(`${SITE}/jobs?page=2&stateCode=someone%40example.com`)).toBe(false);
    expect(isAhrefsSafeAddress(`${SITE}/jobs?stateCode=someone%2540example.com`)).toBe(false);
    expect(isAhrefsSafeAddress(`https://someone@nphiring.com/jobs`)).toBe(false);
  });

  it('no sign-in fragment, API address, other scheme or unreadable address', () => {
    expect(isAhrefsSafeAddress(`${SITE}/#access_token=abc&refresh_token=def`)).toBe(false);
    expect(isAhrefsSafeAddress(`${SITE}/api/employer/candidates/abc123/resume`)).toBe(false);
    expect(isAhrefsSafeAddress(`${SITE}/API/jobs`)).toBe(false);
    expect(isAhrefsSafeAddress(`${SITE}/api`)).toBe(false);
    expect(isAhrefsSafeAddress('mailto:support@example.com')).toBe(false);
    expect(isAhrefsSafeAddress('javascript:void(0)')).toBe(false);
    expect(isAhrefsSafeAddress('/jobs')).toBe(false);
    expect(isAhrefsSafeAddress('')).toBe(false);
  });

  it('the page, its referrer and analytics consent all have to allow it', () => {
    const page = `${SITE}/jobs`;
    expect(ahrefsMaySend({ analyticsAllowed: true, page, referrer: '' })).toBe(true);
    expect(ahrefsMaySend({ analyticsAllowed: true, page, referrer: 'https://chatgpt.com/' })).toBe(true);
    expect(ahrefsMaySend({ analyticsAllowed: false, page, referrer: '' })).toBe(false);
    expect(ahrefsMaySend({ analyticsAllowed: true, page: `${SITE}/dashboard`, referrer: '' })).toBe(false);
    expect(ahrefsMaySend({ analyticsAllowed: true, page, referrer: `${SITE}/job-alerts/manage?token=abc` })).toBe(false);
  });
});

describe('the query allowlist', () => {
  it('holds no private parameter and none of the free-text filters', () => {
    for (const key of AHREFS_ALLOWED_QUERY_PARAMS) {
      expect(PRIVATE_QUERY_PARAMS.includes(key.toLowerCase()), key).toBe(false);
    }
    for (const freeText of ['q', 'location', 'cityExact', 'employer']) {
      expect(AHREFS_ALLOWED_QUERY_PARAMS.has(freeText), freeText).toBe(false);
    }
  });

  it('every filter on it is one the job search reads (lib/filters.ts parseFiltersFromParams)', () => {
    const samples: Record<string, string> = {
      workMode: 'Remote',
      jobType: 'Full-Time',
      specialty: 'family-practice',
      experienceLevel: 'Senior',
      newGrad: '1',
      minYears: '2',
      salaryMin: '100000',
      postedWithin: '7d',
      stateCode: 'TX',
      category: 'remote',
      recruitmentType: 'direct_hire',
    };
    const filters = [...AHREFS_ALLOWED_QUERY_PARAMS].filter((key) => key !== 'page' && key !== 'sort');
    expect(filters.sort()).toEqual(Object.keys(samples).sort());
    const none = parseFiltersFromParams(new URLSearchParams());
    for (const [key, value] of Object.entries(samples)) {
      expect(parseFiltersFromParams(new URLSearchParams({ [key]: value })), key).not.toEqual(none);
    }
  });
});

describe('the private route list matches the site', () => {
  it('every page robots.txt keeps crawlers or link previews out of is private here too', () => {
    const rules = robots().rules;
    const disallowed = (Array.isArray(rules) ? rules : [rules]).flatMap((rule) => [rule.disallow ?? []].flat());
    // Next's data routes and the raw media files are not pages and hold nothing private.
    const notPages = new Set(['/_next/data/', '/videos/']);
    const pages = [...new Set(disallowed)].filter((p) => p !== '/' && !p.includes('*') && !notPages.has(p));
    expect(pages.length).toBeGreaterThan(20);
    const visible = pages.filter(
      (p) => isAhrefsSafeAddress(`${SITE}${p}`) || isAhrefsSafeAddress(`${SITE}${p.replace(/\/$/, '')}/abc123`),
    );
    expect(visible).toEqual([]);
  });

  it('every page or route that takes a [token] in its path is private', () => {
    const tokenRoutes = [...appRoutes('page.tsx'), ...appRoutes('route.ts')].filter((route) => route.includes('[token]'));
    expect(tokenRoutes.length).toBeGreaterThanOrEqual(3);
    expect(tokenRoutes.filter((route) => isAhrefsSafeAddress(sampleAddress(route)))).toEqual([]);
  });

  it('every top-level page route is either public or on the private list', () => {
    // The public top-level routes on 2026-11-23. A tree here can still hold
    // private pages, which the private list names (/jobs/edit, /guides/library).
    const publicTopLevel = new Set([
      '/about', '/accessibility', '/ai-apps', '/blog', '/companies', '/compare', '/contact', '/do-not-sell',
      '/editorial-policy', '/faq', '/for-employers', '/for-job-seekers', '/for-programs', '/guides', '/job-alerts',
      '/jobs', '/post-job', '/press', '/pricing', '/privacy', '/reports', '/resources', '/salary-guide',
      '/scope-of-practice', '/security', '/sub-processors', '/terms', '/testimonials', '/tools',
    ]);
    const pages = appRoutes('page.tsx');
    expect(pages.length).toBeGreaterThan(100);
    const topLevel = [...new Set(pages.map((route) => `/${route.split('/')[1]}`))].filter((top) => top !== '/');
    const unclassified = topLevel.filter((top) => !publicTopLevel.has(top) && !AHREFS_PRIVATE_ROUTES.includes(top));
    expect(
      unclassified,
      'classify each new top-level route: AHREFS_PRIVATE_ROUTES in components/AhrefsAnalytics.tsx if it is an account page or opens with a token, else the public set here',
    ).toEqual([]);
    for (const top of publicTopLevel) expect(isAhrefsSafeAddress(`${SITE}${top}`), top).toBe(true);
  });
});

describe('consent', () => {
  it('analytics allowed by the choice in force, and never with GPC or DNT', () => {
    expect(ahrefsConsentAllows(null, false)).toBe(false);
    expect(ahrefsConsentAllows({ analytics: false, marketing: true }, false)).toBe(false);
    expect(ahrefsConsentAllows({ analytics: true, marketing: false }, false)).toBe(true);
    expect(ahrefsConsentAllows({ analytics: true, marketing: true }, true)).toBe(false);
  });

  it('reads GPC and DNT from the browser, and from the cookie middleware sets for either header', () => {
    vi.stubGlobal('document', { cookie: '' });
    vi.stubGlobal('navigator', {});
    expect(browserSendsPrivacySignal()).toBe(false);
    vi.stubGlobal('navigator', { globalPrivacyControl: true });
    expect(browserSendsPrivacySignal()).toBe(true);
    vi.stubGlobal('navigator', { doNotTrack: '1' });
    expect(browserSendsPrivacySignal()).toBe(true);
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('document', { cookie: `other=1; ${PRIVACY_SIGNAL_COOKIE}=gpc` });
    expect(browserSendsPrivacySignal()).toBe(true);
  });

  it('loads nothing and sends nothing before analytics is allowed', () => {
    const t = tab({ path: '/jobs' });
    t.navigate('/jobs/123');
    t.controller.setAnalyticsAllowed(false);
    expect(t.loads()).toBe(0);
    expect(t.key()).toBeUndefined();
    expect(t.sent).toEqual([]);
  });

  it('loads the tag once analytics is allowed, with the project key on it', () => {
    const t = tab({ path: '/jobs' });
    t.controller.setAnalyticsAllowed(true);
    t.controller.setAnalyticsAllowed(true);
    expect(t.loads()).toBe(1);
    t.scriptLoads();
    expect(t.key()).toBe(AHREFS_ANALYTICS_KEY);
    expect(t.sent).toEqual([{ name: 'pageview', page: `${SITE}/jobs` }]);
  });

  it('withdrawing analytics takes the key and the page address off at once, so nothing more is sent', () => {
    const t = measuredTab('/jobs');
    t.controller.setAnalyticsAllowed(false);
    expect(t.key()).toBeUndefined();
    expect(t.pageLocation()).toBeUndefined();
    t.clickLink(`${SITE}/jobs/42`);
    t.navigate('/jobs/43');
    expect(t.loads()).toBe(1);
    expect(t.sent.map((e) => e.name)).toEqual(['pageview']);
  });
});

describe('page views', () => {
  it('reports each public address once, and a return to one after a private page', () => {
    const t = measuredTab('/jobs');
    t.controller.pageView();
    t.navigate('/jobs/123');
    t.navigate('/jobs/123');
    t.navigate('/admin/users');
    t.navigate('/jobs/123');
    expect(t.sent.map((e) => e.page)).toEqual([`${SITE}/jobs`, `${SITE}/jobs/123`, `${SITE}/jobs/123`]);
  });

  it('takes the key off on a private address, so nothing is sent from it', () => {
    const t = measuredTab('/jobs');
    t.navigate('/jobs/edit/tok_secret123');
    expect(t.key()).toBeUndefined();
    t.clickLink(`${SITE}/jobs/42`);
    t.navigate('/job-alerts/manage?token=tok_secret456');
    t.navigate('/employer/dashboard');
    expect(t.sent.map((e) => e.page)).toEqual([`${SITE}/jobs`]);
    expect(JSON.stringify(t.sent)).not.toContain('tok_secret');
  });

  it('never loads the tag while the visitor is on a private page, and loads it on the first public one', () => {
    const t = tab({ path: '/settings' });
    t.controller.setAnalyticsAllowed(true);
    expect(t.loads()).toBe(0);
    t.navigate('/jobs');
    expect(t.loads()).toBe(1);
  });

  it('sends nothing on a page opened from a private address', () => {
    const t = tab({ path: '/jobs', referrer: `${SITE}/email-preferences?token=tok_secret` });
    t.controller.setAnalyticsAllowed(true);
    t.navigate('/jobs/123');
    expect(t.loads()).toBe(0);
    expect(t.sent).toEqual([]);
  });

  it('holds back the page view of a prerendered page until it is shown', () => {
    const t = tab({ path: '/jobs', prerendering: true });
    t.controller.setAnalyticsAllowed(true);
    t.scriptLoads();
    expect(t.sent).toEqual([]);
    t.show();
    expect(t.sent).toEqual([{ name: 'pageview', page: `${SITE}/jobs` }]);
  });

  it('every event reports the address shown without its fragment, and a fragment is not a new page', () => {
    expect(ahrefsPageLocation(`${SITE}/blog/a-post?page=2#faq`)).toBe(`${SITE}/blog/a-post?page=2`);
    const t = measuredTab('/blog/a-post#faq');
    expect(t.pageLocation()).toBe(`${SITE}/blog/a-post`);
    t.navigate('/blog/a-post#sources');
    t.clickLink(`${SITE}/jobs/42`);
    expect(t.sent).toEqual([
      { name: 'pageview', page: `${SITE}/blog/a-post` },
      { name: 'x-link-click', page: `${SITE}/blog/a-post`, href: `${SITE}/jobs/42` },
    ]);
  });
});

describe('the clicks and submits analytics.js records on its own', () => {
  it('drops a click on a private link, even on a public page, and records the next public one', () => {
    const t = measuredTab('/jobs/123');
    t.clickLink(`${SITE}/jobs/edit/tok_secret123`);
    expect(t.key()).toBe(AHREFS_ANALYTICS_KEY);
    t.clickLink('mailto:support@example.com');
    t.clickLink(`${SITE}/dashboard`);
    t.clickLink(`${SITE}/jobs/42`);
    expect(t.sent.filter((e) => e.name === 'x-link-click')).toEqual([
      { name: 'x-link-click', page: `${SITE}/jobs/123`, href: `${SITE}/jobs/42` },
    ]);
  });

  it('reads the link for a click, the form action for a submit, and nothing for any other click', () => {
    const page = `${SITE}/jobs`;
    const inLink = { closest: (selector: string) => (selector === 'a[href]' ? { href: `${SITE}/jobs/edit/tok` } : null) };
    const elsewhere = { closest: () => null };
    const svgLink = { closest: () => ({ href: { baseVal: '/jobs' } }) };
    const form = (action: string | null) => ({ getAttribute: (name: string) => (name === 'action' ? action : null) });

    expect(interactionTarget({ type: 'click', target: inLink as unknown as EventTarget }, page)).toBe(`${SITE}/jobs/edit/tok`);
    expect(interactionTarget({ type: 'auxclick', target: inLink as unknown as EventTarget }, page)).toBe(`${SITE}/jobs/edit/tok`);
    expect(interactionTarget({ type: 'click', target: elsewhere as unknown as EventTarget }, page)).toBeNull();
    expect(interactionTarget({ type: 'click', target: svgLink as unknown as EventTarget }, page)).toBeNull();
    expect(interactionTarget({ type: 'submit', target: form('/api/newsletter') as unknown as EventTarget }, page)).toBe(`${SITE}/api/newsletter`);
    expect(interactionTarget({ type: 'submit', target: form(null) as unknown as EventTarget }, page)).toBe(page);
    expect(interactionTarget({ type: 'submit', target: form('http://[') as unknown as EventTarget }, page)).toBe('');
  });
});

describe('the tag', () => {
  it('is the Ahrefs script, without automatic page views and without the key until sending is allowed', () => {
    const tag = AhrefsScript({ onLoad: () => undefined });
    expect(isValidElement(tag)).toBe(true);
    expect(tag.type).toBe(Script);
    const props = tag.props as Record<string, unknown>;
    expect(props.src).toBe(AHREFS_SCRIPT_SRC);
    expect(new URL(AHREFS_SCRIPT_SRC).href).toBe('https://analytics.ahrefs.com/analytics.js');
    expect(props.strategy).toBe('afterInteractive');
    expect(props).toHaveProperty('data-no-pageview-auto');
    expect(props).not.toHaveProperty('data-key');
    expect(props).not.toHaveProperty('data-page-location');
    expect(typeof props.id).toBe('string');
  });

  it('carries this board\'s project key, bound to this board\'s own host', () => {
    expect(AHREFS_ANALYTICS_KEY).toBe('M8UMmebCF6dIf8lZpEYQ4g');
    expect(AHREFS_SITE_HOST).toBe(new URL(brand.baseUrl).host);
  });

  it('reports from the live site only, as Google Analytics decides it, and never from another host', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', '');
    expect(isAhrefsDeployment(AHREFS_SITE_HOST)).toBe(true);
    expect(isAhrefsDeployment(`www.${AHREFS_SITE_HOST}`)).toBe(true);
    expect(isAhrefsDeployment(AHREFS_SITE_HOST.toUpperCase())).toBe(true);
    for (const host of ['np-hiring.vercel.app', 'localhost:3100', '127.0.0.1:3100', 'another-board.example']) {
      expect(isAhrefsDeployment(host), host).toBe(false);
    }
    // A production deployment of this code on another host (an alias, or a
    // board built from it) still never loads this board's key.
    vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'production');
    expect(isAhrefsDeployment(AHREFS_SITE_HOST)).toBe(true);
    expect(isAhrefsDeployment('another-board.example')).toBe(false);
    vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'preview');
    expect(isAhrefsDeployment(AHREFS_SITE_HOST)).toBe(false);
    vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', '');
    vi.stubEnv('NODE_ENV', 'development');
    expect(isAhrefsDeployment(AHREFS_SITE_HOST)).toBe(false);
  });

  it('renders in production builds only, as Google Analytics does', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(AhrefsAnalytics({ initialConsent: null })).toBeNull();
    vi.stubEnv('NODE_ENV', 'production');
    expect(AhrefsAnalytics({ initialConsent: null })).not.toBeNull();
  });

  it('renders once, from AnalyticsConsentBoundary, with the consent GA4 and Speed Insights start from', () => {
    const renderers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (/\.tsx$/.test(entry.name) && /<AhrefsAnalytics\b/.test(codeOf(rel))) renderers.push(rel);
      }
    };
    walk('app');
    walk('components');
    expect(renderers).toEqual(['components/consent/AnalyticsConsentBoundary.tsx']);
    const boundary = codeOf('components/consent/AnalyticsConsentBoundary.tsx');
    expect(boundary.match(/<AhrefsAnalytics\b/g)).toHaveLength(1);
    expect(boundary).toMatch(/<AhrefsAnalytics\s+initialConsent=\{consent\}\s*\/>/);
    expect(boundary).toMatch(/<GoogleAnalytics\s+initialConsent=\{consent\}\s*\/>/);
    expect(boundary).toMatch(/<ConsentGatedTelemetry\s+initialConsent=\{consent\}\s*\/>/);
    // The root layout mounts the boundary once.
    expect(codeOf('app/layout.tsx').match(/<AnalyticsConsentBoundary\s*\/>/g)).toHaveLength(1);
  });
});

describe('what never reaches Ahrefs', () => {
  it('a search page is never counted, even with analytics allowed', () => {
    const t = tab({ path: '/jobs?q=family+practice' });
    t.controller.setAnalyticsAllowed(true);
    t.scriptLoads();
    expect(t.loads()).toBe(0);
    expect(t.sent).toEqual([]);
  });

  it('a prerendered page loads nothing until the visitor is shown it', () => {
    const t = tab({ path: '/jobs', prerendering: true });
    t.controller.setAnalyticsAllowed(true);
    t.controller.sync();
    expect(t.loads()).toBe(0);
    expect(t.key()).toBeUndefined();
    t.show();
    expect(t.loads()).toBe(1);
    expect(t.key()).toBe(AHREFS_ANALYTICS_KEY);
  });
});
