/**
 * Public JD-template library index (P1 #18).
 *
 * Renders the 12 frozen skeletons from lib/jd-templates.ts (read-only
 * consume) as a browsable, grouped library. Every card links to a full
 * template page; the ItemList JSON-LD derives from the SAME registry the
 * cards render, so schema and visible content cannot diverge. These are
 * the exact templates the post-job wizard's starter panel offers.
 *
 * The post-a-job CTA follows the launch-promo clock (../post-job-cta.ts),
 * read per render; the page re-renders hourly so it switches to the paid
 * ladder without a deploy when the promo ends.
 *
 * Berry Editorial (2026-12-08): the hero on cream, its row of setting
 * chips popping in one after another (hero-chips-row) and each jumping to
 * its shelf; the library on white, how the templates work above the four
 * settings as a bento of shelves on blush, leaf tint, apricot and cream,
 * each under its drawing; the call to action as the page's one berry band.
 * Shared parts in ../resources.css, the page's own in ./templates.css.
 */
import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import BerryIcon from '@/components/berry/BerryIcon';
import {
  JD_TEMPLATES,
  TEMPLATE_CATEGORY_LABELS,
  type JdTemplateCategory,
} from '@/lib/jd-templates';
import { ArrowUpRight } from 'lucide-react';
import { CATEGORY_ICONS } from '../category-icons';
import { postJobCta } from '../post-job-cta';
import '../resources.css';
import './templates.css';

export const revalidate = 3600;

const PAGE_URL = `${brand.baseUrl}/for-employers/resources/job-description-templates`;
const OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${brand.niche.short} Job Description Templates`)}&type=page`;

export const metadata: Metadata = {
  // L-02: brand suffix comes from the root layout title template, once.
  title: `${JD_TEMPLATES.length} Free ${brand.niche.short} Job Description Templates by Setting`,
  description: `Free ${brand.niche.descriptor} job description templates for every practice setting: outpatient, inpatient, telehealth, urgent care, emergency, community health, and correctional health. Customize and post in minutes.`,
  keywords: [
    `${brand.niche.short} job description template`,
    `${brand.niche.descriptor} job description sample`,
    `${brand.niche.short} job posting template`,
    `hiring ${brand.niche.short}s`,
  ],
  openGraph: {
    title: `${JD_TEMPLATES.length} ${brand.niche.short} Job Description Templates`,
    // Static, so it has to be true on both sides of the promo end: the
    // templates are free, posting is free only while the promo runs.
    description: `Setting-specific ${brand.niche.short} job description skeletons, free to browse and customize.`,
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: `${brand.niche.short} job description templates` }],
  },
  twitter: { card: 'summary_large_image', images: [OG_IMAGE] },
  alternates: { canonical: PAGE_URL },
};

// Escape < and > so serialized content can never terminate the script
// element early (repo pattern: components/BreadcrumbSchema.tsx).
const jsonLd = (obj: object): string =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

