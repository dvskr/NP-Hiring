import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import EmployerHowItWorks from '@/components/EmployerHowItWorks';
import FeaturedTestimonials from '@/components/FeaturedTestimonials';
// P2 #17 — public, aggregate-only salary benchmark. The widget owns its own
// query and its public-safety thresholds (components/tools/benchmark-model.ts);
// this page only decides where it sits.
import EmployerBenchmarkWidget from '@/components/tools/EmployerBenchmarkWidget';
// Live review item 8c (WP-5): the comparison table is a SHARED audited
// module — /pricing renders the SAME rows, so the honesty audit can no
// longer be forked away on one page and survive on the other. The
// cell-honesty rules live with the data in lib/employer-comparison.ts.
import { employerComparisonRows } from '@/lib/employer-comparison';
import { config } from '@/lib/config';
import { REFUND_ANSWER, RENEWAL_LINE } from '@/lib/pricing-copy';
// Backlog 2.1: every string that depends on the launch-promo clock (the
// receipt hero, the pricing card, the CTAs, the pricing FAQ entries and the
// metadata) comes from this builder, read per render, so the page stops
// offering free posts on config.promoEndsAt without a deploy.
import { forEmployersCopy, RECRUITERS_FAQ } from './for-employers-copy';
import {
  Check, ArrowRight, X, Calendar, Star, TrendingUp, Mail, Users, Briefcase, BarChart3, DollarSign, Plus, Minus,
  BookOpen, PenLine, ClipboardList,
} from 'lucide-react';
// Berry Editorial (owner's pick, 2026-12-07): the page's look, by class.
import './for-employers.css';

const STORAGE_BASE = brand.assets.storageBase;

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

/* Exact-DPR ladder (scripts/regen-image-ladders.mjs) plus the 1024 pixel
   master, so the browser paints the hero picture 1:1 at every display
   scaling. */
