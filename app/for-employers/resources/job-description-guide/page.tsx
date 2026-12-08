/**
 * "Writing an NP Job Description" employer guide (P1 #18).
 *
 * Evergreen craft guide. The recommended section structure is the SAME
 * nine-section skeleton the lib/jd-templates.ts registry uses (about,
 * position summary, responsibilities, required quals, preferred quals,
 * schedule, compensation, why join us, how to apply), so guide and
 * templates cannot disagree about what a complete posting contains.
 *
 * That coupling is PINNED, not asserted: tests/regressions/
 * p1-employer-content-hub.test.ts extracts the JD_ANATOMY section names
 * from this file and compares them to the headings buildTemplate()
 * actually emits, so a change on either side fails the suite.
 *
 * TRUTH RULES: no statistics on this page. Advice is framed as
 * recommendation, never as invented data ("X% more applicants"). The
 * duties list is the Bureau of Labor Statistics' own (lib/bls-aprn-duties.ts),
 * printed with its source and the day it was read.
 * Certification bodies named correctly (AANPCB/ANCC for NPs). Article
 * dateModified renders the LAST_REVIEWED constant — never new Date(). The
 * only clock read is the launch-promo check for the post-a-job button,
 * which picks a label and dates nothing.
 *
 * The guide states no price. Its one link to /post-job carries the button
 * label of the other resources pages (../post-job-cta.ts), read per render:
 * "Post a Job: Free" while the launch promo runs, "Post a Job" once it has
 * ended. The page re-renders hourly so the label switches without a deploy.
 *
 * Berry Editorial (2026-12-08): the hero on cream with the job description
 * drawing in an arch and a pen line drawn under "Description"; the duties
 * on white; the nine sections as one numbered sheet on blush; the title
 * formula on white; the five mistakes on cream; the template call to
 * action as the page's one berry band; the questions on white; related
 * reading as arrow rows on blush. Shared parts in ../resources.css, the
 * page's own in ./jd-guide.css. The duties heading carries no coloured
 * word: tests/seo/jd-trio-recruiters-faq-2026-12.test.ts pins its text.
 */
