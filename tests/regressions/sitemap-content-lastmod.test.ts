/**
 * Indexing audit, sitemap package: every sitemap dates a URL from its
 * content (CS-02, TECH-04, GFJ-10), agrees with the page's robots (FB-2,
 * fixSoon 17), carries the state artwork only on gated entries (FB-4,
 * fixSoon 15) and caches for the hour the routes regenerate on (CS-09).
 *
 *   1. The lastmod helpers (app/api/sitemaps/lastmod.ts).
 *   2. /api/sitemaps/jobs/[batch]: Job.contentChangedAt, never updatedAt.
 *   3. /api/sitemaps/cities/[batch]: the newest content date among the jobs
 *      each page lists, never PseoStats.updatedAt; omitted when unreadable.
 *   4. /api/sitemaps/index: each child dated by the newest lastmod inside it.
 *   5. /sitemap.xml: content dates everywhere, /blog from its newest listed
 *      post, copy dates on code-authored pages, the later of the claims
 *      review and the copy date on each comparison page and on their hub,
 *      each specialty salary page's own bucket date, the state hub verdicts
 *      (Rhode Island), the salary specialty verdicts, one URL per company
 *      display slug, and dioramas only on the gated state entries.
 *   6. vercel.json caches the sitemaps for the routes' own hour.
 *   7. Backlog 2.1: a page whose copy switches from the launch promo to the
 *      paid ladder at config.promoEndsAt changed at that instant, so once it
 *      has passed its lastmod is never earlier (PROMO_SWITCH_PATHS, the
 *      homepage's employer band); before it nothing changes. Sections 4 and
 *      5 pin the clock, because the sitemaps read it.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';

vi.mock('@/lib/blog', () => ({ getAllPublishedSlugs: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/discord-notifier', () => ({
    sendDiscordMessage: vi.fn(async () => undefined),
    sendCronFailureAlert: vi.fn(async () => undefined),
}));
vi.mock('@/lib/salary-analytics', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/salary-analytics')>();
    return { ...actual, getPublishableSalaryGuideStates: vi.fn() };
});
vi.mock('@/lib/salary-guide-specialty', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/salary-guide-specialty')>();
    return { ...actual, getIndexableSalarySpecialtySlugs: vi.fn() };
});
vi.mock('@/lib/pseo/state-hub-index', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/pseo/state-hub-index')>();
    return { ...actual, loadStateHubVerdicts: vi.fn() };
});

import { prisma } from '@/lib/prisma';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';
import { getAllPublishedSlugs } from '@/lib/blog';
import { getPublishableSalaryGuideStates } from '@/lib/salary-analytics';
import { getIndexableSalarySpecialtySlugs, specialtyTagWhere } from '@/lib/salary-guide-specialty';
import { COMPARE_HUB_PATH, COMPARE_PAGE_PATHS, COMPARE_REVIEW_DATE } from '@/lib/compare-data';
import { loadStateHubVerdicts, type StateHubVerdict } from '@/lib/pseo/state-hub-index';
import { ALL_CATEGORY_CONFIGS } from '@/lib/pseo/category-city-template';
import { stateDioramaSrc } from '@/components/StateImage';
import { stateIslandSrc } from '@/components/state-islands';
import { allProducts } from '@/lib/guides/catalog';
import { isSelfCanonical } from '@/lib/guides/canonical';
import { GUIDE_PREVIEWS, getGuidePreview } from '@/lib/guides/previews';
import {
    jobContentDate,
    lastmodTag,
    latestOf,
    newestPageContentDate,
    PAGE_CONTENT_DATES,
    pageContentDate,
    PROMO_SWITCH_PATHS,
    promoSwitchDate,
    withPromoSwitch,
} from '@/app/api/sitemaps/lastmod';
import { SITEMAP_CACHE_CONTROL } from '@/app/api/sitemaps/cache-control';
import {
    getIndexableLicenseGuideSlugs,
    getLicenseGuideReviewedAt,
    isBlogSlugIndexable,
    LICENSE_GUIDE_STATES,
} from '@/lib/blog-license-guides';
import { isLicenseGuideIndexable } from '@/lib/license-guide-facts';
import { LISTING_LASTMOD_QUERY_CAP, listingContentDates } from '@/app/api/sitemaps/listing-lastmod';
import sitemap from '@/app/sitemap';
import { GET as jobsSitemapGET } from '@/app/api/sitemaps/jobs/[batch]/route';
import { GET as citiesSitemapGET } from '@/app/api/sitemaps/cities/[batch]/route';
import { GET as sitemapIndexGET } from '@/app/api/sitemaps/index/route';
import { NP_VS_RN } from '@/app/resources/np-vs-rn/content';
import { DNP_VS_NP } from '@/app/resources/dnp-vs-np/content';
import { NP_LICENSE_BY_STATE } from '@/app/resources/np-license-by-state/content';
import { NP_CERTIFICATION_RENEWAL } from '@/app/resources/np-certification-renewal/content';
import { SPECIALTY_FINDER_COPY_UPDATED } from '@/app/tools/specialty-finder/specialty-finder-copy';

const ROOT = process.cwd();
const BASE = process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl;

const CREATED = new Date('2026-08-01T00:00:00.000Z');
const CONTENT = new Date('2026-09-26T09:30:00.000Z');
const RI_CONTENT = new Date('2026-09-24T12:00:00.000Z');
const COMPANY_CONTENT = new Date('2026-09-22T08:00:00.000Z');
/** A write timestamp: nothing may ever emit it. */
const WRITE_STAMP = new Date('2026-09-28T23:59:00.000Z');

/** Backlog 2.1: the launch promo's last day, its last millisecond, and the switch to the ladder. */
const PROMO_RUNNING = new Date('2026-12-31T12:00:00.000Z');
const SWITCH = new Date(config.promoEndsAt);
const LAST_PROMO_MS = new Date(SWITCH.getTime() - 1);
const AFTER_SWITCH = new Date(SWITCH.getTime() + 60 * 60 * 1000);

/**
 * The UTC day the plain copy pass (a74a4d5) and the SEO, AEO and GEO content
 * release both shipped. PAGE_CONTENT_DATES dates every page whose rendered
 * copy either one changed to it, which is every entry but three. (No entry
 * carries the engineering backlog release's 2026-10-04 any more: all four of
 * its pages changed again.) A page is dated by the change that SHIPS it: if a
 * release ships on a later UTC day, move its constant and every entry that
 * carries it in app/api/sitemaps/lastmod.ts to the ship day in that commit.
 * Every entry is pinned below, so a partial move fails.
 */
const CONTENT_RELEASE_DAY = '2026-10-13';

/**
 * The dated pages no release since has touched, with the copy dates they keep.
 * /sub-processors (2026-09-12) left this group for the email chains removal.
 */
const UNTOUCHED_PAGE_DATES: Readonly<Record<string, string>> = {};

/**
 * The UTC day the AI apps for Claude and ChatGPT shipped, and the page whose
 * copy they changed: the privacy policy's new section 17 and its "Last
 * updated" line. Same rule: move the constant and these entries together if
 * the release ships on a later day.
 */
const AI_APPS_RELEASE_DAY = '2026-11-03';
/** /privacy left this group for the guides follow-ups (its guide sections). */
const AI_APPS_RELEASE_PAGES: readonly string[] = [];

/**
 * The UTC day the security and register batch shipped, and the pages whose
 * rendered copy it changed: the rebuilt job seeker comparison table and its
 * cards (D25), and the AANPCB naming in the hiring guide and every job
 * description template (2.23). Same rule as above: move the constant and
 * these entries together if the batch ships on a later day.
 */
const SECURITY_BATCH_DAY = '2026-10-20';
const SECURITY_BATCH_PAGES: readonly string[] = [
    '/for-employers/resources/how-to-hire',
    '/for-employers/resources/job-description-templates/[id]',
];

/**
 * The UTC day the register follow-ups (2.24 and 2.25) shipped, and the pages
 * whose rendered page they changed: the three tool breadcrumbs that kept the
 * retired tool names, and the private practice guide, whose jobs card left
 * with the empty landing it linked. Same rule: move the constant and these
 * entries together if the change ships on a later day. The practice revenue
 * calculator, the last page here, left for the guide sales changes
 * (2026-12-17), so the group is empty.
 */
const FOLLOW_UPS_DAY = '2026-10-23';
const FOLLOW_UPS_PAGES: readonly string[] = [];

/**
 * The UTC day the 2027 re-price changed its pages' copy (Phase 1: the new
 * ladder, the two renewal prices and the retired Employer plan), and the
 * pages whose promo-phase render prints the ladder, the plan or the renewal
 * price: /terms also moved its "Last updated" line. Phase 3 (the 5-post pack
 * and all sales final) changed the same eight pages on the same day: the pack
 * in the ladder lines, the pack card, answer and calculator mode, /terms
 * sections 6 to 8 and every refund answer. Same rule: move the constant and
 * these entries together if the release ships on a later day.
 * COMPARE_REVIEW_DATE stays, because no competitor claim was re-checked.
 */
const PRICING_RELEASE_DAY = '2026-10-26';
const PRICING_RELEASE_PAGES: readonly string[] = [
    '/pricing',
    '/for-employers',
    '/terms',
    '/tools/cost-per-hire-calculator',
    '/compare/np-hiring-vs-indeed',
    '/compare/np-hiring-vs-aanp-jobcenter',
    '/compare/np-hiring-vs-enp-network',
];

/**
 * The UTC day the guides store shipped, and the dated pages it added or
 * changed: the store and its product pages (new); /for-job-seekers, /faq and
 * /contact, whose job seeker copy no longer calls everything free (the
 * security batch, the re-price and the content release had dated them); and
 * the seven pages that carry a guide card (GuidePromo). /faq and /for-job-seekers
 * left the re-price and security groups, the private practice guide the
 * follow-ups group, and /resources the content release. Same rule: move the
 * constant and these entries together if the store ships on a later day.
 */
