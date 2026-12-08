import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import FAQAccordion from '@/components/FAQAccordion';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import VideoJsonLd from '@/components/VideoJsonLd';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { ArrowDown, ArrowUpRight, Mail } from 'lucide-react';
import { config } from '@/lib/config';
import { REFUND_ANSWER, RENEWAL_LINE } from '@/lib/pricing-copy';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { CEU_GUIDE_SLUG, CEU_GUIDE_TITLE } from '@/lib/blog-ceu-guide';
import { employerPricingFaqs } from './faq-employer-copy';
import './faq.css';

// The employer pricing answers (and the FAQPage JSON-LD they feed) follow the
// launch-promo clock (backlog 2.1). This page was fully static, so it would
// have advertised free posting until the next deploy; re-render hourly so
// the answers switch on config.promoEndsAt by themselves.
export const revalidate = 3600;

// Edge-generated OG card — no dependency on storage assets that don't
// exist on this board (the old pmhnp-*.webp URL 400s). Same pattern as
// app/for-employers/page.tsx.
const FAQ_OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${brand.name} FAQ`)}&type=page`;

/**
 * Evergreen guides linked under the job seeker answers (indexing audit M-07):
 * sitemap pages that otherwise had no crawlable link from an indexable page.
 * The CEU guide's slug and title come from its own module, so a rename there
 * cannot leave a dead link here.
 */
const SEEKER_GUIDE_LINKS: ReadonlyArray<{ href: string; label: string }> = [
  { href: '/for-job-seekers', label: `How ${brand.name} works for job seekers` },
  { href: `/blog/${CEU_GUIDE_SLUG}`, label: CEU_GUIDE_TITLE },
];

/* The hero picture: a watercolour of a nurse practitioner and a woman
   talking across a small table, lifted off its painted ground so it can
   stand in the hero's arch. It is decorative (empty alt): the heading says
   what the page is. */
const HERO_PICTURE_SRC = '/images/berry/scenes/women-health.webp';

/* Beside the employer answers: the lifted step drawing of an employer
   reading through candidates. Decorative as well. */
const EMPLOYER_PICTURE_SRC = '/images/berry/steps/step-employer-browse.webp';

/** One group of questions in the hero index: where it is and what it holds. */
interface FaqGroupLink {
  id: string;
  label: string;
  icon: BerryIconName;
  /** The round mat behind the icon, one of the palette tints. */
  mat: 'blush' | 'leaf' | 'apricot' | 'white';
  count: number;
}

export const metadata: Metadata = {
  // `absolute` opts out of the layout title template so we don't end up
  // with "FAQ | PMHNP Jobs | PMHNP Hiring" (the brand-confusing form
  // audit 09 M-18 flagged — "PMHNP Jobs" is not the brand name).
  title: { absolute: `${brand.name} FAQ | Job Search, Posting & Alerts` },
  // No ranking claim ("#1 job board"): nothing in the repo measures one, and
  // this string ships to search results. Same debt the p9 claims review
  // logged against the About page metadata.
  description: `Frequently asked questions about ${brand.name}. Learn how to search jobs, post positions, set up alerts, and make the most of a job board built for ${brand.niche.short} roles.`,
  openGraph: {
    title: `${brand.name} FAQ`,
    description: `Common questions about searching, posting, and managing ${brand.niche.short} jobs.`,
    type: 'website',
    url: `${brand.baseUrl}/faq`,
    siteName: brand.name,
    images: [{ url: FAQ_OG_IMAGE, width: 1200, height: 630, alt: `${brand.name} FAQ: job posting, salary transparency, job alerts, and employer features` }],
  },
  twitter: { card: 'summary_large_image', title: `${brand.name} FAQ`, images: [FAQ_OG_IMAGE] },
  alternates: {
    canonical: `${brand.baseUrl}/faq`,
  },
};

