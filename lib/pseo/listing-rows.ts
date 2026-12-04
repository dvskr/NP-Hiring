/**
 * lib/pseo/listing-rows.ts
 *
 * The job rows a listing page shows, read through the shared data cache (rank
 * audit 2026-12-04 B12). Every listing reads `searchParams` (?page=N), which
 * keeps it out of the full-route cache, so each request rendered against the
 * database: the crawl's slowest pages were the busiest listings (full-time 8.1
 * s, pediatric 4.9 s, part-time 3.5 s). The scope's facts were already shared
 * for an hour (lib/pseo/listing-facts.ts); the page of rows is shared too,
 * keyed by the scope and the page window, so a listing costs one query per
 * quarter hour per page instead of one per request.
 *
 * The window is no shorter than any listing page's own `revalidate`
 * (tests/regressions/listing-rows-cache.test.ts checks each reader): a shorter
 * one would make a page regenerate that often. A closed job's own URL answers
 * 410 from middleware at once, so a cached row whose job has expired since it
 * was read is dropped at render time (linkableListingRows), by the same date
 * rule jobLinkTargetWhere applies to job-page links.
 */
import type { Job, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { sharedCachedRead } from '@/lib/data-cache';
import { canonicalBucketWhere } from '@/lib/canonical-counts';
import { BEST_SORT_ORDER_BY } from '@/lib/utils/job-sort';
import { JOB_LISTING_OMIT } from '@/lib/pseo/job-listing-omit';

/**
 * Seconds a page of listing rows is shared across requests. Quarter of an
 * hour, so a card does not keep linking a job that has closed for long; the
 * facts beside it keep their own hour (LISTING_FACTS_CACHE_SECONDS).
 */
export const LISTING_ROWS_CACHE_SECONDS = 900;

/**
 * Drop rows whose job will have expired before the page that shows them is
 * regenerated: the rule of jobLinkTargetWhere (no expiry, or one that outlives
 * the cache window), applied to rows read up to LISTING_ROWS_CACHE_SECONDS ago.
 */
export function linkableListingRows<T extends { expiresAt?: Date | null }>(rows: readonly T[], now: Date = new Date()): T[] {
  const outlivesPage = now.getTime() + LISTING_ROWS_CACHE_SECONDS * 1000;
  return rows.filter((row) => !row.expiresAt || row.expiresAt.getTime() > outlivesPage);
}

/**
 * The Job columns that are dates. The data cache stores JSON, which turns a
 * Date into a string; a card reads these as Dates, so they are revived. A
 * test compares this list with the schema's Job model, so a new date column
 * cannot be left out.
 */
export const JOB_DATE_COLUMNS = [
  'unpublishedAt',
  'archivedAt',
  'adminHoldAt',
  'lastRenewedAt',
  'createdAt',
  'updatedAt',
  'contentChangedAt',
  'expiresAt',
  'originalPostedAt',
  'lastLinkCheckedAt',
  'lastEnrichedAt',
  'healthLastSeenAt',
  'twinCompanyLinkedAt',
] as const;

/** One row back from the data cache, its date columns as Dates again. */
export function reviveJobRow<T extends object>(stored: T): T {
  const row = { ...stored } as Record<string, unknown>;
  for (const column of JOB_DATE_COLUMNS) {
    const value = row[column];
    if (typeof value === 'string') row[column] = new Date(value);
  }
  return row as T;
}

/** What the data cache can hold: the row query's arguments are not serializable, so they wait here. */
const rowScopes = new Map<string, Prisma.JobWhereInput>();

async function readListingRows(scopeKey: string, skip: number, take: number): Promise<Job[]> {
  const bucket = rowScopes.get(scopeKey);
  if (!bucket) throw new Error(`[listing-rows] no bucket registered for scope "${scopeKey}"`);
  const rows = await prisma.job.findMany({
    where: canonicalBucketWhere(bucket),
    omit: JOB_LISTING_OMIT,
    orderBy: BEST_SORT_ORDER_BY,
    skip,
    take,
  });
  return Array.isArray(rows) ? (rows as Job[]) : [];
}

const sharedListingRows = sharedCachedRead(readListingRows, ['listing-rows', 'v1'], LISTING_ROWS_CACHE_SECONDS);

/**
 * One page of a scope's listing rows, newest-best first (BEST_SORT_ORDER_BY),
 * on the canonical predicate. `scopeKey` names the scope like getListingFacts
 * does and must be one key per distinct bucket (for example
 * "category-landing:part-time"); `bucket` is the caller's own clause.
 */
export async function getCachedListingRows(
  scopeKey: string,
  bucket: Prisma.JobWhereInput,
  skip: number,
  take: number,
): Promise<Job[]> {
  rowScopes.set(scopeKey, bucket);
  const stored = (await sharedListingRows(scopeKey, skip, take)) as Job[];
  return linkableListingRows(stored.map(reviveJobRow));
}