import { brand } from '@/config/brand';
import { indefiniteArticle } from '@/lib/display-text';
import { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { JD_TEMPLATES } from '@/lib/jd-templates';
import {
  BLS_APRN_DUTIES,
  BLS_APRN_DUTIES_LEAD,
  BLS_APRN_DUTIES_SOURCE,
  BLS_APRN_DUTIES_URL,
  DUTIES_PAGE_MODIFIED,
  DUTIES_READ_ON,
} from '@/lib/bls-aprn-duties';
import { ArrowUpRight, Check, X } from 'lucide-react';
import { postJobCta } from '../post-job-cta';
import RelatedRow from '../related-row';
import '../resources.css';
import './jd-guide.css';

// Without this the page is fully static: built once, it would keep the
// button's promo label until the next deploy. The metadata names no price,
// so it stays a static export.
export const revalidate = 3600;

// Bump on each editorial review pass (repo pattern:
// app/resources/1099-vs-w2/page.tsx).
const PUBLISHED_AT = '2026-07-29';
// 2026-12-04 (rank #1 build): the duties section and the new <title>.
const LAST_REVIEWED = '2026-12-04';

const PAGE_URL = `${brand.baseUrl}/for-employers/resources/job-description-guide`;
// "an NP", not "a NP": the article follows the credential brand.niche.short spells.
const NICHE_ARTICLE = indefiniteArticle(brand.niche.short);
const PAGE_TITLE = `Writing ${NICHE_ARTICLE} ${brand.niche.short} Job Description That Actually Converts`;
/**
 * The <title>: the search's own phrase first ("nurse practitioner job
 * description"), within the SERP budget. The H1 and the Article headline
 * keep PAGE_TITLE. Since 2026-12-04 this is the one page whose title opens
 * with that phrase (rank #1 build B16): the template library leads with its
 * count and the generator with "NP", so the three stop competing for it,
 * and "and Duties" names the section searchers want first.
 */
const SEARCH_TITLE = `${brand.niche.long} Job Description and Duties`;
const PAGE_DESCRIPTION = `How to write a ${brand.niche.descriptor} job description: the duties BLS lists, the nine sections candidates expect, the title formula and salary range advice.`;

/** "October 29, 2026" from an ISO day, in UTC so the day never shifts. */
const longDate = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const HERO_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`Writing ${NICHE_ARTICLE} ${brand.niche.short} Job Description`)}&type=page`;

export const metadata: Metadata = {
  // L-02: brand suffix comes from the root layout title template, once.
  title: SEARCH_TITLE,
  description: PAGE_DESCRIPTION,
  keywords: [
    `${brand.niche.short} job description`,
    `${brand.niche.descriptor} job description template`,
    `how to write a ${brand.niche.short} job posting`,
    `hiring ${brand.niche.short}s`,
  ],
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    type: 'article',
    images: [{ url: HERO_IMAGE, width: 1200, height: 630, alt: PAGE_TITLE }],
  },
  twitter: { card: 'summary_large_image', title: PAGE_TITLE, images: [HERO_IMAGE] },
  alternates: { canonical: PAGE_URL },
};

// The nine-section anatomy — the SAME structure lib/jd-templates.ts
// builds every skeleton from (see buildTemplate + the shared blocks).
// Order and membership are pinned against renderTemplate() output; do
// not add, drop, or reorder an entry here without changing the registry.
const JD_ANATOMY = [
  {
    section: 'About your organization',
    advice: `Two or three sentences on who you are and who you serve. Skip the mission-statement boilerplate and name the care model, the patient mix, and what makes the clinical environment distinctive.`,
  },
  {
    section: 'Position summary',
    advice: `One paragraph a candidate can evaluate in ten seconds: setting, population focus, degree of autonomy, the team they join, and the EHR they will chart in. Naming the EHR is a small detail that signals you understand a clinician's daily reality.`,
  },
  {
    section: 'Key responsibilities',
    advice: `Five to eight scannable bullets with real specifics: visit lengths, caseload or panel expectations, procedures within scope, documentation turnaround. Vague duties ("provide excellent patient care") tell a candidate nothing and read as template filler.`,
  },
  {
    section: 'Required qualifications',
    advice: `Keep this list short and legally accurate: graduate degree (MSN/DNP) from an accredited program, active national board certification (AANPCB or ANCC for ${brand.niche.short}s, in the population focus the role serves), active RN and APRN licensure in your state, and DEA registration if the role prescribes. State your real experience requirement explicitly, including "new grads welcome" if that is true.`,
  },
  {
    section: 'Preferred qualifications',
    advice: `Separate nice-to-haves from must-haves honestly. Language fluency, procedural skills, and prior experience with your patient population belong here, not in the required list, where they silently filter out candidates you would actually hire.`,
  },
  {
    section: 'Schedule',
    advice: `Days, hours, call expectations, weekend rotations, and admin time. Ambiguity here surfaces as a mismatch on the first call, and a clinician deciding between offers will compare schedules line by line.`,
  },
  {
    section: 'Compensation and benefits',
    // Pay-transparency law is not in repo data (no state list, no dates), so
    // the copy tells the employer to check rather than asserting who is covered.
    advice: `Post a real salary range. Check whether pay-transparency rules where you hire require one; even where a range is optional, an honest range pre-qualifies candidates and signals negotiating in good faith. List the benefits that matter to clinicians: CME stipend and days, malpractice coverage (with tail), retirement match, and PTO.`,
  },
  {
    section: 'Why join us',
    advice: `One or two sentences on what makes this job different from the other openings a candidate is comparing it against: clinician-led leadership, panel or caseload limits you actually hold to, administrative support, and a growth path. This is the only section where you are arguing rather than describing, so keep it concrete: a specific commitment beats an adjective.`,
  },
  {
    section: 'How to apply',
    advice: `Say what happens next and how fast you respond. Keep the application short and state a response window; working clinicians apply between patients, not at a desk.`,
  },
] as const;

const TITLE_DOS = [
  `Lead with the credential and population focus: the role name a ${brand.niche.descriptor} searches for`,
  'Include the setting (outpatient, inpatient, telehealth, urgent care)',
  'Include the location or "Remote" explicitly',
  'Add the schedule model when it is a selling point (PRN, part-time, 7-on/7-off)',
] as const;

const TITLE_DONTS = [
  `Internal req codes or grade levels ("Provider II, Req 4471")`,
  `Generic titles ("Healthcare Provider", "Clinician") that never surface in a ${brand.niche.short} search`,
  'ALL-CAPS, emoji, or urgency bait ("HIRING NOW!!!")',
  'Stuffing every keyword into one unreadable title',
] as const;

