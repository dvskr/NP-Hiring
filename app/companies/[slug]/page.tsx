import { brand } from '@/config/brand';
import { prisma } from '@/lib/prisma';
import { notFound, permanentRedirect } from 'next/navigation';
import { cache } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon from '@/components/berry/BerryIcon';
import InViewClass from '@/components/InViewClass';
import { stateIslandSrc } from '@/components/state-islands';
import { SOP_TIER_TONES } from '@/components/ScopeOfPracticeTones';
import PhoneRowLimit from '@/components/PhoneRowLimit';
import JobCard from '@/components/JobCard';
import { JobListViewTracker } from '@/components/analytics/ViewTrackers';
import type { Job } from '@/lib/types';
import CategoryFAQAccordion from '@/components/CategoryFAQAccordion';
import { ALL_CATEGORY_SLUGS } from '@/lib/pseo/taxonomy-registry';
import type { CategoryTag } from '@/lib/pseo/category-tagger';
import { categorySlugLabel } from '@/lib/pseo/category-landing-template';
import { stateToSlug } from '@/lib/pseo/setting-state-config';
import { activeIndexableJobWhere } from '@/lib/active-job-filter';
import { RECRUITMENT_TYPE_LABELS } from '@/lib/filters';
import { shouldIndexCompanyProfile } from '@/lib/pseo/render-gate';
import { getPracticeEnvironment } from '@/lib/pseo/practice-environment';
import { DESCRIPTION_MAX } from '@/lib/pseo/category-metadata';
import {
    buildCompanyProfileFacts,
    resolveRowStateName,
    type CompanyProfileFacts,
} from '@/lib/company-profile-facts';
import {
    COMPANY_CLAIM_CTA,
    buildCompanyDescription,
    buildCompanyFaqs,
    buildCompanyFootprintSentence,
    buildCompanyPaySentence,
    buildCompanyStatePracticeLine,
    buildCompanyTitle,
    buildListingJobTypesSentence,
    buildListingWorkModeSentence,
    buildNewGradSentence,
    type FaqEntry,
} from '@/lib/pseo/listing-narrative';
import ClaimProfileCta from './ClaimProfileCta';
import { PROFILE_CSS } from './profile-styles';
import { loadLiveCompanies, loadLiveCompaniesAfterMiss } from './live-companies';
import {
    selectSimilarEmployers,
    similarEmployerCandidates,
    type SimilarEmployerCandidate,
} from './similar-employers';
import {
    companyProfilePath,
    companySlugFor,
    pickCompanyForSlug,
    type CompanySlugSource,
} from '@/lib/company-slug';
import { localJobsPath } from '@/lib/city-link-path';
// Company names and locations are employer-authored and often carry dashes
// as separators. They stay raw in the DB lookups and in both JSON-LD blocks;
// visible render points go through lib/display-text.ts. A job title is
// printed by displayJobTitle (lib/display-job-title.ts), on the cards and in
// the ItemList that names them.
import { displayText, normalizeDisplayText, truncateOnWord } from '@/lib/display-text';
import { displayJobTitle } from '@/lib/display-job-title';

// GSC Fix: ISR caching prevents DB pool exhaustion when Googlebot crawls company pages.
// Previously defaulted to dynamic (no cache) → every crawl hit the DB.
export const revalidate = 3600;

// P7 runtime fix D3: without a generateStaticParams export, `revalidate`
// is a silent no-op — Next renders the dynamic segment fully dynamically
// on every request (runtime-verified: /companies/life-stance took 5.1 s
// of uncached DB work per hit). Returning [] enables on-demand static
// generation. Full rationale in app/jobs/[slug]/page.tsx; guarded by
// tests/regressions/p7-runtime-isr-static-params.test.ts.
export function generateStaticParams(): Array<{ slug: string }> {
    return [];
}

interface Props {
    params: Promise<{ slug: string }>;
}

/**
 * Find a company by the slug form the profile route used before display-name
 * slugs: its normalizedName. The normalizer was changed to emit kebab-case
 * ("life-stance"), but rows inserted before that change still hold the legacy
 * space-form ("life stance"). Prefer the kebab match; fall through to the
 * legacy form so every URL ever published still resolves.
 */
async function findCompanyByLegacySlug(slug: string): Promise<CompanySlugSource | null> {
    const select = { name: true, normalizedName: true } as const;
    const exists = await prisma.company.findUnique({
        where: { normalizedName: slug },
        select,
    });
    if (exists) return exists;
    if (!slug.includes('-')) return null;
    const legacy = slug.replace(/-/g, ' ');
    return prisma.company.findUnique({
        where: { normalizedName: legacy },
        select,
    });
}

/** What a /companies/{slug} request resolves to. */
type CompanyRoute =
    | { kind: 'profile'; normalizedName: string }
    | { kind: 'redirect'; slug: string };

/**
 * Resolve a /companies/{slug} URL (indexing audit L-01).
 *
 * 1. The canonical form is the display-name slug (lib/company-slug.ts), matched
 *    against every company that has a live profile, meaning at least one job
 *    under the same predicate the loader below reads. Ties between two
 *    spellings of one employer go to the row with more live jobs.
 * 2. Otherwise the slug may be one this route published before: a
 *    normalizedName in kebab or space form (/companies/one,
 *    /companies/life-stance). A live company found that way answers a
 *    permanent redirect to its display-name slug, so every old URL keeps its
 *    signals. A company with no live jobs is not redirected: its profile
 *    404s either way, and a redirect into a 404 only adds a hop.
 *
 * Returns null when the slug matches nothing. A database error throws (5xx),
 * never a cached 404 on a live profile.
 *
 * The live companies come from an hourly cache shared by every profile
 * (./live-companies.ts): reading all of them on each render to resolve one
 * slug was a fifth of the site's database time. A slug that copy has no
 * profile under is checked against a second copy at most five minutes old,
 * so a company whose first job went live within the hour is not answered
 * with a 404, and an old slug of it still redirects.
 */
async function resolveCompanyRoute(slug: string): Promise<CompanyRoute | null> {
    const candidates = await loadLiveCompanies();
    const match = pickCompanyForSlug(slug, candidates);
    if (match) return { kind: 'profile', normalizedName: match.normalizedName };

    const recent = await loadLiveCompaniesAfterMiss();
    const lateMatch = pickCompanyForSlug(slug, recent);
    if (lateMatch) return { kind: 'profile', normalizedName: lateMatch.normalizedName };

    const legacy = await findCompanyByLegacySlug(slug);
    if (!legacy) return null;
    const isLive = [...recent, ...candidates].some((row) => row.normalizedName === legacy.normalizedName);
    const canonicalSlug = companySlugFor(legacy);
    if (!isLive || canonicalSlug === slug) {
        return { kind: 'profile', normalizedName: legacy.normalizedName };
    }
    return { kind: 'redirect', slug: canonicalSlug };
}

