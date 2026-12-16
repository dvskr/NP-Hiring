'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { FacebookLogo, LinkedinLogo, YoutubeLogo } from '@phosphor-icons/react';
import { reopenConsentBanner } from '@/lib/consent';
import { brand } from '@/config/brand';
import { selectFooterCategoryColumns, type FooterColumn } from '@/lib/pseo/footer-category-links';
import { sisterBoards } from '@/lib/job-board-network';
/* ──────────────────────────────────────────────
 *  Footer: Berry Editorial (the owner's pick, 2026-12-07; the approved
 *  artboard's last section). A plum band (#3A1626) with cream text and
 *  rounded top corners: a giant "NP Hiring" wordmark in Young Serif, shown
 *  whole at every width; the link columns; the legal row; the bottom bar with
 *  the logo mark, the tagline, the clay social icons and the copyright line.
 *  Hover and focus live in FOOTER_CSS below, never in mouse handlers, except
 *  on the clay social icons, which keep their own markup and style.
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
      { label: `${brand.niche.short} Job Boards Compared`, href: '/resources/nurse-practitioner-job-boards' },
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
      // Content audit P2 #9: /press is `robots: index` but had no inbound link
      // anywhere on the site. Same orphan class as /for-programs above.
      { label: 'Press & Data Room', href: '/press' },
    ],
  },
];

const columnTitleStyle: React.CSSProperties = {
  margin: '0 0 6px',
  fontFamily: 'var(--font-lora), Georgia, serif',
  fontSize: '15.5px',
  fontWeight: 400,
  lineHeight: 1.3,
  letterSpacing: '-0.005em',
  color: '#FFF8F2',
  textWrap: 'balance',
};

/**
 * WCAG 1.4.3 AA: the footer's muted text (links, legal row, tagline and
 * copyright) on the plum band #3A1626. #E7CFD9 (--be-on-plum-muted) measures
 * 10.8:1. Pinned by tests/regressions/p10-site-chrome-a11y-contrast.test.ts.
 */
export const FOOTER_LEGAL_TEXT = '#E7CFD9';

/**
 * The footer's own rules: the giant wordmark, the links and the keyboard
 * focus ring. A plain stylesheet, not the styled-jsx block in Footer, because
 * some of these elements sit in FooterFold, which styled-jsx does not scope.
 * Static, no interpolation.
 *
 * The wordmark is the artboard's size, and it shows whole at every width
 * (owner rule: a giant footer wordmark must show whole). "NP Hiring" in Young
 * Serif at -0.025em is 4.94em wide. From 353 to 631 pixels it holds at 60
 * pixels, 297 wide (at 390 the band's sides are 20 pixels, leaving 350);
 * below 353 it is 17vw, so on a 320 pixel phone it is 54 pixels, 269 wide in
 * the 280 the sides leave (at 60 pixels its last letter was cut off there);
 * up to 1432 it is 9.5vw, so the word takes 47 percent of the window, well
 * inside the 90 percent the band's 5vw sides leave; above that it holds at
 * 136 pixels, 673 wide, inside the 1200 pixel column. Pinned for every width
 * from 320 to 1900 by tests/regressions/footer-berry-editorial.test.ts.
 *
 * The ring is a 3px outline in #F6C9DA (10.8:1 on plum): the site's berry
 * ring does not show on plum. It clears box-shadow, so the global berry
 * ring's shadow stays off the links.
 */
