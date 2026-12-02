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
 * picked rows by id in one query that re-applies the published filter, so a
 * job that closed since the ids were cached never shows.
 *
 * The window is the job page's own (JOB_PAGE_PLACE_CACHE_SECONDS, guarded by
 * tests/regressions/job-page-isr-window.test.ts): a shorter one would make
 * every job page re-render that often.
 */
import { prisma } from '@/lib/prisma';
import { sharedCachedRead } from '@/lib/data-cache';
import { PUBLISHED_LISTING_WHERE } from '@/lib/pseo/listing-where';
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

export async function readLinkScopeIds(scope: LinkScope, value: string): Promise<string[]> {
  const rows = await prisma.job.findMany({
    // Never a free copy of a live paid post (lib/paid-post-twins.ts).
    where: { shadowedByJobId: null, ...PUBLISHED_LISTING_WHERE, ...linkScopeWhere(scope, value) },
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