const GUIDES_RELEASE_DAY = '2026-11-07';
const GUIDES_RELEASE_PAGES: readonly string[] = [
    '/for-job-seekers',
    '/faq',
    '/contact',
    '/resources/fpa-guide',
    '/resources/private-practice-guide',
    '/resources/1099-vs-w2',
    '/tools/1099-vs-w2-calculator',
    '/tools/licensure-checker',
];

/**
 * The UTC day the definition guides shipped, and the pages whose copy that
 * release changed: /resources (the new guides' cards; it left the guides
 * store group). The two guides and /press shipped here too and moved on to
 * the salary build, and /resources moved on to the answer pages. Same rule:
 * move the constant and these entries together if they ship later.
 */
const DEFINITION_GUIDES_DAY = '2026-11-23';
const DEFINITION_GUIDES_PAGES: readonly string[] = [];

/**
 * The UTC day of the guides store's two changes of 2026-11-26 (owner
 * decisions), and the pages whose copy they changed: /guides got its pointer
 * to the sister board's guides, and /guides with every product page got the
 * new catalog prices, a phase read from the Stripe settings instead of the
 * promo clock, free copy with no end date, and Product and ItemList JSON-LD.
 * Both came from the store follow-ups group (2026-11-07, which has no page
 * left: /privacy moved on to the AI apps group) and left PROMO_SWITCH_PATHS.
 * Same rule: move the constant and these entries together if they ship later.
 * Both pages left for the guide sales changes (2026-12-17), so the group is
 * empty.
 */
const GUIDES_UPDATE_DAY = '2026-11-26';
const GUIDES_UPDATE_PAGES: readonly string[] = [];

/**
 * The UTC day the guide sales changes shipped, and the pages whose copy they
 * changed. /guides: the bundles come before the psych editions shelf, and the
 * comparison table marks the best value bundle, prints what each bundle saves
 * and ends in a row of buy buttons. /guides and every product page: a stipend
 * note under the buy button while guides are sold. Four tools: a link card to
 * the guide that fits their reader (the cost of living comparison and the
 * salary benchmark came from the content release group, the practice revenue
 * calculator from the follow-ups, the specialty finder from the rank #1
 * build). The specialty finder still prints 2026-12-04 as its updated date:
 * that line dates its editorial answers, which did not change.
 * Same rule: move the constant and these entries together if they ship later.
 */
const GUIDE_SALES_CHANGES_DAY = '2026-12-17';
const GUIDE_SALES_CHANGES_PAGES: readonly string[] = [
    '/guides',
    '/guides/[slug]',
    '/tools/cost-of-living-comparison',
    '/tools/salary-benchmark',
    '/tools/private-practice-revenue-calculator',
    '/tools/specialty-finder',
];

/**
 * The UTC day this board's six own guide preview pages (lib/guides/previews)
 * last changed: 2026-12-03, when the January 2027 edition was rechecked
 * against DEA's final telemedicine rule and each page's edition line moved to
 * that day (the pages first shipped on 2026-11-27). Each page is listed with
 * its preview's contentDate, the later of that and the template's copy date.
 * The bundles keep the template's date. Same rule: move this constant and the
 * previews' contentDate together if they ship later.
 */
const GUIDE_PREVIEWS_DAY = '2026-12-03';

/** The day a listed product page carries: the later of its preview's day and the template's. */
const guidePageDay = (slug: string): string =>
    getGuidePreview(slug) && GUIDE_PREVIEWS_DAY > GUIDE_SALES_CHANGES_DAY ? GUIDE_PREVIEWS_DAY : GUIDE_SALES_CHANGES_DAY;

/**
 * The UTC day the AI app connector was rebuilt on PMHNP Hiring's design, and
 * the page whose copy it changed: the privacy policy's sections 11 and 17
 * and its "Last updated" line. /privacy left the guides follow-ups group,
 * and left this group for the analytics wording (2026-12-12).
 * Same rule: move the constant and these entries together if it ships later.
 */
const CONNECTOR_REBUILD_DAY = '2026-11-23';
const CONNECTOR_REBUILD_PAGES: readonly string[] = [];

/**
 * The UTC day the NP salary build ships, and the pages whose copy it
 * changed: the salary guide hub (the BLS wage table for every state), the
 * state salary template (its BLS wage card and FAQ), /press (it lists the
 * NP Pay Report and links its CSV) and the two definition guides (the NP vs
 * RN section, the NP vs PA state pay table and their FAQs). Same rule: move
 * the constant and these entries together if it ships later. The hub left
 * this group for the SEO and AEO pass below, and the state template for the
 * rank audit round (its H1).
 */
const SALARY_BUILD_DAY = '2026-11-25';
const SALARY_BUILD_PAGES: readonly string[] = [
    '/press',
    '/resources/what-is-a-nurse-practitioner',
    '/resources/np-vs-pa',
];

/**
 * The UTC day the SEO and AEO pass changed the salary guide hub's copy: the
 * answer-first lead under the H1, the question headings and their answers,
 * and three FAQs. The hub prints the same day as its review date. Same
 * rule: move the constant and these entries together if it ships later.
 * The hub left this group for the rank audit round (its hourly heading).
 */
const SEO_AEO_PASS_DAY = '2026-12-02';
const SEO_AEO_PASS_PAGES: readonly string[] = [];

const TOOLS_SUITE_DAY = '2026-11-26';
const TOOLS_SUITE_PAGES: readonly string[] = [
    '/tools',
    '/tools/offer-analyzer',
    '/tools/salary-converter',
    '/tools/total-comp-comparator',
    '/tools/em-coding-calculator',
    '/tools/clinical-hours-tracker',
    '/tools/travel-stipend-calculator',
    '/tools/loan-repayment-calculator',
    '/tools/tail-coverage-calculator',
    '/tools/job-description-generator',
    '/tools/pay-transparency-checker',
    '/tools/cost-of-vacancy-calculator',
    '/tools/clinic-profitability-calculator',
    '/tools/incident-to-roi-calculator',
    '/tools/credentialing-timeline-planner',
    '/tools/interview-scorecard-builder',
];

/**
 * The UTC day DEA published its final telemedicine rule (91 FR 77660), and
 * the page whose copy changed for it: the prescriptive authority lookup's
 * federal telehealth note and its multi-state DEA answer. Same rule: move
 * the constant and these entries together if it ships later.
 */
const DEA_FINAL_RULE_DAY = '2026-12-02';
const DEA_FINAL_RULE_PAGES: readonly string[] = ['/tools/prescriptive-authority-checker'];

/**
 * The UTC day the answer-first round 2 changed its code-authored pages' copy:
 * /scope-of-practice (an answer under the H1, an at-a-glance table, question
 * headings and a new FAQ; it prints the day as its review date) and the
 * specialty finder (an answer-first opening, question headings, a specialty
 * table and FAQs; it prints the day as its updated date), plus the specialty
 * salary template, whose adult-gerontology certification card now names
 * AANPCB's credential AGNP-C. The listing pages the round also changed are
 * dated by their jobs. Same rule: move the constant and these entries
 * together if it ships later. The specialty salary template left this group
 * for the rank audit round (its titles and H1), and /scope-of-practice for
 * the top five refresh (2026-12-16).
 */
const ANSWER_FIRST_ROUND_2_DAY = '2026-12-03';
const ANSWER_FIRST_ROUND_2_PAGES: readonly string[] = [];

/**
 * The UTC day the rank audit's template round (2026-12-04) changed its
 * code-authored pages' copy: the /compare hub's title renders absolute
 * (B19); the salary guide hub gained its "Salary per Hour" heading and
 * prints the day as its review date, and the specialty salary template
 * retitled its pages without the year (B6); the state salary template's H1
 * names the role in full (B3). Same rule: move the constant and these
 * entries together if it ships later.
 */
const RANK_AUDIT_TEMPLATES_DAY = '2026-12-04';
const RANK_AUDIT_TEMPLATES_PAGES: readonly string[] = ['/compare', '/salary-guide', '/salary-guide/specialty/[specialty]', '/salary-guide/[state]'];

/**
 * The UTC day of the rank #1 content build: the specialty finder's tracks by
 * population focus (it prints the day as its updated date), the wRVU
 * calculator's server-rendered work RVU table, and the new /resources/np-vs-doctor.
 * The specialty finder left this group for the guide sales changes (2026-12-17).
 */
const RANK_ONE_BUILD_DAY = '2026-12-04';
const RANK_ONE_BUILD_PAGES: readonly string[] = ['/tools/wrvu-calculator', '/resources/np-vs-doctor', '/resources/nurse-practitioner-job-boards'];

/**
 * The UTC day of the answer pages: the four new guides, each printing the day
 * as its "Updated" date, and /resources, which gained three of their cards
 * and a link to the fourth under the licensure checker. Same rule: move the
 * constant and these entries together if they ship later. NP vs RN, DNP vs
 * NP and /resources left this group for the top five refresh (2026-12-16).
 */
const ANSWER_PAGES_DAY = '2026-12-07';
const ANSWER_PAGES_GUIDES = [NP_LICENSE_BY_STATE, NP_CERTIFICATION_RENEWAL] as const;
const ANSWER_PAGES: readonly string[] = ANSWER_PAGES_GUIDES.map((guide) => guide.path);

/**
 * The UTC day of the top five refresh, the five pages Search Console showed
 * most without a click: new titles, descriptions and quick answers. Each
 * refreshed guide prints the day as its "Updated" date, /scope-of-practice
 * prints it as its review date, and /resources names every guide by its title
 * in its CollectionPage JSON-LD, so a retitled guide changes it too. /jobs is
 * dated by its jobs, and the blog post by its own review date. Same rule:
 * move the constant and these entries together if the refresh ships later.
 */
const TOP_FIVE_REFRESH_DAY = '2026-12-16';
const TOP_FIVE_REFRESH_GUIDES = [NP_VS_RN, DNP_VS_NP] as const;
const TOP_FIVE_REFRESH_PAGES: readonly string[] = [
    '/resources',
    '/scope-of-practice',
    ...TOP_FIVE_REFRESH_GUIDES.map((guide) => guide.path),
];