// ─── P1 #12 enrichment helpers ──────────────────────────────────────────────
// Everything below derives from the company's OWN active job rows (live DB
// data). Each module renders nothing when its underlying data is absent —
// never a fabricated placeholder (TRUTH RULE).

const VALID_CATEGORY_SLUGS = new Set(ALL_CATEGORY_SLUGS);

/**
 * The company profile's OWN floor: active postings with a disclosed pay
 * range before the salary snapshot publishes figures.
 *
 * CO-B6 (thin plan, spec 4 defect B6): this was 2, which published a
 * "median" from a two-row sample on a named real employer. It is 5
 * postings, and it belongs to this page alone. The salary engine
 * (lib/salary-report/stats.ts) tiers a market figure by the number of
 * EMPLOYERS behind it, each counted once; that rule cannot apply here,
 * because a company profile is one employer's own postings by
 * construction, and the copy says the figures are that employer's posted
 * ranges rather than a market median. So the snapshot does not route
 * through the engine and must not import its tier constants.
 *
 * Below the floor the block still renders, as the count sentence from
 * `buildCompanyPaySentence` (CO-C2), never a figure.
 */
const SALARY_SNAPSHOT_MIN_SAMPLE = 5;

/** Max chips per breakdown row. */
const MAX_BREAKDOWN_CHIPS = 8;

/** Work arrangement (CO-C4) renders from this many active postings up. */
const MIN_JOBS_FOR_WORK_ARRANGEMENT = 2;

/** FAQPage rich results need more than one question (components/CategoryFAQ.tsx). */
const MIN_FAQ_ENTRIES_FOR_SCHEMA = 2;

/** The GA4 list the open-positions cards report their impression and clicks under. */
const COMPANY_JOBS_LIST_NAME = 'Company Profile Jobs';

/**
 * Absolute, timezone-pinned date for the claim-approval line.
 *
 * `formatDate` (lib/utils) returns a RELATIVE string ("3 days ago"), which is
 * wrong twice over here: this page is ISR-cached for an hour, so a relative
 * label bakes in and drifts, and an approval date is a provenance fact that
 * should read the same to every visitor. UTC is pinned explicitly so the
 * build server's locale can never shift the rendered day.
 */
function formatApprovalDate(date: Date): string {
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
    });
}

interface SalarySnapshot {
    min: number;
    median: number;
    max: number;
    sampleSize: number;
}

interface SalaryRow {
    normalizedMinSalary: number | null;
    normalizedMaxSalary: number | null;
    salaryIsEstimated: boolean;
}

/**
 * Aggregate the company's active postings that disclose an annualized pay
 * range (normalizedMin/MaxSalary are annual USD — lib/salary-normalizer.ts).
 * min = lowest posted minimum, max = highest posted maximum, median = the
 * median of each posting's range midpoint. Returns null (figures hidden)
 * below the sample threshold.
 *
 * TRUTH RULE — salaryIsEstimated rows are EXCLUDED. normalizedMin/MaxSalary
 * is NOT a "what the employer posted" column: three production codepaths
 * write derived numbers into it and flag the row instead of nulling it.
 *   1. app/api/cron/enrich-jobs/route.ts:224-242 — when a posting discloses
 *      no structured pay, the LLM infers salary_min/max and writes it with
 *      salaryIsEstimated=true, salaryConfidence=0.7.
 *   2. lib/ingestion-service.ts:146-160 — the inline-rescue path does the
 *      same merge ("if either codepath changes, update the other").
 *   3. lib/salary-normalizer.ts:244-248 — source ranges self-labelled
 *      "estimated"/"predicted" keep their values and set the flag; and
 *      normalizeSingleSalary (:163-203) CLAMPS out-of-band annuals to the
 *      config floor/ceiling rather than dropping them (config/niche/salary.ts
 *      warns this "silently FABRICATES wrong salaries").
 * Aggregating those rows would publish an invented pay spread attributed to
 * a named real employer, and would falsify BOTH visible claims below: the
 * "disclose a pay range" count and "Figures are employer-posted".
 * If the attribution copy is ever dropped, this filter can be revisited —
 * not before. (Contrast lib/pseo/category-landing-template.tsx:499, which
 * aggregates the same columns but labels them neutrally, "Average salary",
 * with no employer attribution.)
 */
function computeSalarySnapshot(jobs: readonly SalaryRow[]): SalarySnapshot | null {
    const salaried = jobs.filter(
        (job) =>
            !job.salaryIsEstimated &&
            (job.normalizedMinSalary ?? 0) > 0 &&
            (job.normalizedMaxSalary ?? 0) > 0,
    );
    if (salaried.length < SALARY_SNAPSHOT_MIN_SAMPLE) return null;

    const midpoints = salaried
        .map((job) => (job.normalizedMinSalary! + job.normalizedMaxSalary!) / 2)
        .sort((a, b) => a - b);
    const mid = Math.floor(midpoints.length / 2);
    const median = midpoints.length % 2 === 0
        ? (midpoints[mid - 1] + midpoints[mid]) / 2
        : midpoints[mid];

    return {
        min: Math.min(...salaried.map((job) => job.normalizedMinSalary!)),
        median,
        max: Math.max(...salaried.map((job) => job.normalizedMaxSalary!)),
        sampleSize: salaried.length,
    };
}

/** "$132k" display for annual USD values (matches lib/utils formatSalary's
 *  annual style). */
function formatAnnualUsd(value: number): string {
    return `$${Math.round(value / 1000)}k`;
}

interface TallyEntry {
    value: string;
    count: number;
}

/** Count occurrences and return the top `limit` entries, most frequent
 *  first (ties broken alphabetically for stable ISR output). */
