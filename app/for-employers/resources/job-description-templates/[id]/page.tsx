/**
 * Public JD-template detail page (P1 #18) — one page per skeleton in the
 * frozen lib/jd-templates.ts registry (read-only consume).
 *
 * The rendered body is renderTemplate(template, {}) — the registry's own
 * neutral-fallback substitution ("Our practice" / "your area" / "your
 * state"), so the public page reads naturally while the [bracketed]
 * customization prompts stay visible. The HTML is repo-authored, frozen
 * at build time, and contains no user input — safe for
 * dangerouslySetInnerHTML.
 *
 * CTA: plain link to /post-job. The wizard's starter panel lists these
 * same templates; its page reads only a `resume` search param today
 * (checked app/post-job/page.tsx), and post-job belongs to another
 * workstream — so no template query param is invented here. Its price line
 * follows the launch-promo clock (../../post-job-cta.ts), read per render;
 * every template page re-renders hourly so it switches to the paid ladder
 * without a deploy when the promo ends.
 *
 * Berry Editorial (2026-12-08): the hero on cream with the setting's
 * drawing in an arch that rises into place (hero-arch-reveal); the
 * skeleton on a sheet of white paper laid on a blush band, each
 * [bracketed] prompt marked on apricot; the call to action as the page's
 * one berry band; the other templates of the setting as arrow rows on
 * white. Shared parts in ../../resources.css, the page's own in
 * ./template.css (the skeleton's typography moved there from an inline
 * style block).
 */
import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import BerryIcon from '@/components/berry/BerryIcon';
import {
  JD_TEMPLATES,
  TEMPLATE_CATEGORY_LABELS,
  renderTemplate,
  type JdTemplate,
} from '@/lib/jd-templates';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { CATEGORY_ICONS } from '../../category-icons';
import { postJobCta } from '../../post-job-cta';
import RelatedRow from '../../related-row';
import '../../resources.css';
import './template.css';

export const revalidate = 3600;

const LIBRARY_PATH = '/for-employers/resources/job-description-templates';

interface Props {
  params: Promise<{ id: string }>;
}

export function generateStaticParams(): Array<{ id: string }> {
  return JD_TEMPLATES.map((t) => ({ id: t.id }));
}

