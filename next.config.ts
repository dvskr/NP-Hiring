import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

const nextConfig: NextConfig = {
  // Webpack is used by default (Turbopack is opt-in in Next.js 16)
  // This ensures compatibility with @react-pdf/renderer

  // Performance optimizations
  compress: true,
  poweredByHeader: false,
  // /sitemap.xml queries active jobs, state hubs, cities, metros, and companies
  // concurrently with 470+ other static pages during Vercel builds; give static
  // generation enough headroom so /sitemap.xml never aborts at the 60s default.
  staticPageGenerationTimeout: 180,

  // Hide the Next.js dev indicator (the small "N" badge that appears in the
  // bottom-left during `npm run dev`). Only affects dev mode — production
  // never renders it. It was sitting on top of the mobile BottomNav and
  // looked like an extra menu item, which confused everyone during the
  // mobile audit. No impact on dev tooling — build errors still show in
  // the terminal and the Vercel overlay.
  devIndicators: false,

  // Native/WASM packages that must not be bundled by Turbopack
  serverExternalPackages: ['@resvg/resvg-js', '@napi-rs/canvas', 'pdf-parse'],

  // Vercel's serverless bundler doesn't trace pdfjs-dist's worker file
  // by default. lib/resume-parser.ts uses `disableWorker: true` so this
  // isn't strictly required at the moment, but tracing the file keeps
  // the resume-parse route working if a future version of pdf-parse
  // re-enables the worker without us noticing.
  outputFileTracingIncludes: {
    '/api/resume/parse': [
      './node_modules/pdf-parse/**/*',
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/legacy/build/pdf.mjs',
    ],
    // The autofill resume extractor execFile()s scripts/extract-pdf-text.js in a
    // child Node process at runtime (process.cwd()/scripts/...). Vercel's nft
    // bundler can't see that string path, so without these includes the script
    // — and the pdf-parse it requires — are absent from the deployed function
    // and extraction silently returns '' in production.
    '/api/autofill/extract-resume-sections': [
      './scripts/extract-pdf-text.js',
      './node_modules/pdf-parse/**/*',
    ],
    // lib/blog-mdx-posts.ts reads content/blog with fs at runtime, and a
    // failed read returns no posts: the authored guides would drop out of
    // the blog, every list that links them and the sitemap at once. The
    // folder is small, so every route carries it rather than relying on the
    // tracer to follow a path built from process.cwd().
    '/**': ['./content/blog/**/*'],
  },

  // Image optimization
  images: {
    formats: ['image/webp'],
    qualities: [75, 85, 90, 95],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [128, 256, 384, 512],
    // SEO Fix H2: bumped from 30d → 1y. The hero LCP image is served by
    // Supabase with `Cache-Control: no-cache`, but next/image's `/_next/image`
    // proxy honors `minimumCacheTTL` regardless of upstream headers — so by
    // raising this we keep the optimized variant immutable for a year on
    // the Vercel CDN regardless of Supabase's bucket headers. The audit
    // identified this as a high-impact LCP/CWV win.
    minimumCacheTTL: 31536000, // 1 year
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        pathname: '/**',
      },
      // Public storage objects only. A signed link (/object/sign/...) expires
      // on purpose, profile photos above all (lib/avatar-url.ts); let through
      // here, anyone holding one could have its image cached at a
      // /_next/image address for minimumCacheTTL, a year.
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },

  // Compiler optimizations. removeConsole applies to server code too, not
  // only the browser bundle, so stripping every call left production with no
  // error or warning lines at all: lib/logger.ts and every catch block wrote
  // nothing to the Vercel logs. error and warn stay; log, info and debug go.
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },

  // Blocking metadata for every user agent, so <title>, the canonical and the
  // robots tag are always in <head>. By default Next streams metadata to every
  // agent outside its short HTML-limited list, which leaves out plain
  // Googlebot. Every listing hub reads ?page, so it renders per request, and
  // when generateMetadata lost the race with the shell the tags could land in
  // a hidden <div> in <body>, where Google ignores a canonical. ISR pages are
  // unaffected: their metadata resolves before the HTML is cached. A regex
  // that matches everything, rather than a list of crawlers, because a list
  // would replace Next's own one (Bingbot, Twitterbot and the rest) instead of
  // adding to it, and because middleware holds page 1 of /jobs at the edge
  // for every visitor: a crawler-only rule would let a visitor's streamed copy
  // be the one a crawler is served. The cost is that a per-request page sends
  // its first byte once its metadata resolves; the body waits on the same
  // listing facts, so its content arrives no later.
  htmlLimitedBots: /.*/,

  // Experimental features for better performance
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],

    // Build-time prerender F6: `next build` spawns ~cpu-count export workers,
    // and each worker prerenders up to `staticGenerationMaxConcurrency`
    // (default 8) pages at once. Every page render borrows from lib/prisma.ts's
    // pg Pool, which is deliberately capped at max=2 per process for the
    // Vercel-serverless/PgBouncer EMAXCONN reasons documented there. 8 in-flight
    // pages × several parallel queries each, queued on 2 connections with a 10s
    // connectionTimeoutMillis, starves the pool — the first prod build died with
    // "timeout exceeded when trying to connect" on /salary-guide/[state] after
    // ~200 pages. Cap in-flight pages per worker at the pool size so the queue
    // can't outrun the connections, and retry a failed page before failing the
    // whole build (remote pooler latency spikes are transient).
    staticGenerationMaxConcurrency: 2,
    staticGenerationRetryCount: 3,
  },

  // Headers for caching and security
  async headers() {
    return [
      {
        // Security headers for all routes
        source: '/(.*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
          },
          // SEO Fix L3: COOP `same-origin-allow-popups` provides cross-origin
          // isolation against XS-Leak attacks (e.g. Spectre-like timing
          // attacks via window.opener). `allow-popups` is intentional —
          // strict `same-origin` would break OAuth redirect popups.
          // COEP intentionally NOT set: requires CORP/CORS headers on every
          // third-party asset (Supabase images, Google Fonts, GA, etc.) and
          // breaks the embed flow without significant rework. Revisit when
          // image optimization is fully self-hosted.
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
          // CSP is set dynamically in middleware.ts with per-request nonce
        ],
      },
      {
        // A file, by its extension: the dot keeps page addresses that end in
        // these letters out (every .../new-mexico ends in "ico").
        source: '/(.*)\\.(svg|jpg|png|webp|ico|woff2)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },

  // SEO: 301 redirects to consolidate cannibalized pages
  async redirects() {
    return [
      // Consolidate salary content — 3 pages were splitting 708 impressions
      {
        source: '/blog/pmhnp-salary-guide-2026',
        destination: '/salary-guide',
        permanent: true,
      },
      {
        source: '/blog/average-pmhnp-salary-by-state-2026-real-numbers',
        destination: '/salary-guide',
        permanent: true,
      },
      // Rank audit 2026-12-04 B18: the highest-paying-specialties post and the
      // specialty salary hub answered one search; the post's sourced sections
      // now live on the hub.
      {
        source: '/blog/highest-paying-np-specialties',
        destination: '/salary-guide/specialty',
        permanent: true,
      },
      // Consolidate new-grad job routes
      {
        source: '/new-grad',
        destination: '/jobs/new-grad',
        permanent: true,
      },
      // Crawler-discovered URL pattern that never existed; canonical route is /jobs/city/[slug]
      {
        source: '/jobs/locations/city/:slug',
        destination: '/jobs/city/:slug',
        permanent: true,
      },
      // P3 #9: three city slugs shipped with the diacritic DELETED instead of
      // folded, because the dead cities.ts generator stripped non-[a-z0-9]
      // before any Unicode normalization:
      //   La Cañada Flintridge, CA → la-caada-flintridge-ca
      //   Cañon City, CO           → caon-co
      //   Española, NM             → espaola-nm
      // scripts/repair-city-slug-diacritics.ts rewrote them to the folded form,
      // which also drops the old spellings out of the middleware allowlist
      // (lib/pseo/city-data/city-slugs-edge.ts) — so without these three the old
      // URLs would start answering 410 and any that Google indexed would lose
      // their equity instead of handing it to the repaired URL. We cannot know
      // whether they have traffic, so the redirect is mandatory, not optional.
      //
      // Category × city ONLY. The generic /jobs/city/<slug> route is deliberately
      // NOT redirected: it does not read the dataset at all — it rebuilds a city
      // NAME out of the slug and matches that against the DB `city` column, which
      // misses for the old AND the new spelling alike. Redirecting there would
      // point a 404 at another 404, the one irreversible version of this mistake
      // (same lesson as the temporary-307 note at the bottom of this block).
      // Pinned by tests/regressions/p3-city-slug-integrity.test.ts.
      {
        source: '/jobs/:category/city/la-caada-flintridge-ca',
        destination: '/jobs/:category/city/la-canada-flintridge-ca',
        permanent: true,
      },
      {
        source: '/jobs/:category/city/caon-co',
        destination: '/jobs/:category/city/canon-city-co',
        permanent: true,
      },
      {
        source: '/jobs/:category/city/espaola-nm',
        destination: '/jobs/:category/city/espanola-nm',
        permanent: true,
      },
      // Bots invent /salary-guide/city/<slug>; canonical content lives at /salary-guide
      {
        source: '/salary-guide/city/:slug*',
        destination: '/salary-guide',
        permanent: true,
      },
      // Legacy/expected /register path → canonical /signup
      {
        source: '/register',
        destination: '/signup',
        permanent: true,
      },
      // Common URL-guessing → canonical paths.
      // Footer links are correct, but users (and crawlers) often guess
      // shorter/simpler URLs. Without these, /states, /employers, /alerts
      // fall through to a 404 — better to 301 to the real page.
      {
        source: '/states',
        destination: '/jobs/locations',
        permanent: true,
      },
      {
        source: '/locations',
        destination: '/jobs/locations',
        permanent: true,
      },
      {
        source: '/employers',
        destination: '/for-employers',
        permanent: true,
      },
      {
        source: '/alerts',
        destination: '/job-alerts',
        permanent: true,
      },
      // Donor-era interview article → this board's interview pillar.
      // The old destination ('...-2026') was a donor slug that exists
      // nowhere in this board's content, so this redirect landed on a 404
      // and threw away the legacy URL's equity.
      //
      // PERMANENT since 2026-10-01. It was a 307 while the destination, an
      // authored .mdx, rendered only after `scripts/sync-blog-to-db.ts` had
      // run against prod: a 301 through that window would have pointed the
      // legacy URL at a 404 for good. getPostBySlug() (lib/blog.ts) now
      // serves authored .mdx posts from code when no row exists, so the
      // destination no longer depends on the sync, and it returned 200 in
      // prod on 2026-10-01. Guarded by
      // tests/regressions/p2-content-pillars-guides.test.ts.
      {
        source: '/blog/pmhnp-interview-questions',
        destination: '/blog/np-interview-questions',
        permanent: true,
      },
    ];
  },
};

