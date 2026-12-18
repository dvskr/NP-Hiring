import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import FeaturedTestimonials from '@/components/FeaturedTestimonials';
import PostJobLink from '@/components/employer/PostJobLink';
import {
  BerryClosingPost,
  BerryComparison,
  BerryPricingHighlights,
} from '@/components/employer/marketing/BerryComparisonAndBuy';
import { ClayIcon } from '@/components/employer/marketing/ClayIcon';
import { Faq } from '@/components/site-kit';
import { config } from '@/lib/config';
// The ONE audited comparison table (lib/employer-comparison.ts), the same rows
// /for-employers renders, read per render so the table switches when the
// promo ends (live review item 8c: a fork here once resurrected pre-audit cells).
import { employerComparisonRows } from '@/lib/employer-comparison';
import { isPackSaleOpen } from '@/lib/post-pack-sale';
import { REFUND_ANSWER, RENEWAL_LINE } from '@/lib/pricing-copy';
import { pricingPageCopy, RENEWAL_CAP_LINE, RENEWAL_EFFECT_LINE } from './pricing-page-copy';
import { PriceTicket } from './price-ticket';
import '@/components/employer/marketing/berry-editorial.css';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { meta } = pricingPageCopy(new Date());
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

const EVERGREEN_FAQS = [
  { q: 'What does renewal cost?', a: `${RENEWAL_LINE} ${RENEWAL_EFFECT_LINE}` },
  {
    q: 'If I renew before my posting expires, do I lose the remaining days?',
    a: `No. Renewing early adds ${config.durationDays} days to your current expiration date, so you do not lose any time you already have. ${RENEWAL_CAP_LINE}`,
  },
  {
    q: 'Do I lose access to candidates I have unlocked when my posting expires?',
    a: 'No. Once you have unlocked a candidate, their contact info, resume, and details stay in your dashboard after the posting expires, for as long as the candidate keeps their profile visible and open to offers. To unlock new candidates or send new InMails, you will need an active posting.',
  },
  {
    q: 'Can I edit my job posting after publishing?',
    a: 'Yes. You can edit your posting at any time from your dashboard to update the salary, requirements, or any other details. Changes go live immediately.',
  },
  { q: 'Can I get a refund?', a: REFUND_ANSWER },
  {
    q: 'Hiring for several roles at once?',
    a: `Contact us at ${brand.email.support} and tell us how many roles you are hiring for. We will work out the right arrangement for larger organizations.`,
  },
];

