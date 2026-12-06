'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FacebookLogo, YoutubeLogo } from '@phosphor-icons/react';
import { reopenConsentBanner } from '@/lib/consent';
import { brand } from '@/config/brand';
import { selectFooterCategoryColumns, type FooterColumn } from '@/lib/pseo/footer-category-links';
import { sisterBoards } from '@/lib/job-board-network';
/* ──────────────────────────────────────────────
 *  Footer — Dark, clean, professional
 *  Uses inline styles for background/color to
 *  bypass Tailwind compilation issues.
 * ────────────────────────────────────────────── */

// Footer is the single biggest internal-linking lever for SEO. Audit 11
// flagged ~18 category hubs as orphans (no inbound nav links anywhere in
// the site), descriptive-anchor gaps ("Remote" vs "Remote PMHNP Jobs"),
// and an audience mismatch ("Post a Job" in the For Job Seekers column).
// Restructured into 5 columns that surface every primary category hub.
//
// Indexing audit TECH-06 / M-02: the two category columns ("Browse by
// Setting", "Browse by Specialty") come from lib/pseo/footer-category-links,
// chosen by the category-landing index verdict the sitemap reads
// (components/SiteFooter.tsx passes them in). The footer never links an
// empty noindexed landing: /jobs/va ("0 positions"), /jobs/veterans and
// /jobs/locum-tenens sat in every page's footer.
const leadColumns: FooterColumn[] = [
  {
    title: 'For Job Seekers',
    links: [
      { label: `Browse ${brand.niche.short} Jobs`, href: '/jobs' },
      { label: 'Saved Jobs', href: '/saved' },
      { label: 'Job Alerts', href: '/job-alerts' },
      { label: `${brand.niche.short} Salary Guide`, href: '/salary-guide' },
      // Rank audit 2026-12-04 B8: the pay data report and the tools hub had
      // a handful of inbound links each, so each gets a sitewide one.
      { label: `${brand.niche.short} Pay Report`, href: '/reports/np-pay' },
      { label: `Free ${brand.niche.short} Tools`, href: '/tools' },
      // Backlog 2.10: /scope-of-practice is in the sitemap and, since audit
      // CQ-13, the one state-by-state practice reference, yet no header or
      // footer link reached it. It sits beside the salary guide, the other
      // state-by-state reference a job seeker uses, under the page's own H1.
      { label: `${brand.niche.short} Scope of Practice by State`, href: '/scope-of-practice' },
      // The two definition guides (2026-11-23) answer the board's largest
      // informational searches, so they get a sitewide link.
      { label: `What Is an ${brand.niche.short}?`, href: '/resources/what-is-a-nurse-practitioner' },
      { label: `${brand.niche.short} vs PA`, href: '/resources/np-vs-pa' },
      { label: `${brand.niche.short} vs Doctor`, href: '/resources/np-vs-doctor' },
      // The answer pages of 2026-12-07 answer measured searches the same way,
      // so they get the same sitewide link.
      { label: `${brand.niche.short} vs RN`, href: '/resources/np-vs-rn' },
      { label: `DNP vs ${brand.niche.short}`, href: '/resources/dnp-vs-np' },
      { label: `${brand.niche.short} License by State`, href: '/resources/np-license-by-state' },
      { label: `${brand.niche.short} Certification Renewal`, href: '/resources/np-certification-renewal' },
      // The guides store (2026-11-07): sitemap-listed, so it needs a sitewide link.
      { label: `${brand.niche.short} Career Guides`, href: '/guides' },
      { label: 'FAQ', href: '/faq' },
    ],
  },
];