/**
 * The UTC day the email chains that were not worth sending were removed, and
 * the page whose copy that changed: /sub-processors, whose Inngest entry no
 * longer lists the weekly recommendation digest and describes the functions
 * Inngest runs today. The page printed the day as its "Last updated" date
 * until it left this group for the analytics wording (2026-12-12).
 * Same rule: move the constant and these entries together if it ships later.
 */
const EMAIL_CHAINS_DAY = '2026-12-10';
const EMAIL_CHAINS_PAGES: readonly string[] = [];

/**
 * The UTC day the analytics wording was corrected, and the pages whose copy
 * that changed: /privacy (sections 3 and 4), /security (Privacy by default)
 * and /sub-processors (the Google Analytics entry) now say the Google tag
 * loads for every visitor and sends only cookieless pings until analytics
 * is allowed. Each prints the day as its "Last updated" date. /privacy left
 * the connector rebuild group, /sub-processors the email chains group and
 * /security the content release. /privacy then left this group for calls
 * from employers (2026-12-16).
 * Same rule: move the constant and these entries together if it ships later.
 */
const ANALYTICS_WORDING_DAY = '2026-12-12';
const ANALYTICS_WORDING_PAGES: readonly string[] = ['/security', '/sub-processors'];

/**
 * The UTC day calls from employers shipped, and the page whose copy that
 * changed: /privacy, whose sections 1, 2, 3 and 11 say who can see a job
 * seeker's phone number, what is recorded and how calls are turned off. It
 * prints the day as its "Last updated" date.
 * Same rule: move the constant and these entries together if it ships later.
 */
const PHONE_CALLS_DAY = '2026-12-16';
const PHONE_CALLS_PAGES: readonly string[] = ['/privacy'];

/** The pages whose rendered copy follows the promo clock today (packages M1 and M2 of backlog 2.1). The guides store left on 2026-11-26. */
const PROMO_SWITCH_PAGES = [
    '/pricing',
    '/for-employers',
    '/faq',
    '/for-employers/resources',
    '/for-employers/resources/how-to-hire',
    // Its post-a-job button reads "Post a Job: Free" only while the promo runs.
    '/for-employers/resources/job-description-guide',
    '/for-employers/resources/job-description-templates',
    '/for-employers/resources/job-description-templates/[id]',
    '/tools/salary-benchmark',
    '/tools/cost-per-hire-calculator',
    ...COMPARE_PAGE_PATHS,
];

/** The sitemaps read the clock (lastmods, the canonical predicate), so sections 4 and 5 pin it. */
function pinClock(at: Date): void {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(at);
}

/** The global Prisma mock predates PseoStats; the primary sitemap reads it. */
const prismaMock = prisma as unknown as Record<string, unknown> & { pseoStats: { findMany: ReturnType<typeof vi.fn> } };
prismaMock.pseoStats = { findMany: vi.fn() };

type MaxArgs = { by?: readonly string[]; _max?: Record<string, boolean> };

function verdict(stateName: string, stateSlug: string, indexable: boolean): StateHubVerdict {
    return {
        stateName,
        stateSlug,
        indexable,
        postings: indexable ? 7 : 2,
        input: { activeJobs: indexable ? 7 : 2, distinctEmployers: indexable ? 3 : 1, liveDataSections: 5, page: 1 },
    };
}

/** The indexable license guides (lib/license-guide-facts.ts decides which). */
const INDEXABLE_GUIDE_SLUGS = getIndexableLicenseGuideSlugs();
const guideReviewedAt = (slug: string): string => getLicenseGuideReviewedAt(slug.replace(/^np-license-/, ''));
const INDEXABLE_GUIDE_ROWS = INDEXABLE_GUIDE_SLUGS.map((slug) => ({ slug, updated_at: guideReviewedAt(slug) }));
/** A guide that renders noindex today, or null once every state is verified. */
const NOINDEX_GUIDE_SLUG = LICENSE_GUIDE_STATES.map((s) => s.slug).find((slug) => !isBlogSlugIndexable(slug)) ?? null;
/** One day after the latest of 2026-09-30 and every indexable guide's review date. */
const NOINDEX_GUIDE_UPDATED_AT = new Date(
    Math.max(Date.parse('2026-09-30T00:00:00.000Z'), ...INDEXABLE_GUIDE_ROWS.map((row) => Date.parse(row.updated_at))) + 86_400_000,
).toISOString();

function mockPrimaryInventory(): void {
    vi.mocked(prisma.job.count).mockResolvedValue(10 as never);
    vi.mocked(prisma.job.findFirst).mockResolvedValue({ updatedAt: WRITE_STAMP } as never);
    vi.mocked(prisma.job.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.job.aggregate).mockResolvedValue({ _max: { contentChangedAt: CONTENT, createdAt: CREATED } } as never);
    vi.mocked(prisma.job.groupBy).mockImplementation((async (args: MaxArgs) => {
        const by = [...(args.by ?? [])].join(',');
        if (by === 'state') {
            return [
                { state: 'Rhode Island', _count: { state: 7 }, _max: { contentChangedAt: RI_CONTENT, createdAt: CREATED } },
                { state: 'Texas', _count: { state: 2 }, _max: { contentChangedAt: null, createdAt: CREATED } },
            ];
        }
        if (by === 'companyId') return [{ companyId: 'c1', _max: { contentChangedAt: COMPANY_CONTENT, createdAt: CREATED } }];
        return [];
    }) as never);
    vi.mocked(prisma.company.findMany).mockResolvedValue([
        // "MultiCare" and "Multicare" share the display slug "multicare";
        // the profile serves the row with more live jobs.
        { id: 'c1', name: 'MultiCare', normalizedName: 'multi-care', _count: { jobs: 9 } },
        { id: 'c2', name: 'Multicare', normalizedName: 'multicare', _count: { jobs: 8 } },
    ] as never);
    prismaMock.pseoStats.findMany.mockResolvedValue([
        { categorySlug: 'remote', totalJobs: 8, distinctEmployers: 4, indexable: true, updatedAt: WRITE_STAMP },
    ]);
    vi.mocked(loadStateHubVerdicts).mockResolvedValue(new Map([
        ['Rhode Island', verdict('Rhode Island', 'rhode-island', true)],
        ['Texas', verdict('Texas', 'texas', false)],
    ]));
    vi.mocked(getPublishableSalaryGuideStates).mockResolvedValue(new Set(['Rhode Island']));
    vi.mocked(getIndexableSalarySpecialtySlugs).mockResolvedValue(['family-practice']);
    vi.mocked(getAllPublishedSlugs).mockResolvedValue([
        { slug: 'post-a', updated_at: '2026-09-20T00:00:00.000Z' },
        { slug: 'post-b', updated_at: '2026-09-25T06:00:00.000Z' },
        // What the real function returns: every license guide not taken down,
        // dated by its review. Only the indexable ones are listed.
        ...INDEXABLE_GUIDE_ROWS,
        // A noindexed license guide, dated after every other row, so a test
        // catches it if it is ever listed or counted. Which guides are
        // noindexed follows lib/license-guide-facts.ts (owner decision 4).
        ...(NOINDEX_GUIDE_SLUG ? [{ slug: NOINDEX_GUIDE_SLUG, updated_at: NOINDEX_GUIDE_UPDATED_AT }] : []),
    ]);
}

beforeEach(() => {
    vi.clearAllMocks();
});

/* ─── 1. helpers ───────────────────────────────────────────────────────── */

