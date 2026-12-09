import { prisma } from '@/lib/prisma';
import { getSiteStats } from '@/lib/site-stats';
import ClayDoughStrip, { type EmployerChip } from '@/components/ClayDoughStrip';
import { canonicalBucketWhere } from '@/lib/canonical-counts';
import { companyProfilePath, type CompanySlugSource } from '@/lib/company-slug';
import { sharedCachedRead } from '@/lib/data-cache';
import { displayText } from '@/lib/display-text';
import { shouldIndexCompanyProfile } from '@/lib/pseo/render-gate';
// FALLBACK_EMPLOYERS pads the strip with fabricated chips whenever the DB
// has <10 employers: see the FORK WARNING on its export before shipping.
import { FALLBACK_EMPLOYERS } from '@/config/niche/stats';

/** Chips the strip renders. */
const STRIP_SIZE = 25;

/**
 * Companies fetched per render. Wider than the strip so the rows the chip
 * rules drop (over-long names, two spellings of one employer sharing a
 * profile URL) never shrink the visible set.
 */
const CANDIDATE_POOL = 40;

/** Longest display name the rail carries. */
const MAX_CHIP_NAME_LENGTH = 40;

/** Below this many real employers the (policy-empty) fallback list pads the strip. */
const MIN_REAL_EMPLOYERS = 10;
const MAX_WITH_FALLBACK = 18;

/**
 * Seconds the strip's employers are reused. The homepage re-renders every
 * minute and the grouped read behind the strip took 1.7 s on the production
 * database each time (2026-11-23); the leaders change slowly. Longer than the
 * homepage's own window, so it does not shorten it.
 */
export const EMPLOYER_STRIP_CACHE_SECONDS = 3600;

/**
 * The figure at the head of the strip's label: the live total with a
 * thousands separator, rounded down to the hundred and marked with a plus
 * once past a thousand (12,345 reads "12,300+"), the rounding the homepage
 * title uses (app/page.tsx).
 */
export function employerStripFigure(totalJobs: number): string {
    return totalJobs > 1000
        ? `${(Math.floor(totalJobs / 100) * 100).toLocaleString('en-US')}+`
        : totalJobs.toLocaleString('en-US');
}

/** One company's live job count, as grouped from the canonical job pool. */
export interface CompanyJobCount {
    companyId: string;
    activeJobs: number;
}

/** The Company columns a chip needs. */
export interface ChipCompany extends CompanySlugSource {
    id: string;
}

/** Keyword search for an employer (the fallback link target; noindex, follow). */
function employerSearchHref(name: string): string {
    return `/jobs?q=${encodeURIComponent(name)}`;
}

/**
 * Employer chips for the homepage strip (indexing audit H-04 and L-03).
 *
 * - The count is the company's canonical live job count, the same pool its
 *   profile page counts, so a chip can no longer say "LifeStance Health 138"
 *   over a profile that says 105 open roles.
 * - A chip links the company profile whenever that profile passes its index
 *   gate (shouldIndexCompanyProfile), and a keyword search only otherwise.
 *   Every search URL is noindex with a canonical to /jobs; the profiles are
 *   the indexable pages that should rank for "{employer} NP jobs".
 * - Order follows `counts` (most live jobs first). Two rows that share one
 *   profile URL (the same employer spelled two ways) collapse to the first.
 */
export function buildEmployerChips(
    counts: readonly CompanyJobCount[],
    companies: readonly ChipCompany[],
    limit: number = STRIP_SIZE,
): EmployerChip[] {
    const byId = new Map(companies.map((company) => [company.id, company]));
    const seenHrefs = new Set<string>();
    const chips: EmployerChip[] = [];
    for (const { companyId, activeJobs } of counts) {
        if (chips.length >= limit) break;
        const company = byId.get(companyId);
        if (!company || activeJobs <= 0) continue;
        const name = displayText(company.name).trim();
        if (name.length === 0 || name.length > MAX_CHIP_NAME_LENGTH) continue;
        const href = shouldIndexCompanyProfile(activeJobs)
            ? companyProfilePath(company)
            : employerSearchHref(company.name);
        if (seenHrefs.has(href)) continue;
        seenHrefs.add(href);
        chips.push({ name, count: activeJobs, href });
    }
    return chips;
}

/** The strip's chips, straight from the database: the companies with the most live jobs. */
async function readEmployerChips(): Promise<EmployerChip[]> {
    const now = new Date();
    const grouped = await prisma.job.groupBy({
        by: ['companyId'],
        where: canonicalBucketWhere({ companyId: { not: null } }, now),
        _count: { companyId: true },
        orderBy: { _count: { companyId: 'desc' } },
        take: CANDIDATE_POOL,
    });
    const counts: CompanyJobCount[] = grouped.flatMap((row) =>
        row.companyId ? [{ companyId: row.companyId, activeJobs: row._count.companyId }] : [],
    );
    const companies = counts.length === 0
        ? []
        : await prisma.company.findMany({
            where: { id: { in: counts.map((row) => row.companyId) } },
            select: { id: true, name: true, normalizedName: true },
        });
    return buildEmployerChips(counts, companies);
}

const loadEmployerChips = sharedCachedRead(readEmployerChips, ['homepage-employer-chips', 'v1'], EMPLOYER_STRIP_CACHE_SECONDS);

/**
 * EmployerTrustSection (Server Component)
 *
 * Fetches the employers with the most live jobs and renders them as the
 * masthead rail on the blush band (components/ClayDoughStrip.tsx), which
 * paints its own band. Grouped by Company row (not by the raw employer
 * string), because the profile a name links to is a Company row.
 */
export default async function EmployerTrustSection() {
    let employers: EmployerChip[] = [];

    try {
        // A copy: the fallback padding below must not write into a cached array.
        employers = [...(await loadEmployerChips())];
    } catch (error) {
        console.error('Error fetching employer data:', error);
    }

    // Use fallbacks if insufficient data
    if (employers.length < MIN_REAL_EMPLOYERS) {
        const existing = new Set(employers.map((e) => e.name.toLowerCase()));
        for (const fallback of FALLBACK_EMPLOYERS) {
            if (!existing.has(fallback.name.toLowerCase())) {
                employers.push({ ...fallback, href: employerSearchHref(fallback.name) });
            }
            if (employers.length >= MAX_WITH_FALLBACK) break;
        }
    }

    // Fresh board: FALLBACK_EMPLOYERS is empty by policy (no fabricated
    // chips), so with zero real DB employers there is nothing to show:
    // skip the strip entirely instead of rendering an empty marquee band.
    if (employers.length === 0) return null;

    // Live total for the strip's label: the cached snapshot, no COUNT.
    const { totalJobs } = await getSiteStats();

    return <ClayDoughStrip employers={employers} jobCountDisplay={employerStripFigure(totalJobs)} />;
}
