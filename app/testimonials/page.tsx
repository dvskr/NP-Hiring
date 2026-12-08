/**
 * /testimonials — public display surface for the consent-gated employer
 * testimonial system (content audit P2 #18).
 *
 * TRUTH RULES this page is built around:
 *   - It renders ONLY rows that a real, authenticated employer submitted
 *     through app/api/employer/testimonials/route.ts with explicit
 *     consent === true, and that an admin then featured (featuredAt set).
 *     There is no seed data, no example content, and no placeholder card.
 *   - When nothing has been approved the route 404s rather than publishing
 *     a thin "no testimonials yet" page. An empty social-proof page is
 *     worse than no page: it is a soft-404 for search engines and an
 *     invitation for someone to "just add a couple of examples".
 *   - Attribution goes through the SAME formatAttribution() the featured
 *     band uses, so the display level can never be looser here than the
 *     employer consented to, and an account email can never leak.
 *   - Deliberately NO Review / AggregateRating JSON-LD. Google treats
 *     self-hosted reviews of your own organisation as self-serving and
 *     ineligible for review rich results; emitting it would be a
 *     structured-data violation, not an SEO win.
 */
import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import { formatAttribution, RatingStars } from '@/components/FeaturedTestimonials';
import BerryIcon from '@/components/berry/BerryIcon';
import TrustHero from '@/components/trust/TrustHero';
import { TRUST_BASE_CSS } from '@/components/trust/trust-styles';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';
import { LADDER_PRICES } from '@/lib/pricing-copy';
import { ArrowRight } from 'lucide-react';

// Hourly: new testimonials appear, and the post-a-job CTA switches from the
// launch promo to the paid ladder when the promo ends, without a deploy.
export const revalidate = 3600;

/** Hard cap so a long-running board can't render an unbounded page. */
const MAX_TESTIMONIALS = 60;

export const metadata: Metadata = {
    title: 'Employer Testimonials',
    description: `What hiring teams say about posting ${brand.niche.long} roles on ${brand.name}, published only with the employer's explicit permission.`,
    alternates: { canonical: `${brand.baseUrl}/testimonials` },
    robots: { index: true, follow: true },
};

interface PublicTestimonial {
    id: string;
    employerName: string;
    content: string;
    rating: number | null;
    displayAs: string;
    featuredAt: Date | null;
}

/**
 * Consent-gated read. Returns an empty array on DB failure so the route
 * 404s instead of 500ing — the same degrade-to-nothing posture the
 * featured band takes.
 */
async function getApprovedTestimonials(): Promise<PublicTestimonial[]> {
    try {
        return await prisma.employerTestimonial.findMany({
            where: { consent: true, featuredAt: { not: null } },
            orderBy: { featuredAt: 'desc' },
            take: MAX_TESTIMONIALS,
            select: {
                id: true,
                employerName: true,
                content: true,
                rating: true,
                displayAs: true,
                featuredAt: true,
            },
        });
    } catch (error) {
        logger.error('[testimonials] failed to load approved testimonials', error);
        return [];
    }
}

/**
 * Muted/meta text. The site's old muted grey, #6B7F8A, measures 4.177:1 on
 * #FFFFFF and 3.689:1 on #F5F0EB, under the 4.5:1 AA minimum for
 * normal-size text, and is named as a known contrast gap on /accessibility.
 * Since the Berry Editorial pass (2026-12-08) the muted text is the palette's
 * muted plum: 6.87:1 on #FFFFFF, 6.53:1 on the cream #FFF8F2, 6.07:1 on
 * #F5F0EB, 5.73:1 on the leaf tint and 5.34:1 on the apricot this page paints,
 * while staying subordinate to body copy (#4A5568 measures 7.53:1 on white).
 * Ratios are sRGB relative luminance per WCAG 2.x; recompute before changing
 * this value.
 */
const MUTED_TEXT = '#74505F';

/* Berry Editorial (2026-12-08). Under the hero, three bands, each on its own
   ground with its own layout:
     the quotes   blush      the newest quote set large across the band, the
                             rest on white cards in columns of uneven height
     how these    leaf tint  the heading and a shield on its arch on the left,
     are collected           the five rules as large serif lines, each led by
                             a mark of its own, on the right
     post a job   apricot    the button and its note beside a briefcase
   The last band runs under the footer's rounded corners (trust-styles.ts).

   Static CSS only: no template interpolation in style blocks.

   The rating stars come from the shared RatingStars, which colours them amber
   in inline styles for the clay band on /for-employers. Here they take the
   berry of the page instead (6.3:1 on white), and an empty star a muted plum
   outline (3.65:1); the stated rating stays in its aria-label.

   Contrast: a quote is #4E3440 on white (11.1:1), the newest one ink on
   white (15.9:1); a rule's lead line is ink on leaf tint (13.2:1) and its
   words #4E3440 (9.3:1). */
