import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { brand } from '@/config/brand';
import { artFadeMasks } from '@/components/ImmersiveImage';
import { JOB_ALERT_LINK_REL, isPrefilledJobAlertHref } from '@/lib/job-alerts/alert-link';
import { ART_GROUND } from '@/lib/pseo/category-art-ground';

/**
 * The hero art is square and letterboxed to the panel height (380px, 240px
 * under 900px). A phone (760px and narrower) shows no panel (data-phone-hide
 * below, app/globals.css), so the 1 pixel hint sends it the smallest copy of
 * the art, the one picture here that loads at once.
 */
const HERO_ART_SIZES = '(max-width: 760px) 1px, (max-width: 900px) 240px, 380px';

/** The hero art is square; its edges fade into the panel's ground where a band lies beside them. */
const HERO_ART_FADE = artFadeMasks(1);

/* ═══════════════════════════════════════════════════════════════
   CategoryHero — Layout 5: Oversized type / asymmetric collage
   Fonts: Lora (heading), Inter (body/ui)
   ═══════════════════════════════════════════════════════════════ */

export type CategoryHeroCrumb = string | { label: string; href?: string };

interface NormalizedCrumb {
  label: string;
  href: string | null;
}

/**
 * Site-relative href for a crumb. BreadcrumbSchema items carry absolute
 * `${brand.baseUrl}/...` URLs; the visible link is rendered relative so it
 * stays on the current origin (preview and local builds included). Only
 * same-site paths are accepted: anything else renders as plain text rather
 * than an off-site link.
 */
export function crumbHref(href: string | undefined, baseUrl: string): string | null {
  if (!href) return null;
  if (href.startsWith('/') && !href.startsWith('//')) return href;
  const base = baseUrl.replace(/\/+$/, '');
  if (href === base) return '/';
  if (href.startsWith(`${base}/`)) return href.slice(base.length);
  return null;
}

/** Normalise the trail; the current page (last item) is never a link. */
export function normalizeCrumbs(crumbs: readonly CategoryHeroCrumb[], baseUrl: string): NormalizedCrumb[] {
  return crumbs.map((crumb, i) => {
    const isLast = i === crumbs.length - 1;
    if (typeof crumb === 'string') return { label: crumb, href: null };
    return { label: crumb.label, href: isLast ? null : crumbHref(crumb.href, baseUrl) };
  });
}

/** One BreadcrumbList item, as the page hands it to components/BreadcrumbSchema. */
export interface SchemaCrumb {
  name: string;
  url: string;
}

/**
 * Hero trail from the page's BreadcrumbSchema items, so the visible crumbs
 * carry exactly the labels and URLs the JSON-LD declares (Google requires
 * breadcrumb structured data to describe visible content). P10 pseo-jobs #2:
 * the per-route category landings, the state hub, the city hub and the metro
 * guides still passed label-only string arrays ('Careers', 'By State', ...)
 * after the shared template was converted, so those pages rendered plain
 * spans whose labels did not even match their schema.
 */
export function crumbsFromSchema(items: readonly SchemaCrumb[]): CategoryHeroCrumb[] {
  return items.map(({ name, url }) => ({ label: name, href: url }));
}

interface CategoryHeroProps {
  /** Category background color (from the watercolor asset) */
  bgColor: string;
  /** Watercolor hero image path */
  heroImage: string;
  /** Alt text for the hero image */
  heroAlt: string;
  /** Live badge text, e.g. "395 live roles · updated 4 min ago" */
  badgeText: string;
  /**
   * Breadcrumb trail. Pass `{ label, href }` items built from the same array
   * as the page's BreadcrumbSchema so the visible trail links to exactly the
   * URLs the JSON-LD declares. A bare string renders as unlinked text.
   */
  breadcrumbs: CategoryHeroCrumb[];
  /** Line 1 of the oversized heading */
  headlineLine1: string;
  /** Line 2 of the oversized heading */
  headlineLine2: string;
  /** Italic sub-line below the big type */
  headlineSub: string;
  /** Floating tag on the photo — bold title */
  photoTagTitle?: string;
  /** Floating tag on the photo — body text */
  photoTagBody?: string;
  /** Stats array for the footer row */
  stats: { value: string; label: string }[];
  /** Description paragraph */
  description: string;
  /** Primary CTA */
  ctaLabel: string;
  ctaHref: string;
  /** Secondary CTA */
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
}

