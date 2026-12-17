import type { Metadata } from "next";
import { brand } from '@/config/brand';
import { BOARD_DESCRIPTION } from '@/config/niche/copy';
// Newsreader is loaded only in app/blog/layout.tsx (scoped to /blog/*) so
// non-blog pages don't pay the cost of a font that's only used by editorial
// body typography.
import { Onest, Young_Serif } from "next/font/google";
import "./globals.css";
// Phone-only layout for the sections many page templates share (bento
// tiles, explore tiles, comparison tables); after globals.css so it wins a tie.
import "./phone-layout.css";
// The other screen sizes (a short laptop, a tablet, a wide monitor), which
// phone-layout.css may not hold.
import "./screen-sizes.css";
import Header from '@/components/Header';
import DeaRuleBanner from '@/components/DeaRuleBanner';
import { deaRuleBannerLive } from '@/lib/dea-rule-banner';
import SiteFooter from '@/components/SiteFooter';
import dynamic from 'next/dynamic';
// BottomNav was previously dynamic() with no SSR, which meant the 56px
// fixed bar was injected after hydration -- causing a CLS spike on every
// mobile route. Static-render it: the component only uses usePathname()
// which is SSR-safe.
import BottomNav from '@/components/BottomNav';

import { ThemeProvider } from '@/components/ThemeProvider';
import LayoutShell from '@/components/LayoutShell';
import MainContent from '@/components/MainContent';
import MobileHideOnAppRoutes from '@/components/MobileHideOnAppRoutes';
import PhoneFold from '@/components/PhoneFold';

import AnalyticsConsentBoundary from '@/components/consent/AnalyticsConsentBoundary';
import CookieConsentBoundary from '@/components/consent/CookieConsentBoundary';
import ScrollIndicator from '@/components/ScrollIndicator';
import { ToastProvider } from '@/components/ui/ToastProvider';
import FirstTouchRecorder from '@/components/FirstTouchRecorder';

const STORAGE_BASE = brand.assets.storageBase;

const ExitIntentPopup = dynamic(() => import('@/components/ExitIntentPopup'));
const PushNotificationPrompt = dynamic(() => import('@/components/PushNotificationPrompt'));
const PWAInstallBanner = dynamic(() => import('@/components/PWAInstallBanner'));

// Berry Editorial (owner's pick, 2026-12-07): Onest for text, Young Serif
// for display. The CSS variable names stay the site's two ROLE names,
// --font-inter (text) and --font-lora (headings), because about 150 files
// read them by those names; only the faces behind them changed.
const inter = Onest({
  variable: "--font-inter",
  subsets: ["latin"],
  display: 'swap',
});

const lora = Young_Serif({
  variable: "--font-lora",
  weight: "400",
  subsets: ["latin"],
  display: 'swap',
});

