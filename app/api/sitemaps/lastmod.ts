/**
 * Sitemap lastmod from content, never from bookkeeping (indexing audit CS-02,
 * TECH-04, GFJ-10).
 *
 * Job.updatedAt moves on every write: view counts, link and presence checks,
 * freshness scoring and the ingest renewal. PseoStats.updatedAt moves on every
 * aggregate-pseo run. Used as lastmod, both told search engines that almost
 * every URL changed that day, and Google uses a lastmod only when it is
 * "consistently and verifiably accurate". Every sitemap therefore dates a URL
 * from its content:
 *   - a job page: when its published content last changed
 *     (Job.contentChangedAt, written only on create and on a change to a
 *     rendered field; createdAt for a row the column has not reached);
 *   - a listing page (home, /jobs, state hubs, metros, cities, directories,
 *     companies, category landings, setting x state, category x city): the
 *     newest such date among the jobs it lists;
 *   - a salary specialty page: the newest such date among its own
 *     specialty's jobs, or its template's copy date when that is later;
 *   - a code-authored page: the date its copy last changed
 *     (PAGE_CONTENT_DATES below);
 *   - a page whose copy switches from the launch promo to the paid ladder
 *     when the promo ends: once that instant has passed, never earlier than
 *     it (PROMO_SWITCH_PATHS below);
 *   - a sitemap index child: the newest lastmod inside that child.
 * A URL whose content date cannot be read carries no lastmod at all, which is
 * honest; a guessed "now" is not.
 *
 * Plain module next to the sitemap routes (not a route file), imported by
 * app/sitemap.ts and the /api/sitemaps routes.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { config } from '@/lib/config';

/** The two Job columns a content date reads, for a `select` or an aggregate `_max`. */
export const JOB_CONTENT_DATE_FIELDS = { contentChangedAt: true, createdAt: true } as const;

/** A job row's content stamps (or an aggregate's `_max` of them). */
export interface JobContentStamps {
  contentChangedAt?: Date | null;
  createdAt?: Date | null;
}

const isValidDate = (value: unknown): value is Date => value instanceof Date && !Number.isNaN(value.getTime());

/** The latest of the given dates, skipping missing and invalid ones; null when none is usable. */
export function latestOf(...dates: ReadonlyArray<Date | null | undefined>): Date | null {
  let latest: Date | null = null;
  for (const date of dates) {
    if (isValidDate(date) && (latest === null || date.getTime() > latest.getTime())) latest = date;
  }
  return latest;
}

/**
 * When a job's published content last changed: contentChangedAt, or createdAt
 * for a row the column has not reached. The later of the two, so a row whose
 * stamps disagree can never date its content before it existed.
 */
export function jobContentDate(stamps: JobContentStamps | null | undefined): Date | null {
  return latestOf(stamps?.contentChangedAt, stamps?.createdAt);
}

/**
 * The newest content date among the jobs `where` selects, from one aggregate.
 * Null when no job matches or the read returns nothing usable. Allowed to
 * throw: callers decide whether a failure omits a lastmod or a section.
 */
export async function latestJobContentDate(where: Prisma.JobWhereInput): Promise<Date | null> {
  const aggregate = await prisma.job.aggregate({ where, _max: JOB_CONTENT_DATE_FIELDS });
  return jobContentDate(aggregate?._max);
}

