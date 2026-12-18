import { NextResponse, type NextRequest } from 'next/server';
import { brand } from '@/config/brand';
import { enforceApiCsrf } from '@/lib/csrf';
import { hostnameFromHostHeader, isLoopbackHostname } from '@/lib/csrf';
import { matchIndexNowKeyPath } from '@/lib/indexnow-key-file';
import { REQUEST_PATHNAME_HEADER } from '@/lib/auth/admin-return-path';
import { CONSENT_COOKIE, CONSENT_MIRROR_COOKIE, CONSENT_REGION_COOKIE } from '@/lib/consent';
import { updateSession } from '@/lib/supabase/middleware';
import { rateLimit, rateLimitShared, RATE_LIMITS } from '@/lib/rate-limit';
import { throttledCrawlerOf } from '@/lib/crawler-policy';
import { isKnownCitySlug } from '@/lib/pseo/city-data/city-slugs-edge';
import { fullTimeCityRedirectTarget } from '@/lib/pseo/full-time-city-redirect';
import { resolveStateSlug } from '@/lib/pseo/setting-state-config';
import { getAllMetroSlugs } from '@/lib/metro-data';
import { JOBS_TOP_SEGMENTS, isUnknownJobsTaxonomy } from '@/lib/pseo/jobs-segments-edge';
import { isCompanyProfileSlugShape } from '@/lib/company-slug';
// The dead-link half of canonicalActiveJobWhere, for the job-detail and
// company-profile 410 gates below. Plain integer constant;
// lib/active-job-filter.ts reaches @prisma/client through type-only imports,
// which the compiler erases.
import { DEAD_LINK_MISS_THRESHOLD } from '@/lib/active-job-filter';
import {
    LISTING_GATE_SELECT,
    NOT_A_PAID_POST_COPY_REST_FILTER,
    NOT_FOUND_REWRITE_PATH,
    cityGateLookup,
    cityGateVerdict,
    passesListingQuarantine,
    type ListingGateRow,
} from '@/lib/pseo/listing-gates-edge';
// Free copies of a confirmed employer's live paid post (lib/paid-post-twins.ts):
// the job gate below sends a copy's URL to that post.
import { TWIN_MARK_COLUMN, fetchTwinRedirect, twinRedirectUrl } from '@/lib/paid-post-twin-edge';
import { edgeDbSignal } from '@/lib/edge-db-timeout';
import {
    STATE_ELIGIBLE_CATEGORY_SLUGS,
    CITY_ELIGIBLE_CATEGORY_SLUGS,
} from '@/lib/pseo/taxonomy-registry';

// ── pSEO Taxonomy Allowlists (P1.2) ────────────────────────────────
// Used to detect structurally invalid pSEO URLs and return 410 instead of 404.
// 410 is a permanent-gone signal that Google de-indexes faster than 404.
//
// Slugs live in lib/pseo/taxonomy-registry.ts (single source of truth,
// drift-guarded against the physical app/jobs/ route folders):
//   - state-eligible: app/jobs/{taxonomy}/[state]/page.tsx routes (28 dirs)
//   - city-eligible:  app/jobs/{taxonomy}/city/[slug]/page.tsx routes (45 dirs)
//
// P4: both counts were stale and, between them, wrong in both directions —
// the comment read "13 dirs" / "28 dirs". Recounted against the working tree
// rather than trusted from either figure:
//   `ls -d app/jobs/*/city`              → 45, == ALL_CATEGORY_SLUGS.length,
//                                          and CITY_ELIGIBLE_CATEGORY_SLUGS is
//                                          literally ALL_CATEGORY_SLUGS.
//   `find app/jobs -maxdepth 2 -name '[state]' -type d`
//                                        → 30, minus the two NAMESPACE routes
//                                          (jobs/state/[state], jobs/locations/[state])
//                                        → 28, == STATE_ELIGIBLE_CATEGORY_SLUGS.length.
// These are load-bearing comments: this file 410s every pSEO URL outside the
// two sets, so a reader who trusts the counts mis-reads the blast radius of
// the gate. The registry — not this comment — remains the source of truth.
const STATE_ELIGIBLE_TAXONOMIES = new Set<string>(STATE_ELIGIBLE_CATEGORY_SLUGS);

const CITY_ELIGIBLE_TAXONOMIES = new Set<string>(CITY_ELIGIBLE_CATEGORY_SLUGS);

const METRO_SLUG_SET = new Set<string>(getAllMetroSlugs());

/**
 * Renders a styled HTML 410 Gone response that matches the site's
 * claymorphic design language. Self-contained — no external CSS, no
 * client JS — because middleware can't reach into the React tree, and
 * we still want a real HTTP 410 status (which Next.js Server Components
 * can't easily emit from a regular page render).
 *
 * Crawlers see the proper 410 + noindex; humans get a branded page
 * that doesn't feel like a bare 404 dump.
 */
