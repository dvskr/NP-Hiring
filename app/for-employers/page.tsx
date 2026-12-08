import type { ReactNode } from 'react';
import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import FeaturedTestimonials from '@/components/FeaturedTestimonials';
// P2 #17 — public, aggregate-only salary benchmark. The widget owns its own
// query and its public-safety thresholds (components/tools/benchmark-model.ts);
// this page only decides where it sits.
import EmployerBenchmarkWidget from '@/components/tools/EmployerBenchmarkWidget';
// Live review item 8c (WP-5): the comparison table is a SHARED audited
// module — /pricing renders the SAME rows, so the honesty audit can no
// longer be forked away on one page and survive on the other. The
// cell-honesty rules live with the data in lib/employer-comparison.ts.
import { employerComparisonRows, type ComparisonRow } from '@/lib/employer-comparison';
import { config } from '@/lib/config';
import { REFUND_ANSWER, RENEWAL_LINE } from '@/lib/pricing-copy';
// Backlog 2.1: every string that depends on the launch-promo clock (the
// receipt hero, the pricing card, the CTAs, the pricing FAQ entries and the
// metadata) comes from this builder, read per render, so the page stops
// offering free posts on config.promoEndsAt without a deploy.
import { forEmployersCopy, RECRUITERS_FAQ, type EmployerFaq, type ForEmployersCopy } from './for-employers-copy';
import WaveGrid, { type WaveTile } from './fe-motion';
import { ArrowUpRight, Check, X } from 'lucide-react';
// Berry Editorial (owner's pick, 2026-12-07; raised to the home page's
// standard 2026-12-08): the page's look, by class.
import './for-employers.css';