const COMMON_MISTAKES = [
  {
    title: 'Hiding the salary',
    body: `"Competitive compensation" is a red flag to experienced candidates and may put you out of compliance in states with pay-transparency laws. If you must use a wide range, explain what moves an offer within it.`,
  },
  {
    title: 'Copying a physician JD and swapping the title',
    body: `Scope, supervision language, and credential requirements differ. A posting that asks a ${brand.niche.short} for "board certification in family medicine" or residency training signals the org does not understand the role it is hiring for.`,
  },
  {
    title: 'Requiring the wrong certification',
    body: `Certification follows population focus: an acute-care inpatient role and a primary-care clinic role call for different certifications, and the certifying body follows the track: for example, AANPCB or ANCC for family and adult-gerontology primary care, ANCC or AACN for adult-gerontology acute care, and PNCB for pediatric tracks. Name the population focus you need and let the certification requirement follow from it.`,
  },
  {
    title: 'Burying the practice model',
    body: `Autonomy, collaboration structure, and escalation paths decide whether a hire stays. If your state requires a collaborative agreement, say how it works in practice; if you are in a full-practice-authority state, that is a selling point worth stating.`,
  },
  {
    title: 'Posting a novel instead of a description',
    body: `Walls of prose get skimmed, not read. Structure wins: short paragraphs for context, bullets for responsibilities and qualifications, and specifics a candidate can compare against other offers.`,
  },
] as const;

/** The drawing on the lead mistake's card: the first mistake is hiding the salary. */
const LEAD_MISTAKE_ICON: BerryIconName = 'pay-transparency';

// FAQPage JSON-LD derives from this SAME array the visible FAQ renders.
const FAQS = [
  {
    q: `What should a ${brand.niche.short} job description include?`,
    a: `Nine sections: about your organization, a position summary (setting, population focus, EHR, team), key responsibilities as scannable bullets, required qualifications (MSN/DNP, AANPCB or ANCC board certification in the population focus, state RN/APRN licensure, DEA if prescribing), preferred qualifications kept separate, the real schedule including call, compensation with a posted salary range and clinician-relevant benefits, a short why-join-us section naming what makes the role different, and how to apply with your response window.`,
  },
  {
    q: `Should I include a salary range in my ${brand.niche.short} job posting?`,
    a: `Yes. Check whether pay-transparency rules where you hire require a posted range; even where it is optional, a transparent range settles pay expectations before either side invests in interviews. Use the ${brand.name} salary guide's live state-level data to set a range that is competitive in your market.`,
  },
  {
    q: `How long should a ${brand.niche.short} job description be?`,
    a: `Long enough to answer a candidate's comparison questions, short enough to scan between patients. The template skeletons in our library run a few thousand characters with bulleted responsibilities and qualifications, which is enough structure to be complete without becoming a wall of prose.`,
  },
  {
    q: `Can I start from a template instead of writing from scratch?`,
    a: `Yes. The ${brand.name} template library has ${JD_TEMPLATES.length} setting-specific skeletons (outpatient, inpatient, telehealth, and specialty settings) with bracketed prompts marking every detail you should customize. The same templates are available directly inside the post-job form's description editor.`,
  },
] as const;

// Escape < and > so serialized content can never terminate the script
// element early (repo pattern: components/BreadcrumbSchema.tsx).
const jsonLd = (obj: object): string =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