export default function JdTemplateLibraryPage() {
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
      {/* ItemList derives from the SAME JD_TEMPLATES registry the cards render. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: `${brand.niche.short} Job Description Templates`,
            numberOfItems: JD_TEMPLATES.length,
            itemListElement: JD_TEMPLATES.map((t, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: t.label,
              url: `${PAGE_URL}/${t.id}`,
            })),
          }),
        }}
      />

      {/* 1. Hero, cream: the words and a row of setting chips beside a wall
          of drawings on mats. */}
      <section className="rs-hero" aria-labelledby="tl-heading">
        <div className="rs-col">
          <div className="rs-crumbs">
            <Breadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: 'For Employers', href: '/for-employers' },
                { label: 'Resources', href: '/for-employers/resources' },
                { label: 'Job Description Templates' },
              ]}
            />
          </div>
          <div className="rs-hero__grid">
            <div className="rs-hero__words">
              <h1 id="tl-heading" className="rs-h1">
                {brand.niche.short} Job Description <em>Templates</em>
              </h1>
              <p className="rs-hero__lede">
                {JD_TEMPLATES.length} setting-specific, bullet-structured skeletons with bracketed prompts marking every detail to customize.
              </p>
              {/* hero-chips-row: each setting's chip jumps to its shelf. */}
              <nav className="tl-chips" aria-label="Template settings">
                <ul className="tl-chips__list">
                  {categories.map(({ cat, label, templates }) => (
                    <li key={cat}>
                      <a href={`#${cat}`} className="tl-chip">
                        {label}
                        <span className="tl-chip__count">
                          {templates.length}
                          <span className="sr-only"> templates</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
            <div className="rs-wall" data-phone-hide="" aria-hidden="true">
              <div className="rs-wall__round rs-mat--blush">
                <BerryIcon name="document" size={96} />
              </div>
              <div className="rs-wall__half rs-mat--green" />
              <div className="rs-wall__arch rs-mat--apricot">
                <BerryIcon name="checklist" size={120} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. The library, white: how the templates work, then one shelf per
          setting, laid out as a bento. */}
      <section className="rs-band rs-band--white" aria-labelledby="tl-how-heading">
        <div className="rs-col">
          <div className="rs-head">
            <h2 id="tl-how-heading" className="rs-h2">
              How these templates <em>work</em>
            </h2>
            <p className="rs-lede">
              Each skeleton follows the same nine-section structure our{' '}
              <Link href="/for-employers/resources/job-description-guide" className="tl-link">
                job-description guide
              </Link>{' '}
              recommends. Text in [square brackets] is a prompt for you to replace with your actual specifics, such as visit lengths, EHR, schedule, and salary range.
            </p>
          </div>
          <div className="tl-bento">
            {categories.map(({ cat, label, templates }) => (
              <section key={cat} id={cat} className={`tl-shelf tl-shelf--${cat}`} aria-labelledby={`tl-${cat}-heading`}>
                <div className="tl-shelf__head">
                  <span className="tl-shelf__mat" aria-hidden="true">
                    <BerryIcon name={CATEGORY_ICONS[cat]} size={56} />
                  </span>
                  <h2 id={`tl-${cat}-heading`} className="tl-shelf__name">{label}</h2>
                </div>
                <ul className="tl-shelf__list">
                  {templates.map((t) => (
                    <li key={t.id} className="tl-shelf__item">
                      <Link href={`/for-employers/resources/job-description-templates/${t.id}`} className="tl-item">
                        <div className="tl-item__words">
                          <h3 className="tl-item__title">{t.label}</h3>
                          <p className="tl-item__summary">{t.summary}</p>
                          <div className="tl-item__chips">
                            <span className="tl-item__chip">{t.setting}</span>
                            <span className="tl-item__chip">{t.population}</span>
                          </div>
                        </div>
                        <span className="tl-item__arrow" aria-hidden="true">
                          <ArrowUpRight size={20} strokeWidth={2.4} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </section>

      {/* 3. CTA, the page's one berry band. */}
      <section className="rs-band rs-band--berry rs-last" aria-labelledby="tl-cta-heading">
        <div className="rs-col rs-cta__grid">
          <div className="rs-cta__words">
            <h2 id="tl-cta-heading" className="rs-h2">
              Use a template in your <em>posting</em>
            </h2>
            <p className="rs-cta__text">
              Open the post-job form and pick any of these {JD_TEMPLATES.length} starters from the description editor, and your practice name and location fill in automatically. {cta.price}
            </p>
            <div className="rs-cta__actions">
              <Link href="/post-job" className="rs-btn rs-btn--light">
                {cta.button} <ArrowUpRight size={18} className="rs-btn__arrow" aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="rs-cta__mark" data-phone-hide="" aria-hidden="true">
            <BerryIcon name="send" size={120} />
          </div>
        </div>
      </section>
    </div>
  );
}