/**
 * When each code-authored page's copy last changed (a UTC calendar day), for
 * its sitemap lastmod. Pages whose main content is a live job list, or live
 * figures computed from one, are dated from the jobs instead and are not
 * listed here. A comparison page, like the /compare hub, carries the later
 * of COMPARE_REVIEW_DATE (lib/compare-data.ts, the date the claims were
 * checked, which is not bumped for a copy edit that re-checked nothing) and
 * its entry here, when one exists, for a copy or link change since that
 * review. The specialty salary pages carry the later of their own jobs'
 * newest content change and the specialty template's entry here.
 *
 * BUMP A PAGE'S DATE IN THE SAME CHANGE THAT EDITS WHAT IT SAYS: its own
 * copy, or a component or config value it renders (a byline, a hero, a
 * price). A date older than the page's copy under-claims (Google may skip a
 * recrawl); a date moved without a copy change over-claims. Seeded on
 * 2026-09-29 from each page's last commit, and from that day for pages this
 * release rewrote. tests/regressions/sitemap-content-lastmod.test.ts fails
 * when a listed code-authored page has no entry here. The one copy change
 * not recorded here is the launch promo's end, which changes pages on a date
 * fixed in config rather than in a commit: PROMO_SWITCH_PATHS carries it.
 *
 * 2026-10-13: two changes shipped that UTC day and between them changed what
 * every page here says except /terms, /privacy and /sub-processors. The plain
 * copy pass (a74a4d5) reworded UI copy and removed explanatory text site-wide;
 * the SEO, AEO and GEO release retitled the tools, rewrote the job seeker
 * hero and guides, added the full practice quick answer, and moved the growth
 * figure (2025 to 2035), the HRSA floor, the stats review date and the
 * certifying body names. Neither had moved its entries, so that change dated
 * all 33 pages it covered to the day they went live (the /compare entry came
 * later, see its note). The notes on single entries below record what else
 * changed on that page, oldest first.
 *
 * 2026-10-25 (2027 re-price, Phase 1): the eight pages whose promo-phase
 * render prints the ladder, the Employer plan or the renewal price moved to
 * the day their copy changed: $249 first post and $349 after, two renewal
 * prices, and no Employer plan.
 *
 * 2026-10-26 (2027 re-price, Phases 2 and 3): the same eight pages changed
 * again for the 5-post pack and the owner's all sales final decision: the
 * pack in the ladder lines, the pack card, answer and calculator mode,
 * /terms sections 6 to 8, and every refund answer. All eight moved to that
 * ship day.
 *
 * 2026-11-07 (the guides store): /guides and every product page are new, and
 * ten dated pages changed: /for-job-seekers, /faq and /contact no longer call
 * everything on the site free (searching, alerts and applying are; the
 * guides are optional), and seven pages carry a link card to the guide that
 * fits their reader (components/guides/GuidePromo.tsx). The other pages with
 * such a card (the salary guide, the job pages and three job landings) are
 * dated by their jobs, not here.
 *
 * 2026-12-17 (guide sales changes): six dated pages changed. /guides shows
 * the bundles before the psych editions shelf, and its comparison table
 * marks the best value bundle, prints what each bundle saves and ends in a
 * row of buy buttons; /guides and every product page print a stipend note
 * under the buy button while guides are sold; and four tools carry a link
 * card to the guide that fits their reader. The Guides link in the header
 * and the dated notice under it are site chrome, and /bonus is not listed,
 * so none of the three dates a page here.
 */
