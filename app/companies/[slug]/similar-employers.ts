/**
 * app/companies/[slug]/similar-employers.ts
 *
 * The companies a profile's Similar Employers module chooses from: those with
 * a live job in the profile's dominant category or state.
 *
 * The profile page used to run one query for them on every render, a relation
 * filter plus a relation count. Like the company directory's query before it
 * (./live-companies.ts), that tested the board's whole title and employer
 * exclusion list twice, and the count did it for the live jobs of every
 * company to show six of them. The companies are now read first and only
 * theirs are counted. The read depends on the category and the state alone, so
 * it goes through the shared data cache and profiles that have both in common
 * share it (tests/unit/company-similar-employers.test.ts sets the cards beside
 * that query's).
 *
 * The window equals the profile page's own (`revalidate` in ./page.tsx):
 * Next.js gives a page the shortest cache window in its tree, so a shorter one
 * here would make every profile re-render that often.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { activeIndexableJobWhere } from '@/lib/active-job-filter';
import { sharedCachedRead } from '@/lib/data-cache';
import { categoryPredicateWhere, type CategoryTag } from '@/lib/pseo/category-tagger';
import { STATE_CODES } from '@/lib/pseo/setting-state-config';

/** Seconds the candidates are reused across profile renders: an hour, the page's window. */
export const SIMILAR_EMPLOYER_CACHE_SECONDS = 3600;

/** Max similar-employer cards. */
export const MAX_SIMILAR_EMPLOYERS = 6;

/**
 * How many companies the cards are ranked from. Prisma cannot order by a
 * FILTERED relation count (`_count` with a `where` is selectable but not
 * orderable), so the DB sorts by Company.jobCount, an increment-only LIFETIME
 * counter that never decrements when a posting expires. Ordering by it while
 * the card prints the ACTIVE count renders visibly out-of-order cards ("1 open
 * position" above "12 open positions"). Fetch a wider candidate window on that
 * cheap proxy, then re-rank in memory on the active count that is displayed.
 */
export const SIMILAR_EMPLOYER_CANDIDATE_POOL = MAX_SIMILAR_EMPLOYERS * 5;

/** A company a profile may show as similar. Plain JSON: the data cache stores it. */
export interface SimilarEmployerCandidate {
    id: string;
    name: string;
    normalizedName: string;
    logoUrl: string | null;
    /** Live jobs under the profile's own 404 predicate, so a card never advertises a profile that then 404s. */
    activeJobs: number;
}

/**
 * The candidates, straight from the database, largest lifetime count first.
 * One more than the window: a profile leaves itself out of its own cards
 * (selectSimilarEmployers), and the window must still be full without it.
 * A failed read throws.
 *
 * CQ-14: the category match is the category's one predicate
 * (categoryPredicateWhere), the clause its landing and state pages count
 * with, not a bare stored-tag test.
 */
export async function readSimilarEmployerCandidates(
    category: CategoryTag | null,
    stateName: string | null,
): Promise<SimilarEmployerCandidate[]> {
    const now = new Date();
    const similarityOr: Prisma.JobWhereInput[] = [
        ...(category ? [categoryPredicateWhere(category)] : []),
        ...(stateName ? [{ state: stateName }, { stateCode: STATE_CODES[stateName] }] : []),
    ];
    if (similarityOr.length === 0) return [];
    const companies = await prisma.company.findMany({
        where: {
            jobs: {
                // AND, not a spread: activeIndexableJobWhere() already owns the
                // `OR` key for its null-expiry branch, so spreading it beside
                // `OR: similarityOr` would silently DROP the expiry predicate
                // and match expired jobs.
                some: {
                    AND: [activeIndexableJobWhere(now), { OR: similarityOr }],
                },
            },
        },
        select: { id: true, name: true, normalizedName: true, logoUrl: true },
        orderBy: { jobCount: 'desc' },
        take: SIMILAR_EMPLOYER_CANDIDATE_POOL + 1,
    });
    const groups = await prisma.job.groupBy({
        by: ['companyId'],
        where: { ...activeIndexableJobWhere(now), companyId: { in: companies.map((company) => company.id) } },
        _count: { _all: true },
    });
    const activeJobsById = new Map(groups.map((group) => [group.companyId, group._count._all]));
    return companies
        .map((company) => ({ ...company, activeJobs: activeJobsById.get(company.id) ?? 0 }))
        // Each matched a live job a moment ago; one that expired in between has no card to show.
        .filter((company) => company.activeJobs > 0);
}

/**
 * The candidates through the hourly cache. While a refresh fails, a page being
 * regenerated gets the previous copy; with no copy at all the error reaches
 * the page, which renders without the module.
 */
export const similarEmployerCandidates = sharedCachedRead(
    readSimilarEmployerCandidates,
    ['company-similar-employers', 'v1'],
    SIMILAR_EMPLOYER_CACHE_SECONDS,
);

/**
 * One profile's cards: never the company itself, ranked on the count the card
 * shows (ties broken by name so ISR output is stable across rebuilds).
 */
export function selectSimilarEmployers(
    candidates: readonly SimilarEmployerCandidate[],
    ownId: string,
): SimilarEmployerCandidate[] {
    return candidates
        .filter((candidate) => candidate.id !== ownId)
        .slice(0, SIMILAR_EMPLOYER_CANDIDATE_POOL)
        .sort((a, b) => b.activeJobs - a.activeJobs || a.name.localeCompare(b.name))
        .slice(0, MAX_SIMILAR_EMPLOYERS);
}