describe('lastmod helpers', () => {
    it('latestOf keeps the newest valid date and skips missing and invalid ones', () => {
        expect(latestOf(null, undefined, new Date('nope'))).toBeNull();
        expect(latestOf(CREATED, CONTENT, null)).toEqual(CONTENT);
    });

    it('a job is dated by its content change, or by createdAt before the column reached it', () => {
        expect(jobContentDate({ contentChangedAt: CONTENT, createdAt: CREATED })).toEqual(CONTENT);
        expect(jobContentDate({ contentChangedAt: null, createdAt: CREATED })).toEqual(CREATED);
        expect(jobContentDate(undefined)).toBeNull();
    });

    it('code-authored pages carry a real calendar day, and unknown pages none', () => {
        // While the promo runs, so every page is dated by its copy alone.
        for (const [pagePath, day] of Object.entries(PAGE_CONTENT_DATES)) {
            expect(day, pagePath).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            expect(pageContentDate(pagePath, PROMO_RUNNING)?.toISOString().slice(0, 10), pagePath).toBe(day);
        }
        expect(pageContentDate('/not-a-page', PROMO_RUNNING)).toBeUndefined();
        expect(newestPageContentDate(PROMO_RUNNING)?.toISOString().slice(0, 10)).toBe(Object.values(PAGE_CONTENT_DATES).sort().pop());
    });

    it('2.1: the promo switch covers exactly the pages whose copy follows the promo clock', () => {
        expect([...PROMO_SWITCH_PATHS].sort()).toEqual([...PROMO_SWITCH_PAGES].sort());
        // Every comparison page states our price in its capability table.
        for (const pagePath of COMPARE_PAGE_PATHS) expect(PROMO_SWITCH_PATHS.has(pagePath), pagePath).toBe(true);
        // The hub renders only titles and descriptions, so its copy does not switch.
        expect(PROMO_SWITCH_PATHS.has(COMPARE_HUB_PATH)).toBe(false);
        expect(promoSwitchDate(LAST_PROMO_MS)).toBeNull();
        expect(promoSwitchDate(SWITCH)).toEqual(SWITCH);
        expect(promoSwitchDate(AFTER_SWITCH)).toEqual(SWITCH);
    });

    it('2.1: up to the last promo millisecond every page keeps its copy date, the switch pages included', () => {
        for (const pagePath of new Set([...Object.keys(PAGE_CONTENT_DATES), ...PROMO_SWITCH_PATHS])) {
            const day = PAGE_CONTENT_DATES[pagePath];
            const expected = day ? new Date(`${day}T00:00:00.000Z`) : undefined;
            expect(pageContentDate(pagePath, LAST_PROMO_MS), pagePath).toEqual(expected);
        }
        expect(newestPageContentDate(LAST_PROMO_MS)).toEqual(newestPageContentDate(PROMO_RUNNING));
    });

    it('2.1: from config.promoEndsAt a switch page is dated no earlier than the switch; every other page keeps its copy date', () => {
        for (const at of [SWITCH, AFTER_SWITCH]) {
            for (const pagePath of PROMO_SWITCH_PATHS) {
                // Every copy date predates the switch, so the switch dates them all.
                expect(pageContentDate(pagePath, at), pagePath).toEqual(SWITCH);
            }
            for (const [pagePath, day] of Object.entries(PAGE_CONTENT_DATES)) {
                if (PROMO_SWITCH_PATHS.has(pagePath)) continue;
                expect(pageContentDate(pagePath, at), pagePath).toEqual(new Date(`${day}T00:00:00.000Z`));
            }
            expect(newestPageContentDate(at)).toEqual(SWITCH);
            expect(pageContentDate('/not-a-page', at)).toBeUndefined();
        }
        // Every comparison page has a copy date of its own now (the AANP page
        // had none until its price sentence was corrected), and the switch
        // still dates each of them once it has passed.
        for (const pagePath of COMPARE_PAGE_PATHS) {
            const copyDate = new Date(`${PAGE_CONTENT_DATES[pagePath]}T00:00:00.000Z`);
            expect(pageContentDate(pagePath, LAST_PROMO_MS), pagePath).toEqual(copyDate);
            expect(copyDate.getTime(), pagePath).toBeLessThan(SWITCH.getTime());
            expect(pageContentDate(pagePath, SWITCH), pagePath).toEqual(SWITCH);
        }
    });

    it('2.1: withPromoSwitch raises a listing date only once the switch has passed, and never invents one', () => {
        const later = new Date(SWITCH.getTime() + 86_400_000);
        expect(withPromoSwitch(CONTENT, LAST_PROMO_MS)).toEqual(CONTENT);
        expect(withPromoSwitch(CONTENT, SWITCH)).toEqual(SWITCH);
        expect(withPromoSwitch(later, AFTER_SWITCH)).toEqual(later);
        // An unread date stays unread: the switch is a lower bound, not a content date.
        expect(withPromoSwitch(undefined, AFTER_SWITCH)).toBeUndefined();
        expect(withPromoSwitch(null, AFTER_SWITCH)).toBeUndefined();
        expect(withPromoSwitch(new Date('nope'), AFTER_SWITCH)).toBeUndefined();
    });

    it('every page carries the ship day of the last change to its copy, and no other page moved', () => {
        // The plain copy pass and the content release (2026-10-13) edited
        // what every dated page says except three (see the note above
        // PAGE_CONTENT_DATES): reworded UI copy and removed explanatory text;
        // new tool titles, H1s and descriptions; the job seeker hero and
        // guides; the full practice quick answer; the 2025 to 2035 growth
        // figure, the HRSA floor, the stats review date and the certifying
        // body names. The security and register batch then changed three
        // more pages, the register follow-ups three tool breadcrumbs, and the
        // 2027 re-price the eight pages that print the ladder, the plan or
        // the renewal price, and the guides store its own pages and ten more.
        // Pinning every entry makes a partial move fail, and a blanket move too.
        const groups = [UNTOUCHED_PAGE_DATES, SECURITY_BATCH_PAGES, FOLLOW_UPS_PAGES, PRICING_RELEASE_PAGES, AI_APPS_RELEASE_PAGES, GUIDES_RELEASE_PAGES, GUIDES_UPDATE_PAGES, DEFINITION_GUIDES_PAGES, CONNECTOR_REBUILD_PAGES, SALARY_BUILD_PAGES, TOOLS_SUITE_PAGES, SEO_AEO_PASS_PAGES, DEA_FINAL_RULE_PAGES, ANSWER_FIRST_ROUND_2_PAGES, RANK_AUDIT_TEMPLATES_PAGES, RANK_ONE_BUILD_PAGES, ANSWER_PAGES, EMAIL_CHAINS_PAGES, ANALYTICS_WORDING_PAGES, TOP_FIVE_REFRESH_PAGES, PHONE_CALLS_PAGES, GUIDE_SALES_CHANGES_PAGES];
        for (const group of groups) {
            const pages = Array.isArray(group) ? group : Object.keys(group);
            expect(pages.filter((pagePath) => !(pagePath in PAGE_CONTENT_DATES))).toEqual([]);
        }
        // No page sits in two release groups.
        const grouped = [
            ...SECURITY_BATCH_PAGES,
            ...FOLLOW_UPS_PAGES,
            ...PRICING_RELEASE_PAGES,
            ...AI_APPS_RELEASE_PAGES,
            ...GUIDES_RELEASE_PAGES,
            ...GUIDES_UPDATE_PAGES,
            ...DEFINITION_GUIDES_PAGES,
            ...CONNECTOR_REBUILD_PAGES,
            ...SALARY_BUILD_PAGES,
            ...TOOLS_SUITE_PAGES,
            ...SEO_AEO_PASS_PAGES,
            ...DEA_FINAL_RULE_PAGES,
            ...ANSWER_FIRST_ROUND_2_PAGES,
            ...RANK_AUDIT_TEMPLATES_PAGES,
            ...RANK_ONE_BUILD_PAGES,
            ...ANSWER_PAGES,
            ...EMAIL_CHAINS_PAGES,
            ...ANALYTICS_WORDING_PAGES,
            ...TOP_FIVE_REFRESH_PAGES,
            ...PHONE_CALLS_PAGES,
            ...GUIDE_SALES_CHANGES_PAGES,
            ...Object.keys(UNTOUCHED_PAGE_DATES),
        ];
        expect(new Set(grouped).size).toBe(grouped.length);
        for (const [pagePath, day] of Object.entries(PAGE_CONTENT_DATES)) {
            const expected = GUIDE_SALES_CHANGES_PAGES.includes(pagePath)
                ? GUIDE_SALES_CHANGES_DAY
                : PHONE_CALLS_PAGES.includes(pagePath)
                ? PHONE_CALLS_DAY
                : TOP_FIVE_REFRESH_PAGES.includes(pagePath)
                ? TOP_FIVE_REFRESH_DAY
                : ANALYTICS_WORDING_PAGES.includes(pagePath)
                ? ANALYTICS_WORDING_DAY
                : EMAIL_CHAINS_PAGES.includes(pagePath)
                ? EMAIL_CHAINS_DAY
                : ANSWER_PAGES.includes(pagePath)
                ? ANSWER_PAGES_DAY
                : RANK_AUDIT_TEMPLATES_PAGES.includes(pagePath)
                ? RANK_AUDIT_TEMPLATES_DAY
                : RANK_ONE_BUILD_PAGES.includes(pagePath)
                ? RANK_ONE_BUILD_DAY
                : ANSWER_FIRST_ROUND_2_PAGES.includes(pagePath)
                ? ANSWER_FIRST_ROUND_2_DAY
                : SEO_AEO_PASS_PAGES.includes(pagePath)
                ? SEO_AEO_PASS_DAY
                : DEA_FINAL_RULE_PAGES.includes(pagePath)
                ? DEA_FINAL_RULE_DAY
                : TOOLS_SUITE_PAGES.includes(pagePath)
                ? TOOLS_SUITE_DAY
                : SALARY_BUILD_PAGES.includes(pagePath)
                ? SALARY_BUILD_DAY
                : DEFINITION_GUIDES_PAGES.includes(pagePath)
                ? DEFINITION_GUIDES_DAY
                : CONNECTOR_REBUILD_PAGES.includes(pagePath)
                ? CONNECTOR_REBUILD_DAY
                : GUIDES_UPDATE_PAGES.includes(pagePath)
                ? GUIDES_UPDATE_DAY
                : GUIDES_RELEASE_PAGES.includes(pagePath)
                ? GUIDES_RELEASE_DAY
                : AI_APPS_RELEASE_PAGES.includes(pagePath)
                ? AI_APPS_RELEASE_DAY
                : PRICING_RELEASE_PAGES.includes(pagePath)
                ? PRICING_RELEASE_DAY
                : FOLLOW_UPS_PAGES.includes(pagePath)
                    ? FOLLOW_UPS_DAY
                    : SECURITY_BATCH_PAGES.includes(pagePath)
                        ? SECURITY_BATCH_DAY
                        : UNTOUCHED_PAGE_DATES[pagePath] ?? CONTENT_RELEASE_DAY;
            expect(day, pagePath).toBe(expected);
        }
    });

    it('analytics wording: /security and /sub-processors carry the ship day, and each "Last updated" line says the same day', () => {
        // Both print the ISO day. /privacy moved on to calls from employers (below).
        for (const pagePath of ANALYTICS_WORDING_PAGES) {
            expect(PAGE_CONTENT_DATES[pagePath], pagePath).toBe(ANALYTICS_WORDING_DAY);
            const source = fs.readFileSync(path.join(ROOT, `app${pagePath}/page.tsx`), 'utf8');
            expect(source, pagePath).toMatch(new RegExp(`Last updated:\\s*${ANALYTICS_WORDING_DAY}\\s*</p>`));
        }
    });

    it('calls from employers: /privacy carries the ship day, and its "Last updated" line says the same day', () => {
        // The privacy policy prints the long form.
        const longDay = new Date(`${PHONE_CALLS_DAY}T00:00:00.000Z`).toLocaleDateString('en-US', {
            year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
        });
        for (const pagePath of PHONE_CALLS_PAGES) {
            expect(PAGE_CONTENT_DATES[pagePath], pagePath).toBe(PHONE_CALLS_DAY);
            const source = fs.readFileSync(path.join(ROOT, `app${pagePath}/page.tsx`), 'utf8');
            expect(source, pagePath).toMatch(new RegExp(`Last updated:\\s*${longDay}\\s*</p>`));
        }
    });

    it('2027 re-price: /terms carries the ship day, and its "Last updated" line says the same day', () => {
        expect(PAGE_CONTENT_DATES['/terms']).toBe(PRICING_RELEASE_DAY);
        const longDay = new Date(`${PRICING_RELEASE_DAY}T00:00:00.000Z`).toLocaleDateString('en-US', {
            year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
        });
        expect(fs.readFileSync(path.join(ROOT, 'app/terms/page.tsx'), 'utf8')).toContain(`Last updated: ${longDay}</p>`);
        // /terms does not follow the promo clock, so the switch never dates it.
        expect(PROMO_SWITCH_PATHS.has('/terms')).toBe(false);
        for (const at of [PROMO_RUNNING, AFTER_SWITCH]) {
            expect(pageContentDate('/terms', at)).toEqual(new Date(`${PRICING_RELEASE_DAY}T00:00:00.000Z`));
        }
    });

    it('content release: /for-programs carries its ship day, and /resources the top five refresh, on both sides of the promo end', () => {
        // Both print post titles served from code (lib/blog.ts). The content
        // release added ten posts and retitled the two education guides, so
        // the article grids and the program guide card changed that day.
        // /resources then gained the Complete Library card (2026-11-07), the two definition guide cards (2026-11-23),
        // the answer page cards and link (2026-12-07), and its CollectionPage JSON-LD the refreshed guide titles (2026-12-16).
        for (const [pagePath, day] of [['/for-programs', CONTENT_RELEASE_DAY], ['/resources', TOP_FIVE_REFRESH_DAY]] as const) {
            expect(PAGE_CONTENT_DATES[pagePath], pagePath).toBe(day);
            // Neither page's copy follows the promo clock (the guide card
            // prints no price), so the switch never dates it: the copy date
            // stands on both sides of the promo end.
            expect(PROMO_SWITCH_PATHS.has(pagePath), pagePath).toBe(false);
            for (const at of [PROMO_RUNNING, AFTER_SWITCH]) {
                expect(pageContentDate(pagePath, at), pagePath).toEqual(new Date(`${day}T00:00:00.000Z`));
            }
        }
    });

    it('answer pages: each new guide carries the day it prints as its "Updated" date', () => {
        for (const guide of ANSWER_PAGES_GUIDES) {
            expect(guide.dateModified, guide.path).toBe(ANSWER_PAGES_DAY);
            expect(PAGE_CONTENT_DATES[guide.path], guide.path).toBe(guide.dateModified);
            expect(PROMO_SWITCH_PATHS.has(guide.path), guide.path).toBe(false);
        }
    });

    it('top five refresh: each refreshed guide carries the day it prints as its "Updated" date', () => {
        for (const guide of TOP_FIVE_REFRESH_GUIDES) {
            expect(guide.dateModified, guide.path).toBe(TOP_FIVE_REFRESH_DAY);
            expect(PAGE_CONTENT_DATES[guide.path], guide.path).toBe(guide.dateModified);
            expect(PROMO_SWITCH_PATHS.has(guide.path), guide.path).toBe(false);
        }
    });

    it('guides store: the store and its product pages carry 2026-12-17 on both sides of the promo end', () => {
        for (const pagePath of ['/guides', '/guides/[slug]']) {
            expect(PAGE_CONTENT_DATES[pagePath], pagePath).toBe(GUIDE_SALES_CHANGES_DAY);
            expect(PROMO_SWITCH_PATHS.has(pagePath), pagePath).toBe(false);
            for (const at of [LAST_PROMO_MS, AFTER_SWITCH]) {
                expect(pageContentDate(pagePath, at), pagePath).toEqual(new Date(`${GUIDE_SALES_CHANGES_DAY}T00:00:00.000Z`));
            }
        }
    });

    it('guide sales changes: the four tools carry the ship day, and the specialty finder keeps its printed editorial day', () => {
        for (const pagePath of GUIDE_SALES_CHANGES_PAGES.filter((page) => page.startsWith('/tools/'))) {
            expect(PAGE_CONTENT_DATES[pagePath], pagePath).toBe(GUIDE_SALES_CHANGES_DAY);
            // Each carries the link card that changed its copy.
            expect(fs.readFileSync(path.join(ROOT, `app${pagePath}/page.tsx`), 'utf8'), pagePath).toContain('<GuidePromo');
        }
        expect(SPECIALTY_FINDER_COPY_UPDATED).toBe('2026-12-04');
        expect(SPECIALTY_FINDER_COPY_UPDATED < GUIDE_SALES_CHANGES_DAY).toBe(true);
    });

    it('2027 re-price: all three comparison pages carry its ship day, and the promo switch still dates them afterwards', () => {
        // All three state our price in their capability table and pricing
        // copy (lib/compare-data.ts), which the re-price changed: the new
        // ladder, and no Employer plan. COMPARE_REVIEW_DATE did not move:
        // nobody re-checked the competitor claims.
        for (const pagePath of COMPARE_PAGE_PATHS) {
            expect(PRICING_RELEASE_PAGES, pagePath).toContain(pagePath);
            expect(PAGE_CONTENT_DATES[pagePath], pagePath).toBe(PRICING_RELEASE_DAY);
            expect(pageContentDate(pagePath, PROMO_RUNNING), pagePath).toEqual(new Date(`${PRICING_RELEASE_DAY}T00:00:00.000Z`));
            // Its price statements still switch at the promo end, which dates it afterwards.
            expect(pageContentDate(pagePath, AFTER_SWITCH), pagePath).toEqual(SWITCH);
        }
        expect(new Date(`${PRICING_RELEASE_DAY}T00:00:00.000Z`).getTime()).toBeGreaterThan(new Date(COMPARE_REVIEW_DATE).getTime());
    });

    it('rank audit B19: the /compare hub carries its last copy change, on both sides of the promo end', () => {
        // The plain copy pass retitled the hub, removed its hero line and
        // rewrote its method bullets (app/compare/page.tsx), and the rank
        // audit round made its title absolute. Both are later than the claims
        // review, and COMPARE_REVIEW_DATE did not move: nobody re-checked the
        // claims.
        const copyDate = new Date(`${RANK_AUDIT_TEMPLATES_DAY}T00:00:00.000Z`);
        expect(PAGE_CONTENT_DATES[COMPARE_HUB_PATH]).toBe(RANK_AUDIT_TEMPLATES_DAY);
        expect(copyDate.getTime()).toBeGreaterThan(new Date(COMPARE_REVIEW_DATE).getTime());
        // The hub prints no price, so its copy does not follow the promo
        // clock and the switch never dates it.
        expect(PROMO_SWITCH_PATHS.has(COMPARE_HUB_PATH)).toBe(false);
        for (const at of [PROMO_RUNNING, AFTER_SWITCH]) {
            expect(pageContentDate(COMPARE_HUB_PATH, at)).toEqual(copyDate);
        }
    });

    it('lastmodTag emits a W3C datetime, or nothing for a missing date', () => {
        expect(lastmodTag(CONTENT)).toBe(`\n    <lastmod>${CONTENT.toISOString()}</lastmod>`);
        expect(lastmodTag(null)).toBe('');
    });

    it('listing lastmods stop querying past the cap, leaving the rest undated', async () => {
        vi.mocked(prisma.job.aggregate).mockResolvedValue({ _max: { contentChangedAt: CONTENT, createdAt: CREATED } } as never);
        const keys = Array.from({ length: LISTING_LASTMOD_QUERY_CAP + 2 }, () => ({
            type: 'category-city' as const,
            categorySlug: 'remote',
            locationSlug: 'new-york-ny',
        }));
        const dates = await listingContentDates(keys);
        expect(vi.mocked(prisma.job.aggregate)).toHaveBeenCalledTimes(LISTING_LASTMOD_QUERY_CAP);
        expect(dates.slice(0, LISTING_LASTMOD_QUERY_CAP).every((d) => d?.getTime() === CONTENT.getTime())).toBe(true);
        expect(dates.slice(LISTING_LASTMOD_QUERY_CAP)).toEqual([null, null]);
    });
});

