/**
 * app/jobs/[slug]/link-scope-cache.ts
 *
 * The job page's "Similar jobs" feed and its named link sections draw on five
 * scopes: the employer, the city, the state, the work mode and the new-grad
 * flag. Each scope's newest postings were read again on every job render,
 * five queries per cache miss, three of them case-insensitive equality scans
 * that no index serves. A crawl through a state's job pages (2026-11-29,
 * 09:15 UTC: about a hundred job pages a minute) re-read the same few state,
 * city and mode lists hundreds of times and the pooler ran out of clients.
 *
 * Each scope's newest ids now come from the shared data cache, keyed by the
 * scope and its value (lower-cased where the match is case-insensitive), so
 * every job page in that scope reuses one read. The page then loads the
 * picked rows by id in one query that re-applies the link filter
 * (jobLinkTargetWhere), so a job that closed since the ids were cached never
 * shows.
 *
 * The window is the job page's own (JOB_PAGE_PLACE_CACHE_SECONDS, guarded by
 * tests/regressions/job-page-isr-window.test.ts): a shorter one would make
 * every job page re-render that often.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { sharedCachedRead } from '@/lib/data-cache';
import { withListingQuarantine } from '@/lib/pseo/listing-where';
import { JOB_PAGE_PLACE_CACHE_SECONDS } from './place-cache';

export type LinkScope = 'employer' | 'city' | 'state' | 'mode' | 'new-grad';

/**
 * Ids kept per scope: the largest list the page takes (5, its related
 * limit) plus one, because the job being rendered can be among them.
 */
export const LINK_SCOPE_TAKE = 6;

/** The scope's own clause, the same match getJobLinkLists used to run. */
export function linkScopeWhere(scope: LinkScope, value: string) {
  switch (scope) {
    case 'employer':
      return { employer: value };
    case 'city':
      return { city: { equals: value, mode: 'insensitive' as const } };
    case 'state':
      return { state: { equals: value, mode: 'insensitive' as const } };
    case 'mode':
      return { mode: { equals: value, mode: 'insensitive' as const } };
    case 'new-grad':
      return { newGradFriendly: true };
  }
}

/** The cache key value for a scope: case-insensitive scopes share one entry per spelling. */
export function linkScopeValue(scope: LinkScope, value: string): string {
  return scope === 'employer' ? value : scope === 'new-grad' ? '' : value.trim().toLowerCase();
}

/**
 * The jobs a job page may link (its "Similar jobs" feed and its named link
 * sections), with `scope` the caller's own clause (a scope, or the picked
 * ids). A linked URL must still answer 200 while the cached page is served:
 * in the site audit crawl of 2026-11-29 most broken internal links were job
 * pages linking other job pages that already answered 410.
 *
 *   - Live by the rule middleware.ts answers a job URL with (its job 410
 *     gate): published, inside its run, not a repeated dead link, and passing
 *     the profession quarantine. PUBLISHED_LISTING_WHERE carries the last two
 *     but no expiry clause, so a row past its expiresAt that cleanup had not
 *     yet unpublished was linked while its own URL already answered 410.
 *   - Not a free copy of a live paid post (lib/paid-post-twins.ts): its URL
 *     redirects to that post.
 *   - Still inside its run when the linking page's cached copy runs out: a
 *     job page is served from cache for JOB_PAGE_PLACE_CACHE_SECONDS, so a
 *     job whose expiresAt falls inside that window would answer 410 while the
 *     cached page still links it. The same rule the twin redirect follows on
 *     the job page ("outlives the cache window").
 */
export function jobLinkTargetWhere(scope: Prisma.JobWhereInput, now: Date = new Date()): Prisma.JobWhereInput {
  const outlivesPage = new Date(now.getTime() + JOB_PAGE_PLACE_CACHE_SECONDS * 1000);
  const scopeAnd = scope.AND === undefined ? [] : Array.isArray(scope.AND) ? scope.AND : [scope.AND];
  return withListingQuarantine({
    ...scope,
    isPublished: true,
    shadowedByJobId: null,
    AND: [...scopeAnd, { OR: [{ expiresAt: null }, { expiresAt: { gt: outlivesPage } }] }],
  });
}

export async function readLinkScopeIds(scope: LinkScope, value: string): Promise<string[]> {
  const rows = await prisma.job.findMany({
    where: jobLinkTargetWhere(linkScopeWhere(scope, value)),
    orderBy: { createdAt: 'desc' },
    take: LINK_SCOPE_TAKE,
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

/** A scope's newest published job ids, newest first, shared by every job page in it. */
export const linkScopeIds = sharedCachedRead(
  readLinkScopeIds,
  ['job-page-link-scope-ids', 'v1'],
  JOB_PAGE_PLACE_CACHE_SECONDS,
);
