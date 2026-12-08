import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import VideoJsonLd from '@/components/VideoJsonLd';
import FeaturedJobsSection from '@/components/FeaturedJobsSection';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
// D25 (2026-10-17): the comparison rows are ONE audited module, with the
// evidence for every cell in its header (pattern: lib/employer-comparison.ts).
import { SEEKER_COMPARISON_CHECKED_MONTH, SEEKER_COMPARISON_ROWS } from '@/lib/seeker-comparison';
import { ArrowRight, ArrowUpRight, Search, MapPin, Check, X, Star } from 'lucide-react';
import { MotionRoot, Rise, Fade, WaveGrid, WaveCell, RevealList, RevealItem, Stone, TickDraw } from './seeker-motion';
import WorkSettingsStage, { type WorkSetting } from './WorkSettingsStage';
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
 * headings sit on the cream table head. "Limited" is the muted plum on an
 * apricot pill (.sk-limited), as /for-employers prints it: the amber it used
 * to wear is not a Berry colour.
 */
const COMPETITOR_HEAD_COLOUR = '#6B4655';
const LIMITED_COLOUR = '#6B4655';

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

/** Ruled rows, each a link with an arrow in a circle; the application guides
    are numbered on stones that pop in order (Motion Library steps-stones-pop). */
function GuideList({ guides, numbered }: { guides: readonly SeekerGuide[]; numbered: boolean }) {
  return (
    <RevealList ordered={numbered} className="sk-guide-list">
      {guides.map((g, i) => (
        <RevealItem key={g.slug} className="sk-guide-item">
          <Link href={`/blog/${g.slug}`} className={numbered ? 'sk-guide sk-guide--numbered' : 'sk-guide'}>
            {numbered && <Stone className="sk-guide__num">{String(i + 1).padStart(2, '0')}</Stone>}
            <span className="sk-guide__words">
              <span className="sk-guide__title">{g.title}</span>
              <span className="sk-guide__covers">{g.covers}</span>
            </span>
            <span className="sk-arrow-circle" aria-hidden="true">
              <ArrowUpRight size={19} />
            </span>
          </Link>
        </RevealItem>
      ))}
    </RevealList>
  );
}

/** The four work settings. Each picture is a lifted scene on the stage's
    round blush ground (public/images/berry/scenes). */
const WORK_SETTINGS: readonly WorkSetting[] = [
  { title: 'Remote / Telehealth', desc: 'See patients from anywhere via telehealth', href: '/jobs?mode=Remote', img: '/images/berry/scenes/telehealth.webp' },
  { title: 'In-Person Clinical', desc: 'Hospital, clinic, and outpatient roles', href: '/jobs?mode=In-Person', img: '/images/berry/scenes/inpatient.webp' },
  { title: 'Private Practice', desc: 'Start or join a private practice', href: '/resources/private-practice-guide', img: '/images/berry/scenes/private-practice.webp' },
  { title: 'Part-Time / PRN', desc: 'Flexible schedules and per diem', href: '/jobs?jobType=Part-Time', img: '/images/berry/scenes/1099.webp' },
];

/** The four career tools. `tone` picks the ground of the mat behind each icon. */
const CAREER_TOOLS: ReadonlyArray<{
  title: string;
  desc: string;
  href: string;
  icon: BerryIconName;
  tone: 'blush' | 'leaf' | 'apricot';
  cta: string;
}> = [
  {
    title: `2026 ${brand.niche.short} Salary Guide`,
    // D25 (2026-10-17): was "State-by-state salary data ... See what
    // NPs actually earn". A state shows a median only above the
    // publishing gate (components/tools/benchmark-model.ts), and the
    // state figures are posted pay, not earnings.
    desc: 'National pay data, posted pay by state where enough listings show it, experience-based ranges, and negotiation strategies.',
    href: '/salary-guide',
    icon: 'salary-benchmark',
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
    icon: 'license',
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
    icon: 'newspaper',
    tone: 'apricot',
    cta: 'Read Articles',
  },
  {
    title: 'Full Practice Authority Guide',
    // CQ-13: the concept guide; each state's rule is on /scope-of-practice.
    desc: 'What full practice authority means, and how full, reduced and restricted practice differ.',
    href: '/resources/fpa-guide',
    icon: 'practice-authority',
    tone: 'leaf',
    cta: 'Learn About FPA',
  },
];