/* ─── 2. jobs batch ────────────────────────────────────────────────────── */

/**
 * The job batch reads its rows, then screens them for stub descriptions
 * (GFJ-04, app/api/sitemaps/job-batches.ts) in a second read that selects
 * the description. Every row here carries a full description.
 */
function mockJobBatchRows(rows: ReadonlyArray<{ id: string; title: string }>): void {
    const fullDescription = 'Provide primary care to adult and pediatric patients in a busy outpatient clinic, '
        + 'including assessment, diagnosis, treatment planning and patient education, with a supportive team.';
    vi.mocked(prisma.job.findMany).mockImplementation((async (args: { select?: Record<string, boolean> }) =>
        args.select?.description
            ? rows.map((row) => ({ id: row.id, title: row.title, description: fullDescription }))
            : rows) as never);
}

describe('/api/sitemaps/jobs/[batch] dates each job by its content (GFJ-10)', () => {
    async function jobsXml(): Promise<Response> {
        return jobsSitemapGET(new Request('http://localhost/api/sitemaps/jobs/0'), { params: Promise.resolve({ batch: '0' }) });
    }

    it('emits contentChangedAt, or createdAt for a row the column has not reached; no changefreq or priority', async () => {
        vi.mocked(prisma.job.count).mockResolvedValue(2 as never);
        const rows = [
            { id: '11111111-1111-1111-1111-111111111111', title: 'Family NP', slug: 'family-np-1', contentChangedAt: CONTENT, createdAt: CREATED, updatedAt: WRITE_STAMP },
            { id: '22222222-2222-2222-2222-222222222222', title: 'Psych NP', slug: 'psych-np-2', contentChangedAt: null, createdAt: CREATED, updatedAt: WRITE_STAMP },
        ];
        mockJobBatchRows(rows);
        const response = await jobsXml();
        const xml = await response.text();
        expect(xml).toContain(`<loc>${BASE}/jobs/family-np-1</loc>\n    <lastmod>${CONTENT.toISOString()}</lastmod>`);
        expect(xml).toContain(`<loc>${BASE}/jobs/psych-np-2</loc>\n    <lastmod>${CREATED.toISOString()}</lastmod>`);
        expect(xml).not.toContain(WRITE_STAMP.toISOString());
        expect(xml).not.toContain('<changefreq>');
        expect(xml).not.toContain('<priority>');
        expect(response.headers.get('Cache-Control')).toBe(SITEMAP_CACHE_CONTROL);
        const select = (vi.mocked(prisma.job.findMany).mock.calls[0][0] as { select: Record<string, boolean> }).select;
        expect(select).toMatchObject({ contentChangedAt: true, createdAt: true });
        expect(select).not.toHaveProperty('updatedAt');
    });
});