const FOOTER_CSS = `
.footer-wordmark {
  margin: 0;
  font-family: var(--font-lora), Georgia, serif;
  font-weight: 400;
  font-size: clamp(min(60px, 17vw), 9.5vw, 136px);
  line-height: 1.14;
  letter-spacing: -0.025em;
  color: #F6C9DA;
  white-space: nowrap;
}
.footer-link {
  display: flex;
  align-items: center;
  min-height: 38px;
  box-sizing: border-box;
  padding: 5px 0;
  font-size: 14.5px;
  line-height: 1.3;
  color: #E7CFD9;
  text-decoration: none;
  transition: color 0.15s ease;
}
.footer-legal-link {
  display: inline-flex;
  align-items: center;
  min-height: 38px;
  padding: 0;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 14px;
  line-height: inherit;
  color: #E7CFD9;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s ease;
}
.footer-link:hover,
.footer-legal-link:hover,
.footer-brand:hover {
  color: #FFFFFF;
}
.footer-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  color: #FFF8F2;
  text-decoration: none;
}
.site-footer a:focus-visible,
.site-footer button:focus-visible,
.site-footer summary:focus-visible {
  outline: 3px solid #F6C9DA;
  outline-offset: 3px;
  box-shadow: none;
}
@media (prefers-reduced-motion: reduce) {
  .footer-link,
  .footer-legal-link { transition: none; }
}
`;