export default withSentryConfig(
  withBundleAnalyzer(nextConfig),
  {
    // Sentry org/project — set SENTRY_ORG and SENTRY_PROJECT in Vercel env vars
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,

    // Source map upload auth token — set SENTRY_AUTH_TOKEN in Vercel
    authToken: process.env.SENTRY_AUTH_TOKEN,

    // Suppress Sentry CLI output during CI builds
    silent: true,

    // Upload source maps then delete them — don't ship maps to users
    sourcemaps: {
      deleteSourcemapsAfterUpload: true,
    },

    // Tree-shake Sentry debug logging from the production bundle
    disableLogger: true,

    // Proxy Sentry requests through /monitoring to bypass ad blockers
    tunnelRoute: '/monitoring',

    // SEO Fix H1: drop autoInstrumentAppDirectory + autoInstrumentMiddleware.
    // The audit found ~224KB raw / ~75KB gz of Sentry code (incl. d3-color and
    // d3-format from @sentry/replay-internal) in the rootMain bundle on every
    // page. Auto-instrumenting every app-directory page is the dominant cost.
    // Server-functions instrumentation stays on because it doesn't ship to
    // the browser. Re-enable selectively after measuring with bundle-analyzer
    // if granular Sentry tracing is genuinely needed.
    autoInstrumentServerFunctions: true,
    autoInstrumentMiddleware: false,
    autoInstrumentAppDirectory: false,
  }
);