function tallyTop(values: readonly string[], limit: number): TallyEntry[] {
    const counts = new Map<string, number>();
    for (const value of values) {
        counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return [...counts.entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
        .slice(0, limit);
}

/**
 * The profile's own rows, loaded once per request.
 *
 * generateMetadata and the page body both need the full row set now that
 * the title, the description and the robots verdict all derive from it
 * (CO-meta, thin-spec-4 section 5.5). React cache() dedupes on the slug, so
 * the two callers share ONE company query instead of the previous
 * resolve + count in metadata plus resolve + include in the body. Sharing
 * the array is also what makes the robots verdict and the 404 gate
 * structurally incapable of disagreeing: there is one count, not two.
 *
 * A QUERY FAILURE PROPAGATES (PLAN C.3). "Not found" is `null`; a database
 * error throws, so Next answers 5xx. The previous `catch { notFound() }`
 * turned a transient pool exhaustion into a 404 that this route then CACHED
 * for an hour on a company whose profile was perfectly alive, which is the
 * same "Submitted URL returns 404" class the middleware gate above exists
 * to remove. Crawlers retry a 5xx and de-index on a 404.
 *
 * An old-form slug resolves to `{ kind: 'redirect' }` instead of a company, so
 * both callers see the same verdict: the page answers it with a permanent
 * redirect and the metadata never describes it as a profile.
 */
const loadCompanyProfile = cache(async (slug: string) => {
    const now = new Date();
    const route = await resolveCompanyRoute(slug);
    if (!route) return null;
    if (route.kind === 'redirect') return route;
    const company = await prisma.company.findUnique({
        where: { normalizedName: route.normalizedName },
        include: {
            jobs: {
                // Shared single source of truth (lib/active-job-filter.ts).
                // The hand-rolled `expiresAt: { gt: now }` this replaces
                // treated expiresAt=NULL as EXPIRED, while BOTH upstream
                // gates treat NULL as ACTIVE:
                //   app/sitemap.ts:342-358 selects company URLs with this
                //     same helper, so those pages ARE submitted; and
                //   middleware.ts passes them with the same predicate.
                // A company whose active jobs all had null expiry was
                // therefore emitted in sitemap.xml, served 200 by
                // middleware, and then 404'd right here — the exact
                // "Submitted URL returns 404/410" class that
                // tests/regressions/shell-company-410-null-expiry.test.ts
                // was written to stop. Reusing the helper also drops
                // known-dead apply links (healthConsecutiveMissing) so the
                // page and the sitemap now agree row-for-row.
                where: activeIndexableJobWhere(now),
                orderBy: [
                    { isFeatured: 'desc' },
                    { createdAt: 'desc' },
                ],
                select: {
                    id: true,
                    title: true,
                    slug: true,
                    location: true,
                    jobType: true,
                    mode: true,
                    displaySalary: true,
                    isFeatured: true,
                    isRemote: true,
                    // The clay job card's own columns (components/JobCard.tsx),
                    // the ones the /jobs board's server-rendered rows carry
                    // (lib/jobs-board-data.ts BOARD_ROW_SELECT, less the API's
                    // free-text pay field). No description: a card never
                    // shows it.
                    employer: true,
                    salaryPeriod: true,
                    isVerifiedEmployer: true,
                    applyLink: true,
                    applyOnPlatform: true,
                    sourceType: true,
                    sourceProvider: true,
                    experienceLabel: true,
                    employerJobs: { select: { companyLogoUrl: true } },
                    // CO-C4 needs the third work-mode branch, CO-C1 the
                    // employer-stated first-posted date, and the CO-C6
                    // new-graduate question its own column.
                    isHybrid: true,
                    originalPostedAt: true,
                    newGradFriendly: true,
                    createdAt: true,
                    city: true,
                    state: true,
                    stateCode: true,
                    normalizedMinSalary: true,
                    normalizedMaxSalary: true,
                    // Required by computeSalarySnapshot to exclude
                    // LLM-inferred / clamped pay from a module whose copy
                    // asserts the figures are employer-posted.
                    salaryIsEstimated: true,
                    categoryTags: true,
                },
            },
        },
    });
    return company ? { kind: 'profile' as const, company } : null;
});

// Generate dynamic metadata
export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { slug } = await params;

    try {
        const loaded = await loadCompanyProfile(slug);
        if (!loaded) return { title: 'Company Not Found' };
        // The page component answers this request with a permanent redirect;
        // point the canonical at the same target in case metadata streams.
        if (loaded.kind === 'redirect') {
            return { alternates: { canonical: `${brand.baseUrl}/companies/${loaded.slug}` } };
        }
        const { company } = loaded;
        const companyName = displayText(company.name);

        // The robots decision reads the SAME rows as the render path's 404
        // gate, so a company can never be noindexed while its page renders
        // (and vice versa).
        const activeJobCount = company.jobs.length;
        const facts = buildCompanyProfileFacts(company.jobs);

        // P1 #12: edge-generated OG card via /api/og (pattern:
        // app/companies/page.tsx COMPANIES_OG_IMAGE) — company pages
        // previously shipped no social image at all.
        const title = buildCompanyTitle({
            company: companyName,
            states: facts.states,
            allRemote: facts.allRemote,
        });
        const ogImage = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${companyName} ${brand.niche.short} Jobs`)}&type=page&subtitle=${encodeURIComponent(`${activeJobCount} open ${brand.niche.descriptor} position${activeJobCount === 1 ? '' : 's'}: salary data and locations`)}`;

        // CO-meta: the blurb still leads when the employer wrote one, but the
        // cut lands on a word boundary and the whole string stays inside the
        // SERP budget instead of running past it with an ellipsis.
        const blurb = normalizeDisplayText(company.description);
        const description = blurb
            ? truncateOnWord(`${blurb} View open ${brand.niche.short} roles at ${companyName}.`, DESCRIPTION_MAX)
            : buildCompanyDescription({
                company: companyName,
                total: activeJobCount,
                states: facts.states,
                topSpecialty: facts.topSpecialties[0] ?? null,
                disclosed: facts.disclosedPay,
            });

        return {
            title,
            description,
            openGraph: {
                title,
                // Expanded from a 30-char default so social cards (LinkedIn,
                // Facebook) have enough copy to render a usable preview.
                description,
                url: `${brand.baseUrl}/companies/${slug}`,
                type: 'website',
                siteName: brand.name,
                images: [{
                    url: ogImage,
                    width: 1200,
                    height: 630,
                    alt: `${companyName}: open ${brand.niche.short} positions`,
                }],
            },
            twitter: {
                card: 'summary_large_image',
                title,
                description: `Browse ${activeJobCount} open ${brand.niche.descriptor} position${activeJobCount === 1 ? '' : 's'} at ${companyName}.`,
                images: [ogImage],
            },
            alternates: {
                canonical: `${brand.baseUrl}/companies/${slug}`,
            },
            // Index gate C-IDX (PLAN C.2): 5 or more active jobs. Below it the
            // page still renders and stays linked, it just does not compete in
            // search with the job detail pages it mostly repeats. 0 active
            // jobs never reaches here (410 in middleware, 404 below).
            robots: {
                index: shouldIndexCompanyProfile(activeJobCount),
                follow: true,
            },
        };
    } catch (error) {
        console.error(`[companies] Failed to generate metadata for ${slug}:`, error);
        return { title: 'Company' };
    }
}

/** A part's place in its row, for the staggered entrances in profile-styles.ts. */
const order = (index: number): React.CSSProperties => ({ '--i': index }) as React.CSSProperties;

/** A pay bar's height as a share of the highest posted maximum, never so short it vanishes. */
const payBarHeight = (value: number, top: number): React.CSSProperties =>
    ({ '--h': Math.max(8, Math.round((value / top) * 100)) }) as React.CSSProperties;

export default async function CompanyPage({ params }: Props) {
    const { slug } = await params;
    const now = new Date();

    const loaded = await loadCompanyProfile(slug);

    if (!loaded) {
        notFound();
    }

    // L-01: an old-form slug (/companies/one, /companies/life-stance) moves
    // to the display-name slug with a 308, so its signals consolidate on the
    // one URL the sitemap and every internal link now use.
    if (loaded.kind === 'redirect') {
        permanentRedirect(`/companies/${loaded.slug}`);
    }

    const { company } = loaded;
    const activeJobCount = company.jobs.length;
    // The positions as the clay job card reads them: the employer's logo
    // lifted out of its relation, as the /jobs board's rows carry it
    // (lib/jobs-board-data.ts). The rows hold the card's columns and no more.
    const cardJobs = company.jobs.map(({ employerJobs, ...job }) => ({
        ...job,
        companyLogoUrl: employerJobs?.companyLogoUrl || null,
    })) as unknown as Job[];
    // Visible-text form of the name. BreadcrumbSchema, both JSON-LD blocks and
    // the avatar initial keep reading the raw company.name.
    const companyName = displayText(company.name);

    // GSC Fix: Companies with 0 active jobs → proper 404 instead of 200 + "No open positions".
    // Google flags these as soft 404 because the page renders but has no meaningful content.
    // A clean 404 stops crawl budget waste on empty company profiles.
    if (activeJobCount === 0) {
        notFound();
    }

    // ─── P1 #12: aggregates from the company's own active rows ─────────
    const salarySnapshot = computeSalarySnapshot(company.jobs);
    // CO-C1 to CO-C6 read one pure tally over the same rows the list below
    // renders, so no sentence can disagree with the listings under it.
    const facts: CompanyProfileFacts = buildCompanyProfileFacts(company.jobs, now);
    // Dedupe per job so each chip's badge counts POSTINGS, not tag entries —
    // the visible copy says "active postings in each area", and categoryTags
    // is a stored array column (a repeated tag on one row would otherwise
    // count that posting twice). lib/pseo/category-tagger.ts classifyJobTags
    // builds from a Set, so this is a cheap guard on column hygiene, not a
    // fix for a known-dirty writer.
    const categoryTally = tallyTop(
        company.jobs.flatMap((job) => [
            ...new Set(job.categoryTags.filter((tag) => VALID_CATEGORY_SLUGS.has(tag))),
        ]),
        MAX_BREAKDOWN_CHIPS,
    );
    // Same resolver the facts tally uses, so the chips and the footprint
    // sentence can never disagree about which states this employer hires in.
    const stateTally = tallyTop(
        company.jobs
            .map(resolveRowStateName)
            .filter((stateName): stateName is string => stateName !== null),
        MAX_BREAKDOWN_CHIPS,
    );

    // CO-C1 hiring footprint.
    const footprint = buildCompanyFootprintSentence({
        company: companyName,
        total: activeJobCount,
        states: facts.states,
        topSpecialties: facts.topSpecialties,
        newestPostedAt: facts.recency?.newestPostedAt ?? null,
    });

    // CO-C2 below the figure floor: the count sentence, never a number the
    // sample cannot carry.
    const payCountSentence = buildCompanyPaySentence({
        company: companyName,
        total: activeJobCount,
        disclosed: facts.disclosedPay,
    });

    // CO-C3 practice rules in the states this employer actually hires in.
    // A state with no dataset row drops out rather than printing a blank.
    const practiceStates = facts.topStates.flatMap((state) => {
        const env = getPracticeEnvironment(state.name);
        return env ? [{ state, env }] : [];
    });

    // CO-C4 work arrangement and experience.
    const workModeSentence = activeJobCount >= MIN_JOBS_FOR_WORK_ARRANGEMENT
        ? buildListingWorkModeSentence({
            mix: facts.workMode,
            subject: `open ${brand.niche.short} roles at ${companyName}`,
            min: MIN_JOBS_FOR_WORK_ARRANGEMENT,
        })
        : null;
    const jobTypeSentence = activeJobCount >= MIN_JOBS_FOR_WORK_ARRANGEMENT && facts.jobTypes
        ? buildListingJobTypesSentence(facts.jobTypes, MIN_JOBS_FOR_WORK_ARRANGEMENT)
        : null;
    const newGradSentence = activeJobCount >= MIN_JOBS_FOR_WORK_ARRANGEMENT
        ? buildNewGradSentence(facts.newGradFriendly)
        : null;
    const arrangementLines = [workModeSentence, jobTypeSentence, newGradSentence]
        .filter((line): line is string => line !== null);

    // CO-C6: one array feeds the visible accordion and the FAQPage schema, so
    // a question that fails its render condition leaves both together.
    const faqs: FaqEntry[] = buildCompanyFaqs({
        company: companyName,
        total: activeJobCount,
        states: facts.states,
        disclosed: facts.disclosedPay,
        workMode: facts.workMode,
        newGradFriendly: facts.newGradFriendly,
    });

    // Similar employers: other companies with an active job matching this
    // company's dominant category and/or dominant state. Skipped entirely
    // (module hidden) when neither dominant signal exists.
    //
    // CO-B9: the dominant category comes from the specialty and APRN axes
    // first (lib/company-profile-facts.ts), never from the employment-type
    // tags where "Full Time" used to win on nearly every profile and made
    // the same three large employers "similar" to everyone.
    //
    // The candidates depend on the two signals alone, so they come from an
    // hourly cache shared by every profile that has both in common
    // (./similar-employers.ts).
    const dominantCategory = facts.dominantCategory;
    const dominantState = stateTally[0]?.value ?? null;

    let similarEmployers: SimilarEmployerCandidate[] = [];
    if (dominantCategory || dominantState) {
        try {
            similarEmployers = selectSimilarEmployers(
                await similarEmployerCandidates(dominantCategory as CategoryTag | null, dominantState),
                company.id,
            );
        } catch (error) {
            // Non-fatal: the profile renders without the similar-employers
            // module rather than failing the whole page.
            console.error(`[companies] Failed to fetch similar employers for ${slug}:`, error);
        }
    }

    // FAQPage rich results need more than one question; a single question is
    // a paragraph with a heading, not a FAQ page.
    const faqSchema = faqs.length >= MIN_FAQ_ENTRIES_FOR_SCHEMA
        ? JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faqs.map((entry) => ({
                '@type': 'Question',
                name: entry.question,
                acceptedAnswer: { '@type': 'Answer', text: entry.answer },
            })),
        }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')
        : null;

    // The facts band lays its tiles out by how many sit beside the pay tile,
    // and the hiring areas band shows when either of its sections has rows.
    const factSides = (footprint ? 1 : 0) + (arrangementLines.length > 0 ? 1 : 0);
    const hasWhereBand = categoryTally.length > 0 || stateTally.length > 0 || facts.cities.length > 0;

    return (
        <>
            <BreadcrumbSchema items={[
                { name: 'Home', url: brand.baseUrl },
                { name: 'Companies', url: `${brand.baseUrl}/companies` },
                { name: company.name, url: `${brand.baseUrl}/companies/${slug}` },
            ]} />

            <style>{PROFILE_CSS}</style>

            <div className="cpf" style={{ backgroundColor: 'var(--be-cream)' }}>
                {/* Hero: cream, the employer's mark, name and trust marks on
                    the left and one blush arch on the right that holds the
                    hospital scene. The petal, the round and the dot beside
                    the arch were dropped (2026-12-09), so the words get the
                    room. */}
                <section className="cpf-hero">
                    <div className="cpf-hero__in">
                        <div className="cpf-hero__copy">
                            {/* Logo */}
                            <div
                                className={company.logoUrl ? 'cpf-mark cpf-mark--logo' : 'cpf-mark'}
                                style={company.logoUrl ? { backgroundImage: `url(${company.logoUrl})` } : undefined}
                                aria-hidden="true"
                            >
                                {!company.logoUrl && company.name.charAt(0).toUpperCase()}
                            </div>

                            {/* The name, then its trust marks in one wrapping row
                                (beside a short name, under a long one). One per
                                line, they read as a stack of headings (review
                                G1e). Three signals from three writers, so each
                                keeps its own word, colour and icon and never
                                shares a pill: `isVerified` is the ingest
                                pipeline matching the scraped name to the
                                known-employer map at row creation
                                (lib/company-normalizer.ts); the employer type
                                (teardown A6), the THIRD member of the
                                Company-trust family, is our team classifying
                                what kind of hiring organization this is, renders
                                nothing for the unclassified majority (null) and
                                stands alone with no sentence (owner call,
                                2026-10-12); `claimVerifiedAt` is an admin
                                approving this employer's request to own the
                                profile (brief #7), and its sentence follows the
                                row. The job page's About card already sets the
                                claim badge beside the pipeline pill this way
                                (components/AboutEmployer.tsx). */}
                            <div className="cpf-name">
                                <h1 className="cpf-h1">
                                    {companyName}
                                </h1>
                                {(company.isVerified || company.recruitmentType || company.claimVerifiedAt) && (
                                    <div className="cpf-trust">
                                        {company.isVerified && (
                                            <span
                                                className="cpf-badge cpf-badge--seal"
                                                title="This name matches a known employer. Profiles the employer has claimed also show a Claimed badge."
                                            >
                                                <BerryIcon name="shield" size={40} />
                                                Verified
                                            </span>
                                        )}
                                        {company.recruitmentType && (
                                            <span className="cpf-badge cpf-badge--type">
                                                <BerryIcon name="people" size={40} />
                                                {RECRUITMENT_TYPE_LABELS[company.recruitmentType]}
                                            </span>
                                        )}
                                        {company.claimVerifiedAt && (
                                            <span className="cpf-badge cpf-badge--claimed">
                                                <BerryIcon name="key" size={40} />
                                                Claimed by employer
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>

                            {company.claimVerifiedAt && (
                                <p className="cpf-trust__note">
                                    {companyName}&apos;s claim to this profile was approved on{' '}
                                    {formatApprovalDate(company.claimVerifiedAt)}. Listings and pay figures
                                    below still come from its live job postings.
                                </p>
                            )}

                            {/* Meta row */}
                            <ul className="cpf-meta">
                                {company.website && (
                                    <li style={order(0)}>
                                        <a
                                            href={company.website.startsWith('http') ? company.website : `https://${company.website}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="cpf-meta__pill"
                                        >
                                            <BerryIcon name="globe" size={40} />
                                            Website
                                        </a>
                                    </li>
                                )}
                                <li style={order(1)}>
                                    <span className="cpf-meta__pill">
                                        <BerryIcon name="briefcase" size={40} />
                                        {activeJobCount} active {activeJobCount === 1 ? 'position' : 'positions'}
                                    </span>
                                </li>
                                <li style={order(2)}>
                                    <span className="cpf-meta__pill">
                                        <BerryIcon name="calendar" size={40} />
                                        {company.jobCount} total jobs posted
                                    </span>
                                </li>
                            </ul>

                            {/* Description */}
                            {company.description && (
                                <p className="cpf-lede">
                                    {company.description}
                                </p>
                            )}
                        </div>
                        {/* The scene is drawn whole, at most 441 pixels wide
                            (92% of a 480 pixel arch); every size hint is at or
                            above the width it paints at, so the browser never
                            fetches a smaller copy. A phone never shows the
                            arch and gets the smallest copy. */}
                        <div className="cpf-arch" aria-hidden="true" data-phone-hide="">
                            <div className="cpf-arch__pic">
                                <Image
                                    src="/images/berry/scenes/hospital.webp"
                                    alt=""
                                    fill
                                    priority
                                    sizes="(max-width: 760px) 1px, (max-width: 999px) 400px, (max-width: 1599px) 40vw, 640px"
                                    quality={90}
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* Facts: white, a bento of three tinted tiles. The pay tile
                    leads, and the footprint and arrangement tiles sit beside
                    it when they render. */}
                <div className="cpf-facts-band">
                    <InViewClass className={`cpf-in cpf-facts cpf-facts--${factSides}`}>
                        {/* CO-C1 — hiring footprint, built from this company's own
                            active rows. Absolute UTC date: the page is ISR-cached,
                            so a relative label would bake in and drift. */}
                        {footprint && (
                            <section
                                aria-labelledby="hiring-footprint-heading"
                                className="cpf-fact cpf-fact--where cpf-fact--side"
                                style={order(0)}
                            >
                                <span className="cpf-fact__icon" aria-hidden="true"><BerryIcon name="map" size={54} /></span>
                                <h2 id="hiring-footprint-heading">
                                    Hiring Footprint
                                </h2>
                                <p className="cpf-fact__text">
                                    {footprint}
                                </p>
                            </section>
                        )}

                        {/* P1 #12 — Posted pay. Aggregated live from this company's
                            active postings that disclose an annualized pay range.
                            CO-C2: below the sample floor the block keeps the count
                            sentence and drops every figure. */}
                        <section
                            aria-labelledby="salary-snapshot-heading"
                            className="cpf-fact cpf-fact--pay"
                            style={order(1)}
                        >
                            <span className="cpf-fact__icon" aria-hidden="true"><BerryIcon name="money" size={54} /></span>
                            <h2 id="salary-snapshot-heading">
                                Posted Pay at {companyName}
                            </h2>
                            {salarySnapshot && (
                                <>
                                    <p className="cpf-fact__note">
                                        Annualized from the {salarySnapshot.sampleSize === activeJobCount
                                            ? `${activeJobCount} active postings`
                                            : `${salarySnapshot.sampleSize} of ${activeJobCount} active postings`} that
                                        disclose a pay range. Figures are employer-posted.
                                    </p>
                                    {/* 3-up collapses to a single column under 640px —
                                        three "$132k" tiles + their labels wrap to 3-4
                                        lines each inside a ~100px column on a 360px
                                        phone. Each tile's bar is its figure as a share
                                        of the highest maximum. */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        {[
                                            { label: 'Lowest posted minimum', value: salarySnapshot.min },
                                            { label: 'Median (range midpoint)', value: salarySnapshot.median },
                                            { label: 'Highest posted maximum', value: salarySnapshot.max },
                                        ].map((stat, index) => (
                                            <div key={stat.label} className="cpf-stat" style={order(index)}>
                                                <div className="cpf-stat__bar" aria-hidden="true">
                                                    <i style={payBarHeight(stat.value, salarySnapshot.max)} />
                                                </div>
                                                <div className="cpf-stat__value">
                                                    {formatAnnualUsd(stat.value)}
                                                </div>
                                                <div className="cpf-stat__label">
                                                    {stat.label}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}
                            {!salarySnapshot && (
                                <p className="cpf-fact__text">
                                    {payCountSentence}{' '}
                                    {facts.disclosedPay >= 1
                                        ? `Each posted range is on its own listing below. A median appears once ${SALARY_SNAPSHOT_MIN_SAMPLE} or more postings list pay.`
                                        : (
                                            <>
                                                How often employers state pay is tracked in our{' '}
                                                <Link href="/reports/pay-transparency" className="cpf-inline-link">
                                                    pay transparency report
                                                </Link>
                                                .
                                            </>
                                        )}
                                </p>
                            )}
                        </section>

                        {/* CO-C4 — how the roles are set up. Renders from two active
                            postings up; each clause omits itself when its count is
                            zero rather than printing "0 hybrid". */}
                        {arrangementLines.length > 0 && (
                            <section
                                aria-labelledby="work-arrangement-heading"
                                className="cpf-fact cpf-fact--how cpf-fact--side"
                                style={order(2)}
                            >
                                <span className="cpf-fact__icon" aria-hidden="true"><BerryIcon name="clock" size={54} /></span>
                                <h2 id="work-arrangement-heading">
                                    Work Arrangement and Experience
                                </h2>
                                <div className="cpf-steps">
                                    {arrangementLines.map((line, index) => (
                                        <p key={line} style={order(index)}><span>{line}</span></p>
                                    ))}
                                </div>
                            </section>
                        )}
                    </InViewClass>
                </div>

                {/* Hiring areas: blush, the specialty and state chips beside a
                    white panel of cities. */}
                {hasWhereBand && (
                    <div className="cpf-where">
                        <InViewClass className="cpf-in cpf-where__in">
                            {/* P1 #12 — Category / state breakdown chips, linking into
                                the matching taxonomy and state hub pages. Hidden when
                                no active job carries a registry tag / resolvable state.
                                */}
                            {(categoryTally.length > 0 || stateTally.length > 0) && (
                                <section aria-labelledby="hiring-focus-heading">
                                    <h2 id="hiring-focus-heading" className="cpf-h2">
                                        <em>Where</em> {companyName} Is Hiring
                                    </h2>
                                    {/* The badge is a count of THIS employer's active
                                        postings, not of the page each chip links to.
                                        Those pages apply their own filters — 23 of the
                                        45 category slugs gate on title keywords rather
                                        than the categoryTags column tallied here
                                        (lib/filters.ts CATEGORY_FILTERS via
                                        lib/pseo/category-landing-template.tsx
                                        categoryWhere), so the destination total can
                                        legitimately differ. Say what the number counts
                                        instead of letting adjacency imply otherwise. */}
                                    <p className="cpf-sub">
                                        Counts are {companyName}&apos;s active postings in each area.
                                    </p>
                                    {categoryTally.length > 0 && (
                                        <div className="cpf-where__group">
                                            <h3 className="cpf-h3">
                                                <BerryIcon name="stethoscope" size={44} />
                                                Specialties &amp; settings
                                            </h3>
                                            <div className="cpf-chips">
                                                {categoryTally.map(({ value, count }, index) => (
                                                    <Link
                                                        key={value}
                                                        href={`/jobs/${value}`}
                                                        className="ce-chip inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
                                                        style={order(index)}
                                                    >
                                                        {categorySlugLabel(value)}
                                                        <span className="cpf-count">{count}</span>
                                                    </Link>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {stateTally.length > 0 && (
                                        <div className="cpf-where__group">
                                            <h3 className="cpf-h3">
                                                <BerryIcon name="pin" size={44} />
                                                By state
                                            </h3>
                                            <div className="cpf-chips">
                                                {stateTally.map(({ value, count }, index) => (
                                                    <Link
                                                        key={value}
                                                        href={`/jobs/state/${stateToSlug(value)}`}
                                                        className="ce-chip inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
                                                        style={order(index)}
                                                    >
                                                        {value}
                                                        <span className="cpf-count">{count}</span>
                                                    </Link>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </section>
                            )}

                            {/* CO-C5 — the cities this employer posts in. A city is a
                                link only when the lossy slug round-trips back to the
                                same name AND this company alone already has enough
                                roles there to clear the city page's own render floor,
                                which is a lower bound on that page's total. Smaller
                                markets are named, never linked. */}
                            {facts.cities.length > 0 && (
                                <section aria-labelledby="hiring-cities-heading" className="cpf-where__cities">
                                    <h2 id="hiring-cities-heading" className="cpf-h2">
                                        <em>Cities</em> With Open Roles
                                    </h2>
                                    <div className="cpf-chips">
                                        {facts.cities.map((city, index) => {
                                            const label = city.stateCode ? `${city.name}, ${city.stateCode}` : city.name;
                                            const badge = (
                                                <span className="cpf-count">{city.count}</span>
                                            );
                                            const key = `${city.name}|${city.stateCode ?? ''}`;
                                            return city.slug ? (
                                                <Link
                                                    key={key}
                                                    // L-05: a curated metro (Chicago, Boston, Dallas) is
                                                    // linked at /jobs/metro/{slug}; its /jobs/city twin
                                                    // only 308s there.
                                                    href={localJobsPath(city.slug)}
                                                    className="ce-chip inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
                                                    style={order(index)}
                                                >
                                                    {label}
                                                    {badge}
                                                </Link>
                                            ) : (
                                                <span
                                                    key={key}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium cpf-plain"
                                                    style={order(index)}
                                                >
                                                    {label}
                                                    {badge}
                                                </span>
                                            );
                                        })}
                                    </div>
                                </section>
                            )}
                        </InViewClass>
                    </div>
                )}

                {/* CO-C3 — the regulatory picture a candidate needs before
                    applying out of state. Every line is the AANP authority
                    row plus the NCSBN compact status for that state
                    (lib/state-practice-authority.ts, lib/blog-license-guides.ts
                    through lib/pseo/practice-environment.ts). Each state wears
                    its island on a mat in its tier's tone (the /scope-of-practice
                    tones), or a map where no island is drawn yet. */}
                {practiceStates.length > 0 && (
                    <section aria-labelledby="practice-rules-heading" className="cpf-rules">
                        <InViewClass className="cpf-in cpf-rules__in">
                            <div>
                                <h2 id="practice-rules-heading" className="cpf-h2">
                                    <em>Practice</em> Rules Where {companyName} Hires
                                </h2>
                                <p className="cpf-sub">
                                    Practice authority is the AANP classification for each state. Compact status is
                                    verified against the NCSBN roster.
                                </p>
                                <div className="cpf-rules__stage" aria-hidden="true" data-phone-hide="">
                                    <span className="cpf-rules__round"><BerryIcon name="license-by-state" size={72} /></span>
                                    <span className="cpf-rules__blush"><BerryIcon name="pin" size={64} /></span>
                                    <span className="cpf-rules__dot" />
                                </div>
                            </div>
                            <ul className="cpf-sheet">
                                {practiceStates.map(({ state, env }, index) => {
                                    const island = stateIslandSrc(env.stateSlug);
                                    return (
                                        <li key={env.stateName} className="cpf-rule" style={order(index)}>
                                            <span
                                                className="cpf-rule__mat"
                                                aria-hidden="true"
                                                style={{ backgroundColor: SOP_TIER_TONES[env.authority].ground }}
                                            >
                                                {island ? (
                                                    <Image src={island} alt="" fill loading="lazy" sizes="64px" />
                                                ) : (
                                                    <BerryIcon name="map" size={44} />
                                                )}
                                            </span>
                                            <div>
                                                <p className="cpf-rule__line">
                                                    {buildCompanyStatePracticeLine(env)}
                                                </p>
                                                <p className="cpf-rule__links">
                                                    <Link href={`/blog/${env.licenseGuideSlug}`}>
                                                        {env.stateName} license guide
                                                    </Link>
                                                    <Link href={`/jobs/state/${stateToSlug(env.stateName)}`}>
                                                        All {env.stateName} roles ({state.count} here)
                                                    </Link>
                                                </p>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </InViewClass>
                    </section>
                )}

                {/* Active Positions: cream, the heading, an icon stage and the
                    button to every job beside the list. */}
                <section aria-labelledby="open-positions-heading" className="cpf-pos">
                    <div className="cpf-in cpf-pos__in">
                        <InViewClass className="cpf-pos__head">
                            <h2 id="open-positions-heading" className="cpf-h2">
                                <em>Open</em> Positions ({activeJobCount})
                            </h2>
                            <div className="cpf-pos__stage" aria-hidden="true" data-phone-hide="">
                                <span className="cpf-pos__round"><BerryIcon name="briefcase" size={72} /></span>
                                <span className="cpf-pos__apricot"><BerryIcon name="stethoscope" size={64} /></span>
                                <span className="cpf-pos__dot" />
                            </div>
                        </InViewClass>

                        <div className="cpf-pos__list">
                            {/* The positions are the clay job card the /jobs board
                                draws, in its list layout: the same title, Featured
                                chip, save, Apply and posted date (read from the
                                posting's own date, after hydration, so the hour this
                                page is cached never bakes a relative date in). A
                                phone shows the first ten and a Show all button, since
                                a large employer's list runs for many screens; every
                                link stays in the page. */}
                            <JobListViewTracker
                                jobs={cardJobs.map((job) => ({ id: job.id, title: job.title, employer: job.employer }))}
                                listName={COMPANY_JOBS_LIST_NAME}
                            />
                            <PhoneRowLimit total={activeJobCount} noun="positions">
                            <div className="phone-rows-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {/* One unpaginated list, so the map index is the position. */}
                                {cardJobs.map((job, index) => (
                                    <div key={job.id}>
                                        <JobCard job={job} viewMode="list" listName={COMPANY_JOBS_LIST_NAME} listIndex={index} />
                                    </div>
                                ))}
                            </div>
                            </PhoneRowLimit>
                        </div>

                        {/* Back Link: a berry button under the heading from
                            1280 px, after the list below that, where the band
                            stacks so the clay cards get the full width. */}
                        <div className="cpf-pos__more">
                            <Link href="/jobs" className="cpf-go">
                                Browse all {brand.niche.short} jobs
                                <span className="cpf-go__arrow" aria-hidden="true">
                                    <ArrowRight className="h-5 w-5" />
                                </span>
                            </Link>
                        </div>
                    </div>
                </section>

                {/* P1 #12 — Similar employers, matched on this company's
                    dominant category/state. Hidden when no match exists. A
                    white band: the heading beside a strip of employers, where
                    the one under the pointer lifts and the rest step back. */}
                {similarEmployers.length > 0 && (
                    <section aria-labelledby="similar-employers-heading" className="cpf-sim">
                        <div className="cpf-in cpf-sim__in">
                            <h2 id="similar-employers-heading" className="cpf-h2">
                                <em>Similar</em> Employers
                            </h2>
                            <InViewClass as="ul" className="cpf-strip">
                                {similarEmployers.map((employer, index) => (
                                    <li key={employer.normalizedName} style={order(index)}>
                                        <Link
                                            // L-01: the display-name slug the resolver above treats
                                            // as canonical. The old normalizedName form still
                                            // resolves, but only through a 308, and an internal
                                            // link must point at the destination.
                                            href={companyProfilePath(employer)}
                                            className="cpf-strip__link group"
                                        >
                                            <span
                                                className={employer.logoUrl ? 'cpf-sim__mark cpf-sim__mark--logo' : 'cpf-sim__mark'}
                                                style={employer.logoUrl ? { backgroundImage: `url(${employer.logoUrl})` } : undefined}
                                                aria-hidden="true"
                                            >
                                                {!employer.logoUrl && employer.name.charAt(0).toUpperCase()}
                                            </span>
                                            <span className="ce-hover-title font-semibold text-sm truncate transition-colors">
                                                {normalizeDisplayText(employer.name)}
                                            </span>
                                            <span className="cpf-sim__count">
                                                {employer.activeJobs} open {employer.activeJobs === 1 ? 'position' : 'positions'}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </InViewClass>
                        </div>
                    </section>
                )}

                {/* CO-C6 — the visible FAQ. Server-rendered <details>, so
                    every answer is in the HTML that backs the FAQPage
                    schema below; an entry that fails its render condition
                    leaves the accordion and the schema together. */}
                {faqs.length > 0 && (
                    <section aria-labelledby="company-faq-heading" className="cpf-faq">
                        <div className="cpf-in cpf-faq__in">
                            <InViewClass className="cpf-faq__head">
                                <h2 id="company-faq-heading" className="cpf-h2">
                                    {companyName} Hiring <em>Questions</em>
                                </h2>
                                <span className="cpf-faq__bubble" aria-hidden="true" data-phone-hide="">
                                    <BerryIcon name="question" size={72} />
                                </span>
                            </InViewClass>
                            <div className="cpf-faq__list">
                                <CategoryFAQAccordion faqs={faqs} />
                            </div>
                        </div>
                    </section>
                )}

                {/* Claim step (brief #7). Rendered only while the profile is
                    unclaimed — once claimVerifiedAt is set the header badge
                    above is the surface, and re-offering "claim this" under
                    it would read as though the badge meant nothing.

                    The component is a client island on purpose: this route
                    is ISR-cached (`revalidate` at the top of this file) and
                    that cache is shared with Googlebot, so the viewer's
                    session is resolved in the browser rather than baked into
                    the HTML. It posts the resolved company.id — not the URL
                    slug — so a claim can never bind to the wrong row through
                    the kebab-vs-legacy-space fallback in
                    resolveCompanyNormalizedName above. Its band is apricot;
                    its look lives in profile-styles.ts. */}
                {!company.claimVerifiedAt && (
                    <div className="cpf-claim">
                        <div className="cpf-in">
                            <ClaimProfileCta
                                companyId={company.id}
                                companyName={companyName}
                                intro={COMPANY_CLAIM_CTA}
                                profilePath={`/companies/${slug}`}
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* Hover/idle colors live here, NOT in inline `style`. An inline
                style attribute outranks every class selector (Tailwind v4 emits
                no `!important` — tailwind.config.ts sets no `important` flag),
                so the previous `hover:text-pink-700` / `group-hover:text-pink-700`
                classes sat next to an inline `color` and never applied: the
                chips and card titles had NO hover feedback at all. Plain <style>
                matches the sibling hub (app/companies/page.tsx) and carries no
                `${}` interpolation, which deadlocks Turbopack in styled-jsx. */}
            <style>{`
                .ce-chip { color: #3A1626; }
                .ce-chip:hover, .ce-chip:focus-visible { color: #9C134F; }
                .ce-hover-title { color: #3A1626; }
                .group:hover .ce-hover-title,
                .group:focus-visible .ce-hover-title { color: #9C134F; }
            `}</style>

            {/* JSON-LD Organization Structured Data.
                P0 #14: escape < / > so a scraped company description
                containing "</script>" can't break out of the script tag
                (XSS / broken schema). Same pattern as app/jobs/page.tsx. */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        '@context': 'https://schema.org',
                        '@type': 'Organization',
                        name: company.name,
                        url: company.website || `${brand.baseUrl}/companies/${slug}`,
                        ...(company.logoUrl && { logo: company.logoUrl }),
                        ...(company.description && { description: company.description }),
                    }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e'),
                }}
            />

            {/* P1 #12 — ItemList JSON-LD for the open-positions list. Derived
                from the SAME company.jobs rows as the visible list (top 10,
                repo-wide ItemList convention — e.g. app/jobs/va/page.tsx),
                escaped with the same \u003c chain as the Organization schema
                because job titles are aggregator-sourced. */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        '@context': 'https://schema.org',
                        '@type': 'ItemList',
                        name: `Open ${brand.niche.short} positions at ${company.name}`,
                        numberOfItems: activeJobCount,
                        itemListElement: company.jobs.slice(0, 10).map((job, idx) => ({
                            '@type': 'ListItem',
                            position: idx + 1,
                            // The title the card above prints.
                            name: displayJobTitle(job.title),
                            url: `${brand.baseUrl}/jobs/${job.slug || job.id}`,
                        })),
                    }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e'),
                }}
            />

            {/* CO-C6 — FAQPage from the SAME array the accordion renders, so
                the schema can never carry a question whose answer is absent
                from the server HTML. */}
            {faqSchema && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: faqSchema }}
                />
            )}
        </>
    );
}