/* ─── 3. cities batch ──────────────────────────────────────────────────── */

describe('/api/sitemaps/cities/[batch] dates each page from the jobs it lists (CS-02)', () => {
    beforeEach(() => {
        vi.mocked(prisma.$queryRaw).mockImplementation((async (_strings: TemplateStringsArray, ...values: unknown[]) =>
            values[0] === 'category-city'
                ? [{ categorySlug: 'remote', locationSlug: 'new-york-ny', totalJobs: 6, distinctEmployers: 3, indexable: true, updatedAt: WRITE_STAMP }]
                : []) as never);
    });

    async function citiesXml(): Promise<{ xml: string; response: Response }> {
        const response = await citiesSitemapGET(new Request('http://localhost/api/sitemaps/cities/0'), { params: Promise.resolve({ batch: '0' }) });
        return { xml: await response.text(), response };
    }

    it('reads the newest content date over the page own bucket, never PseoStats.updatedAt', async () => {
        vi.mocked(prisma.job.aggregate).mockResolvedValue({ _max: { contentChangedAt: CONTENT, createdAt: CREATED } } as never);
        const { xml, response } = await citiesXml();
        expect(xml).toContain(`<loc>${BASE}/jobs/remote/city/new-york-ny</loc>\n    <lastmod>${CONTENT.toISOString()}</lastmod>`);
        expect(xml).not.toContain(WRITE_STAMP.toISOString().slice(0, 10));
        expect(xml).not.toContain('<changefreq>');
        expect(response.headers.get('Cache-Control')).toBe(SITEMAP_CACHE_CONTROL);
        // The bucket is the category x city template's own clause, inside the canonical predicate.
        const where = (vi.mocked(prisma.job.aggregate).mock.calls[0][0] as { where: { AND: unknown[] } }).where;
        expect(where.AND[1]).toEqual(ALL_CATEGORY_CONFIGS.remote.buildWhere('New York', 'New York'));
        // A stable row order keeps every URL in its batch between requests.
        const sql = (vi.mocked(prisma.$queryRaw).mock.calls[0][0] as unknown as TemplateStringsArray).join('?');
        expect(sql).toContain('ORDER BY "categorySlug", "locationSlug"');
    });

    it('an unreadable content date leaves the URL listed but undated', async () => {
        vi.mocked(prisma.job.aggregate).mockRejectedValue(new Error('db blip'));
        const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const { xml } = await citiesXml();
        errors.mockRestore();
        expect(xml).toContain(`<loc>${BASE}/jobs/remote/city/new-york-ny</loc>\n  </url>`);
        expect(xml).not.toContain('<lastmod>');
    });
});

/* ─── 4. sitemap index ─────────────────────────────────────────────────── */