export const PAGE_CONTENT_DATES: Readonly<Record<string, string>> = {
  // 2026-10-25 (2027 re-price): the ladder and renewal lines, the plan FAQ and the refund answer's plan sentence;
  // 2026-10-26 (Phase 3): the 5-post pack answer and the all sales final refund answer.
  '/for-employers': '2026-10-26',
  // 2026-10-20 (security and register batch): the comparison table is rebuilt
  // from audited cells (lib/seeker-comparison.ts, register D25), its
  // surrounding cards say only what the board does, and the "how it works"
  // steps (components/FeaturedJobs.tsx) lose the AI and no recruiter claims.
  // 2026-11-07 (guides store): the hero, the features band, the comparison
  // table's free row and the closing card say searching and applying are
  // free rather than everything.
  '/for-job-seekers': '2026-11-07',
  '/about': '2026-10-13',
  '/editorial-policy': '2026-10-13',
  // 2026-10-25 (2027 re-price): the cost, features, renewal and refund answers, and no plan answer;
  // 2026-10-26 (Phase 3): the 5-post pack answer and the all sales final refund answer.
  // 2026-11-07 (guides store): the job seeker answer names the optional guides.
  '/faq': '2026-11-07',
  // 2026-11-07 (guides store): the job seeker answer names the optional guides.
  '/contact': '2026-11-07',
  // 2026-11-07 (guides store): new. The store and every product page render
  // from their own page files and lib/guides/catalog.ts.
  // 2026-11-07, later the same UTC day (store follow-ups): the claim form's
  // newsletter box, the promo FAQ answer (the link goes by email) and the
  // guides' page counts.
  // 2026-11-26 (sister board guides): the store's pointer to the sister
  // board's guides, after the FAQ.
  // 2026-11-26 (guides sold once checkout is set up, owner decision): the new
  // catalog prices, a phase read from the Stripe settings instead of the
  // promo clock, free copy that names no end date, and Product and ItemList
  // JSON-LD. Both pages left PROMO_SWITCH_PATHS the same day. Their copy
  // switches again when the Stripe settings are added, which takes a deploy.
  // 2026-11-26, later that day (the psych editions, owner decision): the
  // sister board's six guides and their library are sold here, in a shelf
  // right after the store's hero that replaces the pointer after the FAQ.
  // Their own pages are new, canonical to the sister board's pages and so not
  // listed; the Complete Library's summary now says every NP guide.
  // This board's six own guides render a preview page (lib/guides/previews)
  // and the sitemap dates each by its preview's contentDate when that is
  // later; the bundles keep this template date.
  // 2026-12-17 (guide sales changes): the bundles come before the psych
  // editions shelf; the comparison table marks the best value bundle, prints
  // what each bundle saves and ends in a row of buy buttons; the store and
  // every product page print a stipend note under the buy button while
  // guides are sold.
  '/guides': '2026-12-17',
  '/guides/[slug]': '2026-12-17',
  // 2026-10-25 (2027 re-price): §6 to §8 state the new prices and both renewal prices, drop the plan, and "Last updated" moved;
  // 2026-10-26 (Phase 3): §6 and §7 add the 5-post pack and §8 says all sales are final.
  '/terms': '2026-10-26',
  // 2026-11-03 (AI apps for Claude and ChatGPT): section 17 says what an
  // assistant receives, what it never receives and how to remove its access.
  // 2026-11-07 (store follow-ups): career guide emails in sections 1, 3 and
  // 11, and how to remove one claimed with another address.
  // 2026-11-23 (AI app connector rebuild): section 17 lists what an assistant
  // may do and receive, and section 11 how long each connection record is kept.
  // 2026-12-12 (analytics wording): section 3 says the Google tag loads for
  // every visitor and sends only cookieless pings until analytics is allowed,
  // and section 4 says when analytics is on by default; "Last updated" moved.
  // 2026-12-16 (calls from employers): sections 1, 2, 3 and 11 say who can see
  // a job seeker's phone number and how calls are turned off; "Last updated" moved.
  '/privacy': '2026-12-16',
  // 2026-10-25 (2027 re-price): two ladder cards, the ladder and renewal lines, and no plan card, CTA or FAQ;
  // 2026-10-26 (Phase 3): the 5-post pack card and answer, and the all sales final refund answer.
  '/pricing': '2026-10-26',
  // 2026-10-04 (backlog 2.2): the program guide card now resolves through
  // lib/blog.ts, which serves the guide from code, so the card renders; it
  // read the empty blog_posts table and never rendered before.
  // 2026-10-13 (SEO, AEO and GEO release): the card prints the guide's new
  // title (content/blog/how-to-evaluate-np-programs.mdx).
  '/for-programs': '2026-10-13',
  // 2026-12-12 (analytics wording): Privacy by default says the Google tag
  // loads on every page and which regions start with analytics on; the
  // "Last updated" line moved with it.
  '/security': '2026-12-12',
  // 2026-12-10 (email chains removal): the Inngest entry no longer lists the
  // weekly recommendation digest, which was removed, and describes the
  // functions Inngest runs today; the "Last updated" line moved with it.
  // 2026-12-12 (analytics wording): the Google Analytics entry describes the
  // cookieless pings and the purchase reports, and no longer claims an IP
  // setting the tag does not send; "Last updated" moved again.
  '/sub-processors': '2026-12-12',
  '/accessibility': '2026-10-13',
  // 2026-11-23 (definition guides release): the full practice tile counts
  // states only, beside a 'plus DC' label.
  // 2026-11-25 (NP salary build): the data reports list the NP Pay Report
  // and link its CSV.
  '/press': '2026-11-25',
  // 2026-10-04 (backlog 2.2): the article count, the article grid, the
  // "Before you apply" band and the state guide grid now list the posts
  // lib/blog.ts serves from code; they read the empty blog_posts table and
  // rendered nothing before.
  // 2026-10-13 (SEO, AEO and GEO release): ten new posts move the article
  // count and the article grid, the "Before you apply" cards carry the two
  // guides' new titles and descriptions, and three tool cards carry their
  // new titles (app/tools/tools-registry.ts).
  // 2026-11-07 (guides store): a Complete Library card under the deep guides.
  // 2026-11-23 (definition guides release): the What Is a Nurse Practitioner
  // and NP vs PA guide cards.
  // 2026-12-07 (answer pages): the NP vs RN, DNP vs NP and NP certification
  // renewal cards and the NP license by state link under the checker.
  // 2026-12-16 (top five refresh): the CollectionPage JSON-LD names each
  // guide by its title, and the NP vs RN and DNP vs NP titles changed.
  '/resources': '2026-12-16',
  // 2026-11-07 (guides store): a First-Year NP Playbook card. The page prints
  // this day as its "Last Updated" date and Article dateModified
  // (LAST_REVIEWED in the page); keep the two in step.
  '/resources/fpa-guide': '2026-11-07',
  // 2026-10-23 (register 2.25): the private practice jobs card follows that
  // landing's job count, and the landing had none at ship.
  // 2026-11-07 (guides store): a Launch Your NP Practice card.
  '/resources/private-practice-guide': '2026-11-07',
  // 2026-11-07 (guides store): a Negotiate Like an NP card.
  '/resources/1099-vs-w2': '2026-11-07',
  // 2026-11-23 (definition guides release): new.
  // 2026-11-25 (NP salary build): the NP vs RN section and the NP vs PA state
  // pay table, with new FAQs. Each page prints this day as its "Updated" date
  // (PAGE_MODIFIED in its content.ts); keep the two in step.
  '/resources/what-is-a-nurse-practitioner': '2026-11-25',
  '/resources/np-vs-pa': '2026-11-25',
  // 2026-12-04 (rank #1 build B14): new. PAGE_MODIFIED in its content.ts.
  '/resources/np-vs-doctor': '2026-12-04',
  // 2026-12-07 (answer pages): new. Each prints this day as its "Updated"
  // date (PAGE_MODIFIED in its content.ts); keep the two in step.
  // 2026-12-16 (top five refresh): the title, description and quick answer
  // lead with what NP stands for.
  '/resources/np-vs-rn': '2026-12-16',
  // 2026-12-16 (top five refresh): the title, description and quick answer
  // lead with what a DNP is and what BLS reports about pay.
  '/resources/dnp-vs-np': '2026-12-16',
  '/resources/np-license-by-state': '2026-12-07',
  '/resources/np-certification-renewal': '2026-12-07',
  // 2026-12-04 (rank #1 build B13): new. PAGE_MODIFIED in its content.ts.
  '/resources/nurse-practitioner-job-boards': '2026-12-04',
  // 2026-12-03 (answer-first round 2): a 40 to 60 word answer under the H1,
  // an at-a-glance table of tiers and compact statuses, question headings
  // and the "practice or prescribe in another state" FAQ. The page prints
  // the same day as its review date (SOP_LAST_REVIEWED); keep the two in step.
  // 2026-12-16 (top five refresh): a new title and description, and the
  // opening's second sentence names what the other two tiers limit.
  '/scope-of-practice': '2026-12-16',
  // 2026-11-07 (guides store): a Career Bundle card under the tools.
  // 2026-11-26 (tools suite): interactive filter bar and 17 new clinician & employer tools.
  '/tools': '2026-11-26',
  // 2026-11-07 (guides store): a Negotiate Like an NP card under the calculator.
  '/tools/1099-vs-w2-calculator': '2026-11-07',
  // 2026-09-29: a curated metro's jobs link now opens its metro guide (L-05).
  // 2026-10-13 (SEO, AEO and GEO release): the H1 names the tool.
  // 2026-12-17 (guide sales changes): a 2026 NP Compensation Report card under the comparison.
  '/tools/cost-of-living-comparison': '2026-12-17',
  // 2026-11-07 (guides store): a Telehealth NP Playbook card under the multi-state planner.
  '/tools/licensure-checker': '2026-11-07',
  // 2026-12-17 (guide sales changes): a 2026 NP Compensation Report card under the benchmark.
  '/tools/salary-benchmark': '2026-12-17',
  // 2026-10-23 (register 2.25): the last breadcrumb names the tool as its title does.
  // 2026-12-03 (answer-first round 2): an answer-first opening, three question
  // headings, a specialty table and three FAQs; the page prints the same day
  // (SPECIALTY_FINDER_COPY_UPDATED in specialty-finder-copy.ts).
  // 2026-12-17 (guide sales changes): a First-Year NP Playbook card under the
  // quiz. The page still prints 2026-12-04 as its updated date: that line
  // dates the editorial answers (SPECIALTY_FINDER_COPY_UPDATED), which did
  // not change.
  '/tools/specialty-finder': '2026-12-17',
  // 2026-12-17 (guide sales changes): a Launch Your NP Practice card under the calculator.
  '/tools/private-practice-revenue-calculator': '2026-12-17',
  // 2026-10-25 (2027 re-price): no plan mode or months field; renewals priced by the post they renew;
  // 2026-10-26 (Phase 3): the 5-post pack mode, its method note and the pack in the ladder lines.
  '/tools/cost-per-hire-calculator': '2026-10-26',
  // 2026-11-26 (tools suite): 17 new interactive clinician & employer tools.
  '/tools/offer-analyzer': '2026-11-26',
  '/tools/salary-converter': '2026-11-26',
  '/tools/total-comp-comparator': '2026-11-26',
  '/tools/wrvu-calculator': '2026-12-04',
  '/tools/em-coding-calculator': '2026-11-26',
  // 2026-12-02 (DEA final telemedicine rule, 91 FR 77660): the federal
  // telehealth note and the multi-state DEA answer state the 2027 rules.
  '/tools/prescriptive-authority-checker': '2026-12-02',
  '/tools/clinical-hours-tracker': '2026-11-26',
  '/tools/travel-stipend-calculator': '2026-11-26',
  '/tools/loan-repayment-calculator': '2026-11-26',
  '/tools/tail-coverage-calculator': '2026-11-26',
  '/tools/job-description-generator': '2026-11-26',
  '/tools/pay-transparency-checker': '2026-11-26',
  '/tools/cost-of-vacancy-calculator': '2026-11-26',
  '/tools/clinic-profitability-calculator': '2026-11-26',
  '/tools/incident-to-roi-calculator': '2026-11-26',
  '/tools/credentialing-timeline-planner': '2026-11-26',
  '/tools/interview-scorecard-builder': '2026-11-26',
  '/for-employers/resources': '2026-10-13',
  // 2026-10-20 (register 2.23): the credential checklist and the first FAQ
  // answer name the certifying body AANPCB.
  '/for-employers/resources/how-to-hire': '2026-10-20',
  '/for-employers/resources/job-description-guide': '2026-10-13',
  '/for-employers/resources/job-description-templates': '2026-10-13',
  // Every template page renders from one template file and lib/jd-templates.ts.
  // 2026-10-20 (register 2.23): each template's credentials line names the
  // certifying body AANPCB.
  '/for-employers/resources/job-description-templates/[id]': '2026-10-20',
  // 2026-10-13 (plain copy pass): a new title, no hero line or closing
  // line, and rewritten method bullets (app/compare/page.tsx). The entry
  // came later (backlog 2.22): until then the review alone dated the hub.
  // COMPARE_REVIEW_DATE stays: nobody re-checked the claims.
  // 2026-12-04 (rank audit B19): the title renders absolute, "NP Hiring vs
  // Other NP Job Boards: Side by Side", without the brand suffix twice.
  '/compare': '2026-12-04',
  // CQ-13: the licensure row and advantage now link the scope of practice
  // explorer (lib/compare-data.ts). COMPARE_REVIEW_DATE stays: nobody
  // re-checked the claims.
  // 2026-10-13: the salary row and the salary card print the stats review
  // date (STATS_LAST_REVIEWED, lib/stats-sources.ts), which the SEO, AEO and
  // GEO release moved, and the plain copy pass trimmed the shared template
  // (app/compare/comparison-shared.tsx). COMPARE_REVIEW_DATE still stays.
  // 2026-10-25 (2027 re-price): our price cell and pricing paragraph state the new ladder and no plan;
  // 2026-10-26 (Phase 3): they add the 5-post pack.
  '/compare/np-hiring-vs-indeed': '2026-10-26',
  // 2026-10-04 (backlog 2.1): the "comparing published prices" line dates
  // only the AANP price to the review (it read "both public, as of" the
  // review, five weeks before our promo and ladder went public), and the
  // salary guide line reads "an NP". No claim was re-checked.
  // 2026-10-13: the salary row prints the moved stats review date and the
  // shared template was trimmed, as on the Indeed page above.
  // 2026-10-25 (2027 re-price): our price cell and pricing paragraph state the new ladder and no plan; AANP's own price stays;
  // 2026-10-26 (Phase 3): they add the 5-post pack.
  '/compare/np-hiring-vs-aanp-jobcenter': '2026-10-26',
  // 2026-10-04 (backlog 2.1): "hiring an NP" (it read "a NP"). CQ-13 had
  // relinked its licensure row on 2026-09-29, like the Indeed page's.
  // 2026-10-13: the salary row prints the moved stats review date and the
  // shared template was trimmed, as on the Indeed page above.
  // 2026-10-25 (2027 re-price): our price cell and pricing paragraph state the new ladder and no plan;
  // 2026-10-26 (Phase 3): they add the 5-post pack.
  '/compare/np-hiring-vs-enp-network': '2026-10-26',
  // 2026-11-25 (salary SEO build): the hub gained the BLS May 2025 wage
  // table for all 50 states and DC with the highest and lowest paying
  // states, and every state page its BLS wage card and FAQ. Both also list
  // live postings, so the sitemap dates them by the later of this and their
  // newest job.
  // 2026-12-02 (SEO and AEO pass): an answer-first lead under the H1,
  // question headings with their answers, and FAQs on the hourly median,
  // the mean and starting pay. The page shows the same day as its review
  // date (LAST_REVIEWED_DATE in app/salary-guide/page.tsx).
  // 2026-12-04 (rank audit B6): a "Salary per Hour" heading and answer near
  // the top, its figures re-read from the BLS API that day.
  '/salary-guide': '2026-12-04',
  // 2026-12-04 (rank audit B3): the state template's H1 reads "Nurse
  // Practitioner Salary in {State}".
  '/salary-guide/[state]': '2026-12-04',
  // Every specialty salary page renders from one template: the specialty
  // config and content were rewritten on 2026-09-29 (specialty-config.ts,
  // specialty-content.ts), and the plain copy pass removed the related
  // guides lede on 2026-10-13.
  // 2026-12-03 (answer-first round 2): the adult-gerontology certification
  // card and FAQ name AANPCB's primary care credential AGNP-C, as NPCB's 2025
  // annual report lists it, instead of the retired A-GNP.
  // 2026-12-04 (rank audit B6): titles name the role as searches phrase it
  // ("Family Nurse Practitioner Salary by State"), without the year, and the
  // family practice H1 reads "Family Nurse Practitioner (FNP) Salary".
  '/salary-guide/specialty/[specialty]': '2026-12-04',
};