const TESTIMONIALS_CSS = `
/* ── The quotes ── */
.tt-quotes {
    columns: 3 300px;
    column-gap: clamp(18px, 1.8vw, 28px);
}
.tt-quote {
    break-inside: avoid;
    margin: 0 0 clamp(18px, 1.8vw, 28px);
    padding: 26px 28px;
    border-radius: 28px;
    background: #FFFFFF;
    display: flex;
    flex-direction: column;
    gap: 14px;
}
.tt-quote blockquote {
    margin: 0;
    font-size: 16px;
    line-height: 1.7;
    color: #4E3440;
}
.tt-quote figcaption {
    margin-top: auto;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
}
.tt-who { font-size: 14.5px; font-weight: 700; color: #3A1626; }
.tt-when { font-size: 13px; }
.tt-quote [role="img"] svg:not([fill="none"]) { fill: #B8185F; color: #B8185F !important; }
.tt-quote [role="img"] svg[fill="none"] { color: #A9788C !important; }

/* The newest quote: across every column, set in the heading face. */
.tt-quote--lead {
    column-span: all;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 18px clamp(28px, 3vw, 48px);
    align-items: start;
    margin-bottom: clamp(28px, 3vw, 44px);
    padding: clamp(28px, 3.2vw, 52px);
    border-radius: 40px;
}
.tt-quote--lead > * { grid-column: 2; }
.tt-quote--lead > .tt-lead-mat {
    grid-column: 1;
    grid-row: 1 / span 3;
    width: clamp(96px, 9vw, 140px);
    aspect-ratio: 1 / 1;
}
.tt-quote--lead blockquote {
    max-width: 44ch;
    font-family: var(--font-heading);
    font-size: clamp(22px, 2vw, 30px);
    line-height: 1.3;
    letter-spacing: -0.01em;
    color: #3A1626;
}

/* ── How these are collected ── */
.tt-policy {
    display: grid;
    grid-template-columns: minmax(0, 4fr) minmax(0, 7fr);
    gap: 40px clamp(40px, 6vw, 112px);
}
.tt-policy-side {
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 32px;
}
.tt-policy-mat { width: clamp(150px, 14vw, 210px); margin-top: auto; }
.tt-rules { list-style: none; margin: 0; padding: 0; }
.tt-rules > li {
    position: relative;
    padding: 22px 0 22px 46px;
    border-top: 1px solid #B7D6C2;
    font-size: 16px;
    line-height: 1.7;
    color: #4E3440;
}
.tt-rules > li:last-child { border-bottom: 1px solid #B7D6C2; }
.tt-rules > li::before {
    content: '';
    position: absolute;
    left: 0;
    top: 31px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: #B8185F;
}
.tt-rules > li:nth-child(5n + 2)::before { background: #23704E; border-radius: 100% 6px 100% 6px; }
.tt-rules > li:nth-child(5n + 3)::before { background: #3A1626; border-radius: 7px; }
.tt-rules > li:nth-child(5n + 4)::before { background: #B8185F; border-radius: 50% 50% 4px 4px; }
.tt-rules > li:nth-child(5n + 5)::before { background: #23704E; }
.tt-rules strong {
    display: block;
    margin-bottom: 6px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(22px, 1.9vw, 28px);
    line-height: 1.2;
    letter-spacing: -0.01em;
    color: #3A1626;
}
.tt-policy-note { margin: 22px 0 0; font-size: 15px; line-height: 1.7; }

/* ── Post a job ── */
.tt-cta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 28px clamp(28px, 4vw, 64px);
}
.tt-cta-mat { width: clamp(110px, 10vw, 150px); aspect-ratio: 1 / 1; }
.tt-cta-copy {
    flex: 1 1 420px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
}
.tt-cta-note { margin: 0; max-width: 62ch; font-size: 15px; line-height: 1.65; }

@media (max-width: 900px) {
    .tt-policy { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 760px) {
    .tt-quote--lead {
        grid-template-columns: minmax(0, 1fr);
        padding: 26px 24px;
        border-radius: 28px;
    }
    .tt-quote--lead > * { grid-column: 1; }
    .tt-rules > li { padding-left: 38px; }
    .tt-rules > li::before { width: 18px; height: 18px; top: 30px; }
    .tt-cta-copy > .tr-btn { width: 100%; }
}
`;

