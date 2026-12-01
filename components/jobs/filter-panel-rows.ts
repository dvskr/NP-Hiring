import type { FilterCounts } from '@/types/filters';
import { EXPERIENCE_FILTER_BUCKETS } from '@/lib/filters';

/**
 * What a job type row of the /jobs sidebar reads. 'Other' (the value in the
 * URL and the key of the count) is the postings whose source names no type,
 * so the row says that. Pure.
 */
export function jobTypeRowLabel(type: string): string {
  return type === 'Other' ? 'Not stated' : type;
}

/**
 * Whether the "I have N+ years" rows are shown: while any of them would narrow
 * the list, or one is ticked. Where the postings in view state no years every
 * row lists all of them, and three rows that change nothing are not a filter.
 * Before the counts load they are shown. Pure.
 */
export function showsYourExperience(counts: Pick<FilterCounts, 'minYears' | 'total'> | null, ticked: boolean): boolean {
  if (ticked || !counts) return true;
  return EXPERIENCE_FILTER_BUCKETS.some((years) => counts.minYears[years] !== counts.total);
}
