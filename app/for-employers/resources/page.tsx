/**
 * Employer content hub — /for-employers/resources (P1 #18).
 *
 * Public hiring-side counterpart to the seeker-only /resources hub:
 * two evergreen hiring guides plus the browsable JD-template library
 * rendered from the frozen lib/jd-templates.ts registry (read-only
 * consume — the same 12 skeletons the post-job wizard's template
 * picker offers).
 *
 * TRUTH RULES: this hub renders no statistics. The guide/library
 * cards and the ItemList JSON-LD derive from the SAME arrays below so
 * schema and visible content cannot diverge (repo pattern:
 * app/for-employers/page.tsx employerFaqs).
 *
 * The post-a-job CTA follows the launch-promo clock (./post-job-cta.ts),
 * read per render; the page re-renders hourly so it switches to the paid
 * ladder without a deploy when the promo ends.
 *
 * Berry Editorial (2026-12-08): a cream hero beside a wall of drawings on
 * palette mats, the three resources as a lead card beside two rows on
 * white, the template library as a ruled index on leaf tint, and the
 * post-a-job call to action as the page's one berry band. Styles:
 * ./resources.css (shared with the guides and the library) and ./hub.css.
 */
import { brand } from '@/config/brand';
import { indefiniteArticle } from '@/lib/display-text';
import { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import {
  JD_TEMPLATES,
  TEMPLATE_CATEGORY_LABELS,
  type JdTemplateCategory,
} from '@/lib/jd-templates';
import { ArrowUpRight } from 'lucide-react';
import { postJobCta } from './post-job-cta';
import { CATEGORY_ICONS } from './category-icons';
import './resources.css';
import './hub.css';

export const revalidate = 3600;

const HUB_URL = `${brand.baseUrl}/for-employers/resources`;
const OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`Employer Hiring Resources: Hire ${brand.niche.short}s`)}&type=page`;

export const metadata: Metadata = {
  // L-02: brand suffix comes from the root layout title template, once.
  title: `Employer Hiring Guides and ${brand.niche.short} Job Description Templates`,
  description: `Free hiring resources for teams recruiting ${brand.niche.descriptor}s: a step-by-step hiring guide, a job-description writing guide, and ${JD_TEMPLATES.length} setting-specific ${brand.niche.short} job description templates.`,
  openGraph: {
    title: `Employer Hiring Resources | ${brand.name}`,
    description: `Hiring guides and ${JD_TEMPLATES.length} ${brand.niche.short} job description templates for employers.`,
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: `${brand.name} employer hiring resources` }],
  },
  twitter: { card: 'summary_large_image', images: [OG_IMAGE] },
  alternates: { canonical: HUB_URL },
};

interface HubResource {
  href: string;
  title: string;
  description: string;
  icon: BerryIconName;
  tag: string;
}

// Single source of truth for the three hub resources. Feeds BOTH the
// visible cards and the ItemList JSON-LD below.
const HUB_RESOURCES: readonly HubResource[] = [
  {
    href: '/for-employers/resources/how-to-hire',
    title: `How to Hire a ${brand.niche.long}`,
    description: `The full hiring process: defining the role, benchmarking pay against live salary data, credential verification, and realistic timeline planning.`,
    icon: 'book',
    tag: 'Guide',
  },
  {
    href: '/for-employers/resources/job-description-guide',
    title: `Writing ${indefiniteArticle(brand.niche.short)} ${brand.niche.short} Job Description`,
    description: `The anatomy of a job description that qualified ${brand.niche.descriptor}s actually respond to, section by section, with the mistakes to avoid.`,
    icon: 'job-description',
    tag: 'Guide',
  },
  {
    href: '/for-employers/resources/job-description-templates',
    title: `${brand.niche.short} Job Description Templates`,
    description: `${JD_TEMPLATES.length} setting-specific skeleton templates (outpatient, inpatient, telehealth, and specialty settings), ready to customize in the post-job form.`,
    icon: 'checklist',
    tag: 'Template Library',
  },
];

// Escape < and > so serialized content can never terminate the script
// element early (repo pattern: components/BreadcrumbSchema.tsx).
const jsonLd = (obj: object): string =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

/** One resource card: the lead (the first) stands tall, the others are rows. */
function GuideCard({ resource, lead }: { resource: HubResource; lead: boolean }) {
  return (
    <Link href={resource.href} className={lead ? 'rs-guide rs-guide--lead' : 'rs-guide rs-guide--row'}>
      <span className="rs-guide__tab">{resource.tag}</span>
      <div className="rs-guide__face">
        <div className="rs-guide__mat" aria-hidden="true">
          <BerryIcon name={resource.icon} size={lead ? 96 : 64} />
        </div>
        <div className="rs-guide__words">
          <h2 className="rs-guide__title">{resource.title}</h2>
          <p className="rs-guide__text">{resource.description}</p>
        </div>
        <span className="rs-guide__arrow" aria-hidden="true">
          <ArrowUpRight size={20} strokeWidth={2.4} />
        </span>
      </div>
    </Link>
  );
}

export default function EmployerResourcesHubPage() {
  const cta = postJobCta(new Date());
  const categories = (
    Object.keys(TEMPLATE_CATEGORY_LABELS) as JdTemplateCategory[]
  ).map((cat) => ({
    cat,
    label: TEMPLATE_CATEGORY_LABELS[cat],
    templates: JD_TEMPLATES.filter((t) => t.category === cat),
  }));

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--be-cream)' }}>
      {/* ItemList derives from the SAME HUB_RESOURCES array the cards render. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: `${brand.name} Employer Hiring Resources`,
            itemListElement: HUB_RESOURCES.map((r, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: r.title,
              url: `${brand.baseUrl}${r.href}`,
            })),
          }),
        }}
      />

      {/* 1. Hero, cream: the words beside a wall of drawings on mats. */}
      <section className="rs-hero" aria-labelledby="rs-hub-heading">
        <div className="rs-col">
          <div className="rs-crumbs">
            <Breadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: 'For Employers', href: '/for-employers' },
                { label: 'Resources' },
              ]}
            />
          </div>
          <div className="rs-hero__grid">
            <div className="rs-hero__words">
              <h1 id="rs-hub-heading" className="rs-h1">
                Employer Hiring <em className="rs-mark">Resources</em>
              </h1>
              <p className="rs-hero__lede">
                Everything your team needs to recruit {brand.niche.descriptor}s: hiring guides, salary benchmarking pointers, and {JD_TEMPLATES.length} job-description templates.
              </p>
            </div>
            <div className="rs-wall" data-phone-hide="" aria-hidden="true">
              <div className="rs-wall__round rs-mat--leaf">
                <BerryIcon name="job-description" size={96} />
              </div>
              <div className="rs-wall__half rs-mat--apricot" />
              <div className="rs-wall__arch rs-mat--blush">
                <BerryIcon name="book" size={120} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. The guides and the library, white: a lead card beside two rows. */}
      <section className="rs-band rs-band--white">
        <div className="rs-col rs-guides">
          {HUB_RESOURCES.map((r, i) => (
            <GuideCard key={r.href} resource={r} lead={i === 0} />
          ))}
        </div>
      </section>

      {/* 3. Template library preview, leaf tint: a ruled index grouped by
          category, derived from the frozen JD_TEMPLATES registry so this
          list can never drift from what the post-job wizard offers. */}
      <section className="rs-band rs-band--leaf" aria-labelledby="rs-library-heading">
        <div className="rs-col">
          <div className="rs-head">
            <h2 id="rs-library-heading" className="rs-h2">
              Browse the Template <em>Library</em>
            </h2>
          </div>
          <div className="rs-shelf">
            {categories.map(({ cat, label, templates }) => (
              <div key={cat} className="rs-shelf__row">
                <div className="rs-shelf__label">
                  <span className="rs-shelf__mat" aria-hidden="true">
                    <BerryIcon name={CATEGORY_ICONS[cat]} size={56} />
                  </span>
                  <h3 className="rs-shelf__name">{label}</h3>
                </div>
                <ul className="rs-shelf__list">
                  {templates.map((t) => (
                    <li key={t.id} className="rs-shelf__item">
                      <Link
                        href={`/for-employers/resources/job-description-templates/${t.id}`}
                        className="rs-shelf__link"
                      >
                        {t.label}
                      </Link>
                      <p className="rs-shelf__summary">{t.summary}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. CTA, the page's one berry band. */}
      <section className="rs-band rs-band--berry rs-last" aria-labelledby="rs-hub-cta-heading">
        <div className="rs-col rs-cta__grid">
          <div className="rs-cta__words">
            <h2 id="rs-hub-cta-heading" className="rs-h2">
              Ready to post your {brand.niche.short} <em>role</em>?
            </h2>
            <p className="rs-cta__text">
              {cta.offer} The same {JD_TEMPLATES.length} templates are available inside the description editor.
            </p>
            <div className="rs-cta__actions">
              <Link href="/post-job" className="rs-btn rs-btn--light">
                {cta.button} <ArrowUpRight size={18} className="rs-btn__arrow" aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="rs-cta__mark" data-phone-hide="" aria-hidden="true">
            <BerryIcon name="megaphone" size={120} />
          </div>
        </div>
      </section>
    </div>
  );
}