export default async function TestimonialsPage() {
    const testimonials = await getApprovedTestimonials();

    // Nothing approved (or the read failed) → no page. Never a placeholder.
    if (testimonials.length === 0) notFound();

    // The CTA follows the launch-promo clock, decided per render, never at
    // module load (lib/pricing-copy.ts).
    const promoActive = config.isPromoActive(new Date());

    return (
        <div className="tr-page">
            <style>{TRUST_BASE_CSS}</style>
            <style>{TESTIMONIALS_CSS}</style>
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'For Employers', url: `${brand.baseUrl}/for-employers` },
                    { name: 'Testimonials', url: `${brand.baseUrl}/testimonials` },
                ]}
            />

            <TrustHero
                id="testimonials-heading"
                pulled
                heading={<>What Hiring Teams <em>Say</em></>}
                art={{
                    kind: 'scene',
                    src: '/images/berry/scenes/outpatient.webp',
                    alt: 'Watercolour of a smiling clinician at her desk with a laptop and papers',
                }}
                arch="leaftint"
                round={{ ground: 'blush', icon: <BerryIcon name="message" size={120} /> }}
                dot="berry"
                petal="apricot"
            >
                <p className="trh-lede">
                    Every testimonial below was written by an employer with a real posting account on{' '}
                    {brand.name} and is published only because that employer explicitly opted in. They are
                    unsolicited, unscripted, unedited, and unpaid.
                </p>
            </TrustHero>

            <div className="tr-band tr-g-blush">
                <div className="tr-in tt-quotes">
                    {testimonials.map((t, index) => (
                        <figure key={t.id} className={index === 0 ? 'tt-quote tt-quote--lead tr-rise' : 'tt-quote tr-rise'}>
                            {index === 0 && (
                                // Decorative: left out on a phone (760 pixels and narrower).
                                <div className="tr-mat tr-g-blush tt-lead-mat" data-phone-hide="">
                                    <BerryIcon name="message" size={96} />
                                </div>
                            )}
                            {t.rating !== null && <RatingStars rating={t.rating} />}
                            <blockquote>
                                &ldquo;{t.content}&rdquo;
                            </blockquote>
                            <figcaption>
                                <span className="tt-who">
                                    {formatAttribution(t.employerName, t.displayAs)}
                                </span>
                                {t.featuredAt && (
                                    <time
                                        dateTime={t.featuredAt.toISOString()}
                                        className="tt-when"
                                        style={{ color: MUTED_TEXT }}
                                    >
                                        {t.featuredAt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                                    </time>
                                )}
                            </figcaption>
                        </figure>
                    ))}
                </div>
            </div>

            {/* How this works — the credibility of the page above depends
                entirely on this being spelled out. */}
            <section aria-labelledby="testimonial-policy-heading" className="tr-band tr-g-leaftint">
                <div className="tr-in tt-policy">
                    <div className="tt-policy-side">
                        <h2 id="testimonial-policy-heading" className="tr-h2 tr-rise">
                            How these are <em>collected</em>
                        </h2>
                        {/* Decorative: left out on a phone (760 pixels and narrower). */}
                        <div className="tr-mat tr-mat--arch tr-g-white tt-policy-mat tr-fade" data-phone-hide="">
                            <BerryIcon name="shield" size={120} />
                        </div>
                    </div>
                    <div>
                        <ul className="tt-rules">
                            <li className="tr-rise">
                                <strong>Only real, signed-in employers can submit one.</strong> The form lives in the
                                employer dashboard and the submission is tied to that account and its postings.
                            </li>
                            <li className="tr-rise">
                                <strong>Consent is a hard requirement.</strong> A submission without an explicit
                                public-display opt-in is rejected and not stored.
                            </li>
                            <li className="tr-rise">
                                <strong>You choose how you are named.</strong> Full name, first name with a last initial,
                                or &quot;verified employer&quot;. That choice can be narrowed afterwards but never
                                widened, and an account email is never shown as attribution.
                            </li>
                            <li className="tr-rise">
                                <strong>Wording is theirs.</strong> We publish the text as submitted, and nothing is
                                offered in exchange for a positive one.
                            </li>
                            <li className="tr-rise">
                                <strong>Removal on request.</strong> Email{' '}
                                <a href={`mailto:${brand.email.support}`} className="tr-link">
                                    {brand.email.support}
                                </a>{' '}
                                and we will unpublish yours.
                            </li>
                        </ul>
                        <p className="tt-policy-note" style={{ color: MUTED_TEXT }}>
                            Our wider publishing rules, including the ban on fabricated people, quotes, and reviews,
                            are in the{' '}
                            <Link href="/editorial-policy" className="tr-link">
                                editorial policy
                            </Link>
                            .
                        </p>
                    </div>
                </div>
            </section>

            <div className="tr-band tr-g-apricot tr-last">
                <div className="tr-in tt-cta">
                    {/* Decorative: left out on a phone (760 pixels and narrower). */}
                    <div className="tr-mat tr-g-white tt-cta-mat tr-fade" data-phone-hide="">
                        <BerryIcon name="briefcase" size={96} />
                    </div>
                    <div className="tt-cta-copy">
                        <Link href="/post-job" className="tr-btn">
                            {promoActive ? `Post a job: free through ${config.promoEndsLabel}` : 'Post a job'}{' '}
                            <span className="tr-btn__arrow" aria-hidden="true"><ArrowRight size={18} strokeWidth={2.4} /></span>
                        </Link>
                        <p className="tt-cta-note" style={{ color: MUTED_TEXT }}>
                            {promoActive ? null : `${LADDER_PRICES} `}
                            Every post runs {config.durationDays} days with every feature. See{' '}
                            <Link href="/for-employers" className="tr-link">
                                what every post includes
                            </Link>
                            .
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
