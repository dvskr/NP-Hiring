import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import EmployerHowItWorks from '@/components/EmployerHowItWorks';
import FeaturedTestimonials from '@/components/FeaturedTestimonials';
// P2 #17: the public, aggregate-only salary benchmark. The widget owns its
// query and its publishing thresholds (components/tools/benchmark-model.ts);
// the full tool is /tools/salary-benchmark.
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
import { config } from '@/lib/config';
// Live review item 8c (WP-5): the comparison table's rows are the ONE audited
// set /pricing renders too, read per render so the table switches when the
// promo ends. The cell-honesty rules live with the data.
import { employerComparisonRows } from '@/lib/employer-comparison';
import { REFUND_ANSWER } from '@/lib/pricing-copy';
import { getSiteStats } from '@/lib/site-stats';
import { forEmployersCopy, RECRUITERS_FAQ } from './for-employers-copy';
import { EmployerCounts, EmployerHero } from './hero';
import { FullPackageBento } from './package';
import '@/components/employer/marketing/berry-editorial.css';
import './page-parts.css';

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

// The questions that read the same in both promo phases. The page puts the
// pricing questions from forEmployersCopy(now) in front of these, and that ONE
// list feeds both the FAQPage JSON-LD and the visible questions, so the two
// cannot diverge. Every figure is a lib/config token.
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

interface HiringGuide {
  readonly href: string;
  readonly icon: BerryIconName;
  readonly title: string;
  readonly blurb: string;
}

/* The employer content hub's three guides (P1 #18: links only; the hub and
   the guides live at /for-employers/resources). Each keeps the drawing the
   hub gives it. */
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
    title: `Writing ${brand.niche.short} Job Descriptions`,
    blurb: 'The section-by-section structure qualified clinicians respond to.',
  },
  {
    href: '/for-employers/resources/job-description-templates',
    icon: 'checklist',
    title: 'Job Description Templates',
    blurb: 'Setting-specific skeletons for outpatient, inpatient, telehealth, and specialty roles.',
  },
];

export default async function ForEmployersPage() {
  // One clock read per render: the copy, the questions and the comparison
  // table all switch at config.promoEndsAt together.
  const now = new Date();
  const copy = forEmployersCopy(now);
  const stats = await getSiteStats();
  const employerFaqs = [...copy.pricingFaqs, ...EVERGREEN_FAQS];
  const comparisonRows = employerComparisonRows(now);

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: employerFaqs.map(({ q, a }) => ({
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

      {/* The lede claims what the board lists, never who reads it (P2 #16,
          WP-5): the scope is the one config/brand.ts declares, and the
          screening commitment stands in for an absolute until the WP-1
          inventory test gates it. Under the receipt, the ladder: a buyer
          learns what follows the promo here, not after posting. */}
      <EmployerHero
        host={demoSiteHost()}
        samplePay={SAMPLE_NP_PAY}
        headline={copy.headline}
        lede={
          <>
            This board is built exclusively for {brand.niche.long} and {brand.niche.adjective} nursing roles.
            Listings are screened and removed when flagged out of scope, so your posting is not buried under
            unrelated listings.
          </>
        }
        receiptTotal={copy.receiptTotal}
        receiptStamp={copy.receiptStamp}
        terms={<>{copy.ladder} Every post runs {config.durationDays} days.</>}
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
      <BerryComparison rows={comparisonRows} />
      <BerryHowToBuy placement="for_employers_how_to_buy" />

      <section id="benchmark" aria-labelledby="benchmark-heading" className="np-ed np-ed-cream-band">
        <div className="np-ed-container" style={{ maxWidth: 960 }}>
          <p className="np-ed-eyebrow">Plan your offer</p>
          <h2 id="benchmark-heading" className="np-ed-h2">
            Benchmark {brand.niche.short} pay before you post
          </h2>
          <p className="np-ed-lede">
            Compare your target salary against live {brand.niche.descriptor} postings on {brand.name}.
          </p>
          <div style={{ marginTop: 28 }}>
            <EmployerBenchmarkWidget />
          </div>
          <div style={{ marginTop: 24 }}>
            <Link href="/tools/salary-benchmark" className="np-ed-btn np-ed-btn-outline">
              Open the full benchmark tool <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <GuidesSection />

      <FeaturedTestimonials />

      <section id="employer-faq" aria-labelledby="employer-faq-heading" className="np-ed np-ed-blush-band">
        <div className="np-ed-container" style={{ maxWidth: 900 }}>
          <p className="np-ed-eyebrow">Common questions</p>
          <h2 id="employer-faq-heading" className="np-ed-h2" style={{ marginBottom: 28 }}>
            Frequently asked questions
          </h2>
          <Faq
            items={employerFaqs.map(({ q, a }) => ({
              q,
              // The visible answer ends with its link; the JSON-LD keeps the plain answer.
              a:
                q === RECRUITERS_FAQ.q ? (
                  <>
                    {a}{' '}
                    <Link href={RECRUITERS_FAQ.link.href} className="sk-link">
                      {RECRUITERS_FAQ.link.text}
                    </Link>
                  </>
                ) : (
                  a
                ),
            }))}
            play
          />
        </div>
      </section>

      {/* The page's last band: the footer rises over it (./page-parts.css),
          so the footer's round top corners sit on plum. */}
      <div className="fe-last">
        <BerryClosingPost
          placement="for_employers_closing"
          secondary={{ href: '/pricing', label: 'View pricing' }}
          line={copy.ctaBlurb}
          ctaLabel={copy.postCta}
        />
      </div>
    </>
  );
}

/* Guides for hiring teams, on apricot: the hub's three guides as cells of one
   cream ledger sheet, the package ledger's anatomy (index, drawing, title,
   words), each cell a link. */
function GuidesSection() {
  return (
    <section id="hiring-guides" aria-labelledby="hiring-guides-heading" className="np-ed np-ed-apricot-band">
      <div className="np-ed-container">
        <div className="fe-guides-head">
          <div>
            <p className="np-ed-eyebrow">Employer resources</p>
            <h2 id="hiring-guides-heading" className="np-ed-h2">
              Guides for hiring teams
            </h2>
          </div>
          <Link href="/for-employers/resources" className="np-ed-btn np-ed-btn-outline">
            Browse all employer resources <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>

        <ul className="np-ed-broadsheet fe-guides">
          {HIRING_GUIDES.map((guide, index) => (
            <li key={guide.href}>
              <Link href={guide.href} className="np-ed-cell fe-guide">
                <span className="np-ed-cell-head">
                  <span className="np-ed-cell-idx">{String(index + 1).padStart(2, '0')}</span>
                  <span className="np-ed-medallion" aria-hidden="true">
                    <BerryIcon name={guide.icon} size={46} />
                  </span>
                </span>
                <h3 className="np-ed-cell-title">{guide.title}</h3>
                <p className="np-ed-cell-body">{guide.blurb}</p>
                <span className="fe-guide__more">
                  Read the guide <ArrowRight size={16} aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