export default function JobDescriptionGuidePage() {
  // Decided per render, never at module load (lib/pricing-copy.ts).
  const cta = postJobCta(new Date());
  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--be-cream)' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: PAGE_TITLE,
            description: PAGE_DESCRIPTION,
            datePublished: PUBLISHED_AT,
            dateModified: LAST_REVIEWED,
            image: HERO_IMAGE,
            author: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name },
            publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
            mainEntityOfPage: PAGE_URL,
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: FAQS.map(({ q, a }) => ({
              '@type': 'Question',
              name: q,
              acceptedAnswer: { '@type': 'Answer', text: a },
            })),
          }),
        }}
      />

      {/* 1. Hero, cream: the words beside a wall of drawings on mats; a pen
          line draws itself under "Description" (hero-squiggle-draw). */}
      <section className="rs-hero" aria-labelledby="jg-heading">
        <div className="rs-col">
          <div className="rs-crumbs">
            <Breadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: 'For Employers', href: '/for-employers' },
                { label: 'Resources', href: '/for-employers/resources' },
                { label: 'Job Description Guide' },
              ]}
            />
          </div>
          <div className="rs-hero__grid">
            <div className="rs-hero__words">
              <h1 id="jg-heading" className="rs-h1">
                Writing {NICHE_ARTICLE} {brand.niche.short} Job{' '}
                <em className="rs-squiggle-word">
                  Description
                  <svg className="rs-squiggle" viewBox="0 0 200 18" aria-hidden="true" focusable="false">
                    <path pathLength={1} d="M3 12 C 30 4, 52 16, 80 9 S 130 4, 156 11 S 186 13, 197 6" />
                  </svg>
                </em>
              </h1>
              <p className="rs-tag">
                Last reviewed: {new Date(`${LAST_REVIEWED}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
              </p>
              <p className="rs-hero__lede">
                The section-by-section structure that qualified {brand.niche.descriptor}s actually respond to, and the mistakes that make them skip your posting.
              </p>
            </div>
            <div className="rs-wall" data-phone-hide="" aria-hidden="true">
              <div className="rs-wall__round rs-mat--leaf">
                <BerryIcon name="lightbulb" size={96} />
              </div>
              <div className="rs-wall__half rs-mat--apricot" />
              <div className="rs-wall__arch rs-mat--blush">
                <BerryIcon name="job-description" size={120} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Duties, white (rank #1 build, 2026-12-04): what the role involves,
          in the Bureau of Labor Statistics' own words, dated and linked. The
          heading and BLS's lead-in sit beside the list; the scope note and
          the source sit under them, after the list in reading order. */}
      <section className="rs-band rs-band--white" aria-labelledby="jg-duties-heading">
        <div className="rs-col jg-duties" id="duties">
          <div className="jg-duties__head">
            <h2 id="jg-duties-heading" className="rs-h2">
              {brand.niche.long} Duties
            </h2>
            <p className="jg-duties__lead">
              Build the responsibilities section from what the role actually involves. The Bureau of Labor Statistics
              groups {brand.niche.descriptor}s with the other advanced practice registered nurses and lists their duties
              this way: &ldquo;{BLS_APRN_DUTIES_LEAD}&rdquo;
            </p>
          </div>
          <ul className="jg-duties__list">
            {BLS_APRN_DUTIES.map((duty) => (
              <li key={duty} className="jg-duty">
                <span className="jg-duty__tick" aria-hidden="true">
                  <Check size={15} strokeWidth={2.8} />
                </span>
                <span>{duty}</span>
              </li>
            ))}
          </ul>
          <div className="jg-duties__foot">
            <p className="jg-duties__scope">
              Which of these {NICHE_ARTICLE} {brand.niche.short} may do alone, and under what agreement, is set by each state, so name
              the practice model in the posting and check the{' '}
              <Link href="/scope-of-practice" className="jg-link">
                scope of practice rules by state
              </Link>
              .
            </p>
            <p className="jg-duties__source">
              Source:{' '}
              <a href={BLS_APRN_DUTIES_URL} target="_blank" rel="noopener noreferrer" className="jg-link jg-link--quiet">
                {BLS_APRN_DUTIES_SOURCE}
              </a>
              , What They Do, last modified {longDate(DUTIES_PAGE_MODIFIED)}, read {longDate(DUTIES_READ_ON)}.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Anatomy, blush: the nine sections as one numbered sheet. */}
      <section className="rs-band rs-band--blush" aria-labelledby="jg-anatomy-heading">
        <div className="rs-col">
          <div className="rs-head">
            <h2 id="jg-anatomy-heading" className="rs-h2">
              The Anatomy of a Strong {brand.niche.short} Job <em>Description</em>
            </h2>
            <p className="rs-lede">
              Nine sections, in this order: the same structure every skeleton in our template library uses.
            </p>
          </div>
          <ol className="jg-sheet">
            {JD_ANATOMY.map((item, i) => (
              <li key={item.section} className="jg-sheet__row">
                <span className="jg-sheet__num" aria-hidden="true">{i + 1}</span>
                <h3 className="jg-sheet__name">{item.section}</h3>
                <p className="jg-sheet__advice">{item.advice}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 4. Title formula, white: the formula's parts, then what goes in the
          title beside what stays out of it. */}
      <section className="rs-band rs-band--white" aria-labelledby="jg-title-heading">
        <div className="rs-col">
          <div className="rs-head">
            <h2 id="jg-title-heading" className="rs-h2">
              The Job Title <em>Formula</em>
            </h2>
          </div>
          <div className="jg-formula">
            <p className="jg-formula__line">
              <span className="jg-formula__part">Credential</span> +{' '}
              <span className="jg-formula__part">population focus or specialty</span> +{' '}
              <span className="jg-formula__part">setting</span> +{' '}
              <span className="jg-formula__part">location</span>.
            </p>
            <p className="jg-formula__note">
              The title is a search query target first and a headline second.
            </p>
          </div>
          <div className="jg-split">
            <div className="jg-split__side jg-split__side--in">
              <h3 className="jg-split__title">Put in the title</h3>
              <ul className="jg-split__list">
                {TITLE_DOS.map((item) => (
                  <li key={item} className="jg-split__item">
                    <span className="jg-split__mark" aria-hidden="true">
                      <Check size={16} strokeWidth={2.8} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="jg-split__side jg-split__side--out">
              <h3 className="jg-split__title">Keep out of the title</h3>
              <ul className="jg-split__list">
                {TITLE_DONTS.map((item) => (
                  <li key={item} className="jg-split__item">
                    <span className="jg-split__mark" aria-hidden="true">
                      <X size={16} strokeWidth={2.8} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Common mistakes, cream: the first as the lead card, the other
          four as ruled rows. */}
      <section className="rs-band rs-band--cream" aria-labelledby="jg-mistakes-heading">
        <div className="rs-col">
          <div className="rs-head">
            <h2 id="jg-mistakes-heading" className="rs-h2">
              Five Mistakes That Lose Qualified <em>Candidates</em>
            </h2>
          </div>
          <ol className="jg-mistakes">
            {COMMON_MISTAKES.map((m, i) => (
              <li key={m.title} className={i === 0 ? 'jg-mistake jg-mistake--lead' : 'jg-mistake'}>
                <span className="jg-mistake__num" aria-hidden="true">{i + 1}</span>
                {i === 0 ? (
                  <span className="jg-mistake__mat" aria-hidden="true">
                    <BerryIcon name={LEAD_MISTAKE_ICON} size={80} />
                  </span>
                ) : null}
                <div className="jg-mistake__words">
                  <h3 className="jg-mistake__title">{m.title}</h3>
                  <p className="jg-mistake__body">{m.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 6. Template library CTA, the page's one berry band. */}
      <section className="rs-band rs-band--berry" aria-labelledby="jg-cta-heading">
        <div className="rs-col rs-cta__grid">
          <div className="rs-cta__words">
            <h2 id="jg-cta-heading" className="rs-h2">
              Start From a <em>Template</em>
            </h2>
            <p className="rs-cta__text">
              {JD_TEMPLATES.length} setting-specific skeletons built on this exact structure (outpatient, inpatient, telehealth, and specialty settings), with bracketed prompts marking everything you should customize.
            </p>
            <div className="rs-cta__actions">
              <Link href="/for-employers/resources/job-description-templates" className="rs-btn rs-btn--light">
                Browse the Template Library <ArrowUpRight size={18} className="rs-btn__arrow" aria-hidden="true" />
              </Link>
              <Link href="/post-job" className="rs-btn rs-btn--ghost">
                {cta.button}
              </Link>
            </div>
          </div>
          <div className="rs-cta__mark" data-phone-hide="" aria-hidden="true">
            <BerryIcon name="checklist" size={120} />
          </div>
        </div>
      </section>

      {/* 7. FAQ, white: the visible list renders the same FAQS array the JSON-LD uses. */}
      <section className="rs-band rs-band--white" aria-labelledby="jg-faq-heading">
        <div className="rs-col">
          <div className="rs-head">
            <h2 id="jg-faq-heading" className="rs-h2">
              Job Description <em>FAQs</em>
            </h2>
          </div>
          <div className="rs-qa">
            {FAQS.map(({ q, a }) => (
              <div key={q} className="rs-qa__item">
                <h3 className="rs-qa__q">{q}</h3>
                <p className="rs-qa__a">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Related resources, blush: row links. */}
      <section className="rs-band rs-band--blush rs-last">
        <div className="rs-col rs-rows">
          <RelatedRow href="/for-employers/resources/how-to-hire" title={<>How to Hire a {brand.niche.long}</>}>
            Process, credentialing, and timeline expectations.
          </RelatedRow>
          <RelatedRow href="/salary-guide" title={<>{brand.niche.short} Salary Guide</>}>
            Live state-level pay data for setting your range.
          </RelatedRow>
          <RelatedRow href="/for-employers" title="For Employers">
            Pricing, features, and how the board works.
          </RelatedRow>
        </div>
      </section>
    </div>
  );
}