// Hourly, so the promo-clock copy above switches without a redeploy.
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { meta } = forEmployersCopy(new Date());
  // Edge-generated OG card — no dependency on storage assets that don't
  // exist on this board (the old pmhnp-*.webp URL 400s). Its title follows
  // the promo clock like the description.
  const ogImage = `${brand.baseUrl}/api/og?title=${encodeURIComponent(meta.ogImageTitle)}&type=page`;
  return {
    title: meta.title,
    // Trimmed from 189 chars to ~145 for SERP display (audit 09 M-20).
    // Live review WP-5: "Reach thousands actively searching" was an
    // unmeasured audience-size claim (the subscriber counter is nowhere
    // near it) — restated without the number.
    description: meta.description,
    openGraph: {
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${brand.niche.short} employer hiring solutions` }],
    },
    twitter: { card: 'summary_large_image', images: [ogImage] },
    alternates: { canonical: `${brand.baseUrl}/for-employers` },
  };
}

/**
 * Comparison table (content audit P2 #16 — "make the comparison-table cells
 * honest") — MOVED to lib/employer-comparison.ts (live review item 8c,
 * WP-5) so /pricing and this page render one audited copy. The full
 * cell-honesty history and the rule for future edits travel with the data.
 * One cell changed in the move (live review items 1a–1d → 8a): the
 * "NP-Only Job Inventory" absolute became a screening commitment, because
 * the live inventory carried out-of-scope listings; the absolute may
 * return only when the WP-1 inventory-invariant test is green. The page
 * reads the rows at render time (employerComparisonRows), so the table
 * switches when the promo ends.
 */

// The FAQ entries that read the same in both phases. The page puts the
// promo-clock pricing entries from forEmployersCopy(now).pricingFaqs in
// front of these at render time, and that ONE list feeds both the FAQPage
// JSON-LD and the visible accordion — they cannot diverge (repo pattern:
// app/contact/page.tsx). Every number below is a lib/config token — never
// invent a figure here.
const EVERGREEN_FAQS = [
  {
    // P2 #16: this answer asserted "a 100% NP audience" — the same
    // unverifiable audience claim the comparison table deleted, and it feeds
    // the FAQPage JSON-LD, so it was being served to Google as a fact too.
    // Restated as what we can actually verify: distribution, not readership.
    // Live review item 8a (WP-5): "only carries" was an absolute inventory
    // guarantee the live inventory falsified (review items 1a–1d). Restated
    // as the screening commitment — what the pipeline actually does.
    q: 'Who sees my job posting?',
    a: `Your listing goes live on a board built exclusively for ${brand.niche.long} and ${brand.niche.adjective} nursing roles. Listings are screened and removed when flagged out of scope, so yours sits alongside relevant work rather than competing with unrelated listings. It is also highlighted in daily job-alert emails to subscribed candidates and receives its own indexed SEO page on Google.`,
  },
  {
    q: 'How do candidates apply?',
    a: 'Candidates apply directly on the platform and you get an instant notification for every application. You can also search the candidate pool yourself, unlock full profiles, and message qualified matches with InMails before they apply.',
  },
  {
    q: 'Can I edit my posting after it goes live?',
    a: 'Yes. Open your employer dashboard from the link in your confirmation email and click Edit on any posting. Changes to the salary, requirements, or description go live immediately.',
  },
  {
    // P2 #16: this answer states the ACTUAL policy from Terms §8, never a
    // guarantee. Since 2026-10-25 that policy is all sales final (owner
    // decision): the shared REFUND_ANSWER /pricing and /faq print, with only
    // the two exceptions §8 keeps. The Employer plan is retired
    // (2026-10-24), so the volume question counts no plan slots.
    q: 'Do you offer refunds or volume discounts?',
    a: `${REFUND_ANSWER} Hiring for several roles at once? Email us.`,
  },
  // Rank #1 build B16 (2026-12-04): the "nurse practitioner recruitment"
  // People Also Ask question. Its visible answer carries a link the JSON-LD
  // leaves out.
  RECRUITERS_FAQ,
];

/**
 * Links a visible FAQ answer ends with, by question. The FAQPage JSON-LD reads
 * only the question and the answer text, so the link stays on the page.
 */
const FAQ_ANSWER_LINKS: ReadonlyMap<string, { href: string; text: string }> = new Map([
  [RECRUITERS_FAQ.q, RECRUITERS_FAQ.link],
]);

/** The link after a FAQ answer, when the answer has one. */
function FaqAnswerLink({ question }: { question: string }) {
  const link = FAQ_ANSWER_LINKS.get(question);
  if (!link) return null;
  return (
    <>
      {' '}
      <Link href={link.href} className="fe-link">{link.text}</Link>
    </>
  );
}

/* The receipt's line items mirror the Full Package bento below; numbers come
   from lib/config so pricing changes stay in one place. */
function receiptItems(): string[] {
  return [
    `${config.durationDays}-day listing`,
    'Featured badge',
    // Derived from lib/config, not typed in — a limit change
    // must never leave a stale number on the receipt (P2 #16).
    `${config.limits.candidateUnlocksPerPosting} candidate unlocks`,
    `${config.limits.inmailsPerPosting} InMails`,
    'Live analytics',
    'Daily alert placement',
  ];
}

/* The four steps from a posted role to a hire, on this page's own numbered
   route (the home page tells the same four steps in its own band). The
   drawings are the employer step drawings, lifted off their painted ground.
   No "live in 5 minutes": nothing measures posting time. Going live on
   publish is what the post-job and /success flows actually do. */
const ROUTE_STEPS = [
  { picture: '/images/berry/steps/step-employer-post.webp', title: 'Post Your Listing', desc: `Start from an ${brand.niche.short} template or generate the full description with AI. Set required experience, and your post goes live as soon as you publish it.` },
  { picture: '/images/berry/steps/step-employer-reach.webp', title: `Reach Every ${brand.niche.short}`, desc: 'Your listing surfaces in semantic search, the weekly digest, and new-grad-friendly filters, plus its own indexed SEO page on Google.' },
  { picture: '/images/berry/steps/step-employer-browse.webp', title: 'Browse & Unlock in Bulk', desc: 'Search the talent pool with experience filters, then unlock multiple profiles in one click using your remaining credits.' },
  { picture: '/images/berry/steps/step-employer-track.webp', title: 'Track & Hire', desc: 'See per-job views, apply clicks, and CTR in the analytics dashboard. Export CSV to your ATS or hiring spreadsheet anytime.' },
] as const;

interface HiringGuide {
  readonly href: string;
  readonly icon: BerryIconName;
  readonly title: string;
  readonly blurb: string;
}

/* The employer content hub's three guides (P1 #18: links only; the hub and
   the guides live at /for-employers/resources). The first leads the band. */
const HIRING_GUIDES: readonly HiringGuide[] = [
  {
    href: '/for-employers/resources/how-to-hire',
    icon: 'book',
    title: `How to Hire a ${brand.niche.long}`,
    blurb: 'Process, credentialing checklist, salary benchmarking, and timeline expectations.',
  },
  {
    href: '/for-employers/resources/job-description-guide',
    icon: 'job-description',
    // Pre-existing article bug: brand.niche.short is 'NP', so
    // `a ${...}` rendered "Writing a NP Job Description".
    title: `Writing ${brand.niche.short} Job Descriptions`,
    blurb: 'The section-by-section structure qualified clinicians respond to.',
  },
  {
    href: '/for-employers/resources/job-description-templates',
    icon: 'checklist',
    title: 'Job Description Templates',
    blurb: `Setting-specific skeletons for outpatient, inpatient, telehealth, and specialty roles.`,
  },
];

export default async function ForEmployersPage() {
  // One clock read per render: the copy, the FAQ, the comparison table and
  // the "How employers hire" CTA all switch at config.promoEndsAt together.
  const now = new Date();
  const copy = forEmployersCopy(now);
  const employerFaqs = [...copy.pricingFaqs, ...EVERGREEN_FAQS];
  const comparisonRows = employerComparisonRows(now);
  return (
    <>
      <BreadcrumbSchema items={[{ name: 'Home', url: brand.baseUrl }, { name: 'For Employers', url: `${brand.baseUrl}/for-employers` }]} />

      {/* FAQPage JSON-LD — derives from the SAME employerFaqs array the
          visible FAQ section renders below, so schema and page copy cannot
          diverge (repo pattern: app/contact/page.tsx). */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: employerFaqs.map(({ q, a }) => ({
              '@type': 'Question',
              name: q,
              acceptedAnswer: { '@type': 'Answer', text: a },
            })),
          }),
        }}
      />

      <HeroSection copy={copy} />
      <RouteSection copy={copy} />
      <PackageSection copy={copy} />

      {/* EMPLOYER TESTIMONIALS (admin-approved only — the server component
          renders nothing until at least one consented submission has been
          featured via /admin/testimonials) */}
      <FeaturedTestimonials />

      <CompareSection copy={copy} comparisonRows={comparisonRows} />
      <GuidesSection />
      <BenchmarkSection />
      <FaqSection employerFaqs={employerFaqs} />
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   1. HERO, on cream: "free through <promoEndsLabel>" while the promo runs,
   the ladder once it has ended (backlog 2.1). The heading in Young Serif
   with one berry word, the lede and two pills, beside a shape wall: the
   community health scene in an arch (nothing laid over it), a blush circle
   with the handshake drawing and a berry petal. A phone leaves the wall out.
   Under them the receipt, a white paper ticket that lists what every post
   includes. The stat pills (which rendered a literal "0+ Job Seekers" on
   this young board) stay gone.
   ═══════════════════════════════════════════════════════════════════════ */
function HeroSection({ copy }: { copy: ForEmployersCopy }) {
  return (
    <section className="fe-hero" aria-labelledby="fe-hero-heading">
      <div className="fe-col">
        <div className="emp-hero-grid fe-hero__grid">
          <div className="fe-hero__words">
            <h1 id="fe-hero-heading" className="fe-hero__h1">
              {copy.headline}.<br />
              The whole {brand.niche.short}{' '}
              <em className="fe-hero__em">
                market
                <svg className="fe-squiggle" viewBox="0 0 200 18" aria-hidden="true" focusable="false">
                  <path pathLength={1} d="M3 12 C 30 4, 52 16, 80 9 S 130 4, 156 11 S 186 13, 197 6" />
                </svg>
              </em>.
            </h1>

            <p className="fe-hero__lede">
              {/* P2 #16: the hero used to assert "Every candidate here is a
                  nurse practitioner", the same unverifiable audience claim the
                  comparison table below deleted — we can verify what we list,
                  not who reads it. Restated as an inventory claim.
                  The scope must match the comparison-row note above and
                  config/brand.ts: the board covers every NP specialty PLUS
                  two APRN roles (CNM, CNS), which config/niche/relevance.ts
                  matches and config/niche/credentials.ts offers as categories.
                  A CNM is an APRN, not a nurse practitioner, so
                  "every job is an NP role" would be false for part of the
                  inventory. Both halves of the scope are named.
                  Live review item 8a (WP-5, 2026-08-21): even the two-cohort
                  absolute ("Every job on this board is…") was falsified at
                  the DB level by out-of-scope listings (review items 1a–1d).
                  Softened to the screening commitment; the absolute may
                  return ONLY when the WP-1 inventory-invariant test is
                  green over the live inventory. */}
              No bidding wars, no per-click billing, and no surprise invoices. This board is built exclusively for{' '}
              {brand.niche.long} and {brand.niche.adjective} nursing roles. Listings are screened and removed when
              flagged out of scope, so your posting is not buried under unrelated listings.
            </p>

            <div className="fe-hero__actions">
              <Link href="/post-job" className="fe-btn fe-btn--berry">
                {copy.postCta} <ArrowUpRight size={18} className="fe-btn__arrow" aria-hidden="true" />
              </Link>
              <Link href="/pricing" className="fe-btn fe-btn--quiet">
                View Pricing
              </Link>
            </div>
          </div>

          {/* The shape wall: the scene in its arch, the drawing in its
              circle, the petal. Left out on a phone. */}
          <div className="fe-wall" data-phone-hide="">
            <div className="fe-hero__frame">
              <Image
                src="/images/berry/scenes/community-health.webp"
                alt="Watercolour of a clinician in scrubs talking with three patients in a community clinic waiting room"
                fill
                priority
                sizes="(max-width: 760px) 1px, (max-width: 1023px) 340px, (max-width: 1560px) 26vw, 400px"
                className="fe-hero__scene"
              />
            </div>
            <div className="fe-wall__round" aria-hidden="true">
              <BerryIcon name="handshake" size={120} />
            </div>
            <div className="fe-wall__petal" aria-hidden="true" />
          </div>
        </div>

        {/* The receipt: a white paper ticket. Line items mirror the Full
            Package bento below; numbers come from lib/config. */}
        <div className="emp-receipt fe-receipt">
          <div className="fe-receipt__head">
            <p className="fe-receipt__title">{brand.name} · Job Post</p>
            <p className="fe-receipt__note">Everything included</p>
          </div>
          <ul className="fe-receipt__items">
            {receiptItems().map((item) => (
              <li key={item}>
                <span className="fe-receipt__tick" aria-hidden="true"><Check size={16} strokeWidth={2.6} /></span>
                {item}
              </li>
            ))}
          </ul>
          <div className="fe-receipt__sum">
            <div className="fe-receipt__total">
              <span>Total / post</span>
              <span>{copy.receiptTotal}</span>
            </div>
            <div className="fe-receipt__stamp">
              {copy.receiptStamp}
            </div>
            {/* Ladder disclosure (P2 #16 posture, re-pointed 2026-09-12):
                while the receipt sells the promo price, a buyer should
                learn what happens after it ends here, not after posting;
                once it has ended, this is the price list itself. */}
            <p className="fe-receipt__ladder">
              {copy.ladder} Every post runs {config.durationDays} days.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   2. HOW EMPLOYERS HIRE, on white: a numbered route. The four step
   drawings sit in round windows on alternate sides of a dotted line that
   fills as the reader scrolls. The CTA's promo label is decided here, on
   the server, from the same clock read as the rest of the page.
   ═══════════════════════════════════════════════════════════════════════ */
function RouteSection({ copy }: { copy: ForEmployersCopy }) {
  return (
    <section className="fe-route-wrap" aria-labelledby="fe-steps-heading">
      <div className="fe-col">
        <div className="fe-head">
          <h2 id="fe-steps-heading" className="fe-h2">How employers <em>hire</em></h2>
          <div className="fe-head__aside">
            <p className="fe-lede">Built for hiring managers: four steps from a posted role to a hire.</p>
            <Link href="/post-job" className="fe-btn fe-btn--berry">
              {copy.promoActive ? `Post a Job (Free Through ${config.promoEndsLabel})` : 'Post a Job'}{' '}
              <ArrowUpRight size={18} className="fe-btn__arrow" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="fe-route-box">
          <svg className="fe-track" viewBox="0 0 12 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d="M6 0V100" vectorEffect="non-scaling-stroke" />
          </svg>
          <svg className="fe-track fe-track--fill" viewBox="0 0 12 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d="M6 0V100" vectorEffect="non-scaling-stroke" />
          </svg>
          <ol className="fe-route">
            {ROUTE_STEPS.map((step, index) => (
              <li key={step.title} className="fe-stop">
                <div className="fe-stop__pic" data-phone-hide="" aria-hidden="true">
                  <Image
                    src={step.picture}
                    alt=""
                    fill
                    sizes="(max-width: 760px) 1px, (max-width: 1023px) 148px, 232px"
                    loading="lazy"
                  />
                </div>
                <span className="fe-stop__num" aria-hidden="true">{index + 1}</span>
                <div className="fe-stop__words">
                  <h3 className="fe-stop__title">{step.title}</h3>
                  <p className="fe-stop__text">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** One tile of the full package: its drawing, then its title and words. */
function packageTile(id: string, wave: number, icon: BerryIconName, title: ReactNode, text: ReactNode): WaveTile {
  return {
    id,
    className: `fe-tile fe-tile--${id}`,
    wave,
    content: (
      <>
        <span className="fe-tile__icon" aria-hidden="true"><BerryIcon name={icon} size={84} /></span>
        <div className="fe-tile__words">
          <h3 className="fe-tile__title">{title}</h3>
          <p className="fe-tile__text">{text}</p>
        </div>
      </>
    ),
  };
}

/** The full package, in reading order; `wave` is each tile's step from the top left. */
function packageTiles(copy: ForEmployersCopy): WaveTile[] {
  return [
    packageTile('listing', 0, 'calendar', <>{config.durationDays}-Day Listing</>, <>{copy.listingRun}</>),
    packageTile('badge', 1, 'star', 'Featured Badge', 'Stand out with a prominent Featured tag on your listing and in search results.'),
    packageTile('search', 2, 'trend-up', 'Top Search Placement', 'Featured listings rank higher, which means more visibility and more clicks.'),
    packageTile('alerts', 2, 'mail', 'Daily Job Alerts', <>Highlighted in daily email digests to opted-in {brand.niche.short}s.</>),
    packageTile('unlocks', 3, 'resume', <>{config.limits.candidateUnlocksPerPosting} Candidate Unlocks</>, 'View full profiles: contact info, resume, and LinkedIn.'),
    packageTile('inmails', 2, 'message', <>{config.limits.inmailsPerPosting} InMails</>, 'Message candidates directly, with no guessing at email addresses.'),
    packageTile('analytics', 3, 'chart', 'Live Analytics', 'Track views, clicks, and applications in real time. See exactly where your candidates come from.'),
    {
      id: 'price',
      className: 'fe-tile fe-tile--price',
      wave: 4,
      content: (
        <>
          <span className="fe-tile__icon" aria-hidden="true"><BerryIcon name="wallet" size={72} /></span>
          <div className="fe-tile__words">
            <h3 className="fe-tile__title">{copy.headline}</h3>
            <p className="fe-tile__text">
              {copy.ladder}<br />
              {RENEWAL_LINE} No hidden fees.
            </p>
          </div>
          <Link href="/post-job" className="fe-btn fe-btn--berry fe-btn--small">
            Post a Job <ArrowUpRight size={16} className="fe-btn__arrow" aria-hidden="true" />
          </Link>
        </>
      ),
    },
  ];
}

/**
 * The package chip: two phrases with a "·" between them. A phone wraps the
 * chip. It once left the price alone on the second line, so no-break spaces
 * keep the second phrase whole ("Then From" and its price); then the "·" hung at the
 * end of the first line. Now the phrases wrap as wholes and the "·" sits in
 * the gap before the second one: where the chip breaks into two lines, the
 * second phrase starts the new line and its "·" falls outside the chip's
 * clipped box (.fe-chip__in), so neither line ends or starts with the dot.
 */
function PackageChip({ text }: { text: string }) {
  const at = text.indexOf(' · ');
  if (at === -1) return <p className="fe-chip">{text}</p>;
  return (
    <p className="fe-chip">
      <span className="fe-chip__in">
        <span>{text.slice(0, at)}</span>
        <span className="fe-chip__next">
          <span className="fe-chip__dot"> · </span>
          {text.slice(at + 3).replace(/ /g, '\u00A0')}
        </span>
      </span>
    </p>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   3. THE FULL PACKAGE, on blush: a bento of tiles on white, apricot, leaf
   tint, cream and leaf green, each with a drawing from the site's family.
   The tiles land as a wave (fe-motion.tsx).
   ═══════════════════════════════════════════════════════════════════════ */
function PackageSection({ copy }: { copy: ForEmployersCopy }) {
  return (
    <section className="fe-pack-wrap" aria-labelledby="fe-package-heading">
      <div className="fe-col">
        <div className="fe-head">
          <div className="fe-pack-titles">
            <PackageChip text={copy.bentoEyebrow} />
            <h2 id="fe-package-heading" className="fe-h2">Every Post Gets the <em>Full</em> Package</h2>
          </div>
          <p className="fe-lede">{copy.bentoIntro}</p>
        </div>

        <WaveGrid className="bento-grid fe-bento" tiles={packageTiles(copy)} />
      </div>
    </section>
  );
}

/** A comparison cell: a tick, "Limited", or a cross, each with its words for a screen reader. */
function ComparisonCell({ value, isUs }: { value: ComparisonRow['us']; isUs: boolean }) {
  if (value === true) return (
    <>
      <Check size={17} strokeWidth={2.6} aria-hidden="true" className={isUs ? 'fe-yes fe-yes--us' : 'fe-yes'} />
      <span className="sr-only">Included</span>
    </>
  );
  if (value === 'partial') return <span className="fe-limited">Limited</span>;
  return (
    <>
      <X size={16} aria-hidden="true" className="fe-no" />
      <span className="sr-only">Not offered</span>
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   4. HOW WE COMPARE, on leaf tint: the ruled table on a white paper card
   beside the call to action, the page's one berry surface.
   ═══════════════════════════════════════════════════════════════════════ */
function CompareSection({ copy, comparisonRows }: { copy: ForEmployersCopy; comparisonRows: ComparisonRow[] }) {
  return (
    <section className="fe-compare-wrap" aria-labelledby="fe-compare-heading">
      <div className="fe-col">
        <h2 id="fe-compare-heading" className="fe-h2">How We <em>Compare</em></h2>

        <div className="emp-compare-grid fe-compare">
          {/* The table. Header cells carry scope so screen readers can tie a
              tick or a cross back to its column (the icons alone are
              decorative, so each cell also renders sr-only text). */}
          <div className="emp-compare-table fe-card fe-table-card">
            <div className="fe-table-scroll">
              <table className="fe-table">
                <caption className="sr-only">
                  Feature comparison between {brand.name}, Indeed, and LinkedIn for employers posting{' '}
                  {brand.niche.long} roles. &quot;Limited&quot; means the capability exists but is restricted, costs
                  extra, or varies by plan.
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="fe-table__feature-head">Feature</th>
                    <th scope="col" className="fe-table__us-head">{brand.name}</th>
                    <th scope="col">Indeed</th>
                    <th scope="col">LinkedIn</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.feature}>
                      <th scope="row">
                        <span className="fe-table__feature">{row.feature}</span>
                        {row.note && <span className="fe-table__note">{row.note}</span>}
                      </th>
                      <td className="fe-table__us">
                        <ComparisonCell value={row.us} isUs />
                      </td>
                      <td>
                        <ComparisonCell value={row.indeed} isUs={false} />
                      </td>
                      <td>
                        <ComparisonCell value={row.linkedin} isUs={false} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Honesty footnote — competitor packaging changes constantly and
                we do not want a stale cell here read as a factual claim. */}
            <p className="fe-table__foot">
              <strong>Limited</strong> means the capability exists but is restricted,
              costs extra, or varies by plan. The Indeed and LinkedIn columns describe their
              publicly documented standard offerings, which change often, so check their sites before deciding.
              Spot something out of date?{' '}
              <a href={`mailto:${brand.email.contact}`} className="fe-link">
                Tell us
              </a>{' '}
              and we will correct it.
            </p>
          </div>

          {/* The call to action on the berry card */}
          <div className="fe-cta">
            <span className="fe-cta__mark" aria-hidden="true"><BerryIcon name="practitioner" size={76} /></span>
            <h3 className="fe-cta__title">
              Ready to Hire Your{' '}
              <span className="fe-cta__accent">Next {brand.niche.short}</span>?
            </h3>
            <p className="fe-cta__text">
              {copy.ctaBlurb}
            </p>
            <div className="fe-cta__actions">
              <Link href="/post-job" className="fe-btn fe-btn--light">
                {copy.postCta} <ArrowUpRight size={18} className="fe-btn__arrow" aria-hidden="true" />
              </Link>
              <Link href="/contact" className="fe-btn fe-btn--ghost">
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   5. GUIDES FOR HIRING TEAMS, on apricot (P1 #18 employer content hub,
   links only): the first guide as a lead card whose drawing peeks in from
   its corner, the other two on a ruled list with arrow circles.
   ═══════════════════════════════════════════════════════════════════════ */
function GuidesSection() {
  const [lead, ...others] = HIRING_GUIDES;
  return (
    <section className="fe-guides-wrap" aria-labelledby="fe-resources-heading">
      <div className="fe-col">
        <div className="fe-head">
          <h2 id="fe-resources-heading" className="fe-h2">Guides for <em>Hiring</em> Teams</h2>
          <Link href="/for-employers/resources" className="fe-link">
            Browse all employer resources
          </Link>
        </div>

        <div className="emp-resources-grid fe-guides">
          <Link href={lead.href} className="fe-card fe-guide-lead">
            <span className="fe-guide-lead__peek" aria-hidden="true"><BerryIcon name={lead.icon} size={108} /></span>
            <h3 className="fe-guide__title">{lead.title}</h3>
            <p className="fe-guide__blurb">{lead.blurb}</p>
            <span className="fe-guide__more">
              Read the guide
              <span className="fe-go" aria-hidden="true"><ArrowUpRight size={18} /></span>
            </span>
          </Link>

          <ul className="fe-guide-list">
            {others.map((guide) => (
              <li key={guide.href}>
                <Link href={guide.href} className="fe-guide-row">
                  <span className="fe-guide-row__icon" aria-hidden="true"><BerryIcon name={guide.icon} size={56} /></span>
                  <div className="fe-guide-row__words">
                    <h3 className="fe-guide__title">{guide.title}</h3>
                    <p className="fe-guide__blurb">{guide.blurb}</p>
                  </div>
                  <span className="fe-guide__more">
                    Read the guide
                    <span className="fe-go" aria-hidden="true"><ArrowUpRight size={18} /></span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   6. SALARY BENCHMARK, on white (P2 #17 — "what should I pay?" answered
   from live postings. Aggregates only: a state publishes only above the
   postings AND distinct-employer thresholds in
   components/tools/benchmark-model.ts, and inferred-pay rows are excluded.
   The standalone route is /tools/salary-benchmark.) The words and the
   benchmark drawing beside the widget, which keeps its own look.
   ═══════════════════════════════════════════════════════════════════════ */
function BenchmarkSection() {
  return (
    <section className="fe-bench-wrap" aria-labelledby="fe-benchmark-heading">
      <div className="fe-col fe-bench">
        <div className="fe-bench__side">
          <span className="fe-bench__mark" aria-hidden="true"><BerryIcon name="salary-benchmark" size={92} /></span>
          <h2 id="fe-benchmark-heading" className="fe-h2">
            What should you <em>pay</em> a {brand.niche.long}?
          </h2>
          <p className="fe-lede">
            Median and 25th to 75th percentile posted pay by state, from live listings.
          </p>
          <Link href="/tools/salary-benchmark" className="fe-link">
            Open the full benchmark tool
          </Link>
        </div>

        <div className="fe-bench__tool">
          <EmployerBenchmarkWidget compact />
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   7. FAQ, on blush (renders from employerFaqs — the same array that feeds
   the FAQPage JSON-LD above): the heading and a speech bubble on the left,
   the questions on ruled lines on the right; the open question lifts onto
   a white card, and the first one starts open.
   ═══════════════════════════════════════════════════════════════════════ */
function FaqSection({ employerFaqs }: { employerFaqs: readonly EmployerFaq[] }) {
  return (
    <section className="fe-faq-wrap" aria-labelledby="fe-faq-heading">
      <div className="fe-col fe-faq">
        <div className="fe-faq__side">
          <h2 id="fe-faq-heading" className="fe-h2">Frequently Asked Questions</h2>
          <div className="fe-faq__bubble" aria-hidden="true">
            <BerryIcon name="question" size={120} />
          </div>
        </div>
        <div className="fe-faq__list">
          {employerFaqs.map(({ q, a }) => (
            <details key={q} className="fe-faq__item" open={q === employerFaqs[0].q}>
              <summary className="fe-faq__q">
                {q}
                <span className="fe-faq__mark" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" focusable="false">
                    <path d="M5 12h14" />
                    <path className="fe-faq__mark-v" d="M12 5v14" />
                  </svg>
                </span>
              </summary>
              <div className="fe-faq__a">
                {a}
                <FaqAnswerLink question={q} />
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