// Descriptive anchor text in every column: Google uses footer link text as a
// category-relevance signal, and bare single-word labels ("Remote") are
// weaker than the noun phrase the page actually targets.
const tailColumns: FooterColumn[] = [
  {
    title: 'Browse by Location',
    links: [
      { label: `${brand.niche.short} Jobs in New York`, href: '/jobs/state/new-york' },
      { label: `${brand.niche.short} Jobs in California`, href: '/jobs/state/california' },
      { label: `${brand.niche.short} Jobs in Florida`, href: '/jobs/state/florida' },
      { label: `${brand.niche.short} Jobs in Texas`, href: '/jobs/state/texas' },
      { label: `${brand.niche.short} Jobs in Massachusetts`, href: '/jobs/state/massachusetts' },
      // Pending work 2.21: the directory lists the states and cities hiring
      // today, so the link names it the way its title and every card that
      // links it do. It read "Browse All 50 States", a count the directory
      // does not back (tests/regressions/nav-card-coverage-claims.test.ts).
      { label: 'Browse States and Cities', href: '/jobs/locations' },
    ],
  },
  {
    // Employer-side actions broken out so they're not mixed with
    // job-seeker actions (audit 11 audience-mismatch fix).
    title: 'For Employers',
    links: [
      { label: 'Post a Job', href: '/post-job' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Browse Companies', href: '/companies' },
      { label: 'For Employers', href: '/for-employers' },
      // Content audit P0 #7: /for-programs (the program-director jobs-widget
      // funnel) had ZERO inbound links sitewide — orphaned from both nav and
      // sitemap. The footer link is its crawl-discovery path.
      { label: 'For Nursing Programs', href: '/for-programs' },
    ],
  },
  {
    title: 'About',
    links: [
      { label: 'Blog', href: '/blog' },
      { label: 'Resources', href: '/resources' },
      // P6 completeness hole #5: the /compare cluster (hub + 3 vs-competitor
      // pages) had ZERO human-navigable inbound links — reachable only via
      // sitemap or direct URL, violating the orphan rule app/sitemap.ts
      // documents. Same orphan class as /for-programs and /press above; this
      // footer link is the sitewide discovery path (href matches
      // COMPARE_HUB_PATH in lib/compare-data.ts — pinned by
      // tests/regressions/p6-nav-mesh-compare-inbound.test.ts).
      { label: `Compare ${brand.niche.short} Job Boards`, href: '/compare' },
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
      // Content audit P2 #9: /press is `robots: index` but had no inbound link
      // anywhere on the site. Same orphan class as /for-programs above.
      { label: 'Press & Data Room', href: '/press' },
    ],
  },
];

const columnTitleStyle: React.CSSProperties = {
  fontSize: '13px',
  fontWeight: 600,
  fontFamily: 'var(--font-lora), Georgia, serif',
  color: '#ffffff',
  marginBottom: '20px',
  letterSpacing: '0.04em',
  textTransform: 'uppercase' as const,
};

/**
 * WCAG 1.4.3 AA: every secondary footer text colour sits on #1c1917.
 * The legal row, tagline and copyright used stone-500 (3.65:1) and
 * stone-600 (2.29:1), which axe flagged on every page. #a8a29e measures 6.93:1.
 * Pinned by tests/regressions/p10-site-chrome-a11y-contrast.test.ts.
 */
export const FOOTER_LEGAL_TEXT = '#a8a29e';

const linkStyle: React.CSSProperties = {
  fontSize: '14px',
  color: FOOTER_LEGAL_TEXT,
  textDecoration: 'none',
  display: 'block',
  paddingTop: '4px',
  paddingBottom: '4px',
  transition: 'color 0.15s ease',
};

/**
 * The fold's rules (FooterFold below). A plain stylesheet, not the styled-jsx
 * block in Footer: styled-jsx scopes its rules to the elements Footer itself
 * renders, and these sit in FooterFold. On a wide screen a column's summary
 * looks and behaves like the plain heading it was: no marker, no pointer, and
 * a click does not fold the column. On a phone it is a tappable row with a
 * chevron, in the footer's link pink (#F9A8D4) on #1c1917.
 */
const FOOTER_FOLD_CSS = `
.footer-fold-summary {
  display: block;
  list-style: none;
  cursor: default;
  pointer-events: none;
}
.footer-fold-summary::-webkit-details-marker {
  display: none;
}
.footer-fold-summary::marker {
  content: '';
}
@media (max-width: 760px) {
  .footer-fold {
    border-bottom: 1px solid rgba(255,255,255,0.08);
  }
  .footer-fold[open] {
    padding-bottom: 14px;
  }
  .footer-fold-summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 52px;
    cursor: pointer;
    pointer-events: auto;
  }
  .footer-fold-summary h3 {
    margin: 0 !important;
  }
  .footer-fold-summary::after {
    content: '';
    flex-shrink: 0;
    width: 9px;
    height: 9px;
    margin-right: 6px;
    border-right: 2px solid #F9A8D4;
    border-bottom: 2px solid #F9A8D4;
    transform: translateY(-2px) rotate(45deg);
  }
  .footer-fold[open] > .footer-fold-summary::after {
    transform: translateY(2px) rotate(-135deg);
  }
}
`;

/**
 * One footer link column, served open: a wide screen shows the heading and
 * every link as before, and a reader with no script sees them all. On a
 * phone (760 pixels and narrower) components/PhoneFold.tsx closes it after
 * load, so the footer there is a short list of headings, each one tap from
 * its links, which stay in the page (the phone restructure the owner
 * approved on 2026-11-27). The heading stays inside the column's
 * <nav aria-label>.
 */
function FooterFold({ title, children }: { readonly title: string; readonly children: React.ReactNode }) {
  return (
    <nav aria-label={title}>
      <details className="footer-fold" open data-phone-fold="">
        <summary className="footer-fold-summary">
          <h3 style={columnTitleStyle}>{title}</h3>
        </summary>
        {children}
      </details>
    </nav>
  );
}

interface FooterProps {
  /**
   * The two category columns (components/SiteFooter.tsx reads the index
   * verdicts). Absent, the footer uses the fixed fallback list of standing
   * landings, never an empty noindexed one.
   */
  categoryColumns?: FooterColumn[];
}

export default function Footer({ categoryColumns }: FooterProps = {}) {
  const pathname = usePathname();
  const linkColumns: FooterColumn[] = [
    ...leadColumns,
    ...(categoryColumns ?? selectFooterCategoryColumns(null)).filter((column) => column.links.length > 0),
    ...tailColumns,
  ];
  const AUTH_ROUTES = ['/login', '/signup', '/forgot-password', '/reset-password', '/employer/login', '/employer/signup'];
  if (AUTH_ROUTES.some(r => pathname?.startsWith(r))) return null;
  const moreBoards = sisterBoards();

  return (
    <>

      {/* ── Footer ── */}
      <footer
        style={{
          backgroundColor: '#1c1917',
          color: '#e7e5e4',
          paddingBottom: '20px',
        }}
        aria-label="Site footer"
      >
        <div
          style={{
            maxWidth: '1440px',
            margin: '0 auto',
            padding: '0 20px',
          }}
        >
          {/* Main grid (Links only) */}
          <div
            className="footer-link-grid"
            style={{
              display: 'grid',
              gap: '32px 28px',
              paddingTop: '48px',
              paddingBottom: '48px',
              alignItems: 'start',
            }}
          >

            {/* Link columns.
                SEO Fix M12: <h4> with no preceding <h2>/<h3> in the footer
                landmark broke heading order. Bumped to <h3> and wrapped the
                column links in <nav aria-label> so the relationship is
                exposed in the accessibility tree. Each column folds on a
                phone (FooterFold below). */}
            {linkColumns.map((col) => (
              <FooterFold key={col.title} title={col.title}>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {col.links.map((link) => {
                    const isExternal = link.href.startsWith('http');
                    if (isExternal) {
                      return (
                        <li key={link.href + link.label}>
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={linkStyle}
                            onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.color = '#a8a29e'; }}
                          >
                            {link.label}
                          </a>
                        </li>
                      );
                    }
                    return (
                      <li key={link.href + link.label}>
                        <Link
                          href={link.href}
                          style={linkStyle}
                          onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.color = '#a8a29e'; }}
                        >
                          {link.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </FooterFold>
            ))}

            {/* The company's other job boards (lib/job-board-network.ts), as
                links that open in the same tab: a board appears here once it
                is open to the public. Each is rel="nofollow": sites with one
                owner linking each other from every page is the sitewide
                footer linking Google's link spam policy names, so these links
                serve readers and vouch for nothing. */}
            {moreBoards.length > 0 && (
              <FooterFold title="More Job Boards">
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {moreBoards.map((board) => (
                    <li key={board.url}>
                      <a
                        href={board.url}
                        rel="nofollow"
                        style={linkStyle}
                        onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.color = '#a8a29e'; }}
                      >
                        {board.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </FooterFold>
            )}
          </div>

          {/* ── Bottom area: legal sub-row + 3-cell brand row.
              Split into two rows so 7 legal links + 5 social icons +
              company info don't fight for one cramped flex row (which
              was producing the wrapped "Sub-\nprocessors" / "Data\nRequest"
              breaks). ── */}

          {/* Sub-row 1: Legal links centered */}
          <nav
            className="footer-legal-row"
            aria-label="Legal"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '24px',
              padding: '20px 0 16px',
              borderTop: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <Link href="/privacy" style={{ fontSize: '13px', color: FOOTER_LEGAL_TEXT, textDecoration: 'none', whiteSpace: 'nowrap' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = FOOTER_LEGAL_TEXT; }}
            >Privacy</Link>
            <Link href="/terms" style={{ fontSize: '13px', color: FOOTER_LEGAL_TEXT, textDecoration: 'none', whiteSpace: 'nowrap' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = FOOTER_LEGAL_TEXT; }}
            >Terms</Link>
            <Link href="/security" style={{ fontSize: '13px', color: FOOTER_LEGAL_TEXT, textDecoration: 'none', whiteSpace: 'nowrap' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = FOOTER_LEGAL_TEXT; }}
            >Security</Link>
            {/* Content audit P2 #9: the accessibility statement belongs in the
                legal/compliance row, and it was previously reachable from no
                page on the site despite being `robots: index`. */}
            <Link href="/accessibility" style={{ fontSize: '13px', color: FOOTER_LEGAL_TEXT, textDecoration: 'none', whiteSpace: 'nowrap' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = FOOTER_LEGAL_TEXT; }}
            >Accessibility</Link>
            <Link href="/sub-processors" style={{ fontSize: '13px', color: FOOTER_LEGAL_TEXT, textDecoration: 'none', whiteSpace: 'nowrap' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = FOOTER_LEGAL_TEXT; }}
            >Sub-processors</Link>
            <Link href="/data-request" style={{ fontSize: '13px', color: FOOTER_LEGAL_TEXT, textDecoration: 'none', whiteSpace: 'nowrap' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = FOOTER_LEGAL_TEXT; }}
            >Data Request</Link>
            <Link href="/do-not-sell" style={{ fontSize: '13px', color: FOOTER_LEGAL_TEXT, textDecoration: 'none', whiteSpace: 'nowrap' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = FOOTER_LEGAL_TEXT; }}
            >Do Not Sell or Share</Link>
            <button
              type="button"
              onClick={reopenConsentBanner}
              style={{
                fontSize: '13px', color: FOOTER_LEGAL_TEXT, background: 'none', border: 'none',
                padding: 0, cursor: 'pointer', font: 'inherit', whiteSpace: 'nowrap',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#F9A8D4'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = FOOTER_LEGAL_TEXT; }}
            >Cookie Settings</button>
          </nav>

          {/* Sub-row 2: Logo+tagline | Socials | Copyright — 3-cell flex */}
          <div
            className="footer-bottom-bar"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 0 24px',
              gap: '16px',
            }}
          >
            {/* Left: Logo + Name + Tagline */}
            <div className="footer-bar-left" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
                <img src="/logo.png" alt={brand.name} width="36" height="36" loading="lazy" decoding="async" style={{ width: 36, height: 36, objectFit: 'contain' }} />
                <span className="font-heading" style={{ fontSize: '16px', fontWeight: 700, color: '#fff', marginLeft: '-4px', whiteSpace: 'nowrap' }}>
                  {brand.name}
                </span>
              </Link>
              <span className="footer-pipe" style={{ width: '1px', height: '16px', background: 'rgba(255,255,255,0.15)' }} />
              <p className="footer-tagline" style={{ fontSize: '13px', color: FOOTER_LEGAL_TEXT, margin: 0, whiteSpace: 'nowrap' }}>
                Jobs for {brand.niche.descriptor}s, updated daily.
              </p>
            </div>

            {/* Center: Social icons */}
            <div className="footer-bar-center" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>

              {/* Pebble Social Icons — organic shapes from hero. One per
                  profile in brand.social, which holds only profiles the board
                  owns (config/brand.ts). */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {[
                  { icon: FacebookLogo, href: brand.social.facebook, label: 'Facebook', color: '#F9A8D4', shape: '61% 39% 45% 55% / 40% 62% 38% 60%' },
                  { icon: YoutubeLogo, href: brand.social.youtube, label: 'YouTube', color: '#c4b5fd', shape: '50% 50% 60% 40% / 55% 45% 52% 48%' },
                ].map((s) => {
                  const Icon = s.icon;
                  return (
                    <a
                      key={s.label}
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.label}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 38,
                        height: 34,
                        background: `linear-gradient(145deg, ${s.color}cc, ${s.color}88)`,
                        borderRadius: s.shape,
                        boxShadow: 'inset 3px 3px 6px rgba(255,255,255,0.45), inset -2px -2px 4px rgba(0,0,0,0.06), 0 4px 10px rgba(0,0,0,0.08)',
                        transition: 'transform 0.25s ease, box-shadow 0.25s ease',
                        textDecoration: 'none',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'translateY(-3px) scale(1.12)';
                        e.currentTarget.style.boxShadow = 'inset 3px 3px 6px rgba(255,255,255,0.45), inset -2px -2px 4px rgba(0,0,0,0.06), 0 8px 20px rgba(0,0,0,0.14)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateY(0) scale(1)';
                        e.currentTarget.style.boxShadow = 'inset 3px 3px 6px rgba(255,255,255,0.45), inset -2px -2px 4px rgba(0,0,0,0.06), 0 4px 10px rgba(0,0,0,0.08)';
                      }}
                    >
                      <Icon size={16} weight="fill" style={{ color: 'rgba(51,65,85,0.7)' }} />
                    </a>
                  );
                })}
              </div>
            </div>

            {/* Right: Copyright + legal address.
                SEO Fix M15: surface the legal mailing address as a trust
                signal for E-E-A-T (a real LLC operates this site, with a
                real registered address). */}
            <div className="footer-bar-right" style={{ display: 'flex', alignItems: 'center' }}>
              <p style={{ fontSize: '13px', color: FOOTER_LEGAL_TEXT, margin: 0, lineHeight: 1.6, textAlign: 'right' }}>
                © {new Date().getFullYear()} {brand.name} · operated by {brand.legal.entityName}
                <span className="footer-address-sep" aria-hidden="true" style={{ margin: '0 8px' }}>·</span>
                <span style={{ whiteSpace: 'nowrap' }}>{brand.legal.addressLine}, {brand.legal.addressCity}, {brand.legal.addressRegion} {brand.legal.addressPostalCode}</span>
              </p>
            </div>
          </div>

          {/* Footer responsive styles */}
          <style jsx>{`
            @media (min-width: 769px) {
              .footer-link-grid {
                /* auto-fit lets the column count breathe with the viewport:
                   6 columns at ~1280px+, 5 at ~1100px, 4 at ~900px, 3 at
                   ~720px. Was hardcoded to 4 — now there are 6 link
                   columns (For Employers and About were split out per the
                   audience-mismatch / orphan-coverage fixes), and a fixed
                   4-col grid would overflow or wrap awkwardly. */
                grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)) !important;
                max-width: 1280px !important;
                margin: 0 auto !important;
                gap: 32px 32px !important;
                padding-top: 64px !important;
                padding-bottom: 64px !important;
              }
            }
            @media (max-width: 768px) {
              .footer-link-grid {
                grid-template-columns: repeat(2, 1fr) !important;
              }
              .footer-bottom-bar {
                flex-direction: column !important;
                align-items: flex-start !important;
              }
              .footer-bar-left {
                flex-wrap: wrap !important;
              }
              .footer-bar-right {
                flex-wrap: wrap !important;
              }
              .footer-pipe {
                display: none !important;
              }
              .footer-tagline {
                white-space: normal !important;
              }
            }
            @media (max-width: 480px) {
              .footer-link-grid {
                grid-template-columns: 1fr !important;
                gap: 28px !important;
              }
            }
            /* A phone: the folded columns are one list of headings, each a
               row (FooterFold). Last, so it wins over the 480px rule. */
            @media (max-width: 760px) {
              .footer-link-grid {
                grid-template-columns: 1fr !important;
                gap: 0 !important;
                padding-top: 16px !important;
                padding-bottom: 32px !important;
              }
            }
          `}</style>
          {/* The column fold's rules (FOOTER_FOLD_CSS above). */}
          <style>{FOOTER_FOLD_CSS}</style>
        </div>
      </footer>
    </>
  );
}