export default function PricingPage() {
  const now = new Date();
  const copy = pricingPageCopy(now);
  const faqs = [...copy.pricingFaqs, ...EVERGREEN_FAQS];
  const comparisonRows = employerComparisonRows(now);

  // The pack card's button: none while the promo runs (the pack is sold from
  // the ladder's start, owner decision), the purchase page while the sale is
  // open (lib/post-pack-sale.ts#isPackSaleOpen), the support email while it is
  // closed.
  const packCta = copy.promoActive ? null : isPackSaleOpen(now) ? (
    <Link href="/employer/post-pack" className="np-ed-btn np-ed-btn-cream" style={{ width: '100%' }}>
      {`Buy ${config.packPosts} posts`} <ArrowRight size={16} aria-hidden="true" />
    </Link>
  ) : (
    <a href={`mailto:${brand.email.support}`} className="np-ed-btn np-ed-btn-cream" style={{ width: '100%' }}>
      Ask about the pack <ArrowRight size={16} aria-hidden="true" />
    </a>
  );

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: brand.baseUrl },
          { name: 'Pricing', url: `${brand.baseUrl}/pricing` },
        ]}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      <div className="np-ed">
        <section aria-labelledby="pricing-title" className="np-ed-pricing-hero">
          <div className="np-ed-container">
            <div style={{ maxWidth: 820 }}>
              <p className="np-ed-eyebrow">{copy.eyebrow}</p>
              <h1 id="pricing-title" className="np-ed-hero-h1">
                {copy.headline}
              </h1>
              <p className="np-ed-hero-sub" style={{ maxWidth: '60ch' }}>
                {copy.sub}
              </p>
              {!copy.promoActive ? (
                <div className="np-ed-hero-actions">
                  <PostJobLink placement="pricing_hero" className="np-ed-btn">
                    {copy.postCta} <ArrowRight size={17} aria-hidden="true" />
                  </PostJobLink>
                </div>
              ) : null}
            </div>

            <PriceTicket
              promoActive={copy.promoActive}
              postCta={copy.postCta}
              listingRun={copy.listingRun}
              ladderIntro={copy.ladderIntro}
              packageSection={copy.packageSection}
            />
          </div>
        </section>

        <section
          id="credit-packs"
          aria-labelledby="how-to-buy-heading"
          className="np-ed-leaf-band"
        >
          <div className="np-ed-container">
            <div className="np-ed-leaf-head" style={{ marginBottom: 24 }}>
              <div>
                <p className="np-ed-eyebrow">{copy.ladderEyebrow}</p>
                <h2 id="how-to-buy-heading" className="np-ed-h2">
                  {copy.ladderHeading}
                </h2>
                <p className="np-ed-lede">{copy.ladderIntro}</p>
                <p className="np-ed-lede" style={{ marginTop: 8, fontSize: 14.5, color: '#DCEFE3' }}>
                  {copy.ladderNote}
                </p>
              </div>
            </div>

            <ul role="list" className="np-ed-folios-grid" data-cols="3" style={{ listStyle: 'none', padding: 0 }}>
              <li>
                <article aria-labelledby="tier-intro" className="np-ed-rate-folio" data-tone="cream" style={{ height: '100%' }}>
                  <div>
                    <div className="np-ed-cell-head">
                      <span className="np-ed-cell-idx">01</span>
                      <span className="np-ed-medallion" aria-hidden="true">
                        <ClayIcon name="single-post" size={46} />
                      </span>
                    </div>
                    <h3
                      id="tier-intro"
                      style={{ margin: '14px 0 0', fontFamily: 'var(--npe-serif)', fontWeight: 400, fontSize: 26, color: '#3A1626' }}
                    >
                      {config.getTierLabel('intro')} post
                    </h3>
                    <p className="np-ed-rate-figure" style={{ color: '#9C134F' }}>
                      <span>${config.introPrice}</span>
                      <span style={{ fontFamily: 'var(--npe-sans)', fontSize: 14, fontWeight: 600, color: '#4E3440', marginLeft: 8 }}>
                        first post
                      </span>
                    </p>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, fontWeight: 600, color: '#6B4655' }}>
                      Once per company email domain
                    </p>
                    <div className="np-ed-rate-rule" style={{ margin: '18px 0 14px' }} />
                    <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.56, color: '#4E3440' }}>
                      Full {config.durationDays}-day featured listing, {config.limits.candidateUnlocksPerPosting} candidate unlocks, and {config.limits.inmailsPerPosting} InMails.
                    </p>
                  </div>
                  <div style={{ paddingTop: 12 }}>
                    <PostJobLink placement="pricing_intro_ticket" className="np-ed-btn np-ed-btn-full">
                      {copy.postCta} <ArrowRight size={16} aria-hidden="true" />
                    </PostJobLink>
                  </div>
                </article>
              </li>

              <li>
                <article aria-labelledby="tier-featured" className="np-ed-rate-folio" data-tone="blush" style={{ height: '100%' }}>
                  <div>
                    <div className="np-ed-cell-head">
                      <span className="np-ed-cell-idx">02</span>
                      <span className="np-ed-medallion" style={{ background: '#FFF8F2' }} aria-hidden="true">
                        <ClayIcon name="featured" size={46} />
                      </span>
                    </div>
                    <h3
                      id="tier-featured"
                      style={{ margin: '14px 0 0', fontFamily: 'var(--npe-serif)', fontWeight: 400, fontSize: 26, color: '#3A1626' }}
                    >
                      Featured post
                    </h3>
                    <p className="np-ed-rate-figure" style={{ color: '#3A1626' }}>
                      <span>${config.postingPrice}</span>
                      <span style={{ fontFamily: 'var(--npe-sans)', fontSize: 14, fontWeight: 600, color: '#4E3440', marginLeft: 8 }}>
                        per post
                      </span>
                    </p>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, fontWeight: 600, color: '#6B4655' }}>
                      Every post after your first
                    </p>
                    <div className="np-ed-rate-rule" style={{ margin: '18px 0 14px' }} />
                    <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.56, color: '#4E3440' }}>
                      Flat per-post pricing with top placement, alert emails, and live applicant tracking.
                    </p>
                  </div>
                  <div style={{ paddingTop: 12 }}>
                    <PostJobLink placement="pricing_featured_ticket" className="np-ed-btn np-ed-btn-outline np-ed-btn-full">
                      {copy.postCta}
                    </PostJobLink>
                  </div>
                </article>
              </li>

              <li>
                <article aria-labelledby="tier-pack" className="np-ed-rate-folio" data-tone="plum" style={{ height: '100%' }}>
                  <div>
                    <div className="np-ed-cell-head">
                      <span className="np-ed-cell-idx" style={{ color: '#FFDCC6' }}>
                        03
                      </span>
                      <span
                        className="np-ed-medallion"
                        style={{ background: 'radial-gradient(circle at 50% 42%, #FFF3EA 0%, #FFDCC6 100%)' }}
                        aria-hidden="true"
                      >
                        <ClayIcon name="post-pack" size={46} />
                      </span>
                    </div>
                    <h3
                      id="tier-pack"
                      style={{ margin: '14px 0 0', fontFamily: 'var(--npe-serif)', fontWeight: 400, fontSize: 26, color: '#FFF8F2' }}
                    >
                      {config.packPosts}-post pack
                    </h3>
                    <p className="np-ed-rate-figure" style={{ color: '#FFDCC6' }}>
                      <span>{config.formatDollars(config.packPrice)}</span>
                      <span style={{ fontFamily: 'var(--npe-sans)', fontSize: 14, fontWeight: 600, color: '#E7CFD9', marginLeft: 8 }}>
                        {`for ${config.packPosts} posts`}
                      </span>
                    </p>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, fontWeight: 600, color: '#E7CFD9' }}>
                      {`${config.formatDollars(config.packPrice / config.packPosts)} a post, to use within ${config.packValidityMonths} months`}
                    </p>
                    <div className="np-ed-rate-rule" style={{ margin: '18px 0 14px' }} />
                    <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.56, color: '#FBE3EC' }}>
                      {copy.packNote}
                    </p>
                  </div>
                  <div style={{ paddingTop: 12 }}>{packCta}</div>
                </article>
              </li>
            </ul>
          </div>
        </section>

        <FeaturedTestimonials />

        <BerryPricingHighlights />

        <BerryComparison heading="How We Compare" rows={comparisonRows} />

        <BerryClosingPost
          placement="pricing_closing"
          secondary={{ href: '/contact', label: 'Contact us' }}
          heading={`Ready to Hire Your Next ${brand.niche.short}?`}
          headingTag="h3"
          line={copy.ctaBlurb}
          ctaLabel={copy.postCta}
        />

        <section id="pricing-faq" aria-labelledby="pricing-faq-heading" className="np-ed-cream-band">
          <div className="np-ed-container" style={{ maxWidth: 900 }}>
            <p className="np-ed-eyebrow">Common questions</p>
            <h2 id="pricing-faq-heading" className="np-ed-h2" style={{ marginBottom: 28 }}>
              Frequently Asked Questions
            </h2>
            <Faq items={faqs} headingLevel="span" play />
          </div>
        </section>
      </div>
    </>
  );
}
