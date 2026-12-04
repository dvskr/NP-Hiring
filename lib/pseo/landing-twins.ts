/**
 * lib/pseo/landing-twins.ts
 *
 * Near-twin category landings (rank audit 2026-12-04 B15). Five pairs of
 * landings list largely the same postings under two names, so Google meets
 * the same page twice: new grad and entry level, hospital and inpatient,
 * contract and 1099, travel and locum tenens, VA and veterans. When both of a
 * pair index and share MAX_SIBLING_OVERLAP_FOR_SETTING_STATE_INDEX (0.7) or
 * more of the smaller one's postings, only the larger indexes and the smaller
 * answers `noindex, follow`, the rule setting x state pages already follow
 * (lib/pseo/setting-state-index.ts). It is applied to the named pairs only: a
 * general rule would also close a head landing that merely contains another
 * (remote and telehealth, a specialty and its setting).
 *
 * The aggregate-pseo cron is the only writer of the verdict (the stored
 * 'category-landing' row); the sitemap, the hub and footer link lists and the
 * twin pages' robots all read that stored verdict. Pure.
 */
import { MAX_SIBLING_OVERLAP_FOR_SETTING_STATE_INDEX } from './render-gate';
import { siblingOverlap } from './setting-state-index';

/** The near-twin pairs, each written as [a, b]; the order carries no meaning. */
export const LANDING_TWIN_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['new-grad', 'entry-level'],
  ['hospital', 'inpatient'],
  ['contract', '1099'],
  ['travel', 'locum-tenens'],
  ['va', 'veterans'],
];

/** Every slug that is half of a pair. */
export const LANDING_TWIN_SLUGS: ReadonlySet<string> = new Set(LANDING_TWIN_PAIRS.flat());

/** One landing as the cron computed it. */
export interface LandingTwinCandidate {
  slug: string;
  /** The job ids behind the landing (the canonical bucket). */
  jobIds: readonly string[];
  /** Distinct postings behind them: the size twins are ranked by. */
  postings: number;
  /** The listing floor's verdict before de-duplication. */
  passes: boolean;
}

/**
 * The slugs whose passing verdict must close: for each pair with both halves
 * passing, the smaller half when the two share the overlap threshold or more
 * (larger postings first, then more jobs, then slug order, so a tie closes
 * the same page every run). A pair with a half missing or already closed
 * stays as it is.
 */
export function landingTwinsToClose(candidates: readonly LandingTwinCandidate[]): Set<string> {
  const bySlug = new Map(candidates.map((c) => [c.slug, c]));
  const closed = new Set<string>();
  for (const [a, b] of LANDING_TWIN_PAIRS) {
    const first = bySlug.get(a);
    const second = bySlug.get(b);
    if (!first || !second || !first.passes || !second.passes) continue;
    if (siblingOverlap(first.jobIds, second.jobIds) < MAX_SIBLING_OVERLAP_FOR_SETTING_STATE_INDEX) continue;
    const [larger, smaller] = [first, second].sort(
      (x, y) => y.postings - x.postings || y.jobIds.length - x.jobIds.length || x.slug.localeCompare(y.slug),
    );
    void larger;
    closed.add(smaller.slug);
  }
  return closed;
}