// (An `isDark(hex)` luminance helper used to sit here with no call site —
// removed alongside the dead-prop fix below. bgColor now feeds the --cat-color
// custom property (the swatch circle) and stands in for the panel's ground when
// the art has no sampled ground; nothing branches on its luminance.)

/**
 * Trailing "· updated <something>" segment of a badge string.
 * `[^·]*$` so only the last segment is considered — the count segment ahead of
 * it is never touched.
 */
const FRESHNESS_SEGMENT = /\s*·\s*updated\s+([^·]*?)\s*$/i;

/**
 * A freshness claim anchored to a calendar date, e.g. "Jul 12" — the form
 * formatStatsBadge() emits for a stats row it did NOT recompute today. A date
 * stays true no matter how long the HTML is cached.
 */
const DATED_FRESHNESS = /^[A-Za-z]{3,9}\.?\s+\d{1,2}(,\s*\d{4})?$/;

/**
 * Drop a freshness claim this component cannot stand behind.
 *
 * WHY (P2 #15's hole): rendering `badgeText` made ~30 previously-dead strings
 * visible, and only the two pSEO templates derive theirs through
 * formatStatsBadge(); 26 app/ routes hardcode "· updated today" and
 * category-landing-template hardcodes "· updated daily". Every one of those
 * routes is `revalidate = 3600` ISR, so on the long tail (/jobs/city/[slug]
 * alone is 4,135 pages) Next serves stale-while-revalidate HTML baked days or
 * weeks earlier — HTML that would assert it was updated today. That is the
 * precise false-freshness claim formatStatsBadge exists to prevent, and a
 * relative claim cannot survive HTML caching even when the caller DID derive
 * it, because the render date is baked in with it.
 *
 * So the rule is a whitelist, not a blacklist: a freshness segment survives
 * only when it names a date. Anything relative ("today", "daily", "4 min ago")
 * is dropped and the count — the informative half — still renders. Fixing this
 * inside the component keeps it out of 27 foreign files that were not handed
 * over, and it holds for call sites added later.
 */
export function stripUnverifiableFreshness(badgeText: string): string {
  const match = badgeText.match(FRESHNESS_SEGMENT);
  if (!match) return badgeText;
  if (DATED_FRESHNESS.test(match[1])) return badgeText;
  return badgeText.slice(0, match.index).trimEnd();
}

/**
 * The pulsing dot reads as a live-inventory indicator, so it is gated on the
 * badge actually making one. `badgeText="Nationwide"` (/jobs/locations) and
 * `badgeText="Job Alerts"` (/job-alerts) state no inventory and get the pill
 * without the dot.
 */
const claimsLiveInventory = (badgeText: string): boolean => /\blive\b/i.test(badgeText);

/**
 * Longest headline line, in characters, that still sets at the oversized
 * display size. Rank audit 2026-12-04 B3: headlines name the role in full
 * ("Nurse Practitioner Jobs"), and at that size a word as long as
 * "Practitioner" runs past the column, so a longer line sets smaller.
 */
export const LONG_HEADLINE_CHARS = 12;

/** The H1's classes: the smaller display size once a line runs past LONG_HEADLINE_CHARS. */
export function heroHeadlineClass(headlineLine1: string, headlineLine2: string): string {
  const longest = Math.max(headlineLine1.length, headlineLine2.length);
  return longest > LONG_HEADLINE_CHARS ? 'cath5-h1 cath5-h1--long' : 'cath5-h1';
}

