import type { ReactNode } from 'react';
import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
// Live review item 8c (WP-5): this page carried a stale pre-audit FORK of
// the /for-employers comparison table ("100% NP Audience", "No Unqualified
// Applicants", "Others: 30 days") labeled "same as employer page" — the P2
// #16 honesty audit had only reached /for-employers. Both pages now render
// the ONE audited module, so the audit cannot be forked away again.
import { employerComparisonRows, type ComparisonRow } from '@/lib/employer-comparison';
import { config } from '@/lib/config';
import { isPackSaleOpen } from '@/lib/post-pack-sale';
import { REFUND_ANSWER, RENEWAL_LINE } from '@/lib/pricing-copy';
import {
    pricingPageCopy,
    RENEWAL_CAP_LINE,
    RENEWAL_EFFECT_LINE,
    type PricingFaq,
    type PricingPageCopy,
} from './pricing-page-copy';
import { ArrowUpRight, Check, X } from 'lucide-react';
import './pricing.css';

/**
 * Pricing page — launch promo + 2027 ladder (2026-09-12; re-priced
 * 2026-10-24, when the owner retired the Employer plan, so the ladder is the
 * intro post and the featured post; the 5-post pack card joined them in
 * phase 3 of the re-price).
 *
 * The pack card offers no way to buy while the promo runs (the pack is sold
 * from the ladder's start, owner decision). Once the ladder is live its
 * button goes to /employer/post-pack while lib/post-pack-sale.ts#isPackSaleOpen
 * holds (paid posting on, Stripe and the webhook secret set), and to the
 * support email otherwise, as the retired plan card did.
 *
 * Every number and date on this page is a lib/config token. The canonical
 * sentences the other employer surfaces repeat (RENEWAL_EFFECT_LINE and the
 * rest) live in ./pricing-page-copy.ts with their history, and the renewal
 * prices in lib/pricing-copy.ts (RENEWAL_LINE), next to pricingPageCopy(now),
 * which builds everything that depends on the promo clock: the hero, the $0
 * promo card switch, the feature grid's heading once that card is gone, the
 * ladder heading, the CTA card, the leading FAQ entries and the metadata.
 * The page and generateMetadata read it per render, never at module load,
 * so on config.promoEndsAt this page stops offering free posts and states
 * the ladder as the current price without a deploy (backlog 2.1).
 *
 * The look is Berry Editorial (2026-12-08), in ./pricing.css: a cream hero
 * whose urgent care scene stands in an arch, the full package on blush, the
 * price ladder as a ruled rate card on white with the pack as its lead row,
 * the comparison on leaf tint and the questions on cream.
 */

// The hero, the promo card, the FAQ (and its JSON-LD) and the metadata all
// follow the launch-promo clock; re-render hourly so they switch without a
// redeploy when the promo ends — same cadence as /for-employers.
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
    const { meta } = pricingPageCopy(new Date());
    // Edge-generated OG card — no dependency on storage assets that don't
    // exist on this board (the old pmhnp-*.webp URL 400s). Same pattern as
    // app/for-employers/page.tsx. Its title follows the promo clock too.
    const ogImage = `${brand.baseUrl}/api/og?title=${encodeURIComponent(meta.ogImageTitle)}&type=page`;
    return {
        title: meta.title,
        description: meta.description,
        openGraph: {
            title: `Pricing | ${brand.niche.short} Job Board`,
            description: meta.ogDescription,
            images: [{ url: ogImage, width: 1200, height: 630, alt: `${brand.niche.short} job board pricing` }],
        },
        twitter: { card: 'summary_large_image', images: [ogImage] },
        alternates: { canonical: `${brand.baseUrl}/pricing` },
    };
}

// The FAQ entries that read the same in both phases. The page puts the
// promo-clock entries from pricingPageCopy(now).pricingFaqs in front of
// these at render time; one list feeds the accordion and the JSON-LD.
const EVERGREEN_FAQS = [
    { q: 'What does renewal cost?', a: `${RENEWAL_LINE} ${RENEWAL_EFFECT_LINE}` },
    { q: 'If I renew before my posting expires, do I lose the remaining days?', a: `No. Renewing early adds ${config.durationDays} days to your current expiration date, so you don't lose any time you already have. ${RENEWAL_CAP_LINE}` },
    { q: 'Do I lose access to candidates I\'ve unlocked when my posting expires?', a: 'No. Once you\'ve unlocked a candidate (viewed their full profile), their contact info, resume, and details stay in your dashboard after the posting expires, for as long as the candidate keeps their profile visible and open to offers. To unlock new candidates or send new InMails, you will need an active posting.' },
    { q: 'Can I edit my job posting after publishing?', a: 'Yes. You can edit your posting at any time from your dashboard to update the salary, requirements, or any other details. Changes go live immediately.' },
    // All sales are final (owner decision 2026-10-25), in the words /faq and
    // /for-employers print; /terms section 8 states it in its own.
    { q: 'Can I get a refund?', a: REFUND_ANSWER },
    { q: 'Hiring for several roles at once?', a: `Contact us at ${brand.email.support} and tell us how many roles you're hiring for. We'll work out the right arrangement for larger organizations.` },
];