export default function FAQPage() {
  const jobSeekerFaqs = [
    {
      question: `Is ${brand.name} free to use?`,
      // 2026-11-07: "no charges for candidates" became untrue in 2027, when
      // the career guides at /guides are sold. True in both phases now.
      answer: "Yes. Job seekers can browse, save, and apply to jobs for free, with no subscriptions or hidden fees. Our career guides are optional."
    },
    {
      question: "How do I save jobs?",
      answer: "Click the bookmark icon on any job card or detail page. Saved jobs are stored in your browser and accessible anytime from the 'Saved Jobs' page in the navigation menu."
    },
    {
      question: "How do job alerts work?",
      answer: "Create an alert with your search criteria (location, job type, salary, and so on). We will email you when new matching jobs are posted. You can manage or unsubscribe from alerts at any time."
    },
    {
      question: "Where do the jobs come from?",
      answer: `We aggregate jobs from multiple sources, including job boards, company career pages, and direct employer postings, so you can search ${brand.niche.short} openings from all of them in one place.`
    },
    {
      // Owner decision (2026-09): applying requires an account. Every Apply
      // click by a signed-out visitor opens the sign-up or log-in gate
      // (lib/apply-intent.ts), and Easy Apply jobs never leave the job page.
      // This answer is also in the FAQPage JSON-LD, so it must match the flow.
      question: "How do I apply to a job?",
      answer: `Open the job and click its Apply button. Applying takes a free ${brand.name} account: create one or sign in, and we bring you straight back to the job. On an Easy Apply job you send your ${brand.name} profile and resume from the job page. On any other job you continue to the employer's application in a new tab.`
    },
    {
      question: "Can I track my applications?",
      answer: "Yes. When you apply to a job and confirm that you have completed the application, the job is automatically tracked in the 'Applications' tab on the Saved Jobs page."
    },
  ];

  // Pricing answers are written around the launch promo + 2027 ladder in
  // lib/config — every number and date is a config token, and the sentences
  // match the canonical copy on /pricing so the FAQPage JSON-LD below never
  // tells Google a different price than the pricing page does. The three that
  // follow the promo clock (cost, features, intro price) come from
  // ./faq-employer-copy.ts, built for this render's clock.
  const employerFaqs = [
    ...employerPricingFaqs(new Date()),
    {
      // A renewal moves the end date and nothing else: it does not reset the
      // post's unlock or InMail counts (lib/tier-limits.ts counts both per
      // posting since it was created). Its two prices are the shared
      // RENEWAL_LINE (lib/pricing-copy.ts).
      question: "How long do job postings last, and what does renewal cost?",
      answer: `Every posting is active for ${config.durationDays} days. ${RENEWAL_LINE} Renew from the employer dashboard. A renewal does not add unlocks or InMails.`
    },
    {
      question: "If I renew before my post expires, do I lose the remaining days?",
      answer: `No. Renewing early adds ${config.durationDays} days to your current expiration date, so you keep every day you already have. Renewals can extend a post to at most ${config.renewalCapDays} days after it was first posted.`
    },
    {
      question: "What happens to candidates I've unlocked when my posting expires?",
      // The unlock count reads the config token, like every other entitlement
      // on this page, so a limit change cannot strand a stale "25" here.
      // Access lasts while the candidate stays discoverable: the candidate
      // route only returns profiles that are visible and open to offers.
      answer: `You keep them. Once you've unlocked a candidate (used 1 of your ${config.limits.candidateUnlocksPerPosting} unlocks to view their full profile), their contact info, resume, and details stay accessible in your dashboard after the posting expires, for as long as the candidate keeps their profile visible and open to offers. To unlock new candidates or send new InMails, you will need an active posting.`
    },
    {
      question: "Can I edit my job posting?",
      answer: "Yes. Open your employer dashboard (the link is in your confirmation email) and click Edit on any posting. You can update the salary, requirements, description, or any other details, and changes go live immediately."
    },
    {
      question: "How do I access my employer dashboard?",
      answer: `Check your confirmation email for a dashboard link. The dashboard allows you to view analytics, edit your posting, browse candidates, and manage all your job postings in one place. If you have lost the link, contact us at ${brand.email.support}.`
    },
    {
      // All sales are final (owner decision 2026-10-25): the shared answer
      // /pricing and /for-employers print, which /terms section 8 states in
      // its own words.
      question: "Do you offer refunds?",
      answer: REFUND_ANSWER
    },
  ];

  const generalFaqs = [
    {
      question: "How do I contact support?",
      // Response window matches the promise on /contact (24 to 48 hours); the
      // old "24 hours (usually much faster)" contradicted it and measured nothing.
      answer: `Email us at ${brand.email.support} and we will respond within 24 to 48 hours. You can also use our contact form for general inquiries.`
    },
    {
      question: "Is my information secure?",
      answer: "Yes. We use industry-standard security practices including encrypted connections (HTTPS), secure payment processing through Stripe, and we never share your personal information with third parties. See our Privacy Policy for complete details."
    },
    {
      question: "How often are jobs updated?",
      // No "added daily" freshness claim (the pSEO truth sweep retired it):
      // how many jobs arrive on a given day is not something we control.
      answer: "New postings go live immediately, and we refresh aggregated listings from their sources on a regular schedule to keep them accurate."
    },
    {
      question: "Can I post jobs in multiple locations?",
      answer: "Yes. When creating your job posting, you can specify multiple locations or select 'Remote' for positions that can be done from anywhere."
    },
  ];

  // CLAIM RULE for the career, salary and scope answers below: a number,
  // ranking or regulatory fact appears only when it comes from
  // lib/stats-sources.ts (STAT_SOURCES) or lib/config. Program lengths,
  // clinical-hour minimums, renewal cycles, pay bands and "largest" or "top"
  // rankings have no repo source, so these answers name the steps and point
  // at the authority (program, certifying body, salary guide) instead.
  const careerFaqs = [
    {
      question: `How long does it take to become a ${brand.niche.descriptor}?`,
      answer: `Becoming an ${brand.niche.short} involves three stages: a BSN, experience as a registered nurse, and an MSN or DNP program with ${brand.niche.short} specialization. The total time depends on the programs you choose, whether you study full or part time, and how much RN experience your graduate program expects, so check each program's published length and admission requirements. Accelerated BSN-to-DNP programs can shorten the path.`
    },
    {
      question: `What educational background is required for an ${brand.niche.short} role?`,
      answer: `You need a Bachelor of Science in Nursing (BSN), then a Master's (MSN) or Doctoral (DNP) degree from a CCNE or ACEN accredited ${brand.niche.short} program. You must also pass a national ${brand.niche.short} board certification exam through ANCC or AANPCB (the American Academy of Nurse Practitioners Certification Board, operating as NPCB).`
    },
    {
      question: `What is the difference between an ${brand.niche.short} and a physician?`,
      answer: `${brand.niche.short}s hold a Master's or Doctoral degree in nursing, while physicians complete medical school followed by a residency. Both can diagnose, treat, and prescribe. In full practice authority states, ${brand.niche.short}s can practice independently once any transition period their state requires is complete. Physician training adds residency and covers a broader, more specialized scope, which is the main tradeoff between the two paths.`
    },
    {
      question: `What are the main ${brand.niche.short} specialties?`,
      // "Include", not a ranked list: the old "largest specialty is family
      // practice, followed by" ordering had no repo source.
      answer: `Common ${brand.niche.short} specialties include family practice (FNP), adult-gerontology (AGNP, in primary-care and acute-care tracks), psychiatric-mental health (PMHNP), pediatrics (PNP), women's health (WHNP), and neonatal (NNP). Each has its own national board certification, so check which certification a posting requires before you apply.`
    },
    {
      question: `Can I complete an ${brand.niche.short} program online?`,
      answer: `Yes, many accredited universities offer online ${brand.niche.short} programs. Didactic coursework is completed online, but clinical hours are completed in person at approved sites, and the number required depends on your program and certification track. When comparing programs, look at accreditation, help with clinical placements, and published certification exam pass rates.`
    },
    {
      question: `What is the ROI of an ${brand.niche.short} degree?`,
      answer: `It depends on what your program costs and what you earn afterward. Graduate school costs vary by program, and the median annual wage for ${brand.niche.short}s is ${STAT_SOURCES.npMedianWageBls.formatted} (${STAT_SOURCES.npMedianWageBls.source}, ${STAT_SOURCES.npMedianWageBls.asOf}). Compare that figure with your program's total cost, including any income you give up while studying, to estimate your own payback period.`
    },
    {
      question: `What are good first ${brand.niche.short} jobs for new grads?`,
      answer: `Three settings are worth a close look. 1) Federally Qualified Health Centers (FQHCs): structured settings with mentorship. Ask whether the site participates in a federal loan repayment program. 2) Outpatient group practices: collaborative environments where you can ask for a gradual caseload ramp-up. 3) VA ${brand.niche.short} positions: federal benefits, and some facilities run residency programs for new graduates.`
    },
  ];

  const salaryFaqs = [
    {
      // "Median", never "average": the cited BLS figure is a median, and the
      // question feeds FAQPage JSON-LD, so the two must say the same thing.
      question: `What is the median salary of a ${brand.niche.descriptor} in the United States?`,
      answer: `The median annual wage for ${brand.niche.short}s is ${STAT_SOURCES.npMedianWageBls.formatted}, according to the ${STAT_SOURCES.npMedianWageBls.source} (${STAT_SOURCES.npMedianWageBls.asOf}). Individual pay depends on experience, specialty, setting, and state, so compare the national figure with the state-by-state data in our salary guide. Private practice and locum tenens earnings depend heavily on patient volume and overhead.`
    },
    {
      question: `Which states pay the highest salaries for ${brand.niche.short}s?`,
      answer: `Pay differs widely by state, and the state with the highest posted pay is not always the best value once housing and other living costs are counted. See our salary guide for state-by-state figures before you compare offers across state lines.`
    },
    {
      question: `How do ${brand.niche.descriptor} salaries vary by specialty?`,
      answer: `Compensation varies by specialty, and setting and state matter too: the same credential can pay differently in a hospital, a clinic, a VA facility, or a correctional setting. Compare postings for your specialty and setting in our salary guide rather than relying on a single national figure.`
    },
    {
      question: `Does having a DNP vs MSN affect an ${brand.niche.short}'s salary?`,
      answer: `In clinical roles, DNP and MSN ${brand.niche.short}s typically earn similar salaries. The degree itself rarely commands a higher clinical wage. However, DNP holders have advantages in academic positions and executive leadership roles, and they may qualify for higher-tier positions in hospital systems.`
    },
    {
      question: `How can you make the most money as an ${brand.niche.short}?`,
      answer: "Strategies to consider include owning a private practice, building expertise in a specialty or setting that pays a premium in your market, practicing in a Full Practice Authority state, working locum tenens, and always negotiating total compensation rather than base salary alone."
    },
    {
      // The old "$60 to $150+ per hour" band traced only to a code comment,
      // not to a cited source, so the answer explains how locum pay works
      // instead of quoting a range.
      question: `How are locum tenens ${brand.niche.short} jobs paid?`,
      answer: `Locum tenens ${brand.niche.short}s are usually paid hourly, and the rate depends on specialty, setting, location, and assignment length. Packages often include housing stipends, travel allowances, and malpractice coverage. Compare a locum rate against a permanent role's full package, including benefits and paid time off, rather than against its base salary alone.`
    },
  ];

  const scopeFaqs = [
    {
      question: `What is the scope of practice for an ${brand.niche.short}?`,
      answer: `An ${brand.niche.short}'s scope of practice includes assessing and diagnosing acute and chronic conditions, prescribing medications including controlled substances, ordering and interpreting diagnostic tests, performing procedures within their specialty training, providing patient education and counseling, and managing treatment plans. The specific scope varies by state practice authority laws.`
    },
    {
      question: `What are the certification requirements for ${brand.niche.short} graduates?`,
      answer: `After graduating from an accredited ${brand.niche.short} program, you must pass a national board certification exam for your population focus (ANCC or AANPCB), apply for state APRN licensure, obtain an NPI number, register with the DEA for prescriptive authority, and create a CAQH ProView profile for insurance credentialing. Board certification must be renewed on your certifying body's cycle, with continuing-education requirements, so check ANCC or AANPCB for the current terms.`
    },
    {
      question: `What extra certifications can an ${brand.niche.short} get?`,
      answer: `${brand.niche.short}s can pursue additional credentials in areas like emergency care (ENP-C), diabetes education (CDCES), dermatology (DCNP), oncology (AOCNP), and pain management or aesthetics training. These added credentials can open doors to niche roles and give you more to bring to a pay negotiation.`
    },
    {
      question: `Are there state licensure rules that affect demand for ${brand.niche.short}s?`,
      answer: `State practice rules shape which roles ${brand.niche.short}s can take, such as independent contract, telehealth and practice ownership work, though no figure in our data measures their effect on demand or pay. AANP classifies ${STAT_SOURCES.fullPracticeStates.formatted} as Full Practice (${STAT_SOURCES.fullPracticeStates.source}, ${STAT_SOURCES.fullPracticeStates.asOf}) and the rest as Reduced or Restricted Practice. The tier does not settle any one state's rules: several full practice states require a transition period of collaborative or supervised practice, and several reduced and restricted states let experienced ${brand.niche.short}s qualify out of the arrangement, so check each state's own rules before planning around them.`
    },
    {
      question: `What skills are employers seeking in ${brand.niche.short} graduates?`,
      answer: "Top skills employers seek include strong clinical assessment and diagnostic skills, confident prescribing and medication management, Epic/Cerner EHR proficiency, chronic-disease management, patient education and counseling, cultural competence, telehealth platform experience, and experience with diverse populations including pediatric, geriatric, and veteran patients."
    },
    {
      question: `What negotiation strategies can enhance salary offers for ${brand.niche.short}s?`,
      answer: `Key strategies include researching market rates by state and setting, negotiating total compensation (not just base salary), asking for a sign-on bonus, requesting a CME allowance, student loan repayment assistance, additional PTO, and flexible scheduling. Treat the first offer as a starting point: some parts of a package, such as a sign-on bonus or CME allowance, can have room even when base salary does not.`
    },
  ];

  // The hero index: every group by the heading it carries below.
  const groups: ReadonlyArray<FaqGroupLink> = [
    { id: 'job-seekers', label: 'For Job Seekers', icon: 'resume', mat: 'blush', count: jobSeekerFaqs.length },
    { id: 'employers', label: 'For Employers', icon: 'building', mat: 'leaf', count: employerFaqs.length },
    { id: 'career', label: `${brand.niche.short} Career & Education`, icon: 'graduation', mat: 'white', count: careerFaqs.length },
    { id: 'salary', label: 'Salary & Compensation', icon: 'salary-benchmark', mat: 'apricot', count: salaryFaqs.length },
    { id: 'scope', label: 'Scope of Practice & Credentials', icon: 'license', mat: 'blush', count: scopeFaqs.length },
    { id: 'general', label: 'General Questions', icon: 'question', mat: 'leaf', count: generalFaqs.length },
  ];

  return (
    <div className="fq-page">
      <VideoJsonLd pathname="/faq" />
      <BreadcrumbSchema items={[
        { name: 'Home', url: brand.baseUrl },
        { name: 'FAQ', url: `${brand.baseUrl}/faq` },
      ]} />
      {/* FAQPage Schema for Google rich results */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [...jobSeekerFaqs, ...employerFaqs, ...careerFaqs, ...salaryFaqs, ...scopeFaqs, ...generalFaqs].map((faq) => ({
              '@type': 'Question',
              name: faq.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: faq.answer,
              },
            })),
          }),
        }}
      />
      {/* Hero (cream): the heading over an index of the six groups, beside
          the arch. Berry Editorial, styles in ./faq.css. (2026-12-09: the
          round icon window, the dot and the leaf beside the picture were
          dropped so the words get the room.) */}
      <section className="fq-hero" aria-labelledby="fq-title">
        <div className="fq-hero-inner">
          <div className="fq-hero-copy">
            <h1 id="fq-title" className="fq-h1">
              Frequently Asked <em>Questions</em>
            </h1>
            <nav className="fq-index" aria-label="Question groups">
              <ul>
                {groups.map((group) => (
                  <li key={group.id}>
                    <a href={`#${group.id}`} className="fq-index-link">
                      <span className={`fq-index-mat fq-mat--${group.mat}`} aria-hidden="true">
                        <BerryIcon name={group.icon} size={40} />
                      </span>
                      <span className="fq-index-text">
                        <span className="fq-index-name">{group.label}</span>
                        <span className="fq-index-count">{group.count} questions</span>
                      </span>
                      <span className="fq-index-go" aria-hidden="true">
                        <ArrowDown size={18} />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          {/* The hero's one picture, in an arch --be-arch-w wide (300 to 480
              pixels): the lifted scene stands whole at that width, and each
              size hint is at or above it, so the browser never fetches a
              copy smaller than it paints. Decorative on a phone (760 pixels
              and narrower): not shown there, and the 1 pixel size hint sends
              a phone the smallest copy. */}
          <div className="fq-hero-arch" data-phone-hide="">
            <Image src={HERO_PICTURE_SRC} alt="" fill priority sizes="(max-width: 760px) 1px, (max-width: 999px) 400px, (max-width: 1599px) 40vw, 640px" quality={90} />
          </div>
        </div>
      </section>

      {/* For job seekers (white): the heading and the guides beside the answers. */}
      <section id="job-seekers" className="fq-band fq-seekers" aria-labelledby="fq-seekers-title">
        <div className="fq-band-inner fq-split">
          <div className="fq-side">
            <span className="fq-side-mat" aria-hidden="true">
              <BerryIcon name="resume" size={60} />
            </span>
            <h2 id="fq-seekers-title" className="fq-h2">
              For Job <em>Seekers</em>
            </h2>
            <p className="fq-count">{jobSeekerFaqs.length} questions</p>
            {/* Indexing audit M-07: both guides are in the sitemap, and until
                now neither had a crawlable link from an indexable page. */}
            <nav aria-label="Guides for job seekers" className="fq-guides">
              <p className="fq-guides-label">Guides for job seekers</p>
              <ul>
                {SEEKER_GUIDE_LINKS.map((guide) => (
                  <li key={guide.href}>
                    <Link href={guide.href} className="fq-guide">
                      <span>{guide.label}</span>
                      <span className="fq-guide-go" aria-hidden="true">
                        <ArrowUpRight size={18} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <div className="fq-qa">
            <FAQAccordion items={jobSeekerFaqs} />
          </div>
        </div>
      </section>

      {/* For employers (leaf tint): the answers beside the heading and the
          drawing in an arch. */}
      <section id="employers" className="fq-band fq-employers" aria-labelledby="fq-employers-title">
        <div className="fq-band-inner fq-split fq-split--flip">
          <div className="fq-side">
            <h2 id="fq-employers-title" className="fq-h2">
              For <em>Employers</em>
            </h2>
            <p className="fq-count">{employerFaqs.length} questions</p>
            <div className="fq-arch" data-phone-hide="">
              <Image src={EMPLOYER_PICTURE_SRC} alt="" fill loading="lazy" sizes="(max-width: 760px) 1px, (max-width: 1023px) 200px, 300px" />
            </div>
          </div>
          <div className="fq-qa">
            <FAQAccordion items={employerFaqs} />
          </div>
        </div>
      </section>

      {/* Four more groups as one bento on cream, each panel on its own ground.
          Each group is a section of its own, so a group's answers open one
          at a time within it. */}
      <div className="fq-band fq-topics">
        <div className="fq-band-inner fq-bento">
          <section id="career" className="fq-panel fq-panel--career" aria-labelledby="fq-career-title">
            <div className="fq-panel-head">
              <span className="fq-panel-mat" aria-hidden="true">
                <BerryIcon name="graduation" size={60} />
              </span>
              <div className="fq-panel-titles">
                <h2 id="fq-career-title" className="fq-h2 fq-h2--panel">
                  {brand.niche.short} Career &amp; <em>Education</em>
                </h2>
                <p className="fq-count">{careerFaqs.length} questions</p>
              </div>
            </div>
            <div className="fq-qa">
              <FAQAccordion items={careerFaqs} />
            </div>
          </section>

          <section id="salary" className="fq-panel fq-panel--salary" aria-labelledby="fq-salary-title">
            <div className="fq-panel-head">
              <span className="fq-panel-mat" aria-hidden="true">
                <BerryIcon name="salary-benchmark" size={60} />
              </span>
              <div className="fq-panel-titles">
                <h2 id="fq-salary-title" className="fq-h2 fq-h2--panel">
                  Salary &amp; <em>Compensation</em>
                </h2>
                <p className="fq-count">{salaryFaqs.length} questions</p>
              </div>
            </div>
            <div className="fq-qa">
              <FAQAccordion items={salaryFaqs} />
            </div>
          </section>

          <section id="scope" className="fq-panel fq-panel--scope" aria-labelledby="fq-scope-title">
            <div className="fq-panel-head">
              <span className="fq-panel-mat" aria-hidden="true">
                <BerryIcon name="license" size={60} />
              </span>
              <div className="fq-panel-titles">
                <h2 id="fq-scope-title" className="fq-h2 fq-h2--panel">
                  Scope of Practice &amp; <em>Credentials</em>
                </h2>
                <p className="fq-count">{scopeFaqs.length} questions</p>
              </div>
            </div>
            <div className="fq-qa">
              <FAQAccordion items={scopeFaqs} />
            </div>
          </section>

          <section id="general" className="fq-panel fq-panel--general" aria-labelledby="fq-general-title">
            <div className="fq-panel-head">
              <span className="fq-panel-mat" aria-hidden="true">
                <BerryIcon name="question" size={60} />
              </span>
              <div className="fq-panel-titles">
                <h2 id="fq-general-title" className="fq-h2 fq-h2--panel">
                  <em>General</em> Questions
                </h2>
                <p className="fq-count">{generalFaqs.length} questions</p>
              </div>
            </div>
            <div className="fq-qa">
              <FAQAccordion items={generalFaqs} />
            </div>
          </section>
        </div>
      </div>

      {/* Still have questions (the page's one berry band). */}
      <section className="fq-band fq-ask" aria-labelledby="fq-ask-title">
        <div className="fq-band-inner fq-ask-inner">
          <span className="fq-ask-mat" aria-hidden="true">
            <BerryIcon name="mail" size={64} />
          </span>
          <div className="fq-ask-words">
            <h2 id="fq-ask-title" className="fq-h2">
              Still Have <em>Questions</em>?
            </h2>
            <p className="fq-ask-lede">
              Reach out and we will get back to you within 24 to 48 hours.
            </p>
            <div className="fq-ask-actions">
              <a href={`mailto:${brand.email.support}`} className="fq-ask-email">
                <Mail size={18} aria-hidden="true" />
                Email Us
              </a>
              <Link href="/contact" className="fq-ask-contact">
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