/**
 * The fold's rules (FooterFold below). A plain stylesheet, not the styled-jsx
 * block in Footer: styled-jsx scopes its rules to the elements Footer itself
 * renders, and these sit in FooterFold. On a wide screen a column's summary
 * looks and behaves like the plain heading it was: no marker, no pointer, and
 * a click does not fold the column. On a phone it is a tappable row with a
 * chevron, in the wordmark's pink (#F6C9DA) on the plum band, parted by the
 * band's hairline.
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
    border-bottom: 1px solid rgba(255,248,242,0.16);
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
    font-size: 17px !important;
  }
  .footer-fold-summary::after {
    content: '';
    flex-shrink: 0;
    width: 9px;
    height: 9px;
    margin-right: 6px;
    border-right: 2px solid #F6C9DA;
    border-bottom: 2px solid #F6C9DA;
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

  // Slim workspace footer inside the signed-in Employer Desk and Messages app
  const IS_WORKSPACE_ROUTE = Boolean(pathname?.startsWith('/employer') || pathname?.startsWith('/messages'));
  if (IS_WORKSPACE_ROUTE) {
    return (
      <footer
        className="site-footer"
        aria-label="Employer workspace footer"
        style={{
          backgroundColor: '#3A1626',
          color: '#E7CFD9',
          padding: '18px clamp(16px, 4vw, 40px)',
          paddingBottom: 'calc(18px + var(--bottom-nav-h, 0px))',
          borderTop: '1px solid rgba(246, 201, 218, 0.16)',
        }}
      >
        <div
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px 20px',
            fontSize: '13px',
          }}
        >
          <span style={{ fontWeight: 600, color: '#FFF8F2' }}>
            {brand.name} · Employer Desk
          </span>
          <nav aria-label="Workspace links" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px' }}>
            <Link href="/employer/dashboard" style={{ color: '#E7CFD9', textDecoration: 'none' }}>Dashboard</Link>
            <Link href="/pricing" style={{ color: '#E7CFD9', textDecoration: 'none' }}>Pricing</Link>
            <Link href="/for-employers" style={{ color: '#E7CFD9', textDecoration: 'none' }}>For Employers</Link>
            <Link href="/contact" style={{ color: '#E7CFD9', textDecoration: 'none' }}>Support</Link>
            <Link href="/privacy" style={{ color: '#E7CFD9', textDecoration: 'none' }}>Privacy</Link>
            <Link href="/terms" style={{ color: '#E7CFD9', textDecoration: 'none' }}>Terms</Link>
          </nav>
        </div>
      </footer>
    );
  }
  const moreBoards = sisterBoards();

  return (
    <>

      {/* ── Footer ──
          The plum band with rounded top corners. Its bottom padding clears
          the phone's fixed bottom bar (BottomNav publishes its height as
          --bottom-nav-h, 0 where it is hidden), so the copyright line is
          never under it. A page whose last section should run under the
          rounded corners, as the artboard's FAQ does, may set
          --site-footer-pull to a negative margin and pad its section by the
          same; every other page leaves it unset. */}
      <footer
        className="site-footer"
        style={{
          position: 'relative',
          marginTop: 'var(--site-footer-pull, 0px)',
          backgroundColor: '#3A1626',
          color: '#FFF8F2',
          borderRadius: 'clamp(28px, 3.4vw, 48px) clamp(28px, 3.4vw, 48px) 0 0',
          paddingTop: 'clamp(40px, 3.35vw, 48px)',
          paddingLeft: 'clamp(20px, 5vw, 96px)',
          paddingRight: 'clamp(20px, 5vw, 96px)',
          paddingBottom: 'calc(24px + var(--bottom-nav-h, 0px))',
        }}
        aria-label="Site footer"
      >
        <div
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 'clamp(22px, 1.8vw, 26px)',
          }}
        >
          {/* The giant wordmark, decorative: the bottom bar's link names
              the board. Sized in FOOTER_CSS so it shows whole at every width. */}
          <p aria-hidden="true" className="footer-wordmark">{brand.name}</p>

          {/* Main grid (Links only) */}
          <div
            className="footer-link-grid"
            style={{
              display: 'grid',
              gap: '28px 18px',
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
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
                  {col.links.map((link) => {
                    const isExternal = link.href.startsWith('http');
                    if (isExternal) {
                      return (
                        <li key={link.href + link.label}>
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="footer-link"
                          >
                            {link.label}
                          </a>
                        </li>
                      );
                    }
                    return (
                      <li key={link.href + link.label}>
                        <Link href={link.href} className="footer-link">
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
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
                  {moreBoards.map((board) => (
                    <li key={board.url}>
                      <a
                        href={board.url}
                        rel="nofollow"
                        className="footer-link"
                      >
                        {board.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </FooterFold>
            )}
          </div>

          {/* ── Bottom area: the legal row, then the brand row.
              Split into two rows so the legal links, the social icons and
              the company line don't fight for one cramped flex row. ── */}

          {/* Sub-row 1: Legal links centered */}
          <nav
            className="footer-legal-row"
            aria-label="Legal"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0 22px',
              paddingTop: '18px',
              borderTop: '1px solid rgba(255,248,242,0.16)',
            }}
          >
            <Link href="/privacy" className="footer-legal-link">Privacy</Link>
            <Link href="/terms" className="footer-legal-link">Terms</Link>
            <Link href="/security" className="footer-legal-link">Security</Link>
            {/* Content audit P2 #9: the accessibility statement belongs in the
                legal/compliance row, and it was previously reachable from no
                page on the site despite being `robots: index`. */}
            <Link href="/accessibility" className="footer-legal-link">Accessibility</Link>
            <Link href="/sub-processors" className="footer-legal-link">Sub-processors</Link>
            <Link href="/data-request" className="footer-legal-link">Data Request</Link>
            <Link href="/do-not-sell" className="footer-legal-link">Do Not Sell or Share</Link>
            <button
              type="button"
              onClick={reopenConsentBanner}
              className="footer-legal-link"
            >Cookie Settings</button>
          </nav>

          {/* Sub-row 2: Logo + name and tagline | Socials, then the copyright line */}
          <div
            className="footer-bottom-bar"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '18px 28px',
            }}
          >
            {/* Left: Logo + Name + Tagline. NP's logo mark sits on a cream
                circle, so the plum head shows on the plum band; the name
                beside it names the link, so the picture is decorative. */}
            <div className="footer-bar-left" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 18px' }}>
              <Link href="/" className="footer-brand">
                <span
                  aria-hidden="true"
                  style={{
                    flex: '0 0 auto',
                    width: 42,
                    height: 42,
                    borderRadius: '50%',
                    backgroundColor: '#FFF8F2',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Image
                    src="/logo-mark.png"
                    alt=""
                    width={26}
                    height={34}
                    sizes="26px"
                    loading="lazy"
                    style={{ display: 'block', width: 26, height: 34, objectFit: 'contain' }}
                  />
                </span>
                <span className="font-heading" style={{ fontSize: '20px', fontWeight: 400, lineHeight: 1, whiteSpace: 'nowrap' }}>
                  {brand.name}
                </span>
              </Link>
              <p className="footer-tagline" style={{ fontSize: '14.5px', color: FOOTER_LEGAL_TEXT, margin: 0 }}>
                Jobs for {brand.niche.descriptor}s, updated daily.
              </p>
            </div>

            {/* Right: Social icons (clay: their markup and style unchanged) */}
            <div className="footer-bar-center" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>

              {/* Pebble Social Icons — organic shapes from hero. One per
                  profile in brand.social, which holds only profiles the board
                  owns (config/brand.ts). */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {[
                  { icon: FacebookLogo, href: brand.social.facebook, label: 'Facebook', color: '#F9A8D4', shape: '61% 39% 45% 55% / 40% 62% 38% 60%' },
                  { icon: YoutubeLogo, href: brand.social.youtube, label: 'YouTube', color: '#c4b5fd', shape: '50% 50% 60% 40% / 55% 45% 52% 48%' },
                  { icon: LinkedinLogo, href: brand.social.linkedin, label: 'LinkedIn', color: '#FDBA74', shape: '67% 33% 48% 52% / 45% 58% 42% 55%' },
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

            {/* Last: Copyright + legal address, on its own line.
                SEO Fix M15: surface the legal mailing address as a trust
                signal for E-E-A-T (a real LLC operates this site, with a
                real registered address).
                The line may break after the dot and after the street: each
                part keeps itself whole, and the spaces between them are real,
                so on a 320 pixel phone the ZIP code is not cut off and a
                screen reader (the dot is hidden from it) reads the entity
                and the street apart. */}
            <div className="footer-bar-right" style={{ display: 'flex', alignItems: 'center', flex: '1 1 100%' }}>
              <p style={{ fontSize: '13.5px', color: FOOTER_LEGAL_TEXT, margin: 0, lineHeight: 1.6 }}>
                © {new Date().getFullYear()} {brand.name} · operated by {brand.legal.entityName}
                <span className="footer-address-sep" aria-hidden="true" style={{ margin: '0 4px 0 8px' }}>·</span>{' '}
                <span style={{ whiteSpace: 'nowrap' }}>{brand.legal.addressLine},</span>{' '}
                <span style={{ whiteSpace: 'nowrap' }}>{brand.legal.addressCity}, {brand.legal.addressRegion} {brand.legal.addressPostalCode}</span>
              </p>
            </div>
          </div>

          {/* Footer responsive styles. Scoped rules with !important, so they
              beat the older .footer-link-grid rules in app/globals.css. */}
          <style jsx>{`
            @media (min-width: 761px) {
              .footer-link-grid {
                /* auto-fit lets the column count breathe with the viewport:
                   all seven columns in one row from about 1150 pixels, fewer
                   per row below that. */
                grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)) !important;
                max-width: none !important;
                margin: 0 !important;
                gap: 28px 18px !important;
                padding-top: 0 !important;
                padding-bottom: 0 !important;
              }
            }
            @media (max-width: 768px) {
              .footer-bottom-bar {
                align-items: flex-start !important;
              }
              .footer-bar-left {
                flex-wrap: wrap !important;
              }
              .footer-bar-right {
                flex-wrap: wrap !important;
              }
              .footer-tagline {
                white-space: normal !important;
              }
            }
            @media (max-width: 480px) {
              .footer-link-grid {
                grid-template-columns: 1fr !important;
              }
            }
            /* A phone: the folded columns are one list of headings, each a
               row (FooterFold). Last, so it wins over the 480px rule. */
            @media (max-width: 760px) {
              .footer-link-grid {
                grid-template-columns: 1fr !important;
                gap: 0 !important;
                padding-top: 0 !important;
                padding-bottom: 8px !important;
              }
            }
          `}</style>
          {/* The footer's own rules and the column fold's rules (FOOTER_CSS
              and FOOTER_FOLD_CSS above). */}
          <style>{FOOTER_CSS}</style>
          <style>{FOOTER_FOLD_CSS}</style>
        </div>
      </footer>
    </>
  );
}
