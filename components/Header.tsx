'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Plus } from 'lucide-react';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import HeaderAuth from '@/components/auth/HeaderAuth';
import PhoneMenu from '@/components/PhoneMenu';
import { WORDMARK } from '@/config/niche/copy';
import { roleLinks } from '@/lib/nav/role-links';

/*
 * Header: Berry Editorial (the owner's pick, 2026-12-07), the long bar of the
 * approved artboard's first section.
 *
 * A white pill bar (radius 999) with a full #EADBD3 hairline and a soft plum
 * shadow, running nearly the full window width on a cream strip. On the left
 * NP's logo mark and the board's name in Young Serif, plum with the accent
 * word in berry; in the middle the nav links in Onest, plum, with a blush
 * tint and berry text on hover and on the page on screen; on the right Log in
 * as a quiet cream pill and Sign up as the berry pill with its keycap edge
 * (components/auth/HeaderAuth.tsx). An employer's Post Job is the same berry
 * pill. Every state lives in the stylesheet below, never in mouse handlers:
 * an inline box-shadow beats the keyboard focus ring. Contrast is pinned in
 * tests/regressions/header-berry-editorial.test.ts.
 *
 * On a phone (below 1024 pixels) the bar holds the logo and the board's name
 * on the left and the phone menu's round button on the right, on every page
 * (components/PhoneMenu.tsx, the phone restructure the owner approved on
 * 2026-11-27): the same button and the same menu everywhere. Sign in, Sign up
 * and the account control live in that menu, so the bar never crowds. The
 * one exception is the jobs page's own Create Alert control, which it places
 * in #nav-alert-slot beside the button while filters are active.
 */

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Public nav — shown when NOT logged in. Guides (the career guides store)
  // joined after Salary Guide on 2026-12-17; five links still fit the bar at
  // 1024 pixels, where the desktop nav starts.
  const publicNavLinks = [
    { href: '/jobs', label: 'Browse Jobs' },
    { href: '/salary-guide', label: 'Salary Guide' },
    { href: '/guides', label: 'Guides' },
    { href: '/for-employers', label: 'Employers' },
    { href: '/resources', label: 'Resources' },
  ];

  // A signed-in visitor's own links (lib/nav/role-links.ts), the same list
  // the phone menu opens with; the public links otherwise.
  const navLinks = roleLinks(userRole) ?? publicNavLinks;

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  // Hide header on auth pages — they have their own branding
  const AUTH_ROUTES = ['/login', '/signup', '/forgot-password', '/reset-password', '/employer/login', '/employer/signup'];
  if (AUTH_ROUTES.some(r => pathname?.startsWith(r))) return null;

  return (
    <>
      {/* Spacer — pushes page content down past the position:fixed nav.
          Total nav footprint = 18px top + 64px nav pill + 18px bottom = 100px.
          The strip is symmetric so the floating bar reads as vertically
          centered inside its band. The hero pulls up under it by 80. */}
      <div style={{ height: 100 }} />

      {/* Floating navbar wrapper. Solid background matching the page's
          cream ground so the strip above, below and beside the bar stays
          opaque when the page scrolls; without it, content slips up through
          the strip and renders behind the bar. pointer-events: none stays on
          the wrapper so clicks pass through to the page below the bar. A page
          may give the strip its own ground through --site-header-strip
          (app/not-found.css); every other page leaves it unset and gets the
          cream. The side gutters grow from 16 to 24 pixels, so the bar runs
          nearly the full window width at every size. */}
      <div
        className="fixed top-0 left-0 right-0 z-[100]"
        style={{
          padding: '18px clamp(16px, 1.6vw, 24px)',
          pointerEvents: 'none',
          background: 'var(--site-header-strip, var(--be-cream))',
        }}
      >
        <header
          className="transition-all duration-300"
          style={{
            // The long bar (owner rule: the nav runs nearly the full window
            // width, and it may grow on wide screens): no max-width cap, the
            // wrapper's gutters bound it. At rest the artboard's soft plum
            // shadow; once the page scrolls it deepens in the same hue so the
            // bar lifts off the content sliding under it.
            maxWidth: 'none',
            width: '100%',
            height: 64,
            boxSizing: 'border-box',
            borderRadius: '999px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #EADBD3',
            boxShadow: scrolled
              ? '0 16px 36px rgba(58,22,38,0.12)'
              : '0 12px 32px rgba(58,22,38,0.07)',
            display: 'flex',
            alignItems: 'center',
            paddingLeft: 'clamp(12px, 1.2vw, 16px)',
            paddingRight: '7px',
            pointerEvents: 'auto',
            transition: 'box-shadow 0.3s ease, transform 0.3s ease',
          }}
          suppressHydrationWarning
        >
          {/* ═══ LEFT: Logo ═══ */}
          <div className="flex items-center flex-shrink-0">
            <Link href="/" className="hdr-logo">
              {/* NP's own logo mark, cropped tight (public/logo-mark.png).
                  The board's name beside it names the link, so the picture
                  is decorative. next/image picks the format and the srcset;
                  `sizes` keeps the download to the 38px it shows at, and
                  priority, since the bar is above the fold on every page. */}
              <Image
                src="/logo-mark.png"
                alt=""
                width={38}
                height={50}
                priority
                sizes="38px"
                style={{ width: 38, height: 50, objectFit: 'contain', flexShrink: 0 }}
                quality={90}
              />
              {/* The board's name shows on a phone too, a little smaller on
                  the narrowest screens (the .hdr-word rule below), so the bar
                  stays one row beside the menu button. */}
              <span
                className="font-heading hdr-word"
                style={{
                  fontSize: '25px',
                  fontWeight: 400,
                  color: '#3A1626',
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  lineHeight: 1,
                }}
              >
                {WORDMARK.primary}{' '}
                <span style={{ color: '#B8185F' }}>{WORDMARK.accent}</span>
              </span>
            </Link>
          </div>

          {/* ═══ CENTER: Nav ═══ */}
          <nav className="hidden lg:flex items-center justify-center flex-1 min-w-0 gap-0.5 mx-3">
            {navLinks.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="nav-pill-floating"
                  aria-current={active ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* ═══ Page-owned slot ═══
              app/jobs/JobsPageClient.tsx portals its "Create alert" button in
              here (owner direction 2026-09-12: the control lives in the nav
              bar). Empty everywhere else; the page keeps the modal, the
              filter prefill and the "only when filters are active" rule. On a
              phone it sits just left of the menu button: its auto margin
              pushes both to the right end of the bar. */}
          <div id="nav-alert-slot" className="flex items-center ml-auto lg:ml-0 mr-2 lg:mr-0" />

          {/* ═══ RIGHT: Auth ═══
              Mounted at every width, so on a phone too it finds out who is
              signed in and tells the phone menu and the bottom bar
              (lib/auth-role-store.ts); it shows from 1024 pixels up. */}
          <div className="hidden lg:flex items-center gap-2 flex-shrink-0">
            {userRole === 'employer' && <PostJobCTA />}
            <HeaderAuth onRoleChange={(role) => setUserRole(role)} />
          </div>

          {/* Phone: the menu's round button at the right end of the bar, on
              every page. Sign in, the account control and Post a Job are in
              the menu. */}
          <PhoneMenu className="lg:hidden" />
        </header>
      </div>

      {/* The bar's stylesheet. Static, no interpolation. */}
      <style>{`
        /* The logo link: the mark and the board's name, side by side. */
        .hdr-logo {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          min-height: 52px;
          padding-right: 6px;
          border-radius: 999px;
          text-decoration: none;
        }
        .hdr-logo:focus-visible {
          outline: 3px solid #B8185F;
          outline-offset: 3px;
          box-shadow: none;
        }
        /* Desktop nav links. Every state lives here rather than in inline
           styles set from mouse handlers: an inline box-shadow beats any
           stylesheet rule, which erased the keyboard focus ring. The ring is
           an outline, and no state paints a shadow, so nothing competes
           with it. */
        .nav-pill-floating {
          display: inline-flex;
          align-items: center;
          min-height: 44px;
          padding: 0 clamp(11px, 1.1vw, 17px);
          border-radius: 999px;
          font-size: clamp(14.5px, 1.05vw, 15.5px);
          font-weight: 600;
          color: #3A1626;
          background-color: transparent;
          border: 1px solid transparent;
          box-shadow: none;
          text-decoration: none;
          white-space: nowrap;
          transition: background-color 0.16s ease, color 0.16s ease, transform 0.16s ease;
        }
        .nav-pill-floating:hover:not([aria-current="page"]) {
          background-color: #FBE3EC;
          color: #B8185F;
        }
        .nav-pill-floating[aria-current="page"] {
          color: #9C134F;
          background-color: #FBE3EC;
        }
        .nav-pill-floating:focus-visible {
          outline: 3px solid #B8185F;
          outline-offset: 3px;
          box-shadow: none;
        }
        .nav-pill-floating:active {
          transform: scale(0.98);
        }
        /* Employer "Post Job": the berry pill of Sign up, with its keycap
           lower edge. It lifts 2px on hover and presses down on click. Every
           state lives here, not in inline styles or mouse handlers, because
           an inline box-shadow beats the keyboard focus ring. */
        .header-post-job {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 46px;
          box-sizing: border-box;
          padding: 0 20px;
          border-radius: 999px;
          font-size: 15.5px;
          font-weight: 700;
          color: #FFFFFF;
          background-color: #B8185F;
          border: 0;
          box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184,24,95,0.16);
          text-decoration: none;
          white-space: nowrap;
          transition: background-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
        }
        .header-post-job:hover {
          color: #FFFFFF;
          background-color: #9C134F;
          transform: translateY(-2px);
        }
        .header-post-job:active {
          transform: translateY(2px);
          box-shadow: 0 1px 0 #7E0F40;
        }
        .header-post-job:focus-visible {
          outline: 3px solid #B8185F;
          outline-offset: 3px;
          box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184,24,95,0.16);
        }
        @media (prefers-reduced-motion: reduce) {
          .nav-pill-floating,
          .header-post-job { transition: none; }
          .nav-pill-floating:active,
          .header-post-job:hover,
          .header-post-job:active { transform: none; }
        }
        /* "Create alert" (portaled from /jobs): icon-only below the desktop nav
           breakpoint so it fits beside the menu button. The 26px bell pebble
           plus padding and border comes to 42px, so a 44px floor keeps the
           icon-only control at the touch minimum (content stays centered).
           The board's name beside the logo keeps its size where the screen
           allows and shrinks on the narrowest phones, so the bar stays on
           one row. */
        @media (max-width: 1023px) {
          #nav-alert-slot .jp-alert-btn .jp-alert-label { display: none; }
          #nav-alert-slot .jp-alert-btn {
            padding: 7px 9px !important;
            min-height: 44px;
            min-width: 44px;
            justify-content: center;
          }
          .hdr-word { font-size: clamp(18px, 5.6vw, 22px) !important; }
        }
      `}</style>
    </>
  );
}

/**
 * Primary employer CTA, `+ Post Job`, in the desktop bar. The berry pill with
 * its keycap edge (the same as Sign up), distinct from the quiet nav links
 * next to it. Surfaces the employer's main money action from every page in
 * one tap; on a phone the menu's Post a Job button does the same. Styled by
 * the .header-post-job rules in Header's stylesheet so hover never writes an
 * inline box-shadow over the keyboard focus ring.
 */
function PostJobCTA() {
  return (
    <Link
      href="/post-job"
      className="header-post-job"
      aria-label="Post a new job"
    >
      <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
      Post Job
    </Link>
  );
}