// SEO Fix H3 / Mobile L2: JetBrains_Mono dropped from the web-font set, and
// Newsreader has been moved to app/blog/layout.tsx where it's actually used
// (editorial body typography). The audit flagged 4 Google Font families on
// every page; the rule is max 2. Inter + Lora cover sans + display globally;
// Newsreader loads only on /blog/* routes; JetBrains_Mono was only in use
// for incidental `font-mono` Tailwind classes on code blocks and debugging
// UIs -- those now fall back to system monospace, saving a network roundtrip
// + ~30 KB of font payload on every page load.

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl),

  title: {
    default: `${brand.name} | ${brand.niche.long} Job Board`,
    template: `%s | ${brand.name}`,
  },

  // No inventory adjective ("thousands of"): the board lists hundreds, and the
  // live count belongs to pages that read it (app/page.tsx).
  description: `Browse ${brand.niche.short} jobs updated daily. Remote, telehealth, and in-person ${brand.niche.short} positions with salary transparency. Free for job seekers.`,

  keywords: [
    `${brand.niche.short} jobs`,
    `${brand.niche.descriptor} jobs`,
    `remote ${brand.niche.short} positions`,
    `telehealth ${brand.niche.short} jobs`,
    `${brand.niche.short} career`,
    'APRN jobs',
    'FNP jobs',
    `${brand.niche.category} jobs`,
  ],

  authors: [{ name: brand.name }],
  creator: brand.name,
  publisher: brand.name,

  openGraph: {
    type: 'website',
    locale: 'en_US',
    // No og:url here. A page that sets no openGraph of its own inherits this
    // whole object, so a url here named the home page as the canonical
    // object of every such page (/security, /accessibility and the other
    // policy pages in the 2026-11-29 site audit), which is the dedup to the
    // homepage entry audit 09 M-25 meant to stop. Without it, Facebook and
    // LinkedIn take the page's own address; a page that needs og:url sets it
    // in its own openGraph.
    siteName: brand.name,
    title: `${brand.name}: Find ${brand.niche.long} Positions`,
    // Indexing audit M-08: the factual board description, not a ranking claim.
    description: BOARD_DESCRIPTION,
    images: [
      {
        url: '/api/og',
        width: 1200,
        height: 630,
        alt: `${brand.name} | ${brand.niche.long} Job Board`,
      },
    ],
  },

  twitter: {
    card: 'summary_large_image',
    title: `${brand.name} | ${brand.niche.long} Job Board`,
    description: `Find your next ${brand.niche.short} position. Remote and in-person jobs, updated daily.`,
    images: ['/api/og'],
  },

  icons: {
    icon: [
      { url: '/favicon.ico?v=8', sizes: '32x32' },
      { url: '/favicon-16x16.png?v=8', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png?v=8', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-48x48.png?v=8', sizes: '48x48', type: 'image/png' },
      { url: '/icon-192x192.png?v=8', sizes: '192x192', type: 'image/png' }
    ],
    apple: [
      { url: '/apple-touch-icon.png?v=7', sizes: '180x180', type: 'image/png' }
    ],
    other: [
      {
        rel: 'manifest',
        // ?v=5: until 2026-11-22 the manifest carried another site's app name;
        // a new address makes browsers and caches fetch the corrected file.
        url: '/site.webmanifest?v=5',
      },
      {
        rel: 'android-chrome-192x192',
        url: '/android-chrome-192x192.png?v=4', // Explicitly managed in manifest but good to have link consistency if used
      },
      {
        rel: 'android-chrome-512x512',
        url: '/android-chrome-512x512.png?v=4',
      }
    ],
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },

  verification: {
    google: 'google4912b114c3b602cd',
    // Bing Webmaster verification — env-driven so the token can rotate
    // without a code change. Set BING_WEBMASTER_VERIFICATION in Vercel
    // (Bing Webmaster Tools → Settings → Site verification → HTML meta tag).
    // Without this, the IndexNow + BING_WEBMASTER_API_KEY pipeline runs blind
    // (no dashboard visibility into submission success / coverage / errors).
    ...(process.env.BING_WEBMASTER_VERIFICATION
      ? { other: { 'msvalidate.01': process.env.BING_WEBMASTER_VERIFICATION } }
      : {}),
  },
};