/**
 * Code-authored pages whose rendered copy switches from the launch promo to
 * the paid ladder at config.promoEndsAt (backlog 2.1). Each states the promo
 * while it runs and the ladder as the current price afterwards, deciding the
 * phase per render and re-rendering at least hourly, so the switch needs no
 * deploy and no edit to PAGE_CONTENT_DATES. Their copy did change at that
 * instant, though, so once it has passed their lastmod is never earlier
 * (pageContentDate); before it nothing here changes. Add a page in the same
 * change that makes its copy follow the promo clock, and only then: listing
 * one whose copy does not switch over-claims a change. Every comparison page
 * is here because each states our price in its capability table; their hub
 * prints no price and is not.
 * tests/regressions/promo-clock-pages-rerender.test.ts holds the set to the
 * sources in both directions: a dated page whose code reads the promo clock
 * has to be here (and re-render hourly), and a page here has to read it. The
 * hub is that suite's one exemption: it builds the comparison profiles to
 * list them and prints only fields that are the same in both phases.
 */
export const PROMO_SWITCH_PATHS: ReadonlySet<string> = new Set([
  '/pricing',
  '/for-employers',
  '/faq',
  '/for-employers/resources',
  '/for-employers/resources/how-to-hire',
  // States no price: only its post-a-job button switches ("Post a Job: Free"
  // to "Post a Job"), the same kind of change as the homepage's employer band.
  '/for-employers/resources/job-description-guide',
  '/for-employers/resources/job-description-templates',
  '/for-employers/resources/job-description-templates/[id]',
  '/tools/salary-benchmark',
  '/tools/cost-per-hire-calculator',
  '/compare/np-hiring-vs-indeed',
  '/compare/np-hiring-vs-aanp-jobcenter',
  '/compare/np-hiring-vs-enp-network',
  // The guides store left the set on 2026-11-26: it switches on this
  // deployment's Stripe settings, not the promo clock (lib/guides/phase.ts).
]);

