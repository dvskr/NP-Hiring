import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import VideoJsonLd from '@/components/VideoJsonLd';
import FeaturedJobsSection from '@/components/FeaturedJobsSection';
import { prisma } from '@/lib/prisma';
import { getSiteStats } from '@/lib/site-stats';
// D25 (2026-10-17): the comparison rows are ONE audited module, with the
// evidence for every cell in its header (pattern: lib/employer-comparison.ts).
import { SEEKER_COMPARISON_CHECKED_MONTH, SEEKER_COMPARISON_ROWS } from '@/lib/seeker-comparison';
import {
  ArrowRight, Search, MapPin,
  Check, X, Star, DollarSign, Bell, Bookmark, FileText, SlidersHorizontal, BookOpen, Gift, Award,
} from 'lucide-react';
import './for-job-seekers.css';
import './seeker-sections.css';

export const revalidate = 3600;

// P0 OG sweep: edge-generated card via /api/og — the previous Supabase
// page-screenshot 400'd on every share (pattern: app/for-employers/page.tsx).
const SEEKERS_OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`Find Your Next ${brand.niche.short} Role`)}&type=page`;

export const metadata: Metadata = {
  // P7 runtime fix D7: root layout template appends `| ${brand.name}`.
  title: `For Job Seekers: Find Your Next ${brand.niche.short} Role`,
  // Removed the hardcoded "9,000+" job count (audit 09 M-21) — the actual
  // count drifts and a stale figure in metadata that doesn't match the
  // live UI is a credibility hit. "Thousands of verified roles" went the
  // same way (2026-10-06): it was still a count claim, just a vaguer one.
  // The description names what a seeker can do, with no number at all.
  description:
    // 2026-11-07: "read free career guides" stops being true once the
    // career guides at /guides are sold; the free articles are resources.
    `Find your next ${brand.niche.long} position. Search ${brand.niche.descriptor} jobs in every specialty, see pay whenever the employer posts it, get daily alerts, and read career resources.`,
  openGraph: {
    images: [{ url: SEEKERS_OG_IMAGE, width: 1200, height: 630, alt: `${brand.niche.short} job seeker career resources` }],
  },
  twitter: { card: 'summary_large_image', images: [SEEKERS_OG_IMAGE] },
  alternates: { canonical: `${brand.baseUrl}/for-job-seekers` },
};

/*
 * The colours a comparison cell carries in its own style attribute, so the
 * rendered table can be checked for AA contrast without its stylesheet
 * (tests/regressions/seeker-comparison-table.test.ts). The competitor
 * headings sit on the cream table head; "Limited" sits on a white row.
 */
const COMPETITOR_HEAD_COLOUR = '#6B4655';
const LIMITED_COLOUR = '#B45309';

/* Hero figures come from the canonical cached SiteStat snapshot (the same
   source as the homepage), so the shared hero never shows two different
   inventories. Remote/state counts stay page-local. */
async function getStats() {
  try {
    const [site, remoteJobs, stateCount] = await Promise.all([
      getSiteStats(),
      // shadowedByJobId: a free copy of a live paid post is that post's
      // opening, not another one (lib/paid-post-twins.ts).
      prisma.job.count({ where: { isPublished: true, shadowedByJobId: null, isRemote: true } }),
      prisma.job.groupBy({ by: ['state'], where: { isPublished: true, shadowedByJobId: null, state: { not: null } } }).then(r => r.length),
    ]);
    return { totalJobs: site.totalJobs, remoteJobs, stateCount, totalCompanies: site.totalCompanies };
  } catch {
    // getSiteStats never throws (it carries its own last-resort defaults);
    // the page-local counts are omitted rather than invented.
    const site = await getSiteStats();
    return { totalJobs: site.totalJobs, remoteJobs: 0, stateCount: 0, totalCompanies: site.totalCompanies };
  }
}

/**
 * One comparison mark, as the audited /for-employers table renders it. D25
 * (2026-10-17): the old cells were bare icons a screen reader announced as
 * nothing, and "Partial" in #F59E0B with #94A3B8 greys failed AA. Each icon
 * is now decorative with the meaning in sr-only text, and "partial" reads
 * "Limited", which the caption and the footnote define
 * (tests/regressions/seeker-comparison-table.test.ts).
 */
function comparisonMark(value: true | false | 'partial', isUs: boolean) {
  if (value === true) return (
    <>
      <Check size={17} strokeWidth={2.6} aria-hidden="true" className={isUs ? 'sk-yes sk-yes--us' : 'sk-yes'} />
      <span className="sr-only">Included</span>
    </>
  );
  if (value === 'partial') return <span className="sk-limited" style={{ color: LIMITED_COLOUR }}>Limited</span>;
  return (
    <>
      <X size={16} aria-hidden="true" className="sk-no" />
      <span className="sr-only">Not offered</span>
    </>
  );
}

/**
 * The job search guides block (2026-10-06). Each title is the post's own
 * frontmatter title in content/blog/<slug>.mdx, and each line restates what
 * that post covers, so the card never promises more than the post holds.
 * Every slug is a code-served .mdx post (see SERVING in
 * config/niche/content-map.ts), so no link here can 404 for want of a sync.
 */
interface SeekerGuide {
  slug: string;
  title: string;
  covers: string;
}

const APPLICATION_GUIDES: readonly SeekerGuide[] = [
  { slug: 'np-resume-guide', title: 'Nurse Practitioner Resume: Format and Template', covers: 'Section order, a correct credentials block, strong bullets and a template that parses cleanly.' },
  { slug: 'np-cover-letter-guide', title: 'Nurse Practitioner Cover Letter and Template', covers: 'Four short paragraphs, adapted to each posting.' },
  { slug: 'np-interview-questions', title: 'Nurse Practitioner Interview Questions and Sample Answers', covers: 'From clinical judgment to compensation, with questions to ask back.' },
  { slug: 'np-salary-negotiation-guide', title: 'NP Salary Negotiation: Scripts, RVU Models, and FPA Leverage', covers: 'Anchor on market data, value the whole package and decode RVU pay models.' },
  { slug: 'np-credentialing-checklist', title: 'NP Credentialing Checklist: Documents and Who Owns the Clock', covers: 'Credentialing, privileging and payer enrollment, and every document to assemble.' },
];

const NEW_GRAD_GUIDES: readonly SeekerGuide[] = [
  { slug: 'new-grad-np-first-job', title: 'How to Land Your First NP Job as a New Grad', covers: 'Where new grad roles come from, what a good first job looks like and how to apply.' },
  { slug: 'np-fellowship-residency-programs', title: 'Nurse Practitioner Fellowship Programs: 2026 Residency Guide', covers: 'Who accredits programs, when applications open and how to judge one against a regular first job.' },
];

function GuideList({ guides, numbered }: { guides: readonly SeekerGuide[]; numbered: boolean }) {
  const ListTag = numbered ? 'ol' : 'ul';
  return (
    <ListTag className="sk-guide-list">
      {guides.map((g, i) => (
        <li key={g.slug}>
          <Link
            href={`/blog/${g.slug}`}
            className={numbered ? 'emp-bento-card sk-guide sk-guide--numbered' : 'emp-bento-card sk-guide'}
          >
            {numbered && (
              <span aria-hidden="true" className="sk-guide__num">{i + 1}</span>
            )}
            <span>
              <span className="sk-guide__title">{g.title}</span>
              <span className="sk-guide__covers">{g.covers}</span>
            </span>
            <ArrowRight size={17} aria-hidden="true" className="sk-guide__arrow" />
          </Link>
        </li>
      ))}
    </ListTag>
  );
}

/** The four work settings, each a soft-framed picture over its words. */
const WORK_SETTINGS = [
  { title: 'Remote / Telehealth', desc: 'See patients from anywhere via telehealth', href: '/jobs?mode=Remote', img: '/images/job-seekers/remote-telehealth.webp' },
  { title: 'In-Person Clinical', desc: 'Hospital, clinic, and outpatient roles', href: '/jobs?mode=In-Person', img: '/images/job-seekers/clinical-inperson.webp' },
  { title: 'Private Practice', desc: 'Start or join a private practice', href: '/resources/private-practice-guide', img: '/images/job-seekers/private-practice.webp' },
  { title: 'Part-Time / PRN', desc: 'Flexible schedules and per diem', href: '/jobs?jobType=Part-Time', img: '/images/job-seekers/parttime-prn.webp' },
] as const;

/** The four career tools. `tone` picks the ground of the mat behind each icon. */
const CAREER_TOOLS = [
  {
    title: `2026 ${brand.niche.short} Salary Guide`,
    // D25 (2026-10-17): was "State-by-state salary data ... See what
    // NPs actually earn". A state shows a median only above the
    // publishing gate (components/tools/benchmark-model.ts), and the
    // state figures are posted pay, not earnings.
    desc: 'National pay data, posted pay by state where enough listings show it, experience-based ranges, and negotiation strategies.',
    href: '/salary-guide',
    IconComponent: DollarSign,
    tone: 'blush',
    cta: 'View Salary Data',
  },
  {
    title: '50-State Licensure Guides',
    // 2026-10-06: "processing times for every state" overclaimed;
    // the series quotes a processing time only where a dated,
    // cited licensing fact exists (lib/blog-license-guides.ts).
    desc: 'Practice authority, the APRN licensure path and board links for every state, with dated licensing facts where we have verified them.',
    href: '/resources',
    IconComponent: BookOpen,
    tone: 'leaf',
    cta: 'Check Your State',
  },
  {
    title: `${brand.niche.short} Career Blog`,
    // 2026-10-06: "written by NPs for NPs" named an authorship the
    // site cannot show (brand.editorial.author is unset; see
    // config/brand.ts). The claim now matches /editorial-policy.
    desc: 'Interview tips, resume advice, CE requirements, and industry trends, with cited figures that carry a source and a date.',
    href: '/blog',
    IconComponent: FileText,
    tone: 'apricot',
    cta: 'Read Articles',
  },
  {
    title: 'Full Practice Authority Guide',
    // CQ-13: the concept guide; each state's rule is on /scope-of-practice.
    desc: 'What full practice authority means, and how full, reduced and restricted practice differ.',
    href: '/resources/fpa-guide',
    IconComponent: Award,
    tone: 'leaf',
    cta: 'Learn About FPA',
  },
] as const;

const TOOL_MAT_CLASS: Record<(typeof CAREER_TOOLS)[number]['tone'], string> = {
  blush: 'sk-tool__mat sk-tool__mat--blush',
  leaf: 'sk-tool__mat sk-tool__mat--leaf',
  apricot: 'sk-tool__mat sk-tool__mat--apricot',
};

export default async function ForJobSeekersPage() {
  const stats = await getStats();
  const fmt = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `${n}`;

  return (
    <>
      <BreadcrumbSchema items={[
        { name: 'Home', url: brand.baseUrl },
        { name: 'For Job Seekers', url: `${brand.baseUrl}/for-job-seekers` },
      ]} />
      <VideoJsonLd pathname="/for-job-seekers" />

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 1: HERO (page-local, 2026-10-06)
          This page used to mount components/HomepageHero, so it carried the
          homepage's own H1 word for word: two URLs competing for one
          heading. It now has its own H1, matched to its title. The search
          is a plain GET form to /jobs (the same q and location parameters
          HomepageHero sends), so it works before any script runs.
          Berry Editorial (2026-12-07): a cream split, the heading in Young
          Serif, the lede, the search bar with its berry pill, and the jump
          for joy picture in a 32px frame on its own sage ground, shown no
          larger than its pixels. The "For job seekers" eyebrow that sat
          above the heading now heads the comparison below.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="sk-hero" aria-labelledby="sk-hero-heading">
        <div className="sk-col">
          <div className="sk-hero__grid">
            <div>
              <h1 id="sk-hero-heading" className="sk-hero__h1">
                Find Your Next {brand.niche.long} Role
              </h1>
              <p className="sk-hero__lede">
                Search {brand.niche.descriptor} and APRN jobs in every specialty, see pay whenever the employer posts it,
                and use guides for every step from resume to first day.
              </p>

              <form action="/jobs" method="get" role="search" className="seeker-hero-search sk-search">
                <div className="sk-search__field">
                  <Search size={18} strokeWidth={2.4} aria-hidden="true" className="sk-search__icon" />
                  <input
                    type="search"
                    name="q"
                    aria-label="Job title, specialty or keyword"
                    placeholder="Job title, specialty or keyword"
                    className="sk-search__input"
                  />
                </div>
                <div className="sk-search__field sk-search__field--place">
                  <MapPin size={18} strokeWidth={2.4} aria-hidden="true" className="sk-search__icon" />
                  <input
                    type="text"
                    name="location"
                    aria-label="City or state"
                    placeholder="City or state"
                    className="sk-search__input"
                  />
                </div>
                <button type="submit" className="sk-search__go">
                  <Search size={16} aria-hidden="true" /> Search jobs
                </button>
              </form>

              <p className="sk-hero__more">
                <Link href="/job-alerts" className="sk-link">Set a job alert</Link>
                {' '}or{' '}
                <Link href="#seeker-guides" className="sk-link">read the job search guides</Link>
              </p>
            </div>

            {/* The picture, nothing laid over it. A phone leaves it out
                (globals.css: a frame holding only a call-to-action picture). */}
            <div className="sk-hero__frame">
              <Image
                src="/images/job-seekers/cta-dream-role.webp"
                alt={`Start your ${brand.niche.short} job search`}
                width={280} height={280}
                sizes="280px"
                loading="eager"
                className="sk-hero__img"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ═══ FEATURED JOBS ═══ */}
      <FeaturedJobsSection />

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 4: BENTO FEATURES, what you get, on blush: paper cards,
          the two pictures on mats of their own sage ground, and the free
          band as a leaf tint card across the grid.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="sk-band sk-band--blush" aria-labelledby="sk-free-heading">
        <div className="sk-col sk-col--narrow">
          <div className="sk-head sk-head--center">
            <p className="sk-eyebrow">Free to Search · No Hidden Fees</p>
            <h2 id="sk-free-heading" className="sk-h2">Your Job Search, Free</h2>
          </div>

          <div className="seeker-bento sk-bento">
            {/* ROW 1: Licensure Guides (8 cols) + Salary (4 cols). D25
                (2026-10-17): the AI match scoring card that led this grid is
                gone. No match score reaches a job seeker, and its picture
                showed a match percentage, so neither can be reused. */}
            <div className="seeker-bento-hero-3 emp-bento-card sk-card sk-card--split sk-span-8">
              <div className="sk-card__body">
                <div className="sk-tile">
                  <BookOpen size={22} aria-hidden="true" />
                </div>
                <h3 className="sk-h3 sk-h3--lg">50-State Licensure Guides</h3>
                <p className="sk-card__text">
                  {/* D25 (2026-10-17): dropped "salary data" from this list. A
                      guide shows state pay only in its gated market snapshot
                      (components/blog/LicenseGuideMarketSnapshot.tsx). */}
                  Requirements, board links, practice authority, and step-by-step instructions for every state.
                </p>
              </div>
              <div className="sk-mat sk-mat--guides">
                <Image src="/images/job-seekers/bento-guides.webp" alt="50-state licensure guides" width={280} height={280} className="sk-mat__img" quality={90} />
              </div>
            </div>

            <div className="seeker-bento-hero-2 emp-bento-card sk-card sk-card--stack sk-span-4">
              <div className="sk-mat sk-mat--salary sk-mat--top">
                <Image src="/images/job-seekers/bento-salary.webp" alt="Salary transparency" width={280} height={280} className="sk-mat__img sk-mat__img--small" quality={90} />
              </div>
              <div className="sk-card__body sk-card__body--tight">
                <div className="sk-tile">
                  <DollarSign size={22} aria-hidden="true" />
                </div>
                <h3 className="sk-h3">Salary Transparency</h3>
                <p className="sk-card__text sk-card__text--small">
                  {/* Was "salary ranges on every listing": false whenever a
                      posting states no pay. Scoped to the policy llms.txt and
                      /editorial-policy state (2026-10-06). D25 (2026-10-17):
                      cut "reproduced as posted and never estimated". The
                      enrich-jobs cron fills missing pay from an AI read of
                      the description, annualized, and marks it estimated. */}
                  Pay is shown whenever the employer&apos;s posting includes it.
                </p>
              </div>
            </div>

            {/* ROW 2: 4 compact cards (3 cols each) */}
            <div className="emp-bento-card sk-card sk-card--mini sk-span-3">
              <div className="sk-tile">
                <Bell size={22} aria-hidden="true" />
              </div>
              <h3 className="sk-h3">Daily Job Alerts</h3>
              <p className="sk-card__text sk-card__text--small">New jobs matching your criteria, delivered to your inbox daily.</p>
            </div>

            <div className="emp-bento-card sk-card sk-card--mini sk-span-3">
              <div className="sk-tile">
                <SlidersHorizontal size={22} aria-hidden="true" />
              </div>
              <h3 className="sk-h3">Application Tracking</h3>
              {/* D25 (2026-10-17): was "Track every application status from
                  Applied to Hired". Only an employer moves a status, and an
                  application finished on an employer's own site stays at
                  Applied (app/api/employer/applicants/route.ts). */}
              <p className="sk-card__text sk-card__text--small">Your applications in one list, with any status updates from the employer.</p>
            </div>

            <div className="emp-bento-card sk-card sk-card--mini sk-span-3">
              <div className="sk-tile">
                <FileText size={22} aria-hidden="true" />
              </div>
              <h3 className="sk-h3">AI Resume Parser</h3>
              {/* D25 (2026-10-17): was "AI fills in your profile instantly". A
                  parse can take minutes, and the profile changes only after
                  the seeker reviews a preview (app/api/resume/parse/route.ts). */}
              <p className="sk-card__text sk-card__text--small">Upload your resume, check what AI reads from it, then add it to your profile.</p>
            </div>

            <div className="emp-bento-card sk-card sk-card--mini sk-span-3">
              <div className="sk-tile">
                <Bookmark size={22} aria-hidden="true" />
              </div>
              {/* D25 (2026-10-17): was "Save & Compare". Saved jobs have no
                  comparison feature. */}
              <h3 className="sk-h3">Saved Jobs</h3>
              <p className="sk-card__text sk-card__text--small">Bookmark jobs and come back to them when you are ready to apply.</p>
            </div>

            {/* ROW 3: the free band (12 cols), now that the Licensure card
                sits in row 1. D25 (2026-10-17): was "Free Forever". Free for job
                seekers is true today and is the table's row, but "Forever"
                is a promise the owner has not made, and the autofill
                extension code already defines paid tiers
                (app/api/autofill/_lib/quota.ts). 2026-11-07: "Free for Job
                Seekers" became "Free to Search and Apply" with the table's
                row, once the career guides at /guides went on sale from 2027. */}
            <div className="seeker-bento-free emp-bento-card sk-card sk-free sk-span-12">
              <div className="sk-tile sk-tile--paper">
                <Gift size={22} aria-hidden="true" />
              </div>
              <div className="sk-free__words">
                <h3 className="sk-h3 sk-h3--serif">Free to Search and Apply</h3>
                <p className="sk-card__text">
                  No subscriptions. No premium tiers.
                </p>
              </div>
              <Link href="/jobs" className="sk-btn sk-btn--berry sk-btn--small">
                Start Searching <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 5: EXPLORE JOB TYPES, on leaf tint: the heading on the
          left, four paper cards with soft-framed pictures.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="sk-band sk-band--leaf" aria-labelledby="sk-types-heading">
        <div className="sk-col sk-col--narrow">
          <div className="sk-head">
            <p className="sk-eyebrow sk-eyebrow--leaf">Explore Opportunities</p>
            <h2 id="sk-types-heading" className="sk-h2">Find Your Ideal Work Setting</h2>
          </div>

          <div className="seeker-types-grid sk-types">
            {WORK_SETTINGS.map(t => (
              <Link key={t.title} href={t.href} className="emp-bento-card sk-card sk-card--link sk-type">
                <div className="sk-type__pic">
                  <Image src={t.img} alt={t.title} fill className="object-cover" sizes="(max-width: 768px) 50vw, 25vw" quality={90} />
                </div>
                <div className="sk-type__words">
                  <h3 className="sk-h3">{t.title}</h3>
                  <p className="sk-card__text sk-card__text--small">{t.desc}</p>
                  <span className="sk-go">Explore →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 6: COMPARISON TABLE + CTA, on cream.
          D25 (2026-10-17): the rows come from lib/seeker-comparison.ts,
          which records why each cell is what it is. The markup is the
          audited /for-employers table: a caption that defines Limited,
          scoped headers, text for every icon, AA colours, and a dated
          footnote with a correction link. The eyebrow that argued for
          leaving the other two sites went with the old rows: Indeed matches
          us in three of the five rows and LinkedIn in one, so the table no
          longer argues for leaving either. The CTA card is blush; its
          picture moved up to the hero (2026-12-07).
          ═══════════════════════════════════════════════════════════════ */}
      <section className="sk-band sk-band--cream" aria-labelledby="sk-compare-heading">
        <div className="sk-col">
          <div className="sk-head sk-head--center">
            <p className="sk-eyebrow">For job seekers</p>
            <h2 id="sk-compare-heading" className="sk-h2">How We Compare</h2>
          </div>

          <div className="seeker-compare-grid sk-compare">
            {/* Comparison Table */}
            <div className="seeker-compare-table sk-table-card">
              <div style={{ overflowX: 'auto' }}>
              <table className="sk-table">
                <caption className="sr-only">
                  Feature comparison between {brand.name}, Indeed, and LinkedIn for {brand.niche.descriptor} job
                  seekers. &quot;Limited&quot; means the capability exists but is restricted, costs extra, or varies by plan.
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="sk-table__feature-head">Feature</th>
                    <th scope="col" className="sk-table__us-head">{brand.name}</th>
                    <th scope="col" style={{ color: COMPETITOR_HEAD_COLOUR }}>Indeed</th>
                    <th scope="col" style={{ color: COMPETITOR_HEAD_COLOUR }}>LinkedIn</th>
                  </tr>
                </thead>
                <tbody>
                  {SEEKER_COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <th scope="row">
                        <span className="sk-table__feature">{row.feature}</span>
                        {row.note && <span className="sk-table__note">{row.note}</span>}
                      </th>
                      <td className="sk-table__us">
                        {comparisonMark(row.us, true)}
                      </td>
                      <td>
                        {comparisonMark(row.indeed, false)}
                      </td>
                      <td>
                        {comparisonMark(row.linkedin, false)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              {/* Honesty footnote, as on /for-employers, plus the month the
                  competitor columns were last checked against their own pages. */}
              <p className="sk-table__foot">
                <strong>Limited</strong> means the capability exists but is restricted,
                costs extra, or varies by plan. The Indeed and LinkedIn columns describe their publicly documented
                standard offerings as of {SEEKER_COMPARISON_CHECKED_MONTH}. These change often, so check their sites
                before deciding. Spot something out of date?{' '}
                <a href={`mailto:${brand.email.contact}`} className="sk-link">
                  Tell us
                </a>{' '}
                and we will correct it.
              </p>
            </div>

            {/* CTA Card */}
            <div className="sk-cta">
              <h3 className="sk-cta__title">
                Ready to Find Your{' '}
                <span className="sk-cta__accent">Dream Role</span>?
              </h3>
              <p className="sk-cta__text">
                {/* D25 (2026-10-17): "and get matched" rested on the removed
                    match scoring row. 2026-11-07: "100% free" left with the
                    career guides at /guides, sold from 2027; searching and
                    applying stay free. */}
                Free to search and apply. No sign-up required to browse. Create a profile to apply.
              </p>
              <div className="sk-cta__actions">
                <Link href="/jobs" className="sk-btn sk-btn--berry">
                  Browse Jobs <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link href="/salary-guide" className="sk-btn sk-btn--quiet">
                  <Star size={15} aria-hidden="true" /> Salary Guide
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 6b: JOB SEARCH GUIDES, on apricot. The application funnel
          in order, then the two guides for new graduates.
          ═══════════════════════════════════════════════════════════════ */}
      <section id="seeker-guides" aria-labelledby="seeker-guides-heading" className="sk-band sk-band--apricot sk-guides-band">
        <div className="sk-col sk-col--narrow">
          <div className="sk-head">
            <p className="sk-eyebrow">Job Search Guides</p>
            <h2 id="seeker-guides-heading" className="sk-h2">
              From Application to First Day
            </h2>
          </div>

          <div className="seeker-guides-grid sk-guides">
            <div>
              <h3 className="sk-guides__h3">
                Apply, interview and start
              </h3>
              <GuideList guides={APPLICATION_GUIDES} numbered />
            </div>
            <div>
              <h3 className="sk-guides__h3">
                If you are a new graduate
              </h3>
              <GuideList guides={NEW_GRAD_GUIDES} numbered={false} />
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 7: CAREER RESOURCES, on cream: four paper cards, each
          icon on a mat of its own ground (a phone keeps the words only).
          ═══════════════════════════════════════════════════════════════ */}
      <section className="sk-band sk-band--cream" aria-labelledby="sk-tools-heading">
        <div className="sk-col sk-col--narrow">
          <div className="sk-head sk-head--center">
            <p className="sk-eyebrow">Career Resources</p>
            <h2 id="sk-tools-heading" className="sk-h2">
              Tools Built for Your {brand.niche.short} Career
            </h2>
          </div>

          <div className="seeker-resource-grid sk-tools">
            {CAREER_TOOLS.map(r => {
              const IconComp = r.IconComponent;
              return (
                <Link key={r.title} href={r.href} className="emp-bento-card sk-card sk-card--link sk-tool">
                  <div className={TOOL_MAT_CLASS[r.tone]}>
                    <span className="sk-tool__icon">
                      <IconComp size={26} aria-hidden="true" />
                    </span>
                  </div>
                  <div className="sk-tool__words">
                    <h3 className="sk-h3">{r.title}</h3>
                    <p className="sk-card__text sk-card__text--small">{r.desc}</p>
                    <span className="sk-go">
                      {r.cta} <ArrowRight size={13} aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