/** One rung of the price ladder: a row of the rate card. */
interface Rung {
    readonly key: string;
    readonly icon: BerryIconName;
    readonly name: string;
    readonly price: string;
    readonly unit: string;
    readonly blurb: string;
    readonly note: string;
    readonly cta: ReactNode;
    /** The lead rung: its own blush row, the largest price. */
    readonly featured: boolean;
}

export default function PricingPage() {
    // One clock read per render: the copy, the FAQ and the comparison table
    // all switch at config.promoEndsAt together.
    const now = new Date();
    const copy = pricingPageCopy(now);
    const faqs = [...copy.pricingFaqs, ...EVERGREEN_FAQS];
    // The shared audited comparison module (lib/employer-comparison.ts),
    // genuinely the same rows as the employer page, read at render time so
    // the table switches when the promo ends.
    const comparisonRows = employerComparisonRows(now);

    // The pack card's button: none while the promo runs, the purchase page
    // while the sale is open, the support email while it is closed.
    const packCta = copy.promoActive
        ? null
        : isPackSaleOpen(now)
            ? <Link href="/employer/post-pack" className="pr-btn pr-btn--berry">Buy {config.packPosts} posts <ArrowUpRight size={18} className="pr-btn__arrow" aria-hidden="true" /></Link>
            : <a href={`mailto:${brand.email.support}`} className="pr-btn pr-btn--berry">Ask about the pack <ArrowUpRight size={18} className="pr-btn__arrow" aria-hidden="true" /></a>;

    // The two rungs of the ladder, then the 5-post pack where the retired
    // Employer plan card stood (owner decisions, 2026-10-24 and 2026-10-25).
    const ladder: readonly Rung[] = [
        {
            key: 'intro',
            icon: 'sparkle',
            name: `${config.getTierLabel('intro')} post`,
            price: `$${config.introPrice}`,
            unit: '/post',
            blurb: 'Your first paid post',
            note: `First paid post per company email domain. ${config.durationDays} days. Promo posts don't use it up.`,
            cta: <Link href="/post-job" className="pr-btn pr-btn--quiet">Post a Job <ArrowUpRight size={18} className="pr-btn__arrow" aria-hidden="true" /></Link>,
            featured: false,
        },
        {
            key: 'pro',
            icon: 'star',
            name: 'Featured post',
            price: `$${config.postingPrice}`,
            unit: '/post',
            blurb: 'Every post after that',
            note: `${config.durationDays} days, exactly the same features. ${RENEWAL_LINE}`,
            cta: <Link href="/post-job" className="pr-btn pr-btn--quiet">Post a Job <ArrowUpRight size={18} className="pr-btn__arrow" aria-hidden="true" /></Link>,
            featured: false,
        },
        {
            key: 'pack',
            icon: 'briefcase',
            name: `${config.packPosts}-post pack`,
            price: config.formatDollars(config.packPrice),
            unit: `for ${config.packPosts} posts`,
            blurb: `${config.formatDollars(config.packPrice / config.packPosts)} a post, to use within ${config.packValidityMonths} months`,
            note: copy.packNote,
            cta: packCta,
            featured: true,
        },
    ];

    return (
        <>
            <BreadcrumbSchema items={[
                { name: 'Home', url: brand.baseUrl },
                { name: 'Pricing', url: `${brand.baseUrl}/pricing` },
            ]} />

            {/* FAQPage JSON-LD — derives from the SAME `faqs` array the visible
                accordion renders below, so schema and page copy cannot diverge
                (repo pattern: app/contact/page.tsx), and both follow the
                promo clock. */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        '@context': 'https://schema.org',
                        '@type': 'FAQPage',
                        mainEntity: faqs.map(({ q, a }) => ({
                            '@type': 'Question',
                            name: q,
                            acceptedAnswer: { '@type': 'Answer', text: a },
                        })),
                    }),
                }}
            />

            <HeroSection copy={copy} />
            <PackageSection copy={copy} />
            <LadderSection copy={copy} ladder={ladder} />
            <CompareSection copy={copy} comparisonRows={comparisonRows} />
            <FaqSection faqs={faqs} />
        </>
    );
}