const TOOL_MAT_CLASS: Record<(typeof CAREER_TOOLS)[number]['tone'], string> = {
  blush: 'sk-tool__mat sk-tool__mat--blush',
  leaf: 'sk-tool__mat sk-tool__mat--leaf',
  apricot: 'sk-tool__mat sk-tool__mat--apricot',
};

/* The hero's arch is two of the wall's three columns wide and the whole wall
   tall, and the scene is drawn at 130% of the arch's width so the painted
   figure fills its lower part. On a phone the wall is left out, so a phone
   asks for the smallest copy. */
const HERO_SCENE_SIZES = '(max-width: 760px) 1px, (max-width: 1023px) 480px, (max-width: 1600px) 34vw, 550px';

export default async function ForJobSeekersPage() {
  return (
    <>
      <BreadcrumbSchema items={[
        { name: 'Home', url: brand.baseUrl },
        { name: 'For Job Seekers', url: `${brand.baseUrl}/for-job-seekers` },
      ]} />
      <VideoJsonLd pathname="/for-job-seekers" />

      <MotionRoot>
      {/* ═══════════════════════════════════════════════════════════════
          HERO (page-local since 2026-10-06, its own H1 matched to the
          title). The search is a plain GET form to /jobs (the same q and
          location parameters HomepageHero sends), so it works before any
          script runs. Berry Editorial (2026-12-08): the home page's split
          with its wall mirrored. Words left; on the right a wall of palette
          shapes: an apricot round holding the search icon, a berry dot and a
          leaf petal down one column, and a tall blush arch holding the
          remote scene, lifted off its ground. Nothing sits over the picture,
          and a phone leaves the wall out. The pen line under "Role" draws
          itself once (Motion Library hero-squiggle-draw).
          ═══════════════════════════════════════════════════════════════ */}
      <section className="sk-hero" aria-labelledby="sk-hero-heading">
        <div className="sk-wrap sk-hero__split">
          <div className="sk-hero__copy">
            <h1 id="sk-hero-heading" className="sk-hero__h1">
              Find Your Next {brand.niche.long}{' '}
              <em className="sk-hero__em">
                Role
                <svg className="sk-squiggle" viewBox="0 0 200 18" aria-hidden="true" focusable="false">
                  <path d="M5 11 C 38 3, 66 16, 102 9 S 160 3, 195 8" pathLength={1} />
                </svg>
              </em>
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
                  className="sk-search__input be-input"
                />
              </div>
              <div className="sk-search__field sk-search__field--place">
                <MapPin size={18} strokeWidth={2.4} aria-hidden="true" className="sk-search__icon" />
                <input
                  type="text"
                  name="location"
                  aria-label="City or state"
                  placeholder="City or state"
                  className="sk-search__input be-input"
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

          {/* The LCP picture (the arch) takes no entrance, so it paints as
              soon as it loads; the three small shapes pop in after the words. */}
          <div className="sk-wall" data-phone-hide="">
            <div className="sk-wall__t sk-wall__round" aria-hidden="true">
              <BerryIcon name="search" size={96} />
            </div>
            <div className="sk-wall__t sk-wall__dot" aria-hidden="true" />
            <div className="sk-wall__t sk-wall__petal" aria-hidden="true" />
            <div className="sk-hero__frame">
              <Image
                src="/images/berry/scenes/remote.webp"
                alt={`Watercolour of a ${brand.niche.descriptor} in scrubs at a laptop at home, smiling on a video visit`}
                width={1024}
                height={1024}
                priority
                sizes={HERO_SCENE_SIZES}
                className="sk-hero__img"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ═══ FEATURED JOBS: the home page's "Latest openings" on white
          (components/FeaturedJobs.tsx). Its "How it works" band is left out:
          this page draws its own steps below, and the band links here. ═══ */}
      <FeaturedJobsSection showSteps={false} />

      {/* ═══════════════════════════════════════════════════════════════
          YOUR JOB SEARCH, FREE, on blush: a bento of tiles with different
          spans and grounds, each led by an icon of the site's own family,
          and the free promise as one wide leaf tile whose two lines each
          start with "No" (after mymind's manifesto list). The tiles arrive
          as a diagonal wave (Motion Library tiles-diagonal-wave).
          ═══════════════════════════════════════════════════════════════ */}
      <section className="sk-band sk-band--blush" aria-labelledby="sk-free-heading">
        <div className="sk-wrap">
          <Rise className="sk-head">
            <h2 id="sk-free-heading" className="sk-h2">Your Job Search, <em>Free</em></h2>
          </Rise>

          <WaveGrid className="seeker-bento sk-bento">
            {/* D25 (2026-10-17): the AI match scoring card that led this
                grid is gone. No match score reaches a job seeker, and its
                picture showed a match percentage, so neither can be reused. */}
            <WaveCell className="sk-cell sk-cell--lead" step={0}>
              <div className="sk-card sk-tile sk-tile--lead">
                <span className="sk-tile__mat">
                  <BerryIcon name="license-by-state" size={120} />
                </span>
                <div className="sk-tile__words">
                  <h3 className="sk-tile__title sk-tile__title--lg">50-State Licensure Guides</h3>
                  <p className="sk-tile__text">
                    {/* D25 (2026-10-17): dropped "salary data" from this list. A
                        guide shows state pay only in its gated market snapshot
                        (components/blog/LicenseGuideMarketSnapshot.tsx). */}
                    Requirements, board links, practice authority, and step-by-step instructions for every state.
                  </p>
                </div>
              </div>
            </WaveCell>

            <WaveCell className="sk-cell sk-cell--salary" step={1}>
              <div className="sk-card sk-tile sk-tile--side sk-tile--leaf">
                {/* The banknote and the bell are wider than their wash, so on
                    a tinted tile they sit on a white disc, as the gift does. */}
                <span className="sk-tile__disc">
                  <BerryIcon name="pay-transparency" size={72} />
                </span>
                <div className="sk-tile__words">
                  <h3 className="sk-tile__title">Salary Transparency</h3>
                  <p className="sk-tile__text">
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
            </WaveCell>

            <WaveCell className="sk-cell sk-cell--alerts" step={2}>
              <div className="sk-card sk-tile sk-tile--side sk-tile--apricot">
                <span className="sk-tile__disc">
                  <BerryIcon name="bell" size={72} />
                </span>
                <div className="sk-tile__words">
                  <h3 className="sk-tile__title">Daily Job Alerts</h3>
                  <p className="sk-tile__text">New jobs matching your criteria, delivered to your inbox daily.</p>
                </div>
              </div>
            </WaveCell>

            <WaveCell className="sk-cell sk-cell--tracking" step={2}>
              <div className="sk-card sk-tile sk-tile--cream">
                <BerryIcon name="checklist" size={72} />
                <div className="sk-tile__words">
                  <h3 className="sk-tile__title">Application Tracking</h3>
                  {/* D25 (2026-10-17): was "Track every application status from
                      Applied to Hired". Only an employer moves a status, and an
                      application finished on an employer's own site stays at
                      Applied (app/api/employer/applicants/route.ts). */}
                  <p className="sk-tile__text">Your applications in one list, with any status updates from the employer.</p>
                </div>
              </div>
            </WaveCell>

            <WaveCell className="sk-cell sk-cell--parser" step={3}>
              <div className="sk-card sk-tile">
                <BerryIcon name="resume" size={72} />
                <div className="sk-tile__words">
                  <h3 className="sk-tile__title">AI Resume Parser</h3>
                  {/* D25 (2026-10-17): was "AI fills in your profile instantly". A
                      parse can take minutes, and the profile changes only after
                      the seeker reviews a preview (app/api/resume/parse/route.ts). */}
                  <p className="sk-tile__text">Upload your resume, check what AI reads from it, then add it to your profile.</p>
                </div>
              </div>
            </WaveCell>

            <WaveCell className="sk-cell sk-cell--saved" step={4}>
              <div className="sk-card sk-tile sk-tile--cream">
                <BerryIcon name="bookmark" size={72} />
                <div className="sk-tile__words">
                  {/* D25 (2026-10-17): was "Save & Compare". Saved jobs have no
                      comparison feature. */}
                  <h3 className="sk-tile__title">Saved Jobs</h3>
                  <p className="sk-tile__text">Bookmark jobs and come back to them when you are ready to apply.</p>
                </div>
              </div>
            </WaveCell>

            {/* The free band. D25 (2026-10-17): was "Free Forever". Free for
                job seekers is true today and is the table's row, but
                "Forever" is a promise the owner has not made, and the
                autofill extension code already defines paid tiers
                (app/api/autofill/_lib/quota.ts). 2026-11-07: "Free for Job
                Seekers" became "Free to Search and Apply" with the table's
                row, once the career guides at /guides went on sale from 2027. */}
            <WaveCell className="sk-cell sk-cell--free" step={3}>
              <div className="sk-card sk-tile sk-tile--leaf sk-free">
                <span className="sk-free__mat">
                  <BerryIcon name="gift" size={72} />
                </span>
                <div className="sk-free__words">
                  <h3 className="sk-tile__title sk-tile__title--lg">Free to Search and Apply</h3>
                  <p className="sk-free__no">
                    <span><b>No</b> subscriptions.</span>{' '}
                    <span><b>No</b> premium tiers.</span>
                  </p>
                </div>
                <Link href="/jobs" className="sk-btn sk-btn--berry">
                  Start Searching <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </WaveCell>
          </WaveGrid>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          FIND YOUR IDEAL WORK SETTING, on leaf tint: ruled rows beside a
          round blush stage whose pictures cross-fade to the row in play
          (WorkSettingsStage; a row steps aside for its arrow, Motion
          Library jobs-row-aside).
          ═══════════════════════════════════════════════════════════════ */}
      <section className="sk-band sk-band--leaf" aria-labelledby="sk-types-heading">
        <div className="sk-wrap">
          <Rise className="sk-head">
            <h2 id="sk-types-heading" className="sk-h2">Find Your Ideal Work <em>Setting</em></h2>
          </Rise>
          <WorkSettingsStage settings={WORK_SETTINGS} />
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          HOW WE COMPARE, then the call to action: one section, two bands.
          D25 (2026-10-17): the rows come from lib/seeker-comparison.ts,
          which records why each cell is what it is. The markup is the
          audited /for-employers table: a caption that defines Limited,
          scoped headers, text for every icon, AA colours, and a dated
          footnote with a correction link. Berry Editorial (2026-12-08): the
          heading stands top left with a speech bubble at its foot (the home
          FAQ's pattern), the table card beside it on cream, and our ticks
          draw themselves in turn as the table scrolls in (Motion Library
          band-checklist). The call to action is the page's one berry band.
          ═══════════════════════════════════════════════════════════════ */}
      <section aria-labelledby="sk-compare-heading">
        <div className="sk-band sk-band--cream">
          <div className="sk-wrap sk-compare">
            <Rise className="sk-compare__head">
              <h2 id="sk-compare-heading" className="sk-h2">How We <em>Compare</em></h2>
              <span className="sk-bubble" data-phone-hide="">
                <BerryIcon name="scale" size={112} />
              </span>
            </Rise>

            <TickDraw className="seeker-compare-table sk-table-card">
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
            </TickDraw>
          </div>
        </div>

        <div className="sk-band sk-band--berry">
          <div className="sk-wrap sk-cta">
            <Rise className="sk-cta__words">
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
                <Link href="/jobs" className="sk-btn sk-btn--cream">
                  Browse Jobs <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link href="/salary-guide" className="sk-btn sk-btn--sweep">
                  <Star size={15} aria-hidden="true" /> Salary Guide
                </Link>
              </div>
            </Rise>
            <div className="sk-cta__shapes" aria-hidden="true" data-phone-hide="">
              <span className="sk-cta__round">
                <BerryIcon name="star" size={120} />
              </span>
              <span className="sk-cta__petal" />
              <span className="sk-cta__dot" />
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          JOB SEARCH GUIDES, on apricot: the application funnel in order as
          numbered rows, and beside it a white card for new graduates whose
          picture stands in an arch.
          ═══════════════════════════════════════════════════════════════ */}
      <section id="seeker-guides" aria-labelledby="seeker-guides-heading" className="sk-band sk-band--apricot sk-guides-band">
        <div className="sk-wrap">
          <Rise className="sk-head">
            <h2 id="seeker-guides-heading" className="sk-h2">
              From Application to First <em>Day</em>
            </h2>
          </Rise>

          <div className="sk-guides">
            <div className="sk-guides__main">
              <h3 className="sk-guides__h3">
                Apply, interview and start
              </h3>
              <GuideList guides={APPLICATION_GUIDES} numbered />
            </div>
            <div className="sk-guides__side">
              <Fade className="sk-guides__arch">
                <Image
                  src="/images/berry/scenes/entry-level.webp"
                  alt=""
                  fill
                  sizes="(max-width: 760px) 180px, 260px"
                  loading="lazy"
                  className="sk-guides__scene"
                />
              </Fade>
              <h3 className="sk-guides__h3">
                If you are a new graduate
              </h3>
              <GuideList guides={NEW_GRAD_GUIDES} numbered={false} />
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          CAREER RESOURCES, on white: a spot picture beside a ruled list
          (after fly.io's sections), the map lifted onto a round leaf tint
          ground, each row led by its icon on a mat of its own ground.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="sk-band sk-band--white" aria-labelledby="sk-tools-heading">
        <div className="sk-wrap sk-tools">
          <div className="sk-tools__spot" data-phone-hide="">
            <Fade className="sk-tools__round">
              <Image
                src="/images/berry/scenes/us-map.webp"
                alt=""
                fill
                sizes="(max-width: 760px) 1px, (max-width: 1023px) 340px, 500px"
                loading="lazy"
                className="sk-tools__scene"
              />
            </Fade>
          </div>
          <div className="sk-tools__main">
            <Rise className="sk-head">
              <h2 id="sk-tools-heading" className="sk-h2">
                Tools Built for Your {brand.niche.short} <em>Career</em>
              </h2>
            </Rise>
            <RevealList className="seeker-resource-grid sk-tool-list">
              {CAREER_TOOLS.map((r) => (
                <RevealItem key={r.title} className="sk-tool-item">
                  <Link href={r.href} className="sk-tool">
                    <span className={TOOL_MAT_CLASS[r.tone]}>
                      <BerryIcon name={r.icon} size={64} />
                    </span>
                    <div className="sk-tool__words">
                      <h3 className="sk-tool__title">{r.title}</h3>
                      <p className="sk-tool__desc">{r.desc}</p>
                      <span className="sk-tool__cta">{r.cta}</span>
                    </div>
                    <span className="sk-arrow-circle" aria-hidden="true">
                      <ArrowUpRight size={19} />
                    </span>
                  </Link>
                </RevealItem>
              ))}
            </RevealList>
          </div>
        </div>
      </section>
      </MotionRoot>
    </>
  );
}