const HERO_PICTURE_SRCSET = [
  ...[260, 325, 390, 455, 520, 585, 650, 780].map((w) => `/images/employers/cta-illustration-v2-${w}.webp ${w}w`),
  '/images/employers/cta-illustration-v2.webp 1024w',
].join(', ');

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

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 1: HERO — "free through <promoEndsLabel>" while the promo
          runs, the ladder once it has ended (backlog 2.1). Berry Editorial
          (2026-12-07): on the cream ground the heading in Young Serif, the
          lede and two pills beside the handshake picture in a 32px frame;
          under them the receipt, a white paper ticket that lists what every
          post includes. The stat pills (which rendered a literal "0+ Job
          Seekers" on this young board) stay gone.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fe-hero" aria-labelledby="fe-hero-heading">
        <div className="fe-col">
          <div className="emp-hero-grid fe-hero__grid">
            {/* Left — statement */}
            <div className="fe-hero__words">
              <h1 id="fe-hero-heading" className="fe-hero__h1">
                {copy.headline}.<br />
                The whole {brand.niche.short} market.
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
                  {copy.postCta} <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link href="/pricing" className="fe-btn fe-btn--quiet">
                  View Pricing
                </Link>
              </div>
            </div>

            {/* Right — the picture, nothing laid over it. A phone leaves it
                out (globals.css: a frame holding only a call-to-action
                picture). */}
            <div className="fe-hero__frame">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/employers/cta-illustration-v2-520.webp"
                srcSet={HERO_PICTURE_SRCSET}
                sizes="(max-width: 760px) 1px, (max-width: 1023px) 70vw, 520px"
                alt={`Successful ${brand.niche.short} hiring celebration`}
                width={520} height={520}
                loading="eager"
                fetchPriority="high"
                decoding="async"
              />
            </div>
          </div>

          {/* The receipt: a white paper ticket. Line items mirror the Full
              Package bento below; numbers come from lib/config. */}
          <div className="emp-receipt fe-receipt">
            <div className="fe-receipt__head">
              <p className="fe-eyebrow">For hiring teams</p>
              <p className="fe-receipt__title">{brand.name} · Job Post</p>
              <p className="fe-receipt__note">Everything included</p>
            </div>
            <ul className="fe-receipt__items">
              {receiptItems().map((item) => (
                <li key={item}>
                  <span className="fe-receipt__tick" aria-hidden="true"><Check size={14} strokeWidth={2.6} /></span>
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

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 2: HOW EMPLOYERS HIRE (shared component from homepage).
          The promo flag is decided here, on the server, so the client
          component's CTA hydrates with the same label the HTML carries.
          ═══════════════════════════════════════════════════════════════ */}
      <EmployerHowItWorks promoActive={copy.promoActive} />

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 3: BENTO GRID FEATURES, on blush: white paper cards, the
          pictures on soft cream mats, round icon tiles.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fe-band fe-band--blush" aria-labelledby="fe-package-heading">
        <div className="fe-col fe-col--narrow">
          <div className="fe-head fe-head--center">
            <p className="fe-eyebrow">{copy.bentoEyebrow}</p>
            <h2 id="fe-package-heading" className="fe-h2">Every Post Gets the Full Package</h2>
            <p className="fe-intro">{copy.bentoIntro}</p>
          </div>

          {/* ─── Bento Grid ─── */}
          <div className="bento-grid fe-bento">

            {/* ROW 1: 60-Day Listing (8 cols) + Featured Badge (4 cols) */}
            <div className="bento-hero-1 emp-bento-card fe-card fe-card--split fe-span-8">
              <div className="fe-card__body">
                <div className="fe-tile"><Calendar size={22} /></div>
                <h3 className="fe-h3 fe-h3--lg">{config.durationDays}-Day Listing</h3>
                <p className="fe-card__text">
                  {copy.listingRun}
                </p>
              </div>
              <div className="fe-mat">
                <Image src="/images/employers/bento-60day.webp" alt="60-day job listing calendar" width={280} height={200} className="fe-mat__img" quality={90} />
              </div>
            </div>

            <div className="bento-hero-2 emp-bento-card fe-card fe-card--stack fe-span-4">
              <div className="fe-mat fe-mat--top">
                <Image src="/images/employers/bento-featured.webp" alt="Featured badge on job listing" width={200} height={140} className="fe-mat__img fe-mat__img--small" quality={90} />
              </div>
              <div className="fe-card__body fe-card__body--tight">
                <div className="fe-tile"><Star size={20} /></div>
                <h3 className="fe-h3">Featured Badge</h3>
                <p className="fe-card__text fe-card__text--small">
                  Stand out with a prominent Featured tag on your listing and in search results.
                </p>
              </div>
            </div>

            {/* ROW 2: 4 compact cards (3 cols each) */}
            <div className="emp-bento-card fe-card fe-card--mini fe-span-3">
              <div className="fe-tile"><TrendingUp size={20} /></div>
              <h3 className="fe-h3 fe-h3--sm">Top Search Placement</h3>
              <p className="fe-card__text fe-card__text--small">Featured listings rank higher, which means more visibility and more clicks.</p>
            </div>

            <div className="emp-bento-card fe-card fe-card--mini fe-span-3">
              <div className="fe-tile"><Mail size={20} /></div>
              <h3 className="fe-h3 fe-h3--sm">Daily Job Alerts</h3>
              <p className="fe-card__text fe-card__text--small">Highlighted in daily email digests to opted-in {brand.niche.short}s.</p>
            </div>

            <div className="emp-bento-card fe-card fe-card--mini fe-span-3">
              <div className="fe-tile"><Users size={20} /></div>
              <h3 className="fe-h3 fe-h3--sm">{config.limits.candidateUnlocksPerPosting} Candidate Unlocks</h3>
              <p className="fe-card__text fe-card__text--small">View full profiles: contact info, resume, and LinkedIn.</p>
            </div>

            <div className="emp-bento-card fe-card fe-card--mini fe-span-3">
              <div className="fe-tile"><Briefcase size={20} /></div>
              <h3 className="fe-h3 fe-h3--sm">{config.limits.inmailsPerPosting} InMails</h3>
              <p className="fe-card__text fe-card__text--small">Message candidates directly, with no guessing at email addresses.</p>
            </div>

            {/* ROW 3: Analytics (8 cols) + Pricing (4 cols) */}
            <div className="bento-hero-3 emp-bento-card fe-card fe-card--split fe-span-8">
              <div className="fe-card__body">
                <div className="fe-tile"><BarChart3 size={22} /></div>
                <h3 className="fe-h3 fe-h3--lg">Live Analytics</h3>
                <p className="fe-card__text">
                  Track views, clicks, and applications in real time. See exactly where your candidates come from.
                </p>
              </div>
              <div className="fe-mat">
                <Image src="/images/employers/bento-analytics.webp" alt="Analytics dashboard with charts" width={280} height={200} className="fe-mat__img" quality={90} />
              </div>
            </div>

            <div className="bento-pricing emp-bento-card fe-card fe-card--price fe-span-4">
              <div className="fe-tile fe-tile--berry"><DollarSign size={20} /></div>
              <h3 className="fe-h3 fe-h3--serif">{copy.headline}</h3>
              <p className="fe-card__text fe-price__text">
                {copy.ladder}<br />
                {RENEWAL_LINE} No hidden fees.
              </p>
              <Link href="/post-job" className="fe-btn fe-btn--berry fe-btn--small">
                Post a Job <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>

          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 3.5: EMPLOYER TESTIMONIALS (admin-approved only — the
          server component renders nothing until at least one consented
          submission has been featured via /admin/testimonials)
          ═══════════════════════════════════════════════════════════════ */}
      <FeaturedTestimonials />

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 4: COMPARISON + CTA (split screen, same section), on cream:
          the table on a white paper card, the call to action on blush.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fe-band fe-band--cream" aria-labelledby="fe-compare-heading">
        <div className="fe-col">
          <div className="fe-head fe-head--center">
            <p className="fe-eyebrow">Why Switch</p>
            <h2 id="fe-compare-heading" className="fe-h2">How We Compare</h2>
          </div>

          {/* Split: Table (left) + CTA Card (right) */}
          <div className="emp-compare-grid fe-compare">

            {/* LEFT — Comparison Table. Header cells carry scope so screen
                readers can tie a ✓/✗ back to its column (the icons alone are
                decorative, so each cell also renders sr-only text). */}
            <div className="emp-compare-table fe-table-card">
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
                  {comparisonRows.map((row) => {
                    const renderCell = (val: true | false | 'partial', isUs: boolean) => {
                      if (val === true) return (
                        <>
                          <Check size={17} strokeWidth={2.6} aria-hidden="true" className={isUs ? 'fe-yes fe-yes--us' : 'fe-yes'} />
                          <span className="sr-only">Included</span>
                        </>
                      );
                      if (val === 'partial') return <span className="fe-limited">Limited</span>;
                      return (
                        <>
                          <X size={16} aria-hidden="true" className="fe-no" />
                          <span className="sr-only">Not offered</span>
                        </>
                      );
                    };
                    return (
                      <tr key={row.feature}>
                        <th scope="row">
                          <span className="fe-table__feature">{row.feature}</span>
                          {row.note && <span className="fe-table__note">{row.note}</span>}
                        </th>
                        <td className="fe-table__us">
                          {renderCell(row.us, true)}
                        </td>
                        <td>
                          {renderCell(row.indeed, false)}
                        </td>
                        <td>
                          {renderCell(row.linkedin, false)}
                        </td>
                      </tr>
                    );
                  })}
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

            {/* RIGHT — the call to action on a blush card */}
            <div className="fe-cta">
              <h3 className="fe-cta__title">
                Ready to Hire Your{' '}
                <span className="fe-cta__accent">Next {brand.niche.short}</span>?
              </h3>
              <p className="fe-cta__text">
                {copy.ctaBlurb}
              </p>
              <div className="fe-cta__actions">
                <Link href="/post-job" className="fe-btn fe-btn--berry">
                  {copy.postCta} <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link href="/contact" className="fe-btn fe-btn--quiet">
                  Contact Us
                </Link>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 4.5: HIRING RESOURCES (P1 #18 employer content hub —
          links only; the hub + guides live at /for-employers/resources),
          on leaf tint: three paper cards in a row.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fe-band fe-band--leaf" aria-labelledby="fe-resources-heading">
        <div className="fe-col fe-col--narrow">
          <div className="fe-head fe-head--split">
            <div>
              <p className="fe-eyebrow fe-eyebrow--leaf">Free Hiring Resources</p>
              <h2 id="fe-resources-heading" className="fe-h2">Guides for Hiring Teams</h2>
            </div>
            <Link href="/for-employers/resources" className="fe-link fe-link--more">
              Browse all employer resources
            </Link>
          </div>

          <div className="emp-resources-grid fe-resources">
            {[
              {
                href: '/for-employers/resources/how-to-hire',
                icon: <BookOpen size={22} />,
                title: `How to Hire a ${brand.niche.long}`,
                blurb: 'Process, credentialing checklist, salary benchmarking, and timeline expectations.',
              },
              {
                href: '/for-employers/resources/job-description-guide',
                icon: <PenLine size={22} />,
                // Pre-existing article bug: brand.niche.short is 'NP', so
                // `a ${...}` rendered "Writing a NP Job Description".
                title: `Writing ${brand.niche.short} Job Descriptions`,
                blurb: 'The section-by-section structure qualified clinicians respond to.',
              },
              {
                href: '/for-employers/resources/job-description-templates',
                icon: <ClipboardList size={22} />,
                title: 'Job Description Templates',
                blurb: `Setting-specific skeletons for outpatient, inpatient, telehealth, and specialty roles.`,
              },
            ].map((r) => (
              <Link key={r.href} href={r.href} className="emp-bento-card fe-card fe-resource">
                <div className="fe-tile">{r.icon}</div>
                <h3 className="fe-h3 fe-h3--serif">{r.title}</h3>
                <p className="fe-card__text fe-card__text--small">{r.blurb}</p>
                <span className="fe-resource__go">
                  Read the guide <ArrowRight size={14} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 4.6: SALARY BENCHMARK (P2 #17 — "what should I pay?"
          answered from live postings. Aggregates only: a state publishes
          only above the postings AND distinct-employer thresholds in
          components/tools/benchmark-model.ts, and inferred-pay rows are
          excluded. The standalone route is /tools/salary-benchmark.)
          On apricot; the widget keeps its own look.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fe-band fe-band--apricot" aria-labelledby="fe-benchmark-heading">
        <div className="fe-col fe-col--slim">
          <div className="fe-head fe-head--center">
            <p className="fe-eyebrow">Free Benchmark</p>
            <h2 id="fe-benchmark-heading" className="fe-h2">
              What should you pay a {brand.niche.long}?
            </h2>
            <p className="fe-intro">
              Median and 25th to 75th percentile posted pay by state, from live listings.
            </p>
          </div>

          <EmployerBenchmarkWidget compact />

          <p className="fe-center-link">
            <Link href="/tools/salary-benchmark" className="fe-link">
              Open the full benchmark tool
            </Link>
          </p>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 5: FAQ (renders from employerFaqs — the same array that
          feeds the FAQPage JSON-LD above), on cream: the heading on the
          left, the questions on hairlines on the right.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fe-band fe-band--cream" aria-labelledby="fe-faq-heading">
        <div className="fe-col fe-faq">
          <div className="fe-faq__head">
            <p className="fe-eyebrow fe-eyebrow--leaf">Common Questions</p>
            <h2 id="fe-faq-heading" className="fe-h2">Frequently Asked Questions</h2>
          </div>
          <div className="fe-faq__list">
            {employerFaqs.map(({ q, a }) => (
              <details key={q} className="fe-faq__item">
                <summary className="fe-faq__q">
                  {q}
                  <span className="fe-faq__pm" aria-hidden="true">
                    <Plus size={15} strokeWidth={2.8} className="fe-faq__plus" />
                    <Minus size={15} strokeWidth={2.8} className="fe-faq__minus" />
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
    </>
  );
}