/* ═══════════════════════════════════════════════════════════════════════
   1. HERO, on cream: the words beside a shape wall (a leaf tint circle with
   the wallet drawing and a leaf green half circle, then the urgent care
   scene in a true arch). While the promo runs the promo card below holds
   the page's first button; once it is gone the hero carries one, or the
   first button would sit below the whole feature grid.
   ═══════════════════════════════════════════════════════════════════════ */
function HeroSection({ copy }: { copy: PricingPageCopy }) {
    return (
        <section className="pr-hero" aria-labelledby="pr-hero-heading">
            <div className="pr-col pr-hero__grid">
                <div className="pr-hero__words">
                    <h1 id="pr-hero-heading" className="pr-hero__h1">{copy.headline}</h1>
                    <p className="pr-tag">{copy.eyebrow}</p>
                    <p className="pr-hero__lede">{copy.sub}</p>
                    {!copy.promoActive && (
                        <div className="pr-hero__actions">
                            <Link href="/post-job" className="pr-btn pr-btn--berry">
                                {copy.postCta} <ArrowUpRight size={18} className="pr-btn__arrow" aria-hidden="true" />
                            </Link>
                        </div>
                    )}
                </div>

                {/* The shape wall, left out on a phone. Nothing is laid over
                    the picture. */}
                <div className="pr-wall" data-phone-hide="">
                    <div className="pr-hero__frame">
                        <Image
                            src="/images/berry/scenes/urgent-care.webp"
                            alt="Watercolour of a clinician in teal scrubs, clipboard in hand, talking with a patient seated on an exam table"
                            fill
                            priority
                            sizes="(max-width: 760px) 1px, (max-width: 1023px) 400px, (max-width: 1560px) 30vw, 460px"
                            className="pr-hero__scene"
                        />
                    </div>
                    <div className="pr-wall__round" aria-hidden="true">
                        <BerryIcon name="wallet" size={120} />
                    </div>
                    <div className="pr-wall__half" aria-hidden="true" />
                </div>
            </div>
        </section>
    );
}

/**
 * The launch-promo card: $0 a post through config.promoEndsLabel and the
 * free CTA. The page renders it only while copy.promoActive, so nothing on
 * /pricing offers a free post once the promo has ended. A white ticket: the
 * price stub, a perforation, then what every post gets on ruled lines.
 */
