/**
 * lib/pseo/answer-first.ts
 *
 * The pieces of the answer-first layout (SEO, AEO and GEO round 2,
 * 2026-12-03) that the category landing template and the remote,
 * telehealth and part-time hubs share:
 *   - the word window of the opening answer, counted the way the tests
 *     count it (whitespace-separated words);
 *   - the review date of the copy, an editorial literal (audit B54: never a
 *     render-time date presented as freshness), beside the newest-listing
 *     date, which is data;
 *   - the data rows of the at-a-glance tables: open positions at the
 *     display floor, the gated posted median, and the cited BLS median
 *     labelled as the figure for all nurse practitioners;
 *   - the pay answers, which name what BLS does not publish rather than
 *     stretching the all-NP median over one kind of role.
 * No database access: every figure arrives in ListingFacts or comes from
 * lib/stats-sources.ts.
 */
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { COUNT_DISPLAY_FLOOR } from '@/lib/canonical-counts';
import { formatCount, pluralize } from '@/lib/display-text';
import type { BenchmarkRow } from '@/components/tools/benchmark-model';
import type { ListingFacts } from './listing-facts';
import { formatK, formatUtcDate } from './listing-narrative';

/** The opening answer under the H1 runs 40 to 60 words. */
export const ANSWER_MIN_WORDS = 40;
export const ANSWER_MAX_WORDS = 60;

/** Whitespace-separated words, the count the word window is held to. */
export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * The UTC day the answer-first copy on these pages was last reviewed: the
 * openings, the question sections and the at-a-glance rows. A literal, so
 * cached HTML never claims a review that did not happen; move it in the
 * same change that edits that copy.
 */
export const ANSWER_FIRST_REVIEWED = '2026-12-03';

/** "December 3, 2026" for a UTC calendar day. */
export function formatReviewedDate(day: string = ANSWER_FIRST_REVIEWED): string {
  return formatUtcDate(new Date(`${day}T00:00:00Z`));
}

/** The newest listing's posted day, for the date line; null when no row carries a date. */
export function newestListingDate(facts: Pick<ListingFacts, 'recency'>): { iso: string; label: string } | null {
  const newest = facts.recency.newestPostedAt;
  if (!newest || Number.isNaN(newest.getTime())) return null;
  return { iso: newest.toISOString().slice(0, 10), label: formatUtcDate(newest) };
}

/** A source the page names: an external page it links, or this board's own listings (no link). */
export interface SourceLink {
  label: string;
  href: string | null;
}

/** One row of an at-a-glance table: every row names where its value comes from. */
export interface GlanceRow {
  label: string;
  value: string;
  sources: SourceLink[];
}

/**
 * The page's sources line: every source a rendered row cites, once each,
 * in row order. Links within the page (a "#section" anchor) point at copy
 * on the page itself and are not sources.
 */
export function sourcesFromRows(rows: readonly GlanceRow[]): SourceLink[] {
  const seen = new Set<string>();
  const out: SourceLink[] = [];
  for (const source of rows.flatMap((row) => row.sources)) {
    if (source.href?.startsWith('#') || seen.has(source.label)) continue;
    seen.add(source.label);
    out.push(source);
  }
  return out;
}

/** The board's own listings, the source of every live count and posted median. */
export const LISTINGS_SOURCE: SourceLink = { label: `${brand.name} listings`, href: null };

const BLS = STAT_SOURCES.npMedianWageBls;

/** The cited OEWS page behind the national median. */
export const BLS_MEDIAN_SOURCE: SourceLink = { label: BLS.source, href: BLS.sourceUrl };

/** "May 2025" from the entry's own asOf, so the short cite follows a refresh. */
const BLS_AS_OF_LABEL = new Date(`${BLS.asOf}-01T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "$132,300 (BLS OEWS, May 2025)". */
const BLS_SHORT = `${BLS.formatted} (${BLS.source.split(',')[0]}, ${BLS_AS_OF_LABEL})`;

/** The labelled national figure, as a clause: "the national median annual wage for all nurse practitioners is $132,300 (BLS OEWS, May 2025)". */
export const NATIONAL_ALL_NP_CLAUSE = `the national median annual wage for all ${brand.niche.descriptor}s is ${BLS_SHORT}`;

/**
 * Open positions, at the display floor only: a live count below
 * COUNT_DISPLAY_FLOOR is omitted, never printed small. The employer clause
 * follows the same floor.
 */
export function openPositionsRow(facts: Pick<ListingFacts, 'total' | 'distinctEmployers'>): GlanceRow | null {
  if (facts.total < COUNT_DISPLAY_FLOOR) return null;
  const positions = `${facts.total.toLocaleString('en-US')} ${pluralize(facts.total, 'open position')}`;
  const employers = facts.distinctEmployers >= COUNT_DISPLAY_FLOOR
    ? ` from ${facts.distinctEmployers.toLocaleString('en-US')} ${pluralize(facts.distinctEmployers, 'employer')}`
    : '';
  return { label: 'Open positions', value: `${positions}${employers}`, sources: [LISTINGS_SOURCE] };
}

/** The gated posted median, only when the publishing gate passed. */
export function postedMedianRow(benchmark: BenchmarkRow | null): GlanceRow | null {
  if (!benchmark) return null;
  return {
    label: 'Median posted pay',
    value: `${formatK(benchmark.median)} a year, across ${formatCount(benchmark.employers, 'employer')} that state an annual salary`,
    sources: [LISTINGS_SOURCE],
  };
}

/** The cited BLS median, labelled national and all-NP. Never on an APRN role that is not an NP. */
export function blsMedianRow(): GlanceRow {
  return {
    label: `National median wage, all ${brand.niche.short}s`,
    value: `${BLS.formatted} a year (${BLS_AS_OF_LABEL} data)`,
    sources: [BLS_MEDIAN_SOURCE],
  };
}

/** "Telehealth NP listings" from "telehealth NP": the sentence-start form of a mid-sentence noun. */
function sentenceStart(noun: string): string {
  return noun.charAt(0).toUpperCase() + noun.slice(1);
}

/**
 * The posted-median sentence a pay question leads with when the gate
 * passed: "{Noun} listings on NP Hiring that state an annual salary post a
 * median of $128K, across 7 employers."
 */
export function postedMedianSentence(noun: string, benchmark: BenchmarkRow): string {
  return `${sentenceStart(noun)} listings on ${brand.name} that state an annual salary post a median of ${formatK(benchmark.median)}, across ${formatCount(benchmark.employers, 'employer')}.`;
}

/**
 * Direct answer to a hub's pay question ("How much do remote nurse
 * practitioners make?"). BLS publishes no separate series for remote,
 * telehealth or part-time work, so the answer says so and labels the
 * national figure as all nurse practitioners; the page's own gated median
 * leads when it publishes.
 */
export function buildHubPayAnswer(input: { noun: string; series: string; benchmark: BenchmarkRow | null }): string {
  const { noun, series, benchmark } = input;
  const national = `BLS does not publish ${series} pay separately, and ${NATIONAL_ALL_NP_CLAUSE}.`;
  return benchmark ? `${postedMedianSentence(noun, benchmark)} ${national}` : national;
}
