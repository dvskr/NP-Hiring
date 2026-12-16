import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import EmployerHowItWorks from '@/components/EmployerHowItWorks';
import FeaturedTestimonials from '@/components/FeaturedTestimonials';
import EmployerBenchmarkWidget from '@/components/tools/EmployerBenchmarkWidget';
import { BerryAfterEditorial } from '@/components/employer/marketing/BerryAfterEditorial';
import {
  BerryClosingPost,
  BerryComparison,
  BerryHowToBuy,
} from '@/components/employer/marketing/BerryComparisonAndBuy';
import { BerryWhereEditorial } from '@/components/employer/marketing/BerryWhereEditorial';
import { demoSiteHost } from '@/components/product-demo/board/site-host';
import { Faq } from '@/components/site-kit';
import { REFUND_ANSWER } from '@/lib/pricing-copy';
import { getSiteStats } from '@/lib/site-stats';
import { forEmployersCopy, RECRUITERS_FAQ } from './for-employers-copy';
import { EmployerCounts, EmployerHero } from './hero';
import { FullPackageBento } from './package';
import '@/components/employer/marketing/berry-editorial.css';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { meta } = forEmployersCopy(new Date());
  const ogImage = `${brand.baseUrl}/api/og?title=${encodeURIComponent(meta.ogImageTitle)}&type=page`;
  return {
    title: meta.title,
    description: meta.description,
    openGraph: {
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${brand.niche.short} employer hiring solutions` }],
    },
    twitter: { card: 'summary_large_image', images: [ogImage] },
    alternates: { canonical: `${brand.baseUrl}/for-employers` },
  };
}

const EVERGREEN_FAQS = [
  {
    q: 'Who sees my job posting?',
    a: `Your listing goes live on a board built exclusively for ${brand.niche.long} and ${brand.niche.adjective} nursing roles. Listings are screened and removed when flagged out of scope, so yours sits alongside relevant work rather than competing with unrelated listings. It is also highlighted in daily job alert emails to subscribed candidates and receives its own indexed SEO page on Google.`,
  },
  {
    q: 'How do candidates apply?',
    a: 'Candidates apply directly on the platform and you get an instant notification for every application. Opening an applicant profile, downloading their resume, and messaging people who applied use zero unlock or message credits. You can also search the candidate pool yourself to unlock and message qualified matches proactively.',
  },
  {
    q: 'Can I edit my posting after it goes live?',
    a: 'Yes. Open your employer dashboard from the link in your confirmation email and click Edit on any posting. Changes to the salary, requirements, or description go live immediately.',
  },
  {
    q: 'Do you offer refunds or volume discounts?',
    a: `${REFUND_ANSWER} Hiring for several roles at once? Email us at ${brand.email.support}.`,
  },
  RECRUITERS_FAQ,
];

const SAMPLE_NP_PAY = { min: 132000, max: 162000 } as const;

export default async function ForEmployersPage() {
  const now = new Date();
  const copy = forEmployersCopy(now);
  const stats = await getSiteStats();
  const faqs = [...copy.pricingFaqs, ...EVERGREEN_FAQS];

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
          { name: 'For Employers', url: `${brand.baseUrl}/for-employers` },
        ]}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      <EmployerHero
        host={demoSiteHost()}
        samplePay={SAMPLE_NP_PAY}
        headline={copy.headline}
        receiptTotal={copy.receiptTotal}
        receiptStamp={copy.receiptStamp}
        postCta={copy.postCta}
      />

      {stats.totalJobs > 0 ? (
        <EmployerCounts totalJobs={stats.totalJobs} totalCompanies={stats.totalCompanies} />
      ) : null}

      <FullPackageBento
        eyebrow={copy.bentoEyebrow}
        intro={copy.bentoIntro}
        headline={copy.headline}
        ladder={copy.ladder}
        listingRun={copy.listingRun}
        postCta={copy.postCta}
      />

      <EmployerHowItWorks promoActive={copy.promoActive} />

      <BerryWhereEditorial />
      <BerryAfterEditorial />
      <BerryComparison />
      <BerryHowToBuy placement="for_employers_how_to_buy" />

      <section id="benchmark" aria-labelledby="benchmark-heading" className="np-ed np-ed-cream-band">
        <div className="np-ed-container" style={{ maxWidth: 960 }}>
          <p className="np-ed-eyebrow">Plan your offer</p>
          <h2 id="benchmark-heading" className="np-ed-h2">
            Benchmark NP pay before you post
          </h2>
          <p className="np-ed-lede">
            Compare your target salary against live nurse practitioner postings on NP Hiring.
          </p>
          <div style={{ marginTop: 28 }}>
            <EmployerBenchmarkWidget />
          </div>
        </div>
      </section>

      <FeaturedTestimonials />

      <section id="employer-faq" aria-labelledby="employer-faq-heading" className="np-ed np-ed-blush-band">
        <div className="np-ed-container" style={{ maxWidth: 900 }}>
          <p className="np-ed-eyebrow">Common questions</p>
          <h2 id="employer-faq-heading" className="np-ed-h2" style={{ marginBottom: 28 }}>
            Frequently asked questions
          </h2>
          <Faq
            items={faqs.map((item) => ({
              q: item.q,
              a:
                item.q === RECRUITERS_FAQ.q ? (
                  <>
                    {item.a}{' '}
                    <Link href={RECRUITERS_FAQ.link.href} className="sk-link">
                      {RECRUITERS_FAQ.link.text}
                    </Link>
                  </>
                ) : (
                  item.a
                ),
            }))}
            play
          />
        </div>
      </section>

      <BerryClosingPost
        placement="for_employers_closing"
        secondary={{ href: '/pricing', label: 'View pricing' }}
        line={copy.ctaBlurb}
        ctaLabel={copy.postCta}
      />
    </>
  );
}