function LaunchPromoCard() {
    return (
        <div className="bento-pricing-hero pr-promo">
            <div className="pr-promo__stub">
                <p className="pr-promo__tag">Launch Promo</p>
                <p className="pr-promo__price">
                    <span className="pr-promo__amount">$0</span>
                    <span className="pr-promo__unit">/post</span>
                </p>
                <p className="pr-promo__terms">Every post, through {config.promoEndsLabel}. No card required.</p>
                <p className="pr-promo__renewal">
                    <strong>{RENEWAL_LINE}</strong>
                </p>
                <Link href="/post-job" className="pr-btn pr-btn--berry">
                    Post a Job: Free <ArrowUpRight size={18} className="pr-btn__arrow" aria-hidden="true" />
                </Link>
            </div>

            <div className="pr-promo__body">
                <h2 id="pr-promo-heading" className="pr-promo__title">Full Package on Every Post</h2>
                <p className="pr-promo__intro">No tiers. No downgrades. Whether promo, intro, or featured, you get everything.</p>
                <ul className="pricing-hero-list pr-checks">
                    {[
                        `${config.durationDays}-day listing`,
                        '★ Featured badge',
                        'Top search placement',
                        'Highlighted in job alerts',
                        `${config.limits.candidateUnlocksPerPosting} candidate unlocks`,
                        `${config.limits.inmailsPerPosting} InMails`,
                        'Full analytics dashboard',
                        'Up to 5 screening questions',
                    ].map((feat) => (
                        <li key={feat}>
                            <span className="pr-checks__tick" aria-hidden="true"><Check size={15} strokeWidth={2.6} /></span>
                            {feat}
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

/** A feature of the package: its drawing, its name and what it does. */
function Feature({ className, icon, title, children }: { className: string; icon: BerryIconName; title: ReactNode; children: ReactNode }) {
    return (
        <div className={className}>
            <span className="pr-tile__icon" aria-hidden="true">
                <BerryIcon name={icon} size={64} />
            </span>
            <div className="pr-tile__words">
                <h3 className="pr-tile__title">{title}</h3>
                <p className="pr-tile__text">{children}</p>
            </div>
        </div>
    );
}

/* ═══════════════════════════════════════════════════════════════════════
   2. THE FULL PACKAGE, on blush. While the promo runs the promo card leads
   the grid and holds its heading and the page's first button; afterwards
   the grid gets a heading of its own, so the page never runs from its H1
   straight into H3s. The listing card stands beside a ruled sheet of the
   other six features.
   ═══════════════════════════════════════════════════════════════════════ */
function PackageSection({ copy }: { copy: PricingPageCopy }) {
    return (
        <section className="pr-package" aria-labelledby={copy.packageSection ? 'pr-package-heading' : 'pr-promo-heading'}>
            <div className="pr-col">
                {copy.packageSection && (
                    <div className="pr-head pr-package__head">
                        <h2 id="pr-package-heading" className="pr-h2">{copy.packageSection.heading}</h2>
                        <p className="pr-lede">{copy.packageSection.intro}</p>
                    </div>
                )}
                <div className="bento-grid">
                    {copy.promoActive && <LaunchPromoCard />}

                    <Feature className="pr-tile pr-tile--listing" icon="calendar" title={<>{config.durationDays}-Day Listing</>}>
                        {copy.listingRun}
                    </Feature>
                    <Feature className="pr-tile pr-tile--badge" icon="star" title="Featured Badge">
                        Stand out with a prominent Featured tag on your listing and in search results.
                    </Feature>
                    <Feature className="pr-tile pr-tile--search" icon="trend-up" title="Top Search Placement">
                        Featured listings rank higher, which means more visibility and more clicks.
                    </Feature>
                    <Feature className="pr-tile pr-tile--alerts" icon="mail" title="Daily Job Alerts">
                        Highlighted in daily email digests to opted-in {brand.niche.short}s.
                    </Feature>
                    <Feature className="pr-tile pr-tile--unlocks" icon="resume" title={<>{config.limits.candidateUnlocksPerPosting} Candidate Unlocks</>}>
                        View full profiles: contact info, resume, and LinkedIn.
                    </Feature>
                    <Feature className="pr-tile pr-tile--inmails" icon="message" title={<>{config.limits.inmailsPerPosting} InMails</>}>
                        Message candidates directly, with no guessing at email addresses.
                    </Feature>
                    <Feature className="pr-tile pr-tile--analytics" icon="chart" title="Live Analytics">
                        Track views, clicks, and applications in real time. See exactly where your candidates come from.
                    </Feature>
                </div>
            </div>
        </section>
    );
}

/* ═══════════════════════════════════════════════════════════════════════
   3. THE LADDER, on white: the two post rungs and the 5-post pack as a
   ruled rate card, the same features on every rung (announced for
   config.ladderStartsLabel while the promo runs, the current price
   afterwards). The pack is the lead rung: its own blush row, the largest
   price and the berry button.
   ═══════════════════════════════════════════════════════════════════════ */
function LadderSection({ copy, ladder }: { copy: PricingPageCopy; ladder: readonly Rung[] }) {
    return (
        <section className="pr-ladder" aria-labelledby="pr-ladder-heading">
            <div className="pr-col">
                <div className="pr-head">
                    <div className="pr-head__titles">
                        <p className="pr-chip">{copy.ladderEyebrow}</p>
                        <h2 id="pr-ladder-heading" className="pr-h2">{copy.ladderHeading}</h2>
                    </div>
                    <div className="pr-head__aside">
                        <p className="pr-lede">{copy.ladderIntro}</p>
                        <p className="pr-ladder__note">{copy.ladderNote}</p>
                    </div>
                </div>

                <div className="pricing-ladder-grid">
                    {ladder.map((rung) => (
                        <div key={rung.key} className={rung.featured ? 'pr-rung pr-rung--lead' : 'pr-rung'}>
                            <span className="pr-rung__icon" aria-hidden="true">
                                <BerryIcon name={rung.icon} size={64} />
                            </span>
                            <h3 className="pr-rung__name">{rung.name}</h3>
                            <p className="pr-rung__price">
                                <span className="pr-rung__amount">{rung.price}</span>
                                <span className="pr-rung__unit">{rung.unit}</span>
                            </p>
                            <p className="pr-rung__blurb">{rung.blurb}</p>
                            <p className="pr-rung__note">{rung.note}</p>
                            {rung.cta && <div className="pr-rung__cta">{rung.cta}</div>}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

/**
 * A comparison cell: a tick, "Limited", or a cross, each with its words for a
 * screen reader. "Limited" is the word /for-employers prints and defines for
 * the same rows (lib/employer-comparison.ts: limited or paid).
 */
function ComparisonCell({ value, isUs }: { value: ComparisonRow['us']; isUs: boolean }) {
    if (value === true) return (
        <>
            <Check size={17} strokeWidth={2.6} aria-hidden="true" className={isUs ? 'pr-yes pr-yes--us' : 'pr-yes'} />
            <span className="sr-only">Included</span>
        </>
    );
    if (value === 'partial') return <span className="pr-limited">Limited</span>;
    return (
        <>
            <X size={16} aria-hidden="true" className="pr-no" />
            <span className="sr-only">Not offered</span>
        </>
    );
}

/* ═══════════════════════════════════════════════════════════════════════
   4. HOW WE COMPARE, on leaf tint: the ruled table on a white paper card
   beside the call to action, the page's one berry surface.
   ═══════════════════════════════════════════════════════════════════════ */
function CompareSection({ copy, comparisonRows }: { copy: PricingPageCopy; comparisonRows: ComparisonRow[] }) {
    return (
        <section className="pr-compare-wrap" aria-labelledby="pr-compare-heading">
            <div className="pr-col">
                <h2 id="pr-compare-heading" className="pr-h2">How We Compare</h2>

                <div className="emp-compare-grid pr-compare">
                    <div className="emp-compare-table pr-table-card">
                        <div className="pr-table-scroll">
                            <table className="pr-table" aria-labelledby="pr-compare-heading">
                                <thead>
                                    <tr>
                                        <th scope="col" className="pr-table__feature-head">Feature</th>
                                        <th scope="col" className="pr-table__us-head">{brand.name}</th>
                                        <th scope="col">Indeed</th>
                                        <th scope="col">LinkedIn</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {comparisonRows.map((row) => (
                                        <tr key={row.feature}>
                                            <th scope="row">
                                                <span className="pr-table__feature">{row.feature}</span>
                                                {row.note && <span className="pr-table__note">{row.note}</span>}
                                            </th>
                                            <td className="pr-table__us">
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
                    </div>

                    <div className="pr-cta">
                        <span className="pr-cta__mark" aria-hidden="true"><BerryIcon name="practitioner" size={76} /></span>
                        <h3 className="pr-cta__title">
                            Ready to Hire Your{' '}
                            <span className="pr-cta__accent">Next {brand.niche.short}</span>?
                        </h3>
                        <p className="pr-cta__text">
                            {copy.ctaBlurb}
                        </p>
                        <div className="pr-cta__actions">
                            <Link href="/post-job" className="pr-btn pr-btn--light">
                                {copy.postCta} <ArrowUpRight size={18} className="pr-btn__arrow" aria-hidden="true" />
                            </Link>
                            <Link href="/contact" className="pr-btn pr-btn--ghost">
                                Contact Sales
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

/* ═══════════════════════════════════════════════════════════════════════
   5. FAQ, on cream (renders from `faqs`, the same array that feeds the
   FAQPage JSON-LD above): the heading and a speech bubble on the left, the
   questions on ruled lines on the right; the open question lifts onto a
   white card, and the first one starts open.
   ═══════════════════════════════════════════════════════════════════════ */
function FaqSection({ faqs }: { faqs: readonly PricingFaq[] }) {
    return (
        <section className="pr-faq-wrap" aria-labelledby="pr-faq-heading">
            <div className="pr-col pr-faq">
                <div className="pr-faq__side">
                    <h2 id="pr-faq-heading" className="pr-h2">Frequently Asked Questions</h2>
                    <div className="pr-faq__bubble" aria-hidden="true">
                        <BerryIcon name="question" size={120} />
                    </div>
                </div>
                <div className="pr-faq__list">
                    {faqs.map(({ q, a }) => (
                        <details key={q} className="pr-faq__item" open={q === faqs[0].q}>
                            <summary className="pr-faq__q">
                                {q}
                                <span className="pr-faq__mark" aria-hidden="true">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" focusable="false">
                                        <path d="M5 12h14" />
                                        <path className="pr-faq__mark-v" d="M12 5v14" />
                                    </svg>
                                </span>
                            </summary>
                            <div className="pr-faq__a">{a}</div>
                        </details>
                    ))}
                </div>
            </div>
        </section>
    );
}