function findTemplate(id: string): JdTemplate | undefined {
  return JD_TEMPLATES.find((t) => t.id === id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const template = findTemplate(id);
  if (!template) return {};

  const title = `${template.label} | ${brand.niche.short} Job Description Template`;
  const ogImage = `${brand.baseUrl}/api/og?title=${encodeURIComponent(title)}&type=page`;
  return {
    // L-02 / CS-10: the root layout template appends the brand once; a manual
    // suffix here rendered "| NP Hiring | NP Hiring".
    title,
    description: `${template.summary} A free ${brand.niche.descriptor} job description skeleton for this setting. Customize the bracketed prompts and post in minutes.`,
    openGraph: {
      title,
      description: template.summary,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', images: [ogImage] },
    alternates: { canonical: `${brand.baseUrl}${LIBRARY_PATH}/${template.id}` },
  };
}

// Escape < and > so serialized content can never terminate the script
// element early (repo pattern: components/BreadcrumbSchema.tsx).
const jsonLd = (obj: object): string =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

/**
 * Each [bracketed] prompt in the skeleton wrapped in a mark, so the parts an
 * employer replaces stand out on the sheet. The registry HTML is plain tags
 * around repo-authored text, so a bracket never sits inside a tag; the
 * pattern still refuses to cross one.
 */
const markPrompts = (html: string): string =>
  html.replace(/\[[^[\]<>]+\]/g, (prompt) => `<mark class="jd-prompt">${prompt}</mark>`);

/**
 * The template's name split for the headline: the part after the colon in
 * berry when it has one ("Outpatient: " + "Pediatrics"), else its last word.
 * Joined, the two parts are the label exactly.
 */
function headlineParts(label: string): { lead: string; accent: string } {
  const colon = label.indexOf(': ');
  if (colon > -1) return { lead: label.slice(0, colon + 2), accent: label.slice(colon + 2) };
  const space = label.lastIndexOf(' ');
  if (space > -1) return { lead: label.slice(0, space + 1), accent: label.slice(space + 1) };
  return { lead: '', accent: label };
}

/**
 * A headline part as the H1 prints it: a no-break space before each " /"
 * keeps the slash with the word before it, so no line starts with "/" (the H1
 * broke as "Outpatient: Adult" over "/ Primary Care").
 */
const keepSlash = (text: string): string => text.replace(/ \//g, '\u00A0/');

export default async function JdTemplateDetailPage({ params }: Props) {
  const { id } = await params;
  const template = findTemplate(id);
  if (!template) notFound();

  const cta = postJobCta(new Date());
  const pageUrl = `${brand.baseUrl}${LIBRARY_PATH}/${template.id}`;
  const pageTitle = `${template.label} | ${brand.niche.short} Job Description Template`;
  // Registry-authored HTML with the neutral token fallbacks applied, its
  // prompts marked.
  const bodyHtml = markPrompts(renderTemplate(template, {}));
  const related = JD_TEMPLATES.filter(
    (t) => t.category === template.category && t.id !== template.id,
  );
  const category = TEMPLATE_CATEGORY_LABELS[template.category];
  const headline = headlineParts(template.label);

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--be-cream)' }}>
      {/* Article schema derives from the same registry entry the page renders. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: pageTitle,
            description: template.summary,
            image: `${brand.baseUrl}/api/og?title=${encodeURIComponent(pageTitle)}&type=page`,
            author: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name },
            publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
            mainEntityOfPage: pageUrl,
          }),
        }}
      />

      {/* 1. Hero, cream: the template's name, its setting and population on
          the tag under it, beside the setting's drawing in an arch. */}
      <section className="rs-hero" aria-labelledby="td-heading">
        <div className="rs-col">
          <div className="rs-crumbs">
            <Breadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: 'For Employers', href: '/for-employers' },
                { label: 'Resources', href: '/for-employers/resources' },
                { label: 'Templates', href: LIBRARY_PATH },
                { label: template.label },
              ]}
            />
          </div>
          <div className="rs-hero__grid">
            <div className="rs-hero__words">
              <h1 id="td-heading" className="rs-h1 td-h1">
                {keepSlash(headline.lead)}<em>{keepSlash(headline.accent)}</em>
              </h1>
              <p className="rs-tag">
                {category} · {template.population}
              </p>
              <p className="rs-hero__lede">{template.summary}</p>
            </div>
            <div className="rs-wall" data-phone-hide="" aria-hidden="true">
              <div className="rs-wall__round rs-mat--leaf">
                <BerryIcon name="document" size={96} />
              </div>
              <div className="rs-wall__half rs-mat--apricot" />
              <div className="rs-wall__arch rs-wall__arch--reveal rs-mat--blush">
                <BerryIcon name={CATEGORY_ICONS[template.category]} size={120} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. The template, blush: how to use it, then the skeleton on a sheet
          of paper. */}
      <section className="rs-band rs-band--blush">
        <div className="rs-col td-desk">
          <div className="td-note">
            <span className="td-note__mat" aria-hidden="true">
              <BerryIcon name="lightbulb" size={56} />
            </span>
            <p className="td-note__text">
              This is a skeleton. Replace everything in <mark className="jd-prompt">[square brackets]</mark> with your actual specifics, such as visit lengths, EHR, schedule, and salary range. Inside the{' '}
              <Link href="/post-job" className="td-link">post-job form</Link>, picking this template also fills in your practice name and location from the fields you have already entered.
            </p>
          </div>
          {/* Template body: frozen registry HTML (see file header). */}
          <div className="jd-template-body" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
        </div>
      </section>

      {/* 3. CTA, the page's one berry band. */}
      <section className="rs-band rs-band--berry" aria-labelledby="td-cta-heading">
        <div className="rs-col rs-cta__grid">
          <div className="rs-cta__words">
            <h2 id="td-cta-heading" className="rs-h2">
              Use this template in your <em>posting</em>
            </h2>
            <p className="rs-cta__text">
              Open the post-job form and pick &ldquo;{template.label}&rdquo; from the description editor&apos;s template starters. {cta.offer}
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

      {/* 4. Related templates in the same category, white: row links, then
          the way back to the library. */}
      <section className="rs-band rs-band--white rs-last" aria-labelledby={related.length > 0 ? 'td-related-heading' : undefined}>
        <div className="rs-col">
          {related.length > 0 && (
            <>
              <div className="rs-head">
                <h2 id="td-related-heading" className="rs-h2">
                  More {category} <em>Templates</em>
                </h2>
              </div>
              <div className="rs-rows">
                {related.map((t) => (
                  <RelatedRow key={t.id} href={`${LIBRARY_PATH}/${t.id}`} title={t.label}>
                    {t.summary}
                  </RelatedRow>
                ))}
              </div>
            </>
          )}
          <Link href={LIBRARY_PATH} className="td-back">
            <span className="td-back__arrow" aria-hidden="true">
              <ArrowLeft size={18} strokeWidth={2.4} />
            </span>
            Back to all {JD_TEMPLATES.length} templates
          </Link>
        </div>
      </section>
    </div>
  );
}