/**
 * The instant the launch promo ended, once `now` has reached it; null while
 * it runs. Every page in PROMO_SWITCH_PATHS changed its copy then, and so did
 * the homepage's employer band (see withPromoSwitch).
 */
export function promoSwitchDate(now: Date = new Date()): Date | null {
  return config.isPromoActive(now) ? null : new Date(config.promoEndsAt);
}

/**
 * The content date of a page that lists jobs AND renders copy that switches
 * when the promo ends (the homepage, through components/EmployerHowItWorks):
 * its jobs' newest content date, raised to the switch once that has passed.
 * A date that could not be read stays unread, because the switch is only a
 * lower bound on it, not the page's content date.
 */
export function withPromoSwitch(date: Date | null | undefined, now: Date = new Date()): Date | undefined {
  if (!isValidDate(date)) return undefined;
  return latestOf(date, promoSwitchDate(now)) ?? undefined;
}

/**
 * The content date of a code-authored page: its copy date (see
 * PAGE_CONTENT_DATES), raised to the promo switch for a page in
 * PROMO_SWITCH_PATHS once `now` has passed it. Undefined when neither
 * applies: the sitemap then emits no lastmod for the page rather than a
 * guessed one. A switch page without a copy date (a comparison page still
 * dated by its review; none is today) is dated by the switch alone once it
 * has happened, which is exact: nothing else on it changed since.
 */
export function pageContentDate(path: string, now: Date = new Date()): Date | undefined {
  const day = PAGE_CONTENT_DATES[path];
  const copyDate = day ? new Date(`${day}T00:00:00.000Z`) : undefined;
  const switchDate = PROMO_SWITCH_PATHS.has(path) ? promoSwitchDate(now) : null;
  return latestOf(copyDate, switchDate) ?? undefined;
}

/** The newest content date among the code-authored pages at `now`, for a sitemap index child. */
export function newestPageContentDate(now: Date = new Date()): Date | null {
  const paths = new Set([...Object.keys(PAGE_CONTENT_DATES), ...PROMO_SWITCH_PATHS]);
  return latestOf(...[...paths].map((path) => pageContentDate(path, now)));
}

/** A sitemap XML <lastmod> value (W3C datetime), or '' when there is no date. */
export function lastmodTag(date: Date | null | undefined, indent = '    '): string {
  return isValidDate(date) ? `\n${indent}<lastmod>${date.toISOString()}</lastmod>` : '';
}