// ISR fix F5: this layout MUST NOT call headers()/cookies() (or any other
// Dynamic API). In Next 16 a single Dynamic API read in the root layout
// opts EVERY route into dynamic rendering, silently disabling all
// `export const revalidate` ISR (job detail, listings, companies, pSEO) —
// which is exactly the Googlebot-crawl-burst → DB-pool-exhaustion → 5xx
// scenario those pages' caching exists to prevent.
//
//   - The CSP nonce read is gone: GoogleAnalytics no longer renders inline
//     scripts, so nothing in the layout tree needs the per-request nonce
//     (middleware still sets the CSP header itself).
//   - Consent initialization moved to a client boundary
//     (components/consent/*) fed by a middleware-mirrored, non-HttpOnly
//     copy of the consent cookie read from document.cookie after mount.
//     The authoritative HttpOnly cookie (audit gap #19) is unchanged —
//     writes still only happen via POST /api/consent.
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The font variables sit on <html> so :root custom properties in
    // globals.css (--font-geist-sans, --font-heading) can read them.
    <html lang="en" className={`${inter.variable} ${lora.variable}`} suppressHydrationWarning>
      <head>
        {/* Performance: Preconnect to external domains */}
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* Preconnect to Supabase CDN for hero/LCP image */}
        <link rel="preconnect" href={`${STORAGE_BASE}`} crossOrigin="" />
        <link rel="dns-prefetch" href={`${STORAGE_BASE}`} />
        {/* AI & GEO Discovery Links */}
        <link rel="author" href="/humans.txt" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM Site Information" />
        <link rel="alternate" type="text/plain" href="/ai.txt" title="AI Permissions" />
        <link rel="alternate" type="application/rss+xml" href="/feed.xml" title={`${brand.name}: Latest Jobs`} />
        {/* Organization and WebSite Schema Markup */}
        {/* fb:app_id removed (audit 27 M-1): no Meta Pixel, CAPI, or Facebook
            Login integration exists in the codebase, so the tag was inert
            HTML weight on every page response. Restore only when an active
            Meta integration is shipped alongside it. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": `${brand.baseUrl}/#organization`,
                  "name": brand.name,
                  // The operating company is the legalName, not another name
                  // for this brand: the sister board names the same company,
                  // and a shared alternateName would read as one entity.
                  "alternateName": [`${brand.niche.short} Jobs`],
                  "legalName": brand.legal.entityName,
                  "url": brand.baseUrl,
                  "logo": `${brand.baseUrl}/logo.png`,
                  "image": `${brand.baseUrl}/logo.png`,
                  // M-08: on every page, so it must be a fact, not a ranking.
                  "description": BOARD_DESCRIPTION,
                  "foundingDate": brand.legal.foundingYear,
                  // Per attribution rules: do NOT emit a `founder` Person on
                  // the public Organization schema. The legal LLC member is
                  // tracked in brand.legal.founderName for legal contexts only.
                  "address": {
                    "@type": "PostalAddress",
                    "streetAddress": brand.legal.addressLine,
                    "addressLocality": brand.legal.addressCity,
                    "addressRegion": brand.legal.addressRegion,
                    "postalCode": brand.legal.addressPostalCode,
                    "addressCountry": brand.legal.addressCountry,
                  },
                  // Every profile in brand.social, which holds only profiles
                  // the board owns: a sameAs naming someone else's handle
                  // would tie this entity to it.
                  "sameAs": Object.values(brand.social),
                  "contactPoint": {
                    "@type": "ContactPoint",
                    "email": brand.email.contact,
                    "contactType": "customer service"
                  }
                },
                {
                  "@type": "WebSite",
                  "@id": `${brand.baseUrl}/#website`,
                  "url": brand.baseUrl,
                  "name": brand.name,
                  "description": `Find ${brand.niche.descriptor} jobs`,
                  "publisher": {
                    "@id": `${brand.baseUrl}/#organization`
                  },
                  "potentialAction": {
                    "@type": "SearchAction",
                    "target": {
                      "@type": "EntryPoint",
                      "urlTemplate": `${brand.baseUrl}/jobs?q={search_term_string}`
                    },
                    "query-input": "required name=search_term_string"
                  }
                }
              ]
            })
          }}
        />
      </head>
      <body
        className="font-sans antialiased"
        suppressHydrationWarning
        style={{
          backgroundColor: '#FFF8F2',
          color: '#3A1626',
        }}
      >
        {/* SEO Fix H6: skip-to-content link (WCAG 2.4.1 Bypass Blocks).
            Visually hidden until focused; jumps keyboard users straight past
            the header nav to <main id="main-content"> in MainContent.tsx. */}
        <a
          href="#main-content"
          className="skip-to-content"
          style={{
            position: 'fixed',
            left: '-9999px',
            top: '0',
            zIndex: 100000,
            padding: '12px 18px',
            background: '#BE185D',
            color: '#FFFFFF',
            fontWeight: 600,
            textDecoration: 'none',
            borderRadius: '0 0 8px 0',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          }}
        >
          Skip to main content
        </a>
        <ThemeProvider>
          <ToastProvider>
            <div style={{ width: '100%', maxWidth: '100vw', position: 'relative', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
              <AnalyticsConsentBoundary />
              <LayoutShell>
                <Header />
                {/* The DEA rule strip, on the public job seeker pages only and
                    until the end date in lib/dea-rule-banner.ts. Reading the
                    clock is not a Dynamic API, so the layout stays static. */}
                {deaRuleBannerLive() && <DeaRuleBanner />}
              </LayoutShell>
              <MainContent>{children}</MainContent>
              <LayoutShell>
                <MobileHideOnAppRoutes>
                  <SiteFooter />
                </MobileHideOnAppRoutes>
                <BottomNav />
                {/* Closes the long lists marked to fold on a phone (the footer's
                    link columns, FAQ lists) and opens them again on a wider screen. */}
                <PhoneFold />
                <FirstTouchRecorder />
            <ScrollIndicator />
                <ExitIntentPopup />
                <PushNotificationPrompt />
                <CookieConsentBoundary />
                <PWAInstallBanner />
              </LayoutShell>
            </div>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