describe('/api/sitemaps/index dates each child by the newest lastmod inside it', () => {
    const lastmodOf = (xml: string, loc: string): string | null =>
        xml.match(new RegExp(`<loc>${loc.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}</loc>(?:\\s*<lastmod>([^<]+)</lastmod>)?`))?.[1] ?? null;

    beforeEach(() => {
        pinClock(PROMO_RUNNING);
        vi.mocked(prisma.$queryRaw).mockImplementation((async (_strings: TemplateStringsArray, ...values: unknown[]) =>
            values[0] === 'category-city'
                ? [{ categorySlug: 'remote', locationSlug: 'new-york-ny', totalJobs: 6, distinctEmployers: 3, indexable: true }]
                : []) as never);
        vi.mocked(prisma.job.count).mockResolvedValue(600 as never);
        vi.mocked(prisma.job.findFirst).mockResolvedValue({ updatedAt: WRITE_STAMP } as never);
        vi.mocked(prisma.job.aggregate).mockResolvedValue({ _max: { contentChangedAt: CONTENT, createdAt: CREATED } } as never);
        // The jobs child is dated from the rows its batch lists.
        mockJobBatchRows([
            { id: '11111111-1111-1111-1111-111111111111', title: 'Family NP', slug: 'family-np-1', contentChangedAt: CONTENT, createdAt: CREATED },
        ] as never);
        // A noindexed guide is not in /sitemap.xml, so it cannot date it. Which
        // guides are noindexed follows lib/license-guide-facts.ts (owner
        // decision 4), so the fixture picks one that is noindexed now.
        const noindexedGuide = LICENSE_GUIDE_STATES.map((s) => s.slug).find((slug) => !isBlogSlugIndexable(slug));
        vi.mocked(getAllPublishedSlugs).mockResolvedValue([
            { slug: 'post-a', updated_at: '2026-09-20T00:00:00.000Z' },
            ...(noindexedGuide ? [{ slug: noindexedGuide, updated_at: '2026-10-05T00:00:00.000Z' }] : []),
        ]);
    });

    it('the jobs and cities children carry their newest content date; the primary child the newest of its sources', async () => {
        const response = await sitemapIndexGET();
        const xml = await response.text();
        const newestPrimary = latestOf(CONTENT, new Date('2026-09-20T00:00:00.000Z'), newestPageContentDate());
        expect(lastmodOf(xml, `${BASE}/sitemap.xml`)).toBe(newestPrimary!.toISOString());
        expect(lastmodOf(xml, `${BASE}/api/sitemaps/jobs/0`)).toBe(CONTENT.toISOString());
        expect(lastmodOf(xml, `${BASE}/api/sitemaps/cities/0`)).toBe(CONTENT.toISOString());
        expect(xml).not.toContain(WRITE_STAMP.toISOString());
        expect(xml).not.toContain('2026-10-05');
        expect(response.headers.get('Cache-Control')).toBe(SITEMAP_CACHE_CONTROL);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('a newer listed blog post dates the primary child', async () => {
        // Derived, not literal: the post only proves the point while it is
        // newer than every other source the primary child reads (the jobs'
        // CONTENT stamp and the page copy dates, which move to the ship day
        // each release). A hard-coded day silently stops testing anything
        // once a release day passes it.
        const newest = latestOf(CONTENT, newestPageContentDate(PROMO_RUNNING))!;
        const newer = new Date(newest.getTime() + 24 * 60 * 60 * 1000).toISOString();
        vi.mocked(getAllPublishedSlugs).mockResolvedValue([{ slug: 'post-new', updated_at: newer }]);
        const xml = await (await sitemapIndexGET()).text();
        expect(lastmodOf(xml, `${BASE}/sitemap.xml`)).toBe(newer);
    });

    it('2.1: once the promo has ended, the primary child is dated no earlier than the switch its pages made', async () => {
        // Jobs (CONTENT) and the blog (2026-09-20) are older than the switch.
        vi.setSystemTime(LAST_PROMO_MS);
        const before = await (await sitemapIndexGET()).text();
        expect(lastmodOf(before, `${BASE}/sitemap.xml`)).toBe(latestOf(CONTENT, newestPageContentDate(PROMO_RUNNING))!.toISOString());
        vi.setSystemTime(AFTER_SWITCH);
        const after = await (await sitemapIndexGET()).text();
        expect(lastmodOf(after, `${BASE}/sitemap.xml`)).toBe(SWITCH.toISOString());
        // The other children list no switch page, so their dates do not move.
        expect(lastmodOf(after, `${BASE}/api/sitemaps/jobs/0`)).toBe(CONTENT.toISOString());
        expect(lastmodOf(after, `${BASE}/api/sitemaps/cities/0`)).toBe(CONTENT.toISOString());
    });

    it('an unreadable content date omits the lastmod, never guesses "today", and does not degrade the index', async () => {
        vi.mocked(prisma.job.aggregate).mockRejectedValue(new Error('db blip'));
        vi.mocked(prisma.job.findMany).mockRejectedValue(new Error('db blip'));
        const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const response = await sitemapIndexGET();
        const xml = await response.text();
        errors.mockRestore();
        expect(xml).toContain(`<loc>${BASE}/sitemap.xml</loc>`);
        expect(xml).toContain(`<loc>${BASE}/api/sitemaps/jobs/0</loc>`);
        expect(xml).not.toContain('<lastmod>');
        expect(response.headers.get('Cache-Control')).toBe(SITEMAP_CACHE_CONTROL);
    });
});

/* ─── 5. primary sitemap ───────────────────────────────────────────────── */

describe('/sitemap.xml dates from content and agrees with the page robots', () => {
    beforeEach(() => {
        pinClock(PROMO_RUNNING);
        mockPrimaryInventory();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const byUrl = async () => new Map((await sitemap()).map((entry) => [entry.url, entry]));

    it('listing pages carry the newest content date among their jobs', async () => {
        const entries = await byUrl();
        expect(entries.get(BASE)?.lastModified).toEqual(CONTENT);
        expect(entries.get(`${BASE}/jobs`)?.lastModified).toEqual(CONTENT);
        expect(entries.get(`${BASE}/jobs/remote`)?.lastModified).toEqual(CONTENT);
        expect(entries.get(`${BASE}/jobs/state/rhode-island`)?.lastModified).toEqual(RI_CONTENT);
    });

    it('never asks for a write timestamp', async () => {
        await sitemap();
        const maxArgs = [...vi.mocked(prisma.job.groupBy).mock.calls, ...vi.mocked(prisma.job.aggregate).mock.calls]
            .map((call) => (call[0] as MaxArgs)._max)
            .filter(Boolean);
        expect(maxArgs.length).toBeGreaterThanOrEqual(5);
        for (const max of maxArgs) expect(max).toEqual({ contentChangedAt: true, createdAt: true });
        expect(vi.mocked(prisma.job.findFirst)).not.toHaveBeenCalled();
    });

    it('/blog is dated by its newest listed post or indexable guide; a noindexed guide is neither listed nor counted', async () => {
        const entries = await byUrl();
        const newestListed = latestOf(
            new Date('2026-09-25T06:00:00.000Z'),
            ...INDEXABLE_GUIDE_SLUGS.map((slug) => new Date(guideReviewedAt(slug))),
        );
        expect(entries.get(`${BASE}/blog`)?.lastModified).toEqual(newestListed);
        expect(entries.get(`${BASE}/blog`)?.lastModified).not.toEqual(new Date(NOINDEX_GUIDE_UPDATED_AT));
        if (NOINDEX_GUIDE_SLUG) expect(entries.has(`${BASE}/blog/${NOINDEX_GUIDE_SLUG}`)).toBe(false);
    });

    it('an indexable guide is dated by its review, or by a later synced row', async () => {
        const [first] = INDEXABLE_GUIDE_SLUGS;
        expect(first).toBeDefined();
        const later = new Date(Date.parse(guideReviewedAt(first)) + 86_400_000).toISOString();
        vi.mocked(getAllPublishedSlugs).mockResolvedValue(
            INDEXABLE_GUIDE_ROWS.map((row) => (row.slug === first ? { slug: first, updated_at: later } : row)),
        );
        const entries = await byUrl();
        expect(entries.get(`${BASE}/blog/${first}`)?.lastModified).toEqual(new Date(later));
        for (const slug of INDEXABLE_GUIDE_SLUGS.slice(1, 4)) {
            expect(entries.get(`${BASE}/blog/${slug}`)?.lastModified, slug).toEqual(new Date(guideReviewedAt(slug)));
        }
    });

    it('an indexable guide an editor took down (missing from getAllPublishedSlugs) is not listed', async () => {
        const [takenDown, ...live] = INDEXABLE_GUIDE_SLUGS;
        expect(takenDown).toBeDefined();
        vi.mocked(getAllPublishedSlugs).mockResolvedValue([
            { slug: 'post-a', updated_at: '2026-09-20T00:00:00.000Z' },
            ...INDEXABLE_GUIDE_ROWS.filter((row) => row.slug !== takenDown),
        ]);
        const urls = [...(await byUrl()).keys()];
        expect(urls).not.toContain(`${BASE}/blog/${takenDown}`);
        const listedGuides = urls.filter((url) => url.includes('/blog/np-license-')).map((url) => url.slice(`${BASE}/blog/`.length)).sort();
        expect(listedGuides).toEqual([...live].sort());
    });

    it('an unreadable blog index keeps every indexable guide listed from the registry', async () => {
        vi.mocked(getAllPublishedSlugs).mockRejectedValue(new Error('blog_posts unreadable'));
        const urls = [...(await byUrl()).keys()];
        const listedGuides = urls.filter((url) => url.includes('/blog/np-license-')).map((url) => url.slice(`${BASE}/blog/`.length)).sort();
        expect(listedGuides).toEqual([...INDEXABLE_GUIDE_SLUGS].sort());
    });

    it('code-authored pages carry their copy date, and no entry is undated when every read succeeds', async () => {
        const entries = await sitemap();
        const map = new Map(entries.map((entry) => [entry.url, entry]));
        expect(map.get(`${BASE}/pricing`)?.lastModified).toEqual(pageContentDate('/pricing'));
        expect(map.get(`${BASE}/tools/salary-benchmark`)?.lastModified).toEqual(pageContentDate('/tools/salary-benchmark'));
        const undated = entries.filter((entry) => !entry.lastModified).map((entry) => entry.url);
        expect(undated, 'a listed page has no content date (add it to PAGE_CONTENT_DATES)').toEqual([]);
    });

    it('answer pages: each new guide is listed with its ship day', async () => {
        const entries = await byUrl();
        for (const guide of ANSWER_PAGES_GUIDES) {
            expect(entries.get(`${BASE}${guide.path}`)?.lastModified, guide.path).toEqual(new Date(`${ANSWER_PAGES_DAY}T00:00:00.000Z`));
        }
    });

    it('top five refresh: each refreshed guide is listed with the refresh day', async () => {
        const entries = await byUrl();
        for (const guide of TOP_FIVE_REFRESH_GUIDES) {
            expect(entries.get(`${BASE}${guide.path}`)?.lastModified, guide.path).toEqual(new Date(`${TOP_FIVE_REFRESH_DAY}T00:00:00.000Z`));
        }
    });

    it('content release: /for-programs is listed with its ship day and /resources with the top five refresh\'s, before and after the promo end', async () => {
        for (const at of [PROMO_RUNNING, AFTER_SWITCH]) {
            vi.setSystemTime(at);
            const entries = await byUrl();
            for (const [pagePath, day] of [['/for-programs', CONTENT_RELEASE_DAY], ['/resources', TOP_FIVE_REFRESH_DAY]] as const) {
                expect(entries.get(`${BASE}${pagePath}`)?.lastModified, pagePath).toEqual(new Date(`${day}T00:00:00.000Z`));
            }
        }
    });

    it('guides store: /guides and one page per self canonical product are listed with their last ship day, and none of the private pages', async () => {
        const entries = await byUrl();
        const shipDay = new Date(`${GUIDE_SALES_CHANGES_DAY}T00:00:00.000Z`);
        expect(entries.get(`${BASE}/guides`)?.lastModified).toEqual(shipDay);
        const listed = allProducts().filter(isSelfCanonical);
        for (const product of listed) {
            expect(entries.get(`${BASE}/guides/${product.slug}`)?.lastModified, product.slug).toEqual(new Date(`${guidePageDay(product.slug)}T00:00:00.000Z`));
        }
        // The constant and the preview data move together.
        for (const preview of Object.values(GUIDE_PREVIEWS)) expect(preview.contentDate).toBe(GUIDE_PREVIEWS_DAY);
        expect(listed.filter((product) => getGuidePreview(product.slug))).toHaveLength(Object.keys(GUIDE_PREVIEWS).length);
        // A psych edition's canonical is the sister board's page for the same guide, so it is not listed.
        for (const product of allProducts().filter((p) => !isSelfCanonical(p))) {
            expect(entries.has(`${BASE}/guides/${product.slug}`), product.slug).toBe(false);
        }
        const guideUrls = [...entries.keys()].filter((url) => url.startsWith(`${BASE}/guides`));
        expect(guideUrls).toHaveLength(listed.length + 1);
        expect(guideUrls.some((url) => /\/guides\/(?:library|success)/.test(url))).toBe(false);
    });

    it('a comparison page and the hub each carry the later of the claims review and their own copy change', async () => {
        const entries = await byUrl();
        const reviewed = new Date(COMPARE_REVIEW_DATE);
        // Each page's copy changed after the review: CQ-13 relinked the Indeed
        // and ENP Network pages, the AANP and ENP Network price sentences were
        // corrected, on 2026-10-13 all three got the moved stats review date
        // and a trimmed template, and the hub a new title, no hero line and
        // rewritten method bullets, and the 2027 re-price changed the three
        // pages' price statements. The review date is not moved for a copy
        // edit that re-checked no claim, so the copy date is what the sitemap emits.
        for (const pagePath of [COMPARE_HUB_PATH, ...COMPARE_PAGE_PATHS]) {
            expect(entries.get(`${BASE}${pagePath}`)?.lastModified, pagePath).toEqual(pageContentDate(pagePath));
            expect(pageContentDate(pagePath)!.getTime(), pagePath).toBeGreaterThan(reviewed.getTime());
        }
        // The hub prints no price, so the re-price left its date alone; its
        // last copy change is the rank audit round's absolute title.
        expect(entries.get(`${BASE}${COMPARE_HUB_PATH}`)?.lastModified).toEqual(new Date(`${RANK_AUDIT_TEMPLATES_DAY}T00:00:00.000Z`));
        expect(entries.get(`${BASE}/compare/np-hiring-vs-aanp-jobcenter`)?.lastModified)
            .toEqual(new Date(`${PRICING_RELEASE_DAY}T00:00:00.000Z`));
    });

    it('2.1: until the promo ends, no page is dated by the switch', async () => {
        vi.setSystemTime(LAST_PROMO_MS);
        const entries = await byUrl();
        for (const pagePath of ['/pricing', '/for-employers', '/faq', '/for-employers/resources', '/tools/cost-per-hire-calculator']) {
            expect(entries.get(`${BASE}${pagePath}`)?.lastModified, pagePath).toEqual(pageContentDate(pagePath, PROMO_RUNNING));
        }
        expect(entries.get(`${BASE}/compare/np-hiring-vs-aanp-jobcenter`)?.lastModified)
            .toEqual(pageContentDate('/compare/np-hiring-vs-aanp-jobcenter', PROMO_RUNNING));
        expect(entries.get(BASE)?.lastModified).toEqual(CONTENT);
        const dates = [...entries.values()].map((entry) => (entry.lastModified as Date | undefined)?.getTime());
        expect(dates).not.toContain(SWITCH.getTime());
    });

    it('2.1: from the promo end, every page whose copy switched is dated at the switch, and no other page moves', async () => {
        vi.setSystemTime(AFTER_SWITCH);
        const entries = await byUrl();
        const switched = PROMO_SWITCH_PAGES.filter((pagePath) => !pagePath.includes('['));
        for (const pagePath of switched) {
            expect(entries.get(`${BASE}${pagePath}`)?.lastModified, pagePath).toEqual(SWITCH);
        }
        const templatePages = [...entries.values()].filter((entry) => entry.url.includes('/job-description-templates/'));
        expect(templatePages.length).toBeGreaterThan(0);
        for (const entry of templatePages) expect(entry.lastModified, entry.url).toEqual(SWITCH);
        // The guides switch on the Stripe settings, not the promo clock, so the
        // store and its product pages keep their date.
        const storePages = [...entries.values()].filter((entry) => entry.url.startsWith(`${BASE}/guides`));
        expect(storePages).toHaveLength(allProducts().filter(isSelfCanonical).length + 1);
        for (const entry of storePages) {
            const slug = entry.url.slice(`${BASE}/guides/`.length);
            const day = entry.url === `${BASE}/guides` ? GUIDE_SALES_CHANGES_DAY : guidePageDay(slug);
            expect(entry.lastModified, entry.url).toEqual(new Date(`${day}T00:00:00.000Z`));
        }
        // Pages whose copy does not follow the promo clock keep their dates.
        expect(entries.get(`${BASE}/about`)?.lastModified).toEqual(pageContentDate('/about', PROMO_RUNNING));
        expect(entries.get(`${BASE}/tools/licensure-checker`)?.lastModified)
            .toEqual(pageContentDate('/tools/licensure-checker', PROMO_RUNNING));
        // The comparison hub prints no price: it keeps its copy date while its three pages switch.
        expect(entries.get(`${BASE}${COMPARE_HUB_PATH}`)?.lastModified).toEqual(pageContentDate(COMPARE_HUB_PATH, PROMO_RUNNING));
        expect(entries.get(`${BASE}/jobs`)?.lastModified).toEqual(CONTENT);
        // The homepage's employer band switched too, and its jobs (CONTENT) are older.
        expect(entries.get(BASE)?.lastModified).toEqual(SWITCH);
    });

    it('2.1: after the switch a newer job still dates the homepage, and an unread one leaves it undated', async () => {
        vi.setSystemTime(AFTER_SWITCH);
        const newerJob = new Date(SWITCH.getTime() + 30 * 60 * 1000);
        vi.mocked(prisma.job.aggregate).mockResolvedValue({ _max: { contentChangedAt: newerJob, createdAt: CREATED } } as never);
        expect((await byUrl()).get(BASE)?.lastModified).toEqual(newerJob);

        vi.mocked(prisma.job.aggregate).mockRejectedValue(new Error('db blip'));
        const entries = await byUrl();
        expect(entries.has(BASE)).toBe(true);
        expect(entries.get(BASE)?.lastModified).toBeUndefined();
        // Code-authored switch pages need no read: they still carry the switch.
        expect(entries.get(`${BASE}/pricing`)?.lastModified).toEqual(SWITCH);
    });

    it('a specialty salary page is dated by its own specialty bucket, not by the site-wide newest job', async () => {
        // Both after the template's copy date, so only the bucket read can
        // decide. Derived, not literal: the template date moves to the ship
        // day whenever a release edits the template.
        const templateDate = pageContentDate('/salary-guide/specialty/[specialty]')!;
        const siteWide = new Date(templateDate.getTime() + 20 * 60 * 60 * 1000);
        const ownBucket = new Date(templateDate.getTime() + 10 * 60 * 60 * 1000);
        const familyBucket = specialtyTagWhere('family-practice');
        vi.mocked(prisma.job.aggregate).mockImplementation((async (args: { where?: { AND?: unknown[] } }) => ({
            _max: {
                contentChangedAt: isDeepStrictEqual(args.where?.AND?.[1], familyBucket) ? ownBucket : siteWide,
                createdAt: CREATED,
            },
        })) as never);
        const entries = await byUrl();
        expect(entries.get(`${BASE}/salary-guide/specialty/family-practice`)?.lastModified).toEqual(ownBucket);
        // The hub and the home page aggregate across every job.
        expect(entries.get(`${BASE}/salary-guide/specialty`)?.lastModified).toEqual(siteWide);
        expect(entries.get(BASE)?.lastModified).toEqual(siteWide);
        // The bucket read is the canonical predicate over the page's own tag clause.
        const bucketCalls = vi.mocked(prisma.job.aggregate).mock.calls
            .map((call) => (call[0] as { where: { AND?: unknown[] } }).where)
            .filter((where) => isDeepStrictEqual(where.AND?.[1], familyBucket));
        expect(bucketCalls).toHaveLength(1);
    });

    it('a specialty salary page whose jobs predate the template rewrite carries the template copy date', async () => {
        // The default mock dates every bucket CONTENT (2026-09-26), before the template date.
        const entries = await byUrl();
        const templateDate = pageContentDate('/salary-guide/specialty/[specialty]');
        expect(templateDate!.getTime()).toBeGreaterThan(CONTENT.getTime());
        expect(entries.get(`${BASE}/salary-guide/specialty/family-practice`)?.lastModified).toEqual(templateDate);
    });

    it('fixSoon 17: every hub the shared verdict indexes is listed (Rhode Island), and no other', async () => {
        const urls = [...(await byUrl()).keys()];
        expect(urls).toContain(`${BASE}/jobs/state/rhode-island`);
        expect(urls).not.toContain(`${BASE}/jobs/state/texas`);
    });

    it('fixSoon 15: state pictures ride only on the gated state hub and salary guide entries', async () => {
        const entries = await sitemap();
        const withImages = entries.filter((entry) => (entry.images ?? []).length > 0);
        // Texas's hub stays noindex, but its salary guide now indexes on the
        // BLS state median, so that entry carries Texas's picture.
        expect(withImages.map((entry) => entry.url).sort()).toEqual([
            `${BASE}/jobs/state/rhode-island`,
            `${BASE}/salary-guide/rhode-island`,
            `${BASE}/salary-guide/texas`,
        ]);
        // Each entry names the picture its own page shows: the state hub its
        // diorama, the salary guide the island its hero draws (2026-12-08).
        for (const entry of withImages) {
            const slug = entry.url.split('/').pop() as string;
            const src = entry.url.includes('/salary-guide/') ? stateIslandSrc(slug) : stateDioramaSrc(slug);
            expect(src).not.toBeNull();
            expect(entry.images).toEqual([`${BASE}${src}`]);
        }
    });

    it('a salary guide state page is dated by the later of its newest job and the state template copy date', async () => {
        const entries = new Map((await sitemap()).map((entry) => [entry.url, entry]));
        const templateDate = pageContentDate('/salary-guide/[state]') as Date;
        const texas = entries.get(`${BASE}/salary-guide/texas`)?.lastModified as Date;
        expect(texas.getTime()).toBeGreaterThanOrEqual(templateDate.getTime());
        const hub = entries.get(`${BASE}/salary-guide`)?.lastModified as Date;
        expect(hub.getTime()).toBeGreaterThanOrEqual((pageContentDate('/salary-guide') as Date).getTime());
    });

    it('FB-2: salary specialty pages are exactly the indexable verdicts; the license guides listed are exactly the indexable ones', async () => {
        const urls = (await sitemap()).map((entry) => entry.url);
        const specialties = urls.filter((url) => url.includes('/salary-guide/specialty/'));
        expect(specialties).toEqual([`${BASE}/salary-guide/specialty/family-practice`]);
        expect(urls).toContain(`${BASE}/salary-guide/specialty`);
        const listedGuides = urls.filter((url) => url.includes('/blog/np-license-')).map((url) => url.slice(`${BASE}/blog/`.length)).sort();
        expect(listedGuides).toEqual([...getIndexableLicenseGuideSlugs()].sort());
        // Each is listed once.
        expect(new Set(listedGuides).size).toBe(listedGuides.length);
        // Owner decision 4: exactly the guides isLicenseGuideIndexable
        // (lib/license-guide-facts.ts) admits are listed, and every other
        // guide, which renders noindex, is absent.
        const admitted = LICENSE_GUIDE_STATES.filter((s) => isLicenseGuideIndexable(s.code));
        expect(admitted.length).toBeGreaterThan(0);
        expect(listedGuides).toEqual(admitted.map((s) => s.slug).sort());
        for (const s of LICENSE_GUIDE_STATES.filter((st) => !isLicenseGuideIndexable(st.code))) {
            expect(urls, s.slug).not.toContain(`${BASE}/blog/${s.slug}`);
        }
    });

    it('lists one company URL per display slug, for the row the profile serves', async () => {
        const entries = await sitemap();
        const companies = entries.filter((entry) => entry.url.includes('/companies/'));
        expect(companies.map((entry) => entry.url)).toEqual([`${BASE}/companies/multicare`]);
        expect(companies[0].lastModified).toEqual(COMPANY_CONTENT);
    });

    it('rank audit B10: lists every company profile its robots index (5 or more active jobs) and none below', async () => {
        vi.mocked(prisma.company.findMany).mockResolvedValue([
            { id: 'c5', name: 'Five Clinics', normalizedName: 'five-clinics', _count: { jobs: 5 } },
            { id: 'c4', name: 'Four Clinics', normalizedName: 'four-clinics', _count: { jobs: 4 } },
        ] as never);
        const companies = (await sitemap()).filter((entry) => entry.url.includes('/companies/'));
        expect(companies.map((entry) => entry.url)).toEqual([`${BASE}/companies/five-clinics`]);
    });

    it('an unreadable content date leaves listing pages undated instead of degrading the sitemap', async () => {
        vi.mocked(prisma.job.aggregate).mockRejectedValue(new Error('db blip'));
        const entries = await byUrl();
        expect(entries.get(BASE)?.lastModified).toBeUndefined();
        expect(entries.has(`${BASE}/jobs/state/rhode-island`)).toBe(true);
        expect(entries.has(`${BASE}/companies/multicare`)).toBe(true);
    });
});

/* ─── 6. CDN caching ───────────────────────────────────────────────────── */

describe('CS-09: the CDN holds a sitemap for the hour the routes regenerate on', () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as {
        headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };

    it('/sitemap.xml carries the shared policy', () => {
        const rule = vercel.headers.find((entry) => entry.source === '/sitemap.xml');
        expect(rule?.headers).toEqual([{ key: 'Cache-Control', value: SITEMAP_CACHE_CONTROL }]);
        expect(SITEMAP_CACHE_CONTROL).toContain('s-maxage=3600');
        expect(SITEMAP_CACHE_CONTROL).not.toContain('604800');
    });

    it('no override on /api/sitemaps/*, so the handlers (and the degraded no-store) decide', () => {
        expect(vercel.headers.some((entry) => entry.source.startsWith('/api/sitemaps'))).toBe(false);
    });
});