function styled410(opts: {
    badge: string;
    heading: string;
    subtext: string;
    title?: string; // browser tab title
}): NextResponse {
    const tabTitle = opts.title ?? `${opts.badge} | ${brand.name}`;
    const safe = (s: string) => s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    // Brand wordmark (F2: no donor-brand hardcoding — everything derives
    // from config/brand.ts). Multi-word names italicize the trailing words
    // to match the site header's accent styling.
    const nameParts = brand.name.split(' ');
    const logoTextHtml = nameParts.length > 1
        ? `${safe(nameParts[0])} <span class="accent">${safe(nameParts.slice(1).join(' '))}</span>`
        : safe(brand.name);
    const logoInitial = safe(brand.name.charAt(0));

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${safe(tabTitle)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Lora:wght@600;700;800&display=swap">
<style>
  *,*::before,*::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    background: #F5F0EB;
    color: #1A2E35;
    font-family: 'Inter', system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
    line-height: 1.5;
    min-height: 100vh;
  }
  .header {
    max-width: 1360px; margin: 0 auto;
    padding: 24px 24px 0;
    display: flex; align-items: center; gap: 10px;
  }
  .logo-mark {
    width: 36px; height: 36px;
    background: linear-gradient(135deg,#BE185D,#9D174D);
    border-radius: 12px;
    display: inline-flex; align-items: center; justify-content: center;
    color: #fff; font-family: 'Lora', Georgia, serif; font-weight: 800;
    box-shadow: 4px 4px 10px rgba(190,24,93,0.25), inset 0 1px 0 rgba(255,255,255,0.25);
  }
  .logo-text {
    font-family: 'Lora', Georgia, serif;
    font-size: 20px; font-weight: 700; color: #3D2E24; letter-spacing: -0.01em;
  }
  .logo-text .accent { color: #BE185D; font-style: italic; font-weight: 600; }
  main {
    max-width: 720px; margin: 0 auto;
    padding: 60px 24px 80px;
  }
  .clay-card {
    background: #FFFFFF;
    border-radius: 24px;
    border: 1px solid rgba(255,255,255,0.5);
    box-shadow:
      8px 8px 20px rgba(0,0,0,0.06),
      -3px -3px 10px rgba(255,255,255,0.85),
      inset 1px 1px 2px rgba(255,255,255,0.6),
      inset -1px -1px 1px rgba(0,0,0,0.02);
  }
  .hero {
    padding: 48px 36px;
    text-align: center;
    margin-bottom: 24px;
  }
  .badge {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 7px 18px; border-radius: 999px;
    font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;
    background: linear-gradient(135deg,#6B7280,#4B5563);
    color: #fff;
    box-shadow: 0 4px 10px rgba(75,85,99,0.20), inset 0 1px 0 rgba(255,255,255,0.20);
  }
  h1 {
    font-family: 'Lora', Georgia, serif;
    font-size: 30px; font-weight: 800; line-height: 1.25;
    color: #1A2E35;
    margin: 22px 0 12px;
    letter-spacing: -0.5px;
  }
  .subtext {
    font-size: 15px; color: #6B7F8A;
    max-width: 520px; margin: 0 auto;
  }
  .cta-row {
    display: flex; justify-content: center; gap: 12px;
    margin-top: 28px; flex-wrap: wrap;
  }
  .cta-primary {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 13px 26px; border-radius: 14px;
    background: linear-gradient(135deg,#BE185D,#9D174D);
    color: #fff !important; font-size: 14px; font-weight: 700;
    text-decoration: none;
    border: 1px solid rgba(255,255,255,0.25);
    box-shadow: 4px 4px 12px rgba(190,24,93,0.30), inset 0 1px 0 rgba(255,255,255,0.20);
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }
  .cta-primary:hover { transform: translateY(-2px); box-shadow: 6px 6px 18px rgba(190,24,93,0.40), inset 0 1px 0 rgba(255,255,255,0.20); }
  .cta-ghost {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 13px 22px; border-radius: 14px;
    background: #F7FBF8; color: #1A2E35 !important;
    font-size: 14px; font-weight: 600; text-decoration: none;
    border: 1px solid rgba(213,232,224,0.55);
    box-shadow: 4px 4px 10px rgba(0,60,50,0.06), inset 0 1px 0 rgba(255,255,255,0.6);
    transition: transform 0.15s ease;
  }
  .cta-ghost:hover { transform: translateY(-2px); }
  .quick-grid {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 12px;
  }
  .quick-card {
    padding: 18px 16px; border-radius: 16px;
    background: #FFFFFF;
    border: 1px solid rgba(213,232,224,0.5);
    box-shadow: 4px 4px 12px rgba(0,60,50,0.05), inset 0 1px 0 rgba(255,255,255,0.6);
    text-decoration: none; color: inherit;
    display: block;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }
  .quick-card:hover {
    transform: translateY(-3px);
    box-shadow: 6px 6px 16px rgba(0,60,50,0.10), inset 0 1px 0 rgba(255,255,255,0.6);
  }
  .quick-label { font-size: 14px; font-weight: 700; color: #1A2E35; margin-bottom: 4px; }
  .quick-sub { font-size: 12px; color: #8A9BA6; }
  .quick-section-title {
    font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;
    color: #8A9BA6;
    margin: 0 0 16px; padding-left: 4px;
  }
  @media (max-width: 600px) {
    .hero { padding: 36px 24px; }
    h1 { font-size: 24px; }
    main { padding: 32px 16px 60px; }
  }
</style>
</head>
<body>
<header class="header">
  <a href="/" style="display:inline-flex;align-items:center;gap:10px;text-decoration:none;">
    <span class="logo-mark">${logoInitial}</span>
    <span class="logo-text">${logoTextHtml}</span>
  </a>
</header>
<main>
  <section class="clay-card hero">
    <span class="badge">${safe(opts.badge)}</span>
    <h1>${safe(opts.heading)}</h1>
    <p class="subtext">${safe(opts.subtext)}</p>
    <div class="cta-row">
      <a href="/jobs" class="cta-primary">Browse all ${safe(brand.niche.short)} jobs &rarr;</a>
      <a href="/" class="cta-ghost">Back to home</a>
    </div>
  </section>

  <p class="quick-section-title">Or explore by category</p>
  <div class="quick-grid">
    <a href="/jobs/remote" class="quick-card">
      <div class="quick-label">Remote jobs</div>
      <div class="quick-sub">Work from anywhere</div>
    </a>
    <a href="/jobs/telehealth" class="quick-card">
      <div class="quick-label">Telehealth</div>
      <div class="quick-sub">Virtual care roles</div>
    </a>
    <a href="/jobs/outpatient" class="quick-card">
      <div class="quick-label">Outpatient</div>
      <div class="quick-sub">Clinic-based roles</div>
    </a>
    <a href="/jobs/inpatient" class="quick-card">
      <div class="quick-label">Inpatient</div>
      <div class="quick-sub">Hospital settings</div>
    </a>
  </div>
</main>
</body>
</html>`;

    return new NextResponse(html, {
        status: 410,
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'X-Robots-Tag': 'noindex, nofollow',
            'Cache-Control': 'public, max-age=86400',
        },
    });
}

// Reusable 410 Gone response factory — kept as a thin wrapper so existing
// call sites that use a generic reason string still work without churn.
function gone410(reason: string): NextResponse {
    return styled410({
        badge: 'Page Removed',
        heading: 'This page is no longer available',
        subtext: reason,
        title: `Page Permanently Removed | ${brand.name}`,
    });
}

function removedJob410(): NextResponse {
    return styled410({
        badge: 'Position Removed',
        heading: 'This position is no longer available',
        subtext: `This job listing has been permanently removed. Hundreds of similar ${brand.niche.short} positions are open right now.`,
        title: `Position Removed | ${brand.name}`,
    });
}

/**
 * P10 not-found-status #1: the row exists but is outside the roles this board
 * lists (profession quarantine). Honest copy: it was never a listing here, so
 * it must not claim the position was filled or removed.
 */
function quarantinedJob410(): NextResponse {
    return styled410({
        badge: 'Not Listed',
        heading: `This role is not listed on ${brand.name}`,
        subtext: `This posting is outside the ${brand.niche.short} roles this board lists. Browse current ${brand.niche.short} openings instead.`,
        title: `Not Listed | ${brand.name}`,
    });
}

/**
 * P10 not-found-status #2: serve a known not-found URL through app/not-found.tsx
 * by rewriting to a path no route matches. Next renders the branded 404 with a
 * real 404 status, exactly as for any unmatched URL, instead of the segment's
 * bare `__next_error__` shell. Carries the site CSP and noindex.
 */
function notFoundRewrite(request: NextRequest, cspHeader: string): NextResponse {
    const target = request.nextUrl.clone();
    target.pathname = NOT_FOUND_REWRITE_PATH;
    target.search = '';
    // No explicit status: the unmatched render sets 404 itself, the same
    // path /foo/bar answers through.
    const response = NextResponse.rewrite(target);
    response.headers.set('Content-Security-Policy', cspHeader);
    response.headers.set('X-Robots-Tag', 'noindex, follow');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    return response;
}

/**
 * P10 not-found-status #2: whether /jobs/city/{slug} is a URL the city page
 * would notFound(). False (let the page render) for metro slugs, slugs this
 * gate does not model, missing Supabase env, and any failed lookup: the page
 * stays the authority whenever the evidence is incomplete.
 */
async function isKnownCityHubNotFound(slug: string): Promise<boolean> {
    const lookup = cityGateLookup(slug, (s) => METRO_SLUG_SET.has(s));
    if (!lookup) return false;

    const cacheKey = `city:${slug}`;
    const cached = cacheLookupGet(cacheKey);
    if (cached) return cached.gone;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.PROD_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.PROD_SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseKey) return false;

    try {
        const res = await fetch(`${supabaseUrl}/rest/v1/jobs?${lookup.query}`, {
            headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
            signal: edgeDbSignal(),
        });
        if (!res.ok) {
            console.error('[middleware:city-404] Supabase non-OK response', { status: res.status, slug });
            return false;
        }
        const rows: unknown = await res.json();
        if (!Array.isArray(rows)) return false;
        const gone = cityGateVerdict(lookup, rows as ListingGateRow[]) === 'not-found';
        cacheLookupSet(cacheKey, gone);
        return gone;
    } catch (err) {
        console.error('[middleware:city-404] DB check failed', {
            slug,
            error: err instanceof Error ? err.message : String(err),
        });
        return false;
    }
}

function unavailable503(): NextResponse {
    return new NextResponse(
        `<!DOCTYPE html><html><head><title>Service Unavailable</title></head><body><h1>503 Service Unavailable</h1><p>This URL's status could not be verified. Please retry.</p></body></html>`,
        {
            status: 503,
            headers: {
                'Content-Type': 'text/html',
                // No noindex here. A 503 is never indexed anyway, and on the
                // sister boards Google and Ahrefs both recorded the header
                // against live postings that timed out once ("Excluded by
                // 'noindex' tag" for URLs still in the sitemap). The status +
                // Retry-After is the whole message: try again later, nothing
                // is gone.
                // Retry in 5 minutes — long enough for transient DB outages to
                // clear, short enough that Googlebot doesn't park the URL.
                'Retry-After': '300',
                'Cache-Control': 'no-store',
            },
        }
    );
}

// ── Verified Search & AI Crawlers ─────────────────────────────────
// Allowlist of well-known crawlers that bypass per-IP rate limits.
// We trust the UA here because:
//   1. Vercel's Verified Bots feature reverse-DNS-validates these at the edge
//      before they even reach this middleware (when enabled).
//   2. Anyone spoofing these UAs from a non-verified IP gets caught by
//      Vercel's Bot Filter (low BotScore → challenge or block).
//   3. The rate limit is a backstop, not the primary defense — it's there
//      to throttle the long tail of unidentified scrapers.
const KNOWN_CRAWLER_UAS = [
    // Search engines
    /Googlebot/i,
    /Google-InspectionTool/i,
    /AdsBot-Google/i,
    /Mediapartners-Google/i,
    /Bingbot/i,
    /BingPreview/i,
    /DuckDuckBot/i,
    /Yandex(?:Bot|Images)/i,
    /Baiduspider/i,
    /Applebot/i,
    /Sogou/i,
    /Exabot/i,
    /facebot/i,
    // AI search & LLM crawlers
    /OAI-SearchBot/i,
    /GPTBot/i,
    /ChatGPT-User/i,
    /ClaudeBot/i,
    /anthropic-ai/i,
    /PerplexityBot/i,
    /Google-Extended/i,
    /Bytespider/i,
    /CCBot/i,
    /cohere-ai/i,
    /YouBot/i,
    /Diffbot/i,
    // Social / link-preview bots (legitimate, low volume)
    /facebookexternalhit/i,
    /LinkedInBot/i,
    /Twitterbot/i,
    /Slackbot/i,
    /Discordbot/i,
    /WhatsApp/i,
    /TelegramBot/i,
    /Pinterest/i,
    /redditbot/i,
    // First-party maintenance tooling (e.g. scripts/verify-and-prepare-removal.ts).
    // Allowlisted to bypass rate limits on legitimate self-crawls; this UA
    // is set explicitly by our own scripts so spoofing it from outside gains
    // nothing but pages anyone can already see. Both sides (this allowlist
    // and the crons/scripts that send the UA) read brand.indexerUserAgent
    // so they can never drift apart. Metachars are escaped so a fork's UA
    // value can never accidentally widen the crawler allowlist.
    new RegExp(brand.indexerUserAgent.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
];

function isKnownCrawler(ua: string): boolean {
    if (!ua) return false;
    return KNOWN_CRAWLER_UAS.some((p) => p.test(ua));
}

// ── In-process cache for middleware DB lookups ─────────────────────
// H7 fix: every /jobs/<uuid> and /companies/<slug> request was making
// a Supabase REST round-trip BEFORE the Next.js ISR cache layer ran.
// At 10k+ bot req/hr that's 10k+ uncached fetches per hour AND a chunk
// of the Supabase connection quota. Most of those requests are for the
// same handful of recently-deleted URLs.
//
// This cache holds a small LRU-shaped map of `lookupKey → { gone, expiresAt }`
// per Vercel function instance. Cold-start = cold cache; warm instances
// answer in microseconds. 60s TTL means a recent 410 ruling stays sticky
// for 60s — long enough to absorb a crawl burst, short enough that
// re-publishing a job becomes visible within a minute.
const MIDDLEWARE_CACHE_TTL_MS = 60_000;
const MIDDLEWARE_CACHE_MAX = 500;

interface CachedLookup {
    gone: boolean;
    /** Why a gone ruling was made, so a cached hit serves the same copy. */
    reason?: 'quarantined';
    /** A live ruling on a free copy of a paid post: the post's path the URL redirects to. */
    redirectTo?: string;
    expiresAt: number;
}

const middlewareLookupCache = new Map<string, CachedLookup>();

function cacheLookupGet(key: string): CachedLookup | null {
    const entry = middlewareLookupCache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
        middlewareLookupCache.delete(key);
        return null;
    }
    // Bump recency by re-inserting (Map iteration order = insertion).
    middlewareLookupCache.delete(key);
    middlewareLookupCache.set(key, entry);
    return entry;
}

function cacheLookupSet(key: string, gone: boolean, reason?: CachedLookup['reason'], redirectTo?: string): void {
    if (middlewareLookupCache.size >= MIDDLEWARE_CACHE_MAX) {
        // Evict oldest (insertion-order first key).
        const oldest = middlewareLookupCache.keys().next().value;
        if (oldest !== undefined) middlewareLookupCache.delete(oldest);
    }
    middlewareLookupCache.set(key, {
        gone,
        ...(reason ? { reason } : {}),
        ...(redirectTo ? { redirectTo } : {}),
        expiresAt: Date.now() + MIDDLEWARE_CACHE_TTL_MS,
    });
}

/**
 * A free copy of a confirmed employer's live paid post sends its visitor to
 * that post. Temporary (307) on purpose: the mark lifts when the paid post
 * ends, and a cached permanent redirect would outlive it.
 */
function paidTwinRedirect(request: NextRequest, path: string): NextResponse {
    return NextResponse.redirect(twinRedirectUrl(path, request.url), 307);
}

// ── Strict-Consent Regions ─────────────────────────────────────────
// Countries with explicit opt-in laws (GDPR / UK GDPR / FADP / CASL+PIPEDA /
// LGPD / Privacy Act). Visitors from these regions get the consent banner
// and analytics defaults to denied. Everyone else (US, etc.) gets implied
// consent — analytics auto-granted, no banner — with footer-level opt-out.
const STRICT_CONSENT_COUNTRIES = new Set([
    // EU 27
    'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR',
    'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK',
    'SI', 'ES', 'SE',
    // EEA non-EU
    'NO', 'IS', 'LI',
    // UK
    'GB',
    // Switzerland (FADP)
    'CH',
    // Canada (CASL + PIPEDA)
    'CA',
    // Brazil (LGPD)
    'BR',
    // Australia (Privacy Act)
    'AU',
]);

// ── Host canonicalisation (TECH-02, CS-04) ───────────────────────────
// The production deployment also answers on its Vercel project alias
// (<project>.vercel.app) and on each production deployment URL, and until
// this block every one of them served the whole site as an indexable
// duplicate of the canonical host. rel=canonical already pointed at the
// canonical host, but Google ranks a redirect above rel=canonical, so a
// production request on any *.vercel.app host is now a permanent 308 to
// the same path and query on brand.baseUrl.
//
// WHAT IS NEVER REDIRECTED. Machine callers reach the deployment host
// directly: Vercel cron and the batch dispatcher (/api/cron/*), Inngest
// (/api/inngest), Stripe and other webhooks (/api/webhooks/*), and Vercel's
// own /_vercel/* and /.well-known/* traffic. Vercel cron does not follow
// redirects and a webhook sender may not either, so every /api path is
// exempt, with the framework prefixes beside it. The
// matcher below already skips static assets, robots.txt and sitemap.xml; on
// the alias those stay 200 and name only canonical-host URLs, which is
// harmless and keeps the alias crawlable enough for Googlebot to see the
// page redirects.
//
// WHY IT CANNOT LOOP. It redirects only a host ending in .vercel.app, only to
// the hostname in brand.baseUrl (config, never an env override that could be
// set to the alias), and stands down when that hostname is the request host
// or is itself a .vercel.app host. The target therefore never matches the
// rule again. It also stands down when NEXT_PUBLIC_BASE_URL is set to a
// different host than brand.baseUrl: that deployment says it lives somewhere
// else (a fork serving from its alias before its domain is live), and
// redirecting it to a domain it does not serve would take it offline.
//
// PREVIEWS. A preview deployment is also a .vercel.app host, but it is not a
// duplicate of production and must never redirect there. Every preview
// response instead carries X-Robots-Tag: noindex, nofollow (applied in
// middleware() below, over whatever the pipeline set). robots.txt stays
// crawlable on purpose: a robots.txt block would hide the noindex from
// Google. Keep Vercel Deployment Protection on for previews as well.
const CANONICAL_BASE = new URL(brand.baseUrl);
const CANONICAL_HOSTNAME = CANONICAL_BASE.hostname.toLowerCase();
const VERCEL_DEPLOYMENT_HOST_SUFFIX = '.vercel.app';
const HOST_REDIRECT_EXEMPT_PREFIXES: readonly string[] = ['/api/', '/_next/', '/_vercel/', '/.well-known/'];
const PREVIEW_ROBOTS_HEADER = 'noindex, nofollow';

function isHostRedirectExemptPath(pathname: string): boolean {
    return pathname === '/api' || HOST_REDIRECT_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/** True unless NEXT_PUBLIC_BASE_URL names a host other than brand.baseUrl's. */
function deploymentServesCanonicalHost(): boolean {
    const configured = process.env.NEXT_PUBLIC_BASE_URL;
    if (!configured) return true;
    try {
        return new URL(configured).hostname.toLowerCase() === CANONICAL_HOSTNAME;
    } catch {
        return false;
    }
}

/** The 308 to the canonical host for a production *.vercel.app request, else null. */
function canonicalHostRedirect(request: NextRequest): NextResponse | null {
    if (process.env.VERCEL_ENV !== 'production') return null;
    const host = hostnameFromHostHeader(request.headers.get('host'));
    if (!host || !host.endsWith(VERCEL_DEPLOYMENT_HOST_SUFFIX)) return null;
    if (host === CANONICAL_HOSTNAME || CANONICAL_HOSTNAME.endsWith(VERCEL_DEPLOYMENT_HOST_SUFFIX)) return null;
    if (!deploymentServesCanonicalHost()) return null;
    const { pathname, search } = request.nextUrl;
    if (isHostRedirectExemptPath(pathname)) return null;
    return NextResponse.redirect(`${CANONICAL_BASE.origin}${pathname}${search}`, 308);
}

// Edge-cache directives for listing pages (M-03; see the CDN-Cache-Control
// block at the end of routeRequest). Page 1 of a listing is held for an hour
// and served stale for a day while it revalidates. Page 1 of the /jobs board
// itself is held for a minute and served stale for up to an hour while it
// revalidates: with steady traffic a new posting shows within about a minute,
// and after a quiet spell the first visitor gets the older copy while the edge
// fetches a fresh one. Any other crawler-fetched listing view is held for an
// hour (five minutes until 2026-11-23): crawlers walk every ?page=N, and each
// miss renders the listing again.
const LISTING_FIRST_PAGE_EDGE_CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400';
const JOBS_BOARD_EDGE_CACHE = 'public, s-maxage=60, stale-while-revalidate=3600';
const CRAWLER_LISTING_EDGE_CACHE = 'public, s-maxage=3600, stale-while-revalidate=3600';
// City and state listings (/jobs/state/{x}, /jobs/{category}/{state},
// /jobs/{category}/city/{slug} and the other /jobs/{a}/{b}... paths) are held
// for 12 hours, every page of them, so each one renders about twice a day
// instead of every hour. Cost cut, 2026-12-01: these pages read ?page, so
// their own `revalidate` never applies and every edge miss is a full render.
// New or closed jobs reach them within about 13 hours (12 plus the stale
// window); the job pages themselves keep their own 410 gate and ISR.
const CITY_STATE_LISTING_EDGE_CACHE = 'public, s-maxage=43200, stale-while-revalidate=3600';

/** True for a listing two or more levels under /jobs (a city or state page). */
function isCityOrStateListingPath(pathname: string): boolean {
    return /^\/jobs\/[^/]+\/[^/]+/.test(pathname);
}

// Directory hubs outside /jobs that read ?page, so they render per request
// like the /jobs listings, and whose HTML reads no cookie or header (M-03:
// /companies and /blog page 1 measured 'private, no-store' with a slow cold
// render). Exact paths only: a company profile or a blog post is its own
// route with its own caching, and /companies/{slug} keeps its 410 gate above.
const EDGE_CACHED_HUB_PATHS: ReadonlySet<string> = new Set(['/companies', '/blog']);

// ── AI app machine endpoints (lib/mcp) ───────────────────────────────
// The MCP endpoint, the OAuth token, registration and revocation endpoints
// and their metadata documents are called by Claude's and ChatGPT's servers
// with bearer tokens, never by a browser session. They skip everything below:
// the host redirect (Claude drops the Authorization header on a redirect),
// the Supabase session refresh, the consent cookies (a Set-Cookie on every
// MCP call), the site CSP and the listing rate limits (the handlers carry
// their own). /oauth/authorize, the consent page /oauth/consent and the
// decision it posts to (/api/oauth/decision) are NOT here: a person's browser
// opens them, and they need the session and the site CSP with
// frame-ancestors 'none'.
const AI_APP_MACHINE_PATHS: readonly string[] = [
    '/mcp',
    '/oauth/token',
    '/oauth/register',
    '/oauth/revoke',
    '/.well-known/oauth-authorization-server',
    '/.well-known/oauth-protected-resource',
    '/.well-known/openai-apps-challenge',
];

function isAiAppMachinePath(pathname: string): boolean {
    return AI_APP_MACHINE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
    if (isAiAppMachinePath(request.nextUrl.pathname)) {
        const passthrough = NextResponse.next();
        passthrough.headers.set('X-Robots-Tag', 'noindex, nofollow');
        return passthrough;
    }

    const hostRedirect = canonicalHostRedirect(request);
    if (hostRedirect) return hostRedirect;

    const response = await routeRequest(request);
    if (process.env.VERCEL_ENV === 'preview') {
        response.headers.set('X-Robots-Tag', PREVIEW_ROBOTS_HEADER);
    }
    return response;
}

async function routeRequest(request: NextRequest): Promise<NextResponse> {
    const url = request.nextUrl.clone();
    const pathname = url.pathname;

    // ── CSRF Gate for State-Changing API Routes (B98) ─────────────────
    // Centralized Origin/Referer verification for every POST/PUT/PATCH/
    // DELETE under /api/*. Previously only 6 routes called verifyCsrf()
    // themselves; the other ~90 mutation routes relied on SameSite cookie
    // behavior alone. Enforcing here protects new routes by default.
    // Bearer-token requests (extension JWT, cron secrets) and signature-
    // verified endpoints (/api/webhooks/*, /api/inngest) are exempted
    // inside enforceApiCsrf — see lib/csrf.ts for the full design note.
    if (pathname.startsWith('/api/')) {
        const csrfError = enforceApiCsrf(request);
        if (csrfError) return csrfError;
    }

    // ── IndexNow key file (P10 platform-routing-db #2) ────────────────
    // Answered here for the exact key path only. It used to be a catch-all
    // single-segment Route Handler (app/[indexnow]/route.ts) whose notFound()
    // turned every unknown top-level URL into a 0-byte 404. Runs before the
    // case-fold redirect so a mixed-case key is served verbatim.
    if (request.method === 'GET' || request.method === 'HEAD') {
        const indexNowKey = matchIndexNowKeyPath(pathname, process.env);
        if (indexNowKey) {
            return new NextResponse(indexNowKey, {
                headers: {
                    'Content-Type': 'text/plain; charset=utf-8',
                    'X-Content-Type-Options': 'nosniff',
                    'Cache-Control': 'public, max-age=3600',
                },
            });
        }
    }

    // ── Request pathname for server layouts (P10 platform-routing-db #6) ──
    // Layouts cannot read the URL, so guards such as app/admin/layout.tsx
    // lost the deep link when bouncing a signed-out visitor to /login.
    // ALWAYS overwrite, so a client-sent value can never reach a layout.
    // updateSession() forwards these request headers via
    // NextResponse.next({ request }). Consumers must still validate it
    // (it only ever feeds a same-site ?next= return path).
    request.headers.set(REQUEST_PATHNAME_HEADER, pathname);

    // ── Trailing Slash Stripping (MUST run before the 410 gates) ─────
    // Fixes "Duplicate, Google chose different canonical than user" GSC issue.
    // /jobs/remote/ and /jobs/remote are the same page but different URLs.
    // Enforce no-trailing-slash for all non-root paths.
    //
    // SEO fix (B26): this block and the case-fold below used to run AFTER
    // the 410 gates. A mixed-case or trailing-slash variant of a perfectly
    // valid page (/jobs/Remote, /jobs/state/Florida, /companies/Acme-X)
    // failed the case-sensitive allowlist/DB lookups and was served
    // 410 + noindex instead of the correct 301 to its canonical form.
    // Normalize first; the 410 gates below then only ever see canonical
    // lowercase, no-trailing-slash paths.
    if (pathname !== '/' && pathname.endsWith('/')) {
        url.pathname = pathname.slice(0, -1);
        return NextResponse.redirect(url, 301);
    }

    // ── URL Case Normalization (MUST run before the 410 gates) ───────
    // GSC Fix: /jobs/Remote and /jobs/remote are different URLs to Google.
    // 301 redirect any path containing uppercase letters to its lowercase
    // equivalent. Excludes _next/ paths and API routes with tokens.
    if (/[A-Z]/.test(pathname) && !pathname.startsWith('/_next')) {
        url.pathname = pathname.toLowerCase();
        return NextResponse.redirect(url, 301);
    }

    // ── 410 Gone for Deleted/Expired Job URLs ─────────────────────────
    // GSC Fix: Returns HTTP 410 for job detail pages where the job no longer
    // exists or is unpublished. This tells Google to permanently de-index
    // the URL and stop wasting crawl budget recrawling it.
    // Previously returned 404 (via notFound()) which Google keeps recrawling.
    if (pathname.startsWith('/jobs/') && pathname.split('/').length === 3) {
        const slug = pathname.split('/')[2];
        // Only check job detail pages (slugs ending with a UUID)
        const uuidMatch = slug.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i);
        if (uuidMatch) {
            const jobId = uuidMatch[1];
            const cacheKey = `job:${jobId}`;
            const cached = cacheLookupGet(cacheKey);
            if (cached?.gone) {
                return cached.reason === 'quarantined' ? quarantinedJob410() : removedJob410();
            }
            if (cached?.redirectTo) {
                return paidTwinRedirect(request, cached.redirectTo);
            }
            // Cached "live" result short-circuits the DB call entirely.
            if (cached && !cached.gone) {
                // Fall through to normal pipeline — page handler will serve.
            } else try {
                // Lightweight edge-compatible check via Supabase REST API
                const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.PROD_SUPABASE_URL;
                const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.PROD_SUPABASE_SERVICE_ROLE_KEY;
                if (supabaseUrl && supabaseKey) {
                    const res = await fetch(
                        `${supabaseUrl}/rest/v1/jobs?id=eq.${jobId}&select=id,is_published,expires_at,health_consecutive_missing,${TWIN_MARK_COLUMN},${LISTING_GATE_SELECT}`,
                        {
                            headers: {
                                'apikey': supabaseKey,
                                'Authorization': `Bearer ${supabaseKey}`,
                            },
                            // A slow database used to hold the request (and a
                            // crawler) until the platform limit. Now a lookup
                            // past EDGE_DB_TIMEOUT_MS throws into the catch
                            // below and answers 503 with Retry-After at once.
                            signal: edgeDbSignal(),
                        }
                    );
                    if (res.ok) {
                        const rows = await res.json();
                        // #1 fix: gone if the row is absent, unpublished, OR expired
                        // BY DATE while still is_published=true. The old check looked
                        // at is_published only, so date-expired jobs fell through to
                        // the page route, which renders a 200 soft-404 ("Position
                        // Filled" body). Listings/sitemaps already exclude expired
                        // jobs, so a 410 on the detail URL is consistent.
                        //
                        // Expired-job contract (B31): THIS gate is the authoritative
                        // response — real HTTP 410 — whenever the Supabase env vars
                        // are configured. app/jobs/[slug]/page.tsx getJob() MIRRORS
                        // the same predicate (unpublished OR date-expired) and
                        // renders a noindexed "Position Filled" shell as the
                        // fallback when this gate can't run (pages can't emit a
                        // real 410 status). Change the predicate in BOTH places;
                        // tests/regressions/seo-sitemaps-middleware.test.ts and
                        // seo-sitemaps-page-schema.test.ts pin the two halves.
                        //
                        // Dead link (CS-06): source presence counts the ingest runs
                        // in a row whose feed no longer lists the job
                        // (health_consecutive_missing). At DEAD_LINK_MISS_THRESHOLD
                        // the sitemaps already drop it (activeIndexableJobWhere), and
                        // the page must stop presenting it as open too: the posting
                        // is gone at its source, so it answers 410 like an expired
                        // job, and deindex-expired sends Google its URL_DELETED.
                        const row = rows[0];
                        const dateExpired = !!row?.expires_at && new Date(row.expires_at).getTime() < Date.now();
                        const deadLink = typeof row?.health_consecutive_missing === 'number'
                            && row.health_consecutive_missing >= DEAD_LINK_MISS_THRESHOLD;
                        if (rows.length === 0 || !row.is_published || dateExpired || deadLink) {
                            cacheLookupSet(cacheKey, true);
                            return removedJob410();
                        }
                        // P10 not-found-status #1: a published, unexpired row the
                        // profession quarantine rejects (non-NP professionClass, or
                        // an unclassified non-NP title) is not a listing on this
                        // board. The page's PUBLISHED_LISTING_WHERE fetch misses it
                        // and calls notFound(), but that route streams behind
                        // loading.tsx, so the status was already a cached 200
                        // (soft 404). Rule here with the same GLOBAL_EXCLUSIONS.
                        if (passesListingQuarantine(row) === false) {
                            cacheLookupSet(cacheKey, true, 'quarantined');
                            return quarantinedJob410();
                        }
                        // A free copy of a confirmed employer's live paid post
                        // (lib/paid-post-twins.ts) sends the visitor to that post,
                        // while it stays live past this ruling's cache window. A
                        // failed lookup lets the copy's own page render.
                        const twinPath = row.shadowed_by_job_id
                            ? await fetchTwinRedirect({
                                supabaseUrl,
                                supabaseKey,
                                twinId: row.shadowed_by_job_id,
                                validUntil: Date.now() + MIDDLEWARE_CACHE_TTL_MS,
                            })
                            : null;
                        if (twinPath) {
                            cacheLookupSet(cacheKey, false, undefined, twinPath);
                            return paidTwinRedirect(request, twinPath);
                        }
                        // Live — cache the negative so subsequent requests skip the round-trip.
                        cacheLookupSet(cacheKey, false);
                    } else {
                        // Supabase responded with non-2xx — log so we can detect index/quota issues.
                        // Do NOT cache the result; transient failures must be retried.
                        console.error('[middleware:job-410] Supabase non-OK response', { status: res.status, jobId });
                    }
                }
            } catch (err) {
                // GSC Fix: always fail closed when DB check throws. Previously
                // this gated 503 on UA (crawlers only) and let real users
                // through to the page handler — that split is textbook
                // cloaking (different status code per UA on the same URL) and
                // risks a Google manual action regardless of intent. 503 +
                // Retry-After is honest for everyone; Supabase incidents are
                // rare and brief, and the alternative (serving 200 on a
                // possibly-deleted job) is a worse soft-404 trap.
                console.error('[middleware:job-410] DB check failed', {
                    jobId,
                    error: err instanceof Error ? err.message : String(err),
                });
                return unavailable503();
            }
        } else if (isUnknownJobsTaxonomy(slug, JOBS_TOP_SEGMENTS)) {
            // S1: a no-UUID /jobs/<slug> that isn't a known taxonomy/namespace
            // route is a guessed/garbage URL. Return 410 — consistent with every
            // other invalid /jobs/* URL above — instead of the page route's
            // soft-404 (HTTP 200 + "Page Not Found" body), which Google indexes
            // and recrawls far more aggressively than a clean 410.
            return styled410({
                badge: 'Page Not Found',
                heading: 'This page does not exist',
                subtext: `The page you are looking for is not here. It may have moved or it may never have existed. Browse current ${brand.niche.short} openings instead.`,
                title: `Page Not Found | ${brand.name}`,
            });
        }
    }

    // ── 410 Gone for Empty Company Pages ──────────────────────────────
    // Companies that exist in the DB but currently have 0 active published
    // jobs were returning 404 via notFound(). Crawlers (AhrefsBot, Bingbot)
    // keep retrying these. Return 410 instead so they de-index permanently.
    // DB stores normalizedName with spaces; the slug arrives as %20-encoded
    // and Next.js path matching is case-sensitive on byte values, so we
    // decode before querying.
    //
    // L-01 (indexing audit): profile URLs are display-name slugs
    // (lib/company-slug.ts), and normalized_name evidence says nothing about
    // them. /companies/one-medical matches no normalized_name row, and
    // /companies/davita (live "DaVita", normalized_name "da-vita") matches a
    // dormant variant row spelled "Davita". A slug with the display-name
    // shape is therefore left to the page, which serves the live profile,
    // 308s an old slug to the current one, or 404s. Only a slug that can
    // never be a display-name slug (the percent-encoded space form the old
    // sitemap emitted, mixed case, other characters) keeps the 410 gate.
    if (pathname.startsWith('/companies/') && pathname.split('/').length === 3) {
        const rawSlug = pathname.split('/')[2];
        let decodedSlug: string;
        try {
            decodedSlug = decodeURIComponent(rawSlug);
        } catch {
            decodedSlug = rawSlug;
        }
        if (rawSlug && rawSlug.length > 0 && !isCompanyProfileSlugShape(decodedSlug)) {
            // H7 fix: hot company URLs (one per AhrefsBot crawl burst) get
            // served from the in-process cache after the first miss. 60s TTL
            // is fine — if jobs ARE added for a previously-empty company,
            // they appear within a minute.
            const cacheKey = `company:${decodedSlug}`;
            const cached = cacheLookupGet(cacheKey);
            if (cached?.gone) {
                return gone410(`No employer page exists for "${decodedSlug}".`);
            }
            if (cached && !cached.gone) {
                // Cached "live" — skip DB round-trips entirely.
                // Falls through to the rest of the pipeline.
            } else try {
                const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.PROD_SUPABASE_URL;
                const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.PROD_SUPABASE_SERVICE_ROLE_KEY;
                if (supabaseUrl && supabaseKey) {
                    // Look up by normalized_name; PostgREST needs URL-encoded value.
                    const lookup = encodeURIComponent(decodedSlug);
                    const res = await fetch(
                        `${supabaseUrl}/rest/v1/companies?normalized_name=eq.${lookup}&select=id`,
                        {
                            headers: {
                                'apikey': supabaseKey,
                                'Authorization': `Bearer ${supabaseKey}`,
                            },
                            signal: edgeDbSignal(),
                        }
                    );
                    if (res.ok) {
                        let rows = await res.json();
                        // SEO fix (B30): rows inserted before the normalizer
                        // went kebab-case still hold the legacy space form
                        // ("life stance"). A hyphenated slug that reaches
                        // this gate (only one that fails the display-name
                        // shape) is also tried in that space form, so the
                        // gate never 410s a row the page can still resolve.
                        let lookupDefinitive = true;
                        if (rows.length === 0 && decodedSlug.includes('-')) {
                            const legacyLookup = encodeURIComponent(decodedSlug.replace(/-/g, ' '));
                            const legacyRes = await fetch(
                                `${supabaseUrl}/rest/v1/companies?normalized_name=eq.${legacyLookup}&select=id`,
                                {
                                    headers: {
                                        'apikey': supabaseKey,
                                        'Authorization': `Bearer ${supabaseKey}`,
                                    },
                                    signal: edgeDbSignal(),
                                }
                            );
                            if (legacyRes.ok) {
                                rows = await legacyRes.json();
                            } else {
                                // Transient failure — never 410 on incomplete
                                // evidence. Fall through to the page handler.
                                lookupDefinitive = false;
                                console.error('[middleware:company-410] Supabase non-OK on legacy-slug lookup', {
                                    status: legacyRes.status,
                                    rawSlug,
                                });
                            }
                        }
                        if (rows.length > 0) {
                            const companyId = rows[0].id;
                            // Count active published jobs for this company.
                            //
                            // The predicate must be `canonicalActiveJobWhere`
                            // (lib/canonical-counts.ts) — the one the sitemap's
                            // company block and the profile page's own 404 gate
                            // both read — or this gate rules on a different
                            // inventory than the page it is protecting. Three
                            // clauses make that up, and this edge context gets
                            // each of them a different way:
                            //
                            //   1. is_published                → a REST filter.
                            //   2. unexpired, where NULL means ACTIVE          → a
                            //      REST `or=`. The pre-V1 filter (`expires_at=
                            //      gt.now`) EXCLUDED null-expiry rows, so a company
                            //      whose active jobs all had null expiry was
                            //      sitemap-listed yet 410'd here.
                            //   3. not a repeated dead link, and not vetoed by
                            //      GLOBAL_EXCLUSIONS                → the dead-link
                            //      counter is one more REST filter, but the
                            //      quarantine is a set of case-insensitive title
                            //      patterns with rescue signals that PostgREST
                            //      cannot express without re-implementing (and
                            //      therefore eventually mis-copying) lib/filters.ts.
                            //
                            // So clause 3's quarantine half is evaluated the way
                            // the job and city gates above already evaluate it:
                            // fetch the rows with LISTING_GATE_SELECT and run the
                            // real GLOBAL_EXCLUSIONS over them in memory. Without
                            // clauses 3 a company whose only remaining "active"
                            // rows were dead links or quarantined non-NP titles
                            // passed this gate and then 404'd on the page — the
                            // "Submitted URL returns 404" class this block exists
                            // to remove.
                            //
                            // The fetch is bounded, and a full page of rows is not
                            // proof of absence, so a 410 is ruled only when the
                            // result is short of the cap (every matching row was
                            // seen) and none of those rows passes the quarantine.
                            const ACTIVE_JOB_FETCH_LIMIT = 100;
                            const nowIso = new Date().toISOString();
                            const activeExpiry = `or=(expires_at.is.null,expires_at.gt.${encodeURIComponent(nowIso)})`;
                            const deadLinkGate = `health_consecutive_missing=lt.${DEAD_LINK_MISS_THRESHOLD}`;
                            // canonicalActiveJobWhere also hides free copies of a
                            // live paid post (lib/paid-post-twins.ts), so this does.
                            const countRes = await fetch(
                                `${supabaseUrl}/rest/v1/jobs?company_id=eq.${companyId}&is_published=eq.true&${NOT_A_PAID_POST_COPY_REST_FILTER}&${activeExpiry}&${deadLinkGate}&select=${LISTING_GATE_SELECT}&limit=${ACTIVE_JOB_FETCH_LIMIT}`,
                                {
                                    headers: {
                                        'apikey': supabaseKey,
                                        'Authorization': `Bearer ${supabaseKey}`,
                                    },
                                    signal: edgeDbSignal(),
                                }
                            );
                            if (countRes.ok) {
                                const jobRows: ListingGateRow[] = await countRes.json();
                                // `!== false`, not `=== true`: passesListingQuarantine
                                // returns null when a future exclusion reads a column
                                // this select does not carry, and an unevaluable
                                // quarantine must never turn into a 410 on a company
                                // whose page renders. Standing down costs a soft 404
                                // at worst; guessing costs a live employer its URL.
                                const servable = jobRows.filter(
                                    (jobRow) => passesListingQuarantine(jobRow) !== false,
                                ).length;
                                const sawEveryRow = jobRows.length < ACTIVE_JOB_FETCH_LIMIT;
                                if (servable === 0 && sawEveryRow) {
                                    cacheLookupSet(cacheKey, true);
                                    return styled410({
                                        badge: 'No Open Positions',
                                        heading: 'This employer has no current openings',
                                        subtext: `This company does not have any active ${brand.niche.short} openings right now. Browse positions from other employers below.`,
                                        title: `No Open Positions | ${brand.name}`,
                                    });
                                }
                                // Live company with jobs — cache so the next
                                // crawler hit skips both Supabase round-trips.
                                cacheLookupSet(cacheKey, false);
                            }
                        } else if (lookupDefinitive) {
                            // GSC Fix (P2.4): company slug doesn't match any Company.normalizedName
                            // at all (in either kebab or legacy space form — B30).
                            // Pre-Mar-19, the sitemap regex-slugified Job.employer strings
                            // and submitted them as /companies/{slug}; many didn't match a real
                            // Company row → ~2,000+ zombie URLs in Google's index that 404'd.
                            // Returning 410 here de-indexes them in days vs months for 404s.
                            cacheLookupSet(cacheKey, true);
                            return gone410(`No employer page exists for "${decodedSlug}".`);
                        }
                    }
                }
            } catch (err) {
                // Same rationale as the job-410 handler above: fail closed
                // for everyone. Cloaking (UA-conditional 503) is a worse
                // SEO risk than brief unavailability during DB hiccups.
                console.error('[middleware:company-410] DB check failed', {
                    rawSlug,
                    error: err instanceof Error ? err.message : String(err),
                });
                return unavailable503();
            }
        }
    }

    // ── 410 Gone for Structurally Invalid pSEO URLs (P1.2) ────────────
    // Google's index still holds tens of thousands of legacy programmatic URLs
    // (e.g. /jobs/va/city/{nonexistent-slug}, /jobs/{old-taxonomy}/{state}) from
    // pre-quality-gate sitemap submissions. The page handlers return 404 via
    // notFound(), but 404 keeps Google re-crawling for months. 410 tells Google
    // "permanently gone, drop now" and de-indexes within days.
    //
    // We only 410 URLs that are *structurally invalid* — slugs/taxonomies that
    // can never resolve to a real page. Empty-but-structurally-valid pages
    // (e.g. /jobs/remote/florida with 0 jobs today) stay at the page-level 404
    // since they may legitimately come back when new jobs are posted.
    let cityNotFound = false;
    if (pathname.startsWith('/jobs/')) {
        const segs = pathname.split('/').filter(Boolean); // ['jobs', ...]
        // Rank audit 2026-12-04 B5: /jobs/full-time/city/{x} is the city page
        // twice; a permanent redirect to the city's local page.
        const fullTimeCityTarget = fullTimeCityRedirectTarget(pathname);
        if (fullTimeCityTarget) {
            const url = request.nextUrl.clone();
            url.pathname = fullTimeCityTarget;
            url.search = '';
            return NextResponse.redirect(url, 308);
        }
        // /jobs/state/{x} — state listing
        if (segs.length === 3 && segs[1] === 'state') {
            if (!resolveStateSlug(segs[2])) {
                return gone410(`No ${brand.niche.short} listings exist for the state "${segs[2]}".`);
            }
        }
        // /jobs/metro/{x} — metro landing page
        else if (segs.length === 3 && segs[1] === 'metro') {
            if (!METRO_SLUG_SET.has(segs[2])) {
                return gone410(`No metro landing page exists for "${segs[2]}".`);
            }
        }
        // /jobs/{cat}/{x} — category × state (only some taxonomies have state pages)
        //
        // P7 runtime fix D2: 'locations' is a NAMESPACE segment
        // (/jobs/locations/[state] is the per-state city directory this
        // file's own header comment promises to exclude — see
        // JOBS_NAMESPACE_SEGMENTS in lib/pseo/taxonomy-registry.ts), but
        // it was missing from this exclusion list, so all 51 state
        // directories fell through to the "unknown taxonomy" gone410()
        // below while the live /jobs/locations hub linked straight to
        // them. 'state' never reaches this branch (handled above);
        // 'city'/'metro'/'edit'/'locations'/'easy-apply' must all be skipped
        // here: a namespace's own route answers for what lies under it.
        else if (segs.length === 3 && segs[1] !== 'city' && segs[1] !== 'metro' && segs[1] !== 'edit' && segs[1] !== 'locations' && segs[1] !== 'easy-apply') {
            const cat = segs[1];
            const tail = segs[2];
            // Skip job-detail pages (slug ends in UUID) — handled by job-detail 410 block above
            const isJobDetail = /[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(tail);
            if (!isJobDetail) {
                if (STATE_ELIGIBLE_TAXONOMIES.has(cat)) {
                    // Valid state-eligible taxonomy — tail must be a real state slug.
                    if (!resolveStateSlug(tail)) {
                        return gone410(`No ${brand.niche.short} listings exist for "${cat}" in "${tail}".`);
                    }
                } else if (CITY_ELIGIBLE_TAXONOMIES.has(cat)) {
                    // City-only taxonomy used in state-shaped URL — invalid shape.
                    return gone410(`The URL pattern /jobs/${cat}/${tail} is not a valid listing (use /jobs/${cat}/city/{slug}).`);
                } else {
                    // Unknown taxonomy entirely — never a valid page.
                    return gone410(`The category "${cat}" is not a recognized ${brand.niche.short} listing.`);
                }
            }
        }
        // /jobs/{cat}/city/{slug} — category × city
        else if (segs.length === 4 && segs[2] === 'city') {
            const cat = segs[1];
            const slug = segs[3];
            if (!CITY_ELIGIBLE_TAXONOMIES.has(cat)) {
                return gone410(`The category "${cat}" is not a recognized ${brand.niche.short} city listing.`);
            }
            if (!isKnownCitySlug(slug)) {
                return gone410(`No ${brand.niche.short} city page exists for "${slug}".`);
            }
        }
        // /jobs/city/{slug} — generic city listing
        // No structural 410: the page does ambiguous-slug DB resolution
        // (e.g., "virginia-beach" without state code → 308 to "virginia-beach-va"),
        // so an unknown slug is a 404, not a permanent gone.
        //
        // P10 not-found-status #2: the page's own notFound() (unknown city, or
        // below its MIN_JOBS gate) answers 404 with the bare __next_error__
        // shell on this on-demand ISR route. Rule here with the page's own
        // predicates (lib/pseo/listing-gates-edge.ts) and rewrite a known
        // not-found to the branded app/not-found.tsx. Only a complete,
        // successful lookup rules; any failure lets the page render.
        else if (segs.length === 3 && segs[1] === 'city' && (request.method === 'GET' || request.method === 'HEAD')) {
            cityNotFound = await isKnownCityHubNotFound(segs[2]);
        }
    }

    // ── Content-Security-Policy ───────────────────────────────────────
    // P10 platform-routing-db #7: loopback by exact hostname. The old
    // `host.includes('localhost')` missed 127.0.0.1 / [::1] (so the CSP
    // added upgrade-insecure-requests and local client fetches failed with
    // ERR_SSL_PROTOCOL_ERROR) and matched any host merely containing the
    // word, e.g. localhost.attacker.example.
    const isLocalhost = isLoopbackHostname(hostnameFromHostHeader(request.headers.get('host')));

    // P7 runtime fix D1: the per-request CSP nonce is GONE — it could
    // never work on this app. ~164 routes are prerendered/ISR: their HTML
    // is generated at build/revalidate time and served from cache, and
    // Next.js bakes nonce-less inline RSC flight scripts
    // (`self.__next_f.push(...)`) into that HTML. A fresh per-request
    // nonce in the header can never match scripts inside cached static
    // HTML — and per the CSP spec, the mere PRESENCE of a nonce makes
    // browsers ignore 'unsafe-inline'. Result (runtime-verified): every
    // prerendered page threw dozens of "Refused to execute inline script"
    // violations, an uncaught "Error: Connection closed." pageerror, and
    // never hydrated — every client component (1099 calculator, specialty
    // quiz, all interactivity) was inert. Nonce CSPs are only viable when
    // every page is dynamically rendered (the Next.js CSP docs say
    // exactly this), and this board deliberately keeps its pSEO surface
    // static/ISR for DB-pool survival. Do NOT reintroduce a nonce (or a
    // hash — the flight payload differs per page and per revalidation,
    // and middleware never sees the HTML) without moving the whole app to
    // dynamic rendering first.
    //
    // Scripts: 'self' + 'unsafe-inline' + explicit hosts. 'unsafe-inline'
    // is what lets the framework's inline flight/hydration scripts run.
    // We still do NOT use 'strict-dynamic' — the host whitelist keeps
    // blocking third-party script SOURCES an XSS might inject. Residual,
    // consciously accepted gap: CSP no longer blocks injected *inline*
    // scripts; React's output escaping + lib/sanitize.ts remain the
    // primary XSS defenses (documented in docs/compliance-audit.md #20).
    //
    // Styles: 'unsafe-inline' is kept because Next.js (App Router +
    // Turbopack) injects runtime style elements that cannot be nonced.
    // Removing it breaks the app. Documented as residual gap.
    //
    // script-src-elem / style-src-elem / style-src-attr are explicit
    // because some browsers (Safari) treat the unprefixed directive
    // differently for inline vs external resources.
    const cspDirectives = [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com https://js.stripe.com",
        "script-src-elem 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com https://js.stripe.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "style-src-attr 'unsafe-inline'",
        // GA4: Google's Tag Manager CSP guide lists the wildcard hosts, which
        // cover the regional collection endpoints (region1.google-analytics.com,
        // region1.analytics.google.com) a hit can be sent to.
        "img-src 'self' data: blob: https://*.supabase.co https://lh3.googleusercontent.com https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com https://*.googletagmanager.com",
        "font-src 'self' https://fonts.gstatic.com",
        "connect-src 'self' https://*.supabase.co https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://www.googletagmanager.com https://*.googletagmanager.com https://api.resend.com https://*.upstash.io https://api.stripe.com",
        "frame-src 'self' https://js.stripe.com https://www.youtube.com",
        "media-src 'self' https://*.supabase.co",
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ];

    // Only upgrade insecure requests in production (breaks localhost fetch)
    if (!isLocalhost) {
        cspDirectives.push("upgrade-insecure-requests");
    }

    const cspHeader = cspDirectives.join('; ');

    if (cityNotFound) {
        return notFoundRewrite(request, cspHeader);
    }

    // ── Trailing-slash + case normalization moved ABOVE the 410 gates ─
    // (B26) — see the top of this function. Keeping the section marker here
    // so readers scanning the redirect pipeline know where they went.

    // ── Page=1 Stripping ─────────────────────────────────────────────
    // GSC Fix: /jobs/remote?page=1 is a duplicate of /jobs/remote.
    // Strip ?page=1 to consolidate canonical authority.
    if (url.searchParams.get('page') === '1') {
        url.searchParams.delete('page');
        return NextResponse.redirect(url, 301);
    }

    // ── UTM Parameter Stripping ──────────────────────────────────────
    // Google Jobs appends ?utm_source=google_jobs_apply&utm_campaign=...
    // to job URLs, creating ~800+ duplicate pages in GSC.
    // Strip all utm_* params and 301 redirect to the clean URL.
    const paramsToRemove: string[] = [];

    url.searchParams.forEach((_value, key) => {
        if (key.toLowerCase().startsWith('utm_')) {
            paramsToRemove.push(key);
        }
    });

    if (paramsToRemove.length > 0) {
        // Capture attribution BEFORE we strip it from the URL. The widget appends
        // utm_source=widget&utm_campaign=pd-{program} for Program-Director
        // attribution, but the SEO strip+301 would destroy it before any client
        // analytics runs. Stash source/campaign in a short-lived first-party
        // cookie so attribution survives the redirect while the URL stays clean.
        const utmSource = url.searchParams.get('utm_source');
        const utmCampaign = url.searchParams.get('utm_campaign');
        const utmMedium = url.searchParams.get('utm_medium');
        paramsToRemove.forEach(key => url.searchParams.delete(key));
        const redirectRes = NextResponse.redirect(url, 301);
        if (utmSource || utmCampaign || utmMedium) {
            redirectRes.cookies.set(
                'pmhnp_attribution',
                JSON.stringify({ source: utmSource, campaign: utmCampaign, medium: utmMedium }),
                { path: '/', sameSite: 'lax', secure: !isLocalhost, maxAge: 60 * 30 },
            );
        }
        return redirectRes;
    }

    // ── Company URL Normalization ─────────────────────────────────────
    // DB stores Company.normalizedName with spaces. Both spaced and %20-encoded
    // URLs already resolve correctly via Next.js param decoding, so we leave
    // those alone. We only normalize uppercase here (handled by case-fold below).

    // ── Junk URL Cleanup ──────────────────────────────────────────────
    // Redirect only specific garbage paths that got crawled to homepage
    // NOTE: Do NOT use broad regex here — /_next/data/ starts with non-letter
    // and would get caught, breaking Next.js client-side navigation.
    const junkPaths = ['/$', '/&', '/year', '/undefined', '/null', '/%24', '/%26'];
    if (junkPaths.includes(pathname)) {
        url.pathname = '/';
        return NextResponse.redirect(url, 301);
    }

    // GSC Fix: Catch malformed job URLs with "undefined" in the slug
    // These generate 404s in GSC (e.g., /jobs/undefined-undefined-GUID)
    if (pathname.startsWith('/jobs/undefined') || pathname.startsWith('/jobs/null')) {
        url.pathname = '/jobs';
        return NextResponse.redirect(url, 301);
    }

    // ── Per-IP Rate Limiting on Public Listing Paths ─────────────────
    // Anti-scraping defense for our highest-value public pages. Verified
    // crawlers (Googlebot, GPTBot, etc.) bypass the limit. Real users
    // browse 5–30 pages/min — well under the thresholds. Anything
    // hitting these limits is mass-scraping our job catalog.
    //
    // Edge cases:
    //   - GET only (POSTs go through their own API rate limits)
    //   - Skipped on _next/data/ JSON fetches (handled by Next.js itself)
    const userAgent = request.headers.get('user-agent') || '';

    // ── Throttled crawlers: one cap per crawler, shared by its IPs ───
    // Owner decisions 2026-11-17 (Meta's AI crawler) and 2026-11-19
    // (ShapBot), lib/crawler-policy.ts: they crawl from many IPs, so the
    // per-IP limits below never bind, and their bursts re-rendered job pages
    // faster than the database pool could serve them. Past the cap they get
    // 429 with Retry-After; robots.txt (never matched by this middleware)
    // also asks them for a Crawl-delay.
    const throttledCrawler = request.method === 'GET' ? throttledCrawlerOf(userAgent) : null;
    if (throttledCrawler) {
        const limited = await rateLimitShared(`crawler:${throttledCrawler}`, RATE_LIMITS.throttledCrawler);
        if (limited) return limited;
    }

    const isCrawler = isKnownCrawler(userAgent);
    if (
        request.method === 'GET' &&
        !isCrawler &&
        !pathname.startsWith('/_next/')
    ) {
        let limitConfig: { limit: number; windowSeconds: number } | null = null;
        let limitKey = '';

        if (pathname.startsWith('/jobs/') && pathname.split('/').length === 3) {
            // Job detail: /jobs/[slug]
            limitConfig = RATE_LIMITS.publicDetail;
            limitKey = 'public:job-detail';
        } else if (pathname === '/jobs' || pathname.startsWith('/jobs/')) {
            // Job listings + faceted listings (/jobs/remote, /jobs/full-time, etc.)
            limitConfig = RATE_LIMITS.publicListing;
            limitKey = 'public:job-listing';
        } else if (pathname.startsWith('/companies/')) {
            limitConfig = RATE_LIMITS.publicCompany;
            limitKey = 'public:company';
        }

        if (limitConfig) {
            const limited = await rateLimit(request, limitKey, limitConfig);
            if (limited) return limited;
        }
    }

    // Refresh the Supabase session (keeps auth cookies alive)
    const response = await updateSession(request);

    // Set the CSP header.
    // Skip CSP injection for routes that self-manage a route-specific policy:
    //   /api/email-preview — inline polling script that resizes iframes
    //   /widget            — iframe-embeddable jobs widget; needs
    //                        `frame-ancestors *.edu` instead of `'none'`
    //
    // ISR fix F5 → P7 runtime fix D1: there is no nonce at all anymore.
    // F5 stopped forwarding it via an x-nonce header (the root layout
    // used to read it with headers(), which opted every route into
    // dynamic rendering and silently disabled all ISR). D1 then removed
    // the nonce from the CSP header itself, because a per-request nonce
    // can never match the nonce-less inline RSC flight scripts baked into
    // prerendered/ISR HTML — it blocked hydration on every static page
    // (see the CSP comment block above). The header is now identical for
    // every request, which also makes it safe to cache alongside the
    // static HTML it protects.
    const skipCsp =
      request.nextUrl.pathname.startsWith('/api/email-preview') ||
      request.nextUrl.pathname.startsWith('/widget');
    if (!skipCsp) {
      response.headers.set('Content-Security-Policy', cspHeader);
    }

    // ── GPC / DNT Privacy Signals ────────────────────────────────────
    // CCPA/CPRA legally requires honoring Global Privacy Control.
    // We honor DNT as best practice. Both signals = auto-opt-out of
    // analytics/advertising consent. We expose the signal as a non-
    // HttpOnly cookie so client components can auto-deny without a
    // round-trip, and as a request header for SSR awareness.
    const gpc = request.headers.get('sec-gpc') === '1';
    const dnt = request.headers.get('dnt') === '1';
    if (gpc || dnt) {
        const signal = gpc ? 'gpc' : 'dnt';
        response.headers.set('x-privacy-signal', signal);
        // Refreshed each request so disabling the browser flag clears it
        // on the next navigation. Not HttpOnly — the consent banner needs
        // to read it client-side. Not Secure-only because dev runs http.
        response.cookies.set('pmhnp_privacy_signal', signal, {
            path: '/',
            sameSite: 'lax',
            secure: !isLocalhost,
            maxAge: 60 * 60 * 24 * 30, // 30 days
        });
    } else {
        // Clear stale cookie if user disabled the browser signal
        if (request.cookies.get('pmhnp_privacy_signal')) {
            response.cookies.delete('pmhnp_privacy_signal');
        }
    }

    // ── Consent Region (geo-targeted defaults) ───────────────────────
    // Vercel injects x-vercel-ip-country on every request in production.
    // Strict regions get opt-in (banner + denied defaults). Everyone else
    // gets implied consent (no banner, analytics auto-granted, ads denied).
    // Default to 'strict' when the country is unknown (dev / proxy / VPN
    // edge cases) so we fail safe toward stronger consent.
    const country = (
        request.headers.get('x-vercel-ip-country') ||
        request.headers.get('cf-ipcountry') ||
        ''
    ).toUpperCase();
    const region = country && !STRICT_CONSENT_COUNTRIES.has(country)
        ? 'implied'
        : 'strict';
    response.headers.set('x-consent-region', region);
    // Skip the per-request consent-region cookie for known crawlers. Bots never
    // see the banner or run analytics, so they don't need it — and a Set-Cookie
    // header makes the response un-cacheable at the CDN. Dropping it lets crawler
    // responses on public listing pages be edge-cached (see the CDN-Cache-Control
    // block below), so a Googlebot crawl burst hits the CDN instead of
    // re-rendering (and re-running ~10+ DB queries) on every URL. Safe because
    // the region is read CLIENT-SIDE from this cookie (lib/consent.ts
    // getConsentRegion) and the SSR HTML itself is geo-neutral.
    //
    // M-03 (indexing audit): for users the cookie is written only when the
    // browser does not already hold this region. An unchanged cookie is not
    // re-sent, so a returning visitor's listing response carries no
    // Set-Cookie and can be edge-cached (see the CDN-Cache-Control block
    // below). The cookie lasts 1 day from its last write; once it expires,
    // the next request writes it again.
    if (!isCrawler) {
        if (request.cookies.get(CONSENT_REGION_COOKIE)?.value !== region) {
            response.cookies.set(CONSENT_REGION_COOKIE, region, {
                path: '/',
                sameSite: 'lax',
                secure: !isLocalhost,
                maxAge: 60 * 60 * 24, // 1 day from the last write
            });
        }

        // ── Consent Mirror (ISR fix F5) ──────────────────────────────
        // The authoritative consent cookie is HttpOnly (audit gap #19 —
        // XSS can't flip the recorded choice; writes only via
        // POST /api/consent). The root layout used to read it with
        // cookies(), which disabled ISR app-wide. Instead, mirror its
        // value into a non-HttpOnly cookie each request so the client
        // consent boundary (components/consent/*) can initialize from
        // document.cookie. Read-only convenience state: tampering with
        // the mirror only affects that browser's own GA defaults, never
        // the server-side record. Crawler responses stay Set-Cookie-free
        // (see the consent-region rationale above) so they remain
        // CDN-cacheable. The mirror is written only when it differs from
        // the authoritative value (M-03), so an unchanged choice adds no
        // Set-Cookie either.
        const consentValue = request.cookies.get(CONSENT_COOKIE)?.value;
        if (consentValue) {
            if (request.cookies.get(CONSENT_MIRROR_COOKIE)?.value !== consentValue) {
                response.cookies.set(CONSENT_MIRROR_COOKIE, consentValue, {
                    path: '/',
                    sameSite: 'lax',
                    secure: !isLocalhost,
                    // Lasts 1 day from its last write, like the region
                    // cookie. Once it expires, or the choice changes, the
                    // next request writes it again.
                    maxAge: 60 * 60 * 24,
                });
            }
        } else if (request.cookies.get(CONSENT_MIRROR_COOKIE)) {
            // Consent was cleared (DELETE /api/consent) — drop the stale
            // mirror so the banner re-prompts with a clean slate.
            response.cookies.delete(CONSENT_MIRROR_COOKIE);
        }
    }

    // ── CORS Headers for API Routes ──────────────────────────────────
    // Restrict cross-origin API access to only our own domain.
    // Without this, any website can fetch our API and scrape data.
    //
    // SEO Fix M7: added `Vary: Origin` header (defense-in-depth).
    // Without it, a shared cache (Vercel edge / CDN) could serve a
    // response generated for origin A back to origin B because the cache
    // key didn't include the Origin header. With it, caches keep separate
    // entries per origin. The origin allowlist below is the actual
    // security boundary; Vary just hardens the cache layer.
    if (pathname.startsWith('/api/')) {
        const origin = request.headers.get('origin');
        const allowedOrigins = [
            brand.baseUrl,
            `https://www.${brand.domain}`,
            process.env.NEXT_PUBLIC_BASE_URL,
            'http://localhost:3000',
            'http://localhost:3001',
        ].filter(Boolean);

        if (origin && allowedOrigins.includes(origin)) {
            response.headers.set('Access-Control-Allow-Origin', origin);
        }
        response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        response.headers.set('Access-Control-Max-Age', '86400');
        // Append (not set) to preserve any existing Vary value from the
        // upstream response.
        const existingVary = response.headers.get('Vary');
        response.headers.set(
            'Vary',
            existingVary && !existingVary.toLowerCase().includes('origin')
                ? `${existingVary}, Origin`
                : existingVary ?? 'Origin',
        );
    }

    // ── Additional Security Headers ──────────────────────────────────
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    // ── REMOVED: Middleware Canonical URL Header ──────────────────────
    // Previously set Link: <canonical>; rel="canonical" HTTP header on every
    // response. REMOVED because it caused 7,236 "Duplicate without canonical"
    // GSC errors. The middleware stripped query params, so /jobs?page=2 and
    // /jobs?sort=newest both got canonical=/jobs — making Google see thousands
    // of "duplicate" pages. All pages already set canonical correctly via
    // alternates.canonical in generateMetadata(). The double signal (HTTP header
    // + HTML tag) was causing conflicts where Google chose its own canonical (617 pages).

    // ── Noindex for Robots.txt-Blocked Paths ────────────────────────
    // GSC Fix: robots.txt only prevents CRAWLING, not INDEXING.
    // Google can still index URLs from internal links even without crawling.
    // Adding X-Robots-Tag: noindex ensures these pages are dropped from the index.
    const noindexPaths = [
        '/login', '/signup', '/forgot-password', '/reset-password',
        '/saved', '/settings', '/email-preferences', '/success',
        '/post-job/checkout', '/post-job/preview',
        '/job-alerts/manage', '/job-alerts/unsubscribe',
        '/unauthorized', '/unsubscribe', '/messages', '/my-applications',
        // The AI app sign-in: app/oauth/authorize and the consent page app/oauth/consent.
        '/oauth',
    ];
    // SEO Fix: include the BARE prefix as well as `prefix/`. Previously
    // `pathname.startsWith('/dashboard/')` failed to match `/dashboard` exactly,
    // so app/dashboard/page.tsx (and app/admin/page.tsx) returned 200 with no
    // X-Robots-Tag — leaking user-private surfaces into Google's index.
    const hasNoindexPrefix = (prefix: string) =>
        pathname === prefix || pathname.startsWith(prefix + '/');
    const isNoindexPath = noindexPaths.some(p => pathname === p || pathname.startsWith(p + '/'))
        || hasNoindexPrefix('/employer')
        || hasNoindexPrefix('/admin')
        || hasNoindexPrefix('/dashboard')
        || hasNoindexPrefix('/auth')
        || pathname.startsWith('/jobs/edit/')
        || (pathname.startsWith('/api/') && !pathname.startsWith('/api/og') && !pathname.startsWith('/api/sitemaps'));
    if (isNoindexPath) {
        response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    }

    // GSC Fix (P3.5): noindex any paginated view (?page=2 or higher).
    // Many category landing pages were missing the page > 1 noindex in their
    // generateMetadata() — instead of editing 14 separate files, set the
    // header globally here. The earlier middleware block already 301-redirects
    // ?page=1 to the bare URL, so this only fires for legitimate page > 1.
    // Use 'noindex, follow' (NOT nofollow) so PageRank flows through to the
    // jobs/companies linked from the paginated view.
    const pageParam = request.nextUrl.searchParams.get('page');
    if (pageParam && pageParam !== '1') {
        const pageNum = parseInt(pageParam, 10);
        if (Number.isFinite(pageNum) && pageNum >= 2) {
            response.headers.set('X-Robots-Tag', 'noindex, follow');
        }
    }

    // ── Edge-cache public pSEO listing pages for crawlers ────────────
    // These listing pages render dynamically (they read ?page), so each hit
    // runs ~10+ DB queries. A Googlebot crawl across many of them can exhaust
    // the DB connection pool and start returning 5xx — which is the thing that
    // actually hurts SEO (crawl errors + wasted crawl budget).
    //
    // For CRAWLERS ONLY (real users keep fresh, per-request responses with their
    // consent cookie), cache the rendered HTML at Vercel's edge for a few
    // minutes. Crawler responses carry no Set-Cookie (consent block above), so
    // the CDN will cache them; `CDN-Cache-Control` controls the edge cache only,
    // not the browser. Listings stay at most ~5 min stale (fine — jobs don't
    // change second-by-second).
    //
    // Job-detail pages are excluded because they are covered by ISR
    // (`export const revalidate = 86400` in app/jobs/[slug]/page.tsx).
    // That ISR is only REAL while TWO conditions hold:
    //   1. the root layout stays free of Dynamic APIs — a single
    //      headers()/cookies() read in app/layout.tsx opts every route
    //      into dynamic rendering (ISR fix F5, see app/layout.tsx);
    //   2. the page EXPORTS generateStaticParams — P7 runtime fix D3:
    //      `revalidate` alone on a dynamic segment without a
    //      generateStaticParams export does NOT enable ISR; Next renders
    //      every hit fully dynamically (`private, no-cache, no-store`,
    //      0.5–5.6 s of DB work per request — runtime-verified). The
    //      detail pages now export `generateStaticParams() { return [] }`
    //      to opt into on-demand static generation, guarded by
    //      tests/regressions/p7-runtime-isr-static-params.test.ts.
    // If either condition ever has to break, extend this crawler cache to
    // job-detail URLs instead. NOTE: confirm in prod by checking the
    // response headers / `x-vercel-cache` on a pSEO URL with a crawler UA.
    //
    // M-03 (indexing audit): page 1 of /jobs/{category}, /jobs/state/*,
    // /jobs/{setting}/{state} and /jobs/{category}/city/* renders per request
    // because it reads ?page, so the ISR revalidate on those routes never
    // applies and a cold render took 1.2 to 3.3 s. Page 1 is therefore held at
    // the edge for an hour and served stale for up to a day while it
    // revalidates, for every user agent. The response HTML is user-neutral
    // (the root layout reads no cookies or headers), and a response that
    // sets a cookie (a first visit, a consent change or a Supabase session
    // refresh) is never marked cacheable for a user. ?page=1 already 301s to
    // the bare URL, so no page param means page 1. Deeper pages keep the
    // short crawler-only cache. Job-detail URLs stay out (isJobDetailUrl), so
    // the 410 gate above is untouched.
    //
    // 2026-11-18: page 1 of the /jobs board itself (any filters, no ?page)
    // follows the same rule with a one-minute window (JOBS_BOARD_EDGE_CACHE).
    // It was the one listing still rendered on every visit, about 10 queries
    // each time (176 renders in 70 minutes of production traffic), and its
    // HTML is just as user-neutral: app/jobs/page.tsx reads only the URL and
    // the database. The short window keeps the busiest listing close to live
    // while people browse (JOBS_BOARD_EDGE_CACHE covers the quiet-spell case),
    // and the page answers 500, never a storable 200, when a database read
    // fails (tests/regressions/jobs-board-db-failure.test.ts).
    //
    // The same page-1 rule covers the /companies and /blog hubs
    // (EDGE_CACHED_HUB_PATHS): they read ?page too, and their HTML is just
    // as user-neutral. Their deeper pages get the crawler-only cache like
    // any other paginated listing.
    const isJobDetailUrl =
        /\/jobs\/[^/]*[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(pathname);
    const isEdgeCachedHub = EDGE_CACHED_HUB_PATHS.has(pathname);
    const isJobsBoard = pathname === '/jobs';
    const isEdgeCacheCandidate =
        request.method === 'GET' &&
        !isNoindexPath &&
        !isJobDetailUrl &&
        (isJobsBoard || pathname.startsWith('/jobs/') || isEdgeCachedHub);
    const isListingFirstPage = !pageParam;
    const isCityOrStateListing = isCityOrStateListingPath(pathname);
    if (isEdgeCacheCandidate && isListingFirstPage && (isCrawler || !response.headers.has('set-cookie'))) {
        const firstPageCache = isJobsBoard
            ? JOBS_BOARD_EDGE_CACHE
            : isCityOrStateListing
              ? CITY_STATE_LISTING_EDGE_CACHE
              : LISTING_FIRST_PAGE_EDGE_CACHE;
        response.headers.set('CDN-Cache-Control', firstPageCache);
    } else if (isEdgeCacheCandidate && isCrawler) {
        response.headers.set('CDN-Cache-Control', isCityOrStateListing ? CITY_STATE_LISTING_EDGE_CACHE : CRAWLER_LISTING_EDGE_CACHE);
    }

    return response;
}

export const config = {
    matcher: [
        /*
         * Match all routes except:
         * - _next/static (static files)
         * - _next/image (image optimization)
         * - favicon.ico, sitemap.xml, robots.txt
         * - Public assets
         */
        '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)',
    ],
};