export default function CategoryHero({
  bgColor,
  heroImage,
  heroAlt,
  badgeText,
  breadcrumbs,
  headlineLine1,
  headlineLine2,
  headlineSub,
  photoTagTitle,
  photoTagBody,
  stats,
  description,
  ctaLabel,
  ctaHref,
  secondaryCtaLabel,
  secondaryCtaHref,
}: CategoryHeroProps) {
  // Asymmetric coloring: cream bg, category color on photo + decorative circle.
  // The ink and its soft tone are the Berry plum ink and muted plum, and
  // the hairlines are drawn from the same plum.
  const ink       = '#3A1626';
  const inkSoft   = '#6B4655';
  const rule      = 'rgba(58,22,38,.16)';
  const teal      = '#BE185D';
  const tealDeep  = '#9D174D';

  // See stripUnverifiableFreshness above: the count survives, an unverifiable
  // freshness claim does not.
  const badge = stripUnverifiableFreshness(badgeText ?? '');
  const crumbs = normalizeCrumbs(breadcrumbs ?? [], brand.baseUrl);
  // The panel beside the art is the art's own sampled edge colour (a state
  // diorama's declared backdrop when the art is not in the table), so the
  // swatch colour never shows as a band beside the picture.
  const photoGround = ART_GROUND[heroImage] ?? bgColor;

  return (
    <section className="cath5" style={{ background: '#faf6ef', padding: '48px 56px 0', position: 'relative', overflow: 'hidden' }}>
      {/* ── Decorative swatch circles ── */}
      <div className="cath5-swatch" />

      <div style={{ position: 'relative' }}>
        {/* ── Row 1: live-inventory pill · breadcrumb trail ──
            `badgeText` (required) was destructured but never
            rendered, so all ~30 call sites built a badge string and the
            component silently discarded it. The .cath5-row1 row, the
            .cath5-badge pill and the .cath5-dot indicator below were authored
            for exactly this slot. Everything here is server-rendered from
            props, so restoring it costs no layout shift. Only the two pSEO
            templates derive freshness (formatStatsBadge); the rest hardcode it,
            hence the stripUnverifiableFreshness() guard above.

            The breadcrumb trail keeps its own contract: BreadcrumbSchema emits
            the JSON-LD, this renders the same hierarchy in the DOM so users can
            orient themselves (WCAG 2.4.8). Ancestor crumbs given an href render
            as links to the same URLs the JSON-LD declares; the last item is
            the current page, carries aria-current="page" and is not a link.
            Callers that render their own linked breadcrumb band pass [] and
            only the pill shows. */}
        {(badge || crumbs.length > 0) && (
          <div className="cath5-row1">
            {badge && (
              <span className="cath5-badge">
                {claimsLiveInventory(badge) && <span className="cath5-dot" aria-hidden="true" />}
                {badge}
              </span>
            )}
            {crumbs.length > 0 && (
              <nav aria-label="Breadcrumb" className="cath5-crumbs-slot">
                <ol className="cath5-crumbs" style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexWrap: 'wrap' }}>
                  {crumbs.map(({ label, href }, i) => {
                    const isLast = i === crumbs.length - 1;
                    // The current page is announced to assistive technology
                    // but not shown: the H1 directly below names it, so the
                    // visible trail ends at the parent (owner request,
                    // 2026-09-16). The parent therefore draws no separator.
                    const liClass = isLast ? 'cath5-crumb-current' : i === crumbs.length - 2 ? 'cath5-crumb-tail' : undefined;
                    return (
                      <li key={`${label}-${i}`} className={liClass}>
                        {href ? (
                          <Link href={href} className="cath5-crumb-link">{label}</Link>
                        ) : (
                          <span aria-current={isLast ? 'page' : undefined} className={isLast ? 'cath5-crumb-now' : undefined}>
                            {label}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </nav>
            )}
          </div>
        )}
        {/* ── STAGE: Oversized type + photo ── */}
        <div className="cath5-stage">
          <h1 className={heroHeadlineClass(headlineLine1, headlineLine2)}>
            {headlineLine1}<br />
            {headlineLine2}
            {/* M-06: the sub line is display:block, so this space never
                shows; it keeps the extracted H1 text from running
                "NP Jobs" into the sub line. */}
            {' '}
            <span className="cath5-h1-sub">
              <em>{headlineSub}</em>
            </span>
          </h1>
          {/* Decorative on a phone (the phone restructure the owner approved
              on 2026-11-27): not shown there. */}
          <div className="cath5-photo" data-phone-hide="">
            {/* The art is letterboxed so nothing is cropped. The bands beside
                it are the art's own sampled edge colour, and the art's left
                and right edges fade into it, so no seam shows (owner request,
                2026-09-16). The bands were once the art's outermost columns
                stretched 40 times, which drew streaks wherever an edge
                carried detail. The art is square and renders at the panel
                height, so the size hint is the panel height, not the column
                width. */}
            <div className="cath5-photo-art">
              <Image src={heroImage} alt={heroAlt} fill priority sizes={HERO_ART_SIZES} style={{ objectFit: 'contain' }} quality={90} />
            </div>
            {/* Same defect as the badge: both photo-tag props were
                destructured and dropped while .cath5-photo-tag sat unused in
                the stylesheet. No caller passes them today, so this renders
                nothing until one does. */}
            {(photoTagTitle || photoTagBody) && (
              <div className="cath5-photo-tag">
                {photoTagTitle && <b>{photoTagTitle}</b>}
                {photoTagBody}
              </div>
            )}
          </div>
        </div>

        {/* ── FOOTER: Stats+Description left | CTAs under image ── */}
        <div className="cath5-footer">
          <div className="cath5-footer-left">
            <div className="cath5-stats">
              {stats.map((s, i) => (
                <div key={i}>
                  {s.value}
                  <small>{s.label}</small>
                </div>
              ))}
            </div>
            <p className="cath5-deck">{description}</p>
          </div>
          <div className="cath5-ctas">
            <Link href={ctaHref} className="cat-cta-primary" style={{
              padding: '14px 32px', borderRadius: '999px', fontWeight: 700, fontSize: '14px',
              background: '#BE185D', color: '#fff', textDecoration: 'none',
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              boxShadow: '4px 4px 12px rgba(190,24,93,0.2)',
            }}>
              {ctaLabel} <ArrowRight size={16} />
            </Link>
            {secondaryCtaLabel && secondaryCtaHref && (
              <Link href={secondaryCtaHref} rel={isPrefilledJobAlertHref(secondaryCtaHref) ? JOB_ALERT_LINK_REL : undefined} className="cat-cta-primary" style={{
                padding: '14px 28px', borderRadius: '999px', fontWeight: 700, fontSize: '14px',
                background: 'rgba(255,255,255,0.8)', color: ink, textDecoration: 'none',
                display: 'inline-flex', alignItems: 'center', gap: '8px',
                border: '1px solid rgba(0,0,0,0.08)',
                boxShadow: '4px 4px 12px rgba(0,0,0,0.06)',
                backdropFilter: 'blur(8px)',
              }}>
                {secondaryCtaLabel} <ArrowRight size={16} />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ── Scoped styles — using CSS vars from the component ── */}
      <style>{`
        .cath5 {
          --ink: ${ink};
          --ink-soft: ${inkSoft};
          --rule: ${rule};
          --teal: ${teal};
          --teal-deep: ${tealDeep};
          --cat-color: ${bgColor};
          --photo-ground: ${photoGround};
          /* .cath5-badge referenced --pill-bg / --pill-border, which nothing
             ever defined — an unresolved custom property is invalid at
             computed-value time, so the pill would have rendered with no
             background and an inherited border colour. Defined here against
             the cream stage so the glass pill reads as intended. */
          --pill-bg: rgba(255, 255, 255, .72);
          --pill-border: rgba(58, 22, 38, .12);
        }

        /* ── Decorative swatch ── */
        .cath5-swatch {
          position: absolute; inset: 0; pointer-events: none;
        }
        .cath5-swatch::before {
          content: ""; position: absolute;
          left: -80px; top: -80px;
          width: 480px; height: 480px;
          border-radius: 50%;
          background: var(--cat-color);
          opacity: 0.35;
        }
        .cath5-swatch::after {
          content: ""; position: absolute;
          right: -100px; bottom: -140px;
          width: 380px; height: 380px;
          border-radius: 50%;
          background: #DCEFE3; /* the Berry leaf tint */
          opacity: 0.35;
        }

        /* ── Row 1 ──
           Flex rather than a grid: both slots are conditional (pSEO
           templates pass breadcrumbs={[]}), and with a fixed column template
           an omitted slot silently shifted the next one into the wrong column. */
        .cath5-row1 {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px 16px;
          margin-bottom: 24px;
          font: 500 12px/1 'Inter', var(--font-inter), system-ui, sans-serif;
          letter-spacing: .14em;
          text-transform: uppercase;
          color: var(--ink-soft);
        }
        .cath5-crumbs-slot {
          flex: 1 1 auto;
          display: flex;
          justify-content: center;
          min-width: 0;
        }
        .cath5-badge {
          display: inline-flex; align-items: center; gap: 8px;
          background: var(--pill-bg);
          padding: 8px 14px; border-radius: 999px;
          border: 1px solid var(--pill-border);
          font: 500 12px/1 'Inter', var(--font-inter), system-ui, sans-serif;
          color: var(--ink-soft);
          letter-spacing: .04em;
          text-transform: none;
        }
        .cath5-dot {
          width: 7px; height: 7px; border-radius: 99px;
          background: var(--teal);
          display: inline-block;
          animation: cath5-pulse 1.6s ease-in-out infinite;
        }
        @keyframes cath5-pulse {
          0%, 100% { opacity: .4; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.2); }
        }
        /* The pulse is decorative and runs indefinitely, and it now ships on
           ~30 route families. app/globals.css's reduced-motion block is a
           class ALLOWLIST (.animate-*, .reveal-*, .animate-shimmer,
           .hero-gradient-text), not a universal selector, so it cannot reach
           this component-scoped class — gate it here. */
        @media (prefers-reduced-motion: reduce) {
          .cath5-dot { animation: none; opacity: 1; }
        }
        .cath5-crumbs {
          display: flex; gap: 14px;
          color: var(--ink-soft);
          opacity: 0.7;
        }
        /* Separator was \`span:not(:last-child)\`, but every span is the only
           child of its own <li>, so :last-child matched all of them and no
           separator ever rendered. Hang it off the <li> instead. */
        .cath5-crumbs li:not(:last-child)::after {
          content: "·"; margin-left: 14px;
        }
        /* The current page stays in the list for assistive technology but is
           not drawn (the H1 names it), so its parent draws no separator. */
        .cath5-crumbs li.cath5-crumb-tail::after { content: none; margin-left: 0; }
        .cath5-crumbs li.cath5-crumb-current {
          position: absolute; width: 1px; height: 1px; overflow: hidden;
          clip: rect(0 0 0 0); white-space: nowrap;
        }
        .cath5-crumb-now { color: var(--ink) !important; opacity: 1; }
        .cath5-crumb-link {
          color: inherit;
          text-decoration: underline;
          text-decoration-color: transparent;
          text-underline-offset: 4px;
          transition: text-decoration-color 0.2s ease, color 0.2s ease;
        }
        .cath5-crumb-link:hover { color: var(--teal-deep); text-decoration-color: currentColor; }
        .cath5-crumb-link:focus-visible {
          outline: 2px solid var(--teal);
          outline-offset: 3px;
          border-radius: 2px;
        }

        /* ── Stage ── */
        .cath5-stage {
          display: grid;
          grid-template-columns: 1.5fr 1fr;
          gap: 24px;
          align-items: end;
        }
        .cath5-h1 {
          font-family: var(--font-lora), 'Lora', Georgia, serif;
          font-weight: 700;
          font-size: clamp(72px, 12vw, 160px);
          line-height: .88;
          letter-spacing: -0.04em;
          margin: 0;
          color: var(--ink);
        }
        /* A headline line longer than LONG_HEADLINE_CHARS ("Nurse
           Practitioner Jobs"): a display size at which "Practitioner" fits
           the column. Two classes, so the size rules below for the
           oversized headline never override it. */
        .cath5-h1.cath5-h1--long {
          font-size: clamp(44px, 5.2vw, 84px);
          line-height: .96;
        }
        .cath5-h1-sub {
          display: block;
          font-family: var(--font-lora), 'Lora', Georgia, serif;
          font-style: italic;
          font-size: clamp(36px, 5.5vw, 72px);
          color: var(--teal);
          font-weight: 400;
          margin-top: -4px;
          letter-spacing: -0.02em;
        }
        .cath5-h1-sub em {
          font-family: var(--font-lora), 'Lora', Georgia, serif;
          font-style: italic;
          color: var(--teal);
        }
        /* A size container, so the art box and its fades follow the panel's
           own width and height (cqw, cqh). */
        .cath5-photo {
          position: relative;
          overflow: hidden;
          align-self: end;
          height: clamp(260px, 28vw, 380px);
          background: var(--photo-ground);
          container-type: size;
        }
        /* The square art as large as the panel allows, centred; a side fades
           into the ground only where a band lies beside it. */
        .cath5-photo-art {
          position: absolute;
          left: 50%; top: 50%;
          transform: translate(-50%, -50%);
          width: min(100cqw, 100cqh);
          aspect-ratio: 1 / 1;
          max-width: 100%; max-height: 100%;
          -webkit-mask-image: ${HERO_ART_FADE.across};
          mask-image: ${HERO_ART_FADE.across};
        }
        .cath5-photo-art img {
          -webkit-mask-image: ${HERO_ART_FADE.down};
          mask-image: ${HERO_ART_FADE.down};
        }
        .cath5-photo-tag {
          position: absolute;
          left: 16px; bottom: 16px;
          background: rgba(255,255,255,.92);
          padding: 10px 14px;
          border-radius: 10px;
          font: 500 12px/1.35 'Inter', var(--font-inter), sans-serif;
          color: var(--ink);
          max-width: 220px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.08);
        }
        .cath5-photo-tag b {
          color: var(--teal);
          display: block;
          font-weight: 700;
          font-size: 12px;
          margin-bottom: 3px;
          letter-spacing: .04em;
          text-transform: uppercase;
        }

        /* ── Footer ── */
        .cath5-footer {
          display: grid;
          grid-template-columns: 1.5fr 1fr;
          gap: 24px;
          align-items: center;
          margin-top: 32px;
          padding: 24px 0 40px;
          border-top: 1px solid var(--rule);
        }
        .cath5-footer-left {
          display: grid;
          grid-template-columns: auto 1fr;
          gap: 36px;
          align-items: center;
        }
        .cath5-stats {
          display: flex; gap: 32px;
          font-family: var(--font-lora), 'Lora', Georgia, serif;
        }
        .cath5-stats > div {
          font-size: 22px;
          line-height: 1;
          font-weight: 600;
          color: var(--ink);
        }
        .cath5-stats > div small {
          display: block;
          font-family: 'Inter', var(--font-inter), sans-serif;
          font-size: 11px;
          letter-spacing: .12em;
          text-transform: uppercase;
          color: var(--ink-soft);
          margin-top: 6px;
          font-weight: 500;
        }
        .cath5-deck {
          font: 400 14px/1.55 'Inter', var(--font-inter), sans-serif;
          color: var(--ink-soft);
          max-width: 54ch;
          margin: 0;
        }
        .cath5-ctas {
          display: flex; gap: 10px;
          justify-content: center;
          align-self: center;
        }
        /* A button label never breaks in two, at any width. */
        .cath5-ctas > a { white-space: nowrap; }
        .cat-cta-primary {
          transition: transform 0.25s ease, box-shadow 0.25s ease, filter 0.25s ease, background 0.25s ease;
        }
        .cat-cta-primary:first-child:hover {
          transform: translateY(-3px) scale(1.02);
          box-shadow: 0 10px 32px rgba(190,24,93,0.35) !important;
          filter: brightness(1.08);
        }
        .cat-cta-primary:nth-child(2):hover {
          transform: translateY(-3px);
          box-shadow: 0 8px 24px rgba(0,0,0,0.12) !important;
          background: rgba(255,255,255,0.95) !important;
          border-color: rgba(190,24,93,0.3) !important;
        }

        /* ── Responsive ── */
        /* Under 1200 pixels the footer stacks, the buttons under the numbers
           and the description: beside them, the buttons' column was too
           narrow for the two labels. Stacked, they start at the left edge
           with the numbers and the description above them. */
        @media (max-width: 1199px) {
          .cath5-footer {
            grid-template-columns: 1fr;
            gap: 20px;
          }
          .cath5-ctas { justify-content: flex-start; }
        }
        @media (max-width: 900px) {
          .cath5 { padding: 32px 24px 0 !important; }
          .cath5-row1 { gap: 10px 12px; }
          .cath5-crumbs-slot { flex-basis: 100%; justify-content: flex-start; }
          .cath5-stage { grid-template-columns: 1fr; gap: 16px; }
          .cath5-h1 { font-size: clamp(56px, 15vw, 96px); }
          .cath5-h1.cath5-h1--long { font-size: clamp(40px, 8vw, 64px); }
          .cath5-h1-sub { font-size: clamp(28px, 7vw, 44px); }
          .cath5-photo { height: 240px; }
          .cath5-stats { flex-wrap: wrap; gap: 20px; }
          .cath5-deck { justify-self: start; }
        }
        /* A phone: the numbers sit above the description instead of beside
           it (beside them it ran two or three words a line), and the two
           buttons take a full row each so neither label breaks in two.
           Under 374 pixels the headline goes on shrinking with the screen:
           held at 56 pixels, a word as long as "Correctional" was cut at
           the right edge. */
        @media (max-width: 760px) {
          .cath5-stage { grid-template-columns: minmax(0, 1fr); }
          .cath5-h1 { font-size: clamp(40px, 15vw, 96px); overflow-wrap: break-word; }
          .cath5-h1.cath5-h1--long { font-size: clamp(28px, 9vw, 48px); }
          .cath5-footer-left { grid-template-columns: minmax(0, 1fr); gap: 14px; }
          .cath5-stats { gap: 24px; }
          .cath5-deck { max-width: none; }
          .cath5-ctas { flex-direction: column; align-items: stretch; }
          .cath5-ctas > a { justify-content: center; white-space: nowrap; }
        }
      `}</style>
    </section>
  );
}
