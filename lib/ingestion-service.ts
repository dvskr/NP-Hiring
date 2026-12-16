import { randomUUID } from 'crypto';
import { brand } from '@/config/brand';
import { prisma } from './prisma';
// (GREENHOUSE_TOTAL_CHUNKS import removed 2026-07-02 — it was unused here;
// chunk totals are consumed via CHUNKED_SOURCE_TOTAL_CHUNKS in
// lib/health/chunked-presence.ts and the cron schedule in config/cron-schedule.ts.)
import { getLastRunDiagnostics as getFantasticJobsDiag } from './aggregators/fantastic-jobs-db';
import { normalizeJobWithReason, rawExternalId } from './job-normalizer';
import { checkDuplicate, buildJobIdentityKey, buildSiteIdentityKey, buildApplyUrlPathKey } from './deduplicator';
import { parseLocation } from './location-parser';
import { storedLocality } from './location-fallback';
import { getOrCreateCompany } from './company-normalizer';
import { recordIngestionStats } from './source-analytics';
import { classifyRelevance } from './utils/job-filter';
import {
  classifyProfession,
  NON_NP_PROFESSION_CLASSES,
  PROFESSION_PUBLISH_CONFIDENCE_FLOOR,
  PROFESSION_CLASSIFIER_VERSION,
  type ProfessionClass,
} from './profession-classifier';
import { computeCompleteness } from './job-normalizer';
import { extractWithLLM, type LLMExtractResult } from './llm-enrichment';
import { classifyJobTags, type CategoryTag } from './pseo/category-tagger';
import { deriveExperienceLabel } from './experience-label';
import { collectEmployerEmails } from './employer-email-collector';
import { mineAndPersistFromJob } from './lead-persistence';
import { recordSourcePresence, loadHistoricalAvgFetched } from './health/source-presence';
import { HealthRecorder } from './health/recorder';
import { slugify } from './utils';
import { recordChunkAndMaybeAggregate } from './health/chunked-presence';
import { checkJobHealth, type HealthReason } from './health/check-job-health';
import { decideRenewal, renewalWrite, type IncomingListing, type TakedownCause } from './health/renewal-decision';
import { presenceUnpublishMinMisses } from './health/presence-unpublish-threshold';

/**
 * Reasons we reject a job at ingest time. Only the highest-confidence
 * "definitively dead" signals — soft_404 and inconclusive_* never block
 * the insert because we'd rather admit a borderline job and let the
 * dead-link cron's multi-signal voting catch it on the next run.
 */
const INGEST_DEAD_REASONS: ReadonlySet<HealthReason> = new Set([
  'http_404',
  'http_410',
  'greenhouse_api_404',
  'lever_api_404',
  'smartrecruiters_api_404',
]);

/** How far back a low-completeness rejection counts as "already tried". */
const LLM_RESCUE_MEMORY_DAYS = 7;

/**
 * True when the inline LLM rescue should be skipped for a posting: the same
 * posting, with a description of the same length, was already rejected as
 * low-completeness inside LLM_RESCUE_MEMORY_DAYS. The rescue ran on that text
 * then and did not lift it over the floor, so running it again buys nothing.
 * A posting whose description has changed length is tried again.
 */
export function llmRescueAlreadyFailed(
  previousDescriptionLength: number | undefined,
  currentDescriptionLength: number,
): boolean {
  return previousDescriptionLength !== undefined && previousDescriptionLength === currentDescriptionLength;
}

/**
 * externalId → raw description length, for this source's postings rejected as
 * low-completeness in the last LLM_RESCUE_MEMORY_DAYS (latest rejection wins).
 *
 * Why: every ingest run used to send the same hopeless postings back to the
 * model. Greenhouse chunk 3 fetched in 1 second and then ran 229 seconds,
 * twice a day, on 12 OnePeak Medical postings (168 identical rejections in a
 * week); JazzHR did the same with 20. That used the whole ingest budget, so
 * postings later in the list lost their own rescue and any tenant added to
 * the chunk would have been cut off unprocessed.
 *
 * Returns an empty map on any error: the run then behaves as it always did.
 */
async function loadFailedLlmRescues(source: string): Promise<Map<string, number>> {
  try {
    const since = new Date(Date.now() - LLM_RESCUE_MEMORY_DAYS * 24 * 60 * 60 * 1000);
    const rows = await prisma.$queryRaw<Array<{ external_id: string; len: number | null }>>`
      SELECT DISTINCT ON (external_id)
             external_id,
             length(coalesce(raw_data->>'description', raw_data->>'job_description', ''))::int AS len
        FROM rejected_jobs
       WHERE source_provider = ${source}
         AND rejection_reason = 'normalizer_low_completeness'
         AND external_id IS NOT NULL
         AND created_at > ${since}
       ORDER BY external_id, created_at DESC`;
    return new Map(rows.map((row) => [row.external_id, Number(row.len ?? 0)]));
  } catch (e) {
    console.warn(`[Ingest][${source}] could not load earlier LLM-rescue failures; rescuing as usual:`, e);
    return new Map();
  }
}

// ── Global dedup maps (pre-loaded once at start of full ingestion run) ──
let globalExternalIdMap: Map<string, { id: string; sourceProvider: string; originalPostedAt: Date | null }> | null = null;
let globalApplyLinkMap: Map<string, string> | null = null; // buildApplyUrlPathKey(applyLink) -> jobId
// 2026-05-05: third map added after prod audit found Strategy 2 ("exact
// title+employer+location") was silently dropping dupes whenever > 50
// candidates shared a title prefix (LifeStance had 27× duplicates of one
// identity). Memory-resident lookup eliminates that cap.
let globalTitleKeyMap: Map<string, string> | null = null; // identityKey -> jobId
// 2026-09-28 (indexing audit CQ-10): the same key over the PARSED work site,
// so "Denver, CO" and "Denver, Colorado, United States" are one posting.
let globalSiteKeyMap: Map<string, string> | null = null; // buildSiteIdentityKey -> jobId
import { pingAllSearchEnginesBatch } from './search-indexing';
import { withoutPaidPostCopies } from './paid-post-copy-pings';
import { computeQualityScore } from './utils/quality-score';
import { inngest } from './inngest/client';

// JobSource is defined in lib/aggregators/types.ts and re-exported here
// so legacy callers (scripts, cron route) keep working unchanged.
export type { JobSource } from './aggregators/types';
import type { FetchOptions, JobSource } from './aggregators/types';
import { aggregators } from './aggregators/registry';

/** Single source of truth — derived from the registry. */
export const ALL_SOURCES: JobSource[] = Object.keys(aggregators) as JobSource[];

export interface IngestionResult {
  source: JobSource;
  fetched: number;
  added: number;
  duplicates: number;
  errors: number;
  duration: number;
  newJobUrls: string[];
  newJobIds: string[];
  /**
   * Rejection counts grouped by `rejectionReason`. Captures the
   * fetched→added funnel collapse — pre-2026-05-06 we saw `47,563 fetched
   * → 37 added` for greenhouse with no visibility into where the other
   * 47k went (relevance? normalizer? probe?). Now surfaced in the Discord
   * summary so the funnel is observable.
   */
  rejectedByReason: Record<string, number>;
  /**
   * Per-job exceptions classified by kind ("db_unique", "db_other",
   * "fetch_or_network", "unknown"). Sums to `errors`. Lets the cron
   * summary distinguish "ten DB write conflicts" from "ten normalizer
   * crashes" without parsing logs.
   */
  errorsByKind: Record<string, number>;
  /**
   * External API request count consumed by this run, for sources that
   * surface a quota (currently only fantastic-jobs-db on RapidAPI's
   * 20k/mo Ultra plan). Persisted to cron_runs.metrics so weekly /
   * monthly usage is queryable without leaving the codebase.
   */
  apiCallsUsed?: number;
}

// Max time budget per cron invocation — stop gracefully before Vercel's 300s hard limit
const MAX_INGESTION_MS = 240_000; // 240s (leave 60s buffer for post-processing)

// Sources whose fetch is split across multiple cron chunks. Source-presence
// tracking is unsafe per-chunk (would falsely mark jobs from other chunks as
// missing). Sprint 3 will run an aggregated presence check after all chunks
// land. Until then we skip these sources from per-run presence updates.
const CHUNKED_SOURCES: ReadonlySet<JobSource> = new Set(['greenhouse', 'workday']);

// Quality score is computed for every job after insert and used as a
// ranking signal (DB index `qualityScore(sort: Desc)`). It is intentionally
// NOT used as a hard gate: at the catalog's current distribution (mean
// ~35, P5 < 10), any gate strict enough to bite (>=30) would unpublish
// ~40% of inventory, while a gate lax enough to be safe (5) catches zero.
// Ranking-by-quality already surfaces good jobs first without the
// false-positive risk of an unpublish gate. Last reviewed: 2026-04-30.

const STATE_NAME_TO_CODE: Record<string, string> = {
  'alabama':'AL','alaska':'AK','arizona':'AZ','arkansas':'AR','california':'CA',
  'colorado':'CO','connecticut':'CT','delaware':'DE','florida':'FL','georgia':'GA',
  'hawaii':'HI','idaho':'ID','illinois':'IL','indiana':'IN','iowa':'IA',
  'kansas':'KS','kentucky':'KY','louisiana':'LA','maine':'ME','maryland':'MD',
  'massachusetts':'MA','michigan':'MI','minnesota':'MN','mississippi':'MS',
  'missouri':'MO','montana':'MT','nebraska':'NE','nevada':'NV','new hampshire':'NH',
  'new jersey':'NJ','new mexico':'NM','new york':'NY','north carolina':'NC',
  'north dakota':'ND','ohio':'OH','oklahoma':'OK','oregon':'OR','pennsylvania':'PA',
  'rhode island':'RI','south carolina':'SC','south dakota':'SD','tennessee':'TN',
  'texas':'TX','utah':'UT','vermont':'VT','virginia':'VA','washington':'WA',
  'west virginia':'WV','wisconsin':'WI','wyoming':'WY','district of columbia':'DC',
};

const EXPERIENCE_LLM_TO_CANONICAL: Record<string, string> = {
  'entry level': 'New Grad',
  'entry-level': 'New Grad',
  'mid level': 'Mid-Level',
  'mid-level': 'Mid-Level',
  'senior level': 'Senior',
  'senior-level': 'Senior',
  'director': 'Senior',
};

/**
 * Mutually exclusive work-mode flags for a canonical mode. isRemote means
 * FULLY remote (what /jobs/remote and JobPosting TELECOMMUTE assert), so a
 * hybrid job is never also remote. Mirrors flagsForMode in
 * lib/job-normalizer.ts (reconcileWorkMode), the fresh-ingest path.
 */
export function workModeFlagsFor(mode: string | null): { isRemote: boolean; isHybrid: boolean } {
  if (mode === 'Remote') return { isRemote: true, isHybrid: false };
  if (mode === 'Hybrid') return { isRemote: false, isHybrid: true };
  return { isRemote: false, isHybrid: false };
}

/**
 * Repair plan for a STORED row whose flags may both be true (written before
 * workModeFlagsFor existed). A canonical stored mode decides the pair; with no
 * mode, hybrid wins, matching reconcileWorkMode's location fallback (a hybrid
 * job is not fully remote, so it must not assert TELECOMMUTE). Returns null
 * when the row is already consistent. Used by
 * scripts/backfill-exclusive-work-mode-flags.ts.
 */
export function planExclusiveWorkModeRepair(row: {
  mode: string | null;
  isRemote: boolean;
  isHybrid: boolean;
}): { isRemote: boolean; isHybrid: boolean } | null {
  if (!(row.isRemote && row.isHybrid)) return null;
  const canonical = row.mode === 'Remote' || row.mode === 'Hybrid' || row.mode === 'In-Person';
  return canonical ? workModeFlagsFor(row.mode) : { isRemote: false, isHybrid: true };
}

/**
 * US states, DC and the inhabited territories, plus the country-level
 * catch-alls a multi-jurisdiction posting uses for its "anywhere" variant.
 * Lowercase, compared after stripping a "Commonwealth of" / "State of" prefix.
 */
const TITLE_JURISDICTION_NAMES: ReadonlySet<string> = new Set([
  ...Object.keys(STATE_NAME_TO_CODE),
  'washington dc', 'washington d.c.', 'puerto rico', 'guam', 'american samoa',
  'northern mariana islands', 'the northern mariana islands', 'u.s. virgin islands',
  'us virgin islands', 'virgin islands', 'usa', 'u.s.a.', 'us', 'u.s.', 'united states',
  'united states of america', 'nationwide', 'all states', 'multi-state', 'multistate',
]);

function isJurisdictionSegment(segment: string): boolean {
  const s = segment
    .trim()
    .toLowerCase()
    .replace(/^(?:the\s+)?(?:commonwealth|state|territory)\s+of\s+/, '')
    .replace(/\s+/g, ' ');
  return s.length > 0 && TITLE_JURISDICTION_NAMES.has(s);
}

/**
 * Display-safe title for an aggregated posting.
 *
 * 1. Em and en dashes become a spaced hyphen (site copy rule: no em/en
 *    dashes in visible text), so "Nurse Practitioner — Remote" reads "Nurse Practitioner - Remote".
 * 2. A trailing " | <jurisdiction>" segment is dropped. Multi-state employers
 *    (Legion Health on Greenhouse) publish one requisition per licensure
 *    state, every copy geolocated to the company HQ ("Austin, Texas"), so a
 *    Texas search listed rows titled "... | District of Columbia" and
 *    "... | Commonwealth of the Northern Mariana Islands". The jurisdiction
 *    segment is the ONLY difference between the copies; removing it makes
 *    the title agree with the stored location and gives every copy the same
 *    title+employer+location identity key, so the dedup pass collapses them
 *    into one listing instead of inserting N near-identical rows.
 *
 * Only a segment that is purely a jurisdiction name is removed, and never the
 * first segment, so "Nurse Practitioner | Texas Oncology" keeps its employer
 * words and a bare "Texas" title is left alone.
 */
export function normalizeIngestedTitle(title: string): string {
  if (!title) return title;
  const dashFree = title
    .replace(/\s*[–—―]\s*/g, ' - ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const segments = dashFree.split(/\s*\|\s*/);
  while (segments.length > 1 && isJurisdictionSegment(segments[segments.length - 1])) {
    segments.pop();
  }
  return segments.join(' | ').trim();
}

/**
 * The stored columns the category tagger reads (indexing audit CQ-05). The
 * same mapping as scripts/indexing-fixes/retag-category-tags.ts, so a tag
 * recomputed at ingest or renewal matches what the re-tag script writes.
 */
export interface CategoryTagInputs {
  title: string;
  description?: string | null;
  descriptionSummary?: string | null;
  jobType?: string | null;
  isRemote?: boolean | null;
  isHybrid?: boolean | null;
  setting?: string | null;
  population?: string | null;
  newGradFriendly?: boolean | null;
  minYearsExperience?: number | null;
  employer?: string | null;
}

/**
 * Fields whose change can move a job's category tags. `mode` is listed
 * because isRemote and isHybrid follow it.
 */
export const CATEGORY_TAG_INPUT_FIELDS = [
  'title',
  'description',
  'descriptionSummary',
  'jobType',
  'mode',
  'isRemote',
  'isHybrid',
  'setting',
  'population',
  'newGradFriendly',
  'minYearsExperience',
  'employer',
] as const;

/** The category tags for a row, from every structured input the tagger reads. */
export function categoryTagsForRow(row: CategoryTagInputs): CategoryTag[] {
  return classifyJobTags({
    title: row.title,
    description: row.description,
    descriptionSummary: row.descriptionSummary,
    jobType: row.jobType,
    isRemote: row.isRemote,
    isHybrid: row.isHybrid,
    setting: row.setting,
    population: row.population,
    newGradFriendly: row.newGradFriendly,
    minYearsExperience: row.minYearsExperience,
    employer: row.employer,
  });
}

/** True when an update writes any field the category tagger reads. */
export function touchesCategoryTagInputs(update: Record<string, unknown>): boolean {
  return CATEGORY_TAG_INPUT_FIELDS.some((field) => Object.prototype.hasOwnProperty.call(update, field));
}

function sameTags(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((tag, i) => tag === b[i]);
}

/**
 * The categoryTags a renewal write must carry, or null when the tags stand.
 * A delta that fills or repairs a tagger input (the job type, the work mode,
 * setting, population or a longer description) re-derives the tags from
 * the updated row, so the listing pages and PseoStats never count a job
 * under a category its stored fields no longer support (CQ-05). Exported
 * for tests.
 */
export function renewalCategoryTags(
  existing: CategoryTagInputs & { categoryTags: readonly string[] },
  delta: Record<string, unknown>,
): CategoryTag[] | null {
  if (!touchesCategoryTagInputs(delta)) return null;
  const tags = categoryTagsForRow({ ...existing, ...delta } as CategoryTagInputs);
  return sameTags(tags, existing.categoryTags) ? null : tags;
}

/**
 * Merge LLM-extracted fields into a normalized job WITHOUT overwriting
 * already-present values. Used by the inline-rescue path for borderline-
 * completeness jobs.
 *
 * Convention matches the enrich-jobs cron's update-data construction —
 * if either codepath changes its merge logic, update the other to match.
 *
 * CQ-05: the LLM can fill the job type, the work mode, setting and
 * population, all inputs of the category tagger, so when any of them
 * changes the tags the normalizer computed are recomputed from the merged
 * row. Exported for tests.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mergeLlmIntoNormalized(job: any, llm: LLMExtractResult): any {
  const next = { ...job };

  // Salary — only fill when the regex pass came up empty. Salary_min from
  // the LLM is already in annual USD per the prompt contract.
  if (llm.salary_min && !next.normalizedMinSalary) {
    const min = Math.round(llm.salary_min);
    const max = Math.round(llm.salary_max ?? llm.salary_min);
    next.normalizedMinSalary = min;
    next.normalizedMaxSalary = max;
    next.minSalary = min;
    next.maxSalary = max;
    next.salaryIsEstimated = true;
    next.salaryConfidence = 0.7;
    // The LLM already annualizes salary_min/max, but reports salary_period as the
    // ORIGINAL unit ('hour'/'month'). Storing that period made the detail page
    // render e.g. "$140,000/hr". The values are annual, so the period is 'year'.
    next.salaryPeriod = 'year';
    next.displaySalary = `$${Math.round(min / 1000)}k to $${Math.round(max / 1000)}k/yr`;
  }

  if (llm.job_type && !next.jobType) next.jobType = llm.job_type;

  if (llm.work_mode && !next.mode) {
    const raw = llm.work_mode.trim();
    const canon =
      raw === 'Telehealth' ? 'Remote'
        : raw === 'On-site' || raw === 'Onsite' ? 'In-Person'
        : raw === 'Remote' || raw === 'Hybrid' || raw === 'In-Person' ? raw
        : null;
    if (canon) {
      // Flags are derived from the mode as a pair, never OR-ed onto whatever
      // the row already carried: setting isHybrid=true while a stale
      // isRemote=true survived made one job count under BOTH the remote and
      // hybrid work-mode facets (facet sum > total).
      const flags = workModeFlagsFor(canon);
      next.mode = canon;
      next.isRemote = flags.isRemote;
      next.isHybrid = flags.isHybrid;
    }
  }

  if (llm.state && !next.state) {
    next.state = llm.state;
    const code = STATE_NAME_TO_CODE[llm.state.toLowerCase()];
    if (code && !next.stateCode) next.stateCode = code;
  }

  // The model's city goes through the same guard as every ingested city
  // (indexing audit CQ-02): digits, street fragments, facility words and
  // sentence fragments are never stored as a town.
  if (llm.city && !next.city) {
    const llmCity = storedLocality(llm.city, (next.stateCode as string | null | undefined) ?? null);
    if (llmCity) next.city = llmCity;
  }

  if (llm.experience_level && !next.experienceLevel) {
    const canon = EXPERIENCE_LLM_TO_CANONICAL[llm.experience_level.toLowerCase()];
    if (canon) next.experienceLevel = canon;
  }

  if (llm.clinical_setting && !next.setting) next.setting = llm.clinical_setting;
  if (llm.patient_population && !next.population) next.population = llm.patient_population;
  if (
    llm.benefits &&
    Array.isArray(llm.benefits) &&
    llm.benefits.length > 0 &&
    (!next.benefits || next.benefits.length === 0)
  ) {
    next.benefits = llm.benefits;
  }

  if (CATEGORY_TAG_INPUT_FIELDS.some((field) => next[field] !== job[field])) {
    next.categoryTags = categoryTagsForRow(next);
  }

  return next;
}

/**
 * Fetch raw jobs from a specific source via the adapter registry.
 *
 * Adapters live in lib/aggregators/, register themselves in
 * lib/aggregators/registry.ts, and implement the standard Aggregator
 * interface from lib/aggregators/types.ts.
 */
async function fetchFromSource(
  source: JobSource,
  options?: {
    chunk?: number;
    fantasticEndpoint?: '24h' | '7d' | '6m';
    onUnavailable?: FetchOptions['onUnavailable'];
    onWalled?: FetchOptions['onWalled'];
    onCoverage?: FetchOptions['onCoverage'];
  },
): Promise<Array<Record<string, unknown>>> {
  const aggregator = aggregators[source];
  if (!aggregator) {
    console.warn(`[Ingestion] Unknown source: ${source}`);
    return [];
  }
  const fetchOpts: FetchOptions = {};
  if (options?.chunk !== undefined) fetchOpts.chunk = options.chunk;
  if (options?.fantasticEndpoint !== undefined) fetchOpts.endpoint = options.fantasticEndpoint;
  if (options?.onUnavailable) fetchOpts.onUnavailable = options.onUnavailable;
  if (options?.onWalled) fetchOpts.onWalled = options.onWalled;
  if (options?.onCoverage) fetchOpts.onCoverage = options.onCoverage;
  return (await aggregator.fetch(fetchOpts)) as unknown as Array<Record<string, unknown>>;
}

/**
 * Extract raw title from a rawJob for early relevance filtering
 */
function extractRawTitle(rawJob: Record<string, unknown>): string {
  return String(
    rawJob.title || rawJob.job_title || rawJob.jobOpeningName || rawJob.positionName || ''
  );
}

/**
 * Extract external IDs from raw fetch results, matching the priority order
 * the normalizer uses (`externalId` → `id` → `external_id`). Returns a
 * de-duplicated array of non-empty string IDs for source-presence tracking.
 */
export function collectExternalIds(rawJobs: Array<Record<string, unknown>>, source: string): string[] {
  const seen = new Set<string>();
  for (const raw of rawJobs) {
    // The normalizer's own reader, so a stored id is always found in the
    // fetch that returned its posting. Exported for tests.
    const id = rawExternalId(raw, source);
    if (id.length === 0) continue;
    seen.add(id);
  }
  return Array.from(seen);
}

/**
 * Ingest jobs from a single source
 */
async function ingestFromSource(source: JobSource, options?: { chunk?: number; fantasticEndpoint?: '24h' | '7d' | '6m' }): Promise<IngestionResult> {
  const startTime = Date.now();
  let fetched = 0;
  let added = 0;
  let duplicates = 0; // "Renewed" jobs are counted as duplicates for now to maintain stats semantics
  let errors = 0;
  const newJobUrls: string[] = [];
  const newJobIds: string[] = [];
  // Running average of the per-insert qualityScore so we can write
  // avgQualityScore to source_stats without a post-hoc SELECT.
  let qualityScoreSum = 0;
  let qualityScoreCount = 0;
  // Sub-bucketed counts of per-job exceptions. Sums to `errors`.
  const errorsByKind: Record<string, number> = {};
  // External API request count, only set for sources with a quota
  // (currently fantastic-jobs-db / RapidAPI Ultra plan).
  let apiCallsUsed: number | undefined;

  try {
    console.log(`\n[${source.toUpperCase()}] Starting ingestion...`);

    // Fetch raw jobs from source. A part the adapter could not read (a Lever
    // tenant that errored) is named here, and the presence check below leaves
    // its postings alone.
    const unavailablePrefixes = new Set<string>();
    // An employer behind Workday's browser check (HTTP 429) is named here
    // too: the presence check below holds its postings until they expire.
    const walledPrefixes = new Set<string>();
    // A source that only reaches recent postings (Adzuna) names how far back
    // this run reached. The presence check below strikes only jobs posted
    // after that: an older posting not returned may well still be open.
    let coveredSince: Date | undefined;
    const rawJobs = await fetchFromSource(source, {
      ...options,
      onUnavailable: (prefix) => unavailablePrefixes.add(prefix),
      onWalled: (prefix) => walledPrefixes.add(prefix),
      onCoverage: (since) => { coveredSince = since; },
    });
    fetched = rawJobs.length;
    if (source === 'fantastic-jobs-db') {
      apiCallsUsed = getFantasticJobsDiag().apiCallsUsed;
    }

    console.log(`[${source.toUpperCase()}] Fetched ${fetched} jobs`);

    // Buffer for rejected jobs (batch-inserted at end)
    const rejectedJobs: Array<{
      title: string;
      employer: string | null;
      location: string | null;
      applyLink: string | null;
      externalId: string | null;
      sourceProvider: string;
      rejectionReason: string;
      rawData: object;
    }> = [];

    if (fetched === 0) {
      // Surface diagnostics to Discord so we can debug without scraping
      // Vercel function logs. Only fantastic-jobs-db exposes a per-run
      // diagnostic accessor today.
      if (source === 'fantastic-jobs-db') {
        try {
          const diag = getFantasticJobsDiag();
          const { sendDiscordMessage } = await import('./discord-notifier');
          // Lean diag: HTTP status + abort reason in the description.
          // Full status counts / first body sample are persisted in the
          // function logs and source_stats — not needed in the channel.
          const summary = `HTTP ${diag.firstResponseStatus ?? '—'} · quota left: ${diag.rateLimitRemaining ?? '?'}`
            + (diag.abortReasons.length > 0 ? ` · aborts: ${diag.abortReasons.join(', ').slice(0, 200)}` : '');
          await sendDiscordMessage('', [{
            title: `⚠️ ${source}: 0 rows fetched`,
            description: summary,
            color: 0xFFAA00,
          }]);
        } catch (e) {
          console.error('[Ingest] Failed to push fantastic-jobs diag to Discord', e);
        }
      }
      return { source, fetched, added, duplicates, errors, duration: Date.now() - startTime, newJobUrls, newJobIds, rejectedByReason: countRejectionsByReason(rejectedJobs), errorsByKind, apiCallsUsed };
    }

    // Use global dedup maps (pre-loaded once at start of full run)
    // Fall back to per-source loading if global maps not available
    let existingJobsMap: Map<string, { id: string; originalPostedAt: Date | null }>;
    if (globalExternalIdMap) {
      // Filter global map for this source
      existingJobsMap = new Map();
      for (const [extId, val] of globalExternalIdMap) {
        if (val.sourceProvider === source) {
          existingJobsMap.set(extId, { id: val.id, originalPostedAt: val.originalPostedAt });
        }
      }
    } else {
      existingJobsMap = new Map();
      const existingJobs = await prisma.job.findMany({
        where: { sourceProvider: source },
        select: { id: true, externalId: true, originalPostedAt: true },
      });
      existingJobs.forEach(job => {
        if (job.externalId) {
          existingJobsMap.set(job.externalId, { id: job.id, originalPostedAt: job.originalPostedAt });
        }
      });
    }

    // Postings the inline LLM rescue already failed on (see loadFailedLlmRescues).
    const failedLlmRescues = await loadFailedLlmRescues(source);
    let llmRescuesSkipped = 0;

    // Every external id this fetch returned. The renewal reads it to tell a
    // stored job whose own posting is still listed from one the source has
    // moved to a new id, and the presence check below reads the same list.
    const fetchedExternalIds = collectExternalIds(rawJobs, source);
    const fetchedIdSet: ReadonlySet<string> = new Set(fetchedExternalIds);

    // The renewal rules live in renewExistingJob; this closure does the
    // per-source bookkeeping around it.
    let expiredByAge = 0;
    let tookOver = 0;
    let leftUnpublished = 0;
    let storedSeparately = 0;

    const renewJob = async (
      id: string,
      title: string,
      existingPostedAt: Date | null | undefined,
      fresh: Record<string, unknown> | null,
      listing: Omit<RenewalListing, 'listedThisRun'>,
    ): Promise<RenewalOutcome['outcome'] | 'failed'> => {
      try {
        const result = await renewExistingJob(id, existingPostedAt, fresh, { ...listing, listedThisRun: fetchedIdSet });
        if (result.outcome === 'age-expired') {
          rejectedJobs.push({
            title: title,
            employer: null,
            location: null,
            applyLink: null,
            externalId: null,
            sourceProvider: source,
            rejectionReason: 'renewal_age_expired',
            rawData: { jobId: id, ageDays: result.ageDays } as object,
          });
          expiredByAge++;
        }
        if (result.outcome === 'left-unpublished') leftUnpublished++;
        if (result.outcome === 'separate') storedSeparately++;
        if (result.outcome === 'took-over') {
          tookOver++;
          // The job answers to the listed posting from here on, in this run
          // too: by its id, by its apply link and by its identity.
          if (listing.externalId) {
            const entry = { id, originalPostedAt: existingPostedAt ?? null };
            existingJobsMap.set(listing.externalId, entry);
            globalExternalIdMap?.set(listing.externalId, { ...entry, sourceProvider: source });
          }
          const pathKey = listing.applyLink ? buildApplyUrlPathKey(listing.applyLink) : null;
          if (globalApplyLinkMap && pathKey && !globalApplyLinkMap.has(pathKey)) globalApplyLinkMap.set(pathKey, id);
          if (globalTitleKeyMap && listing.title && listing.employer && listing.location) {
            const idKey = buildJobIdentityKey(listing.title, listing.employer, listing.location);
            if (!globalTitleKeyMap.has(idKey)) globalTitleKeyMap.set(idKey, id);
          }
        }
        return result.outcome;
      } catch (e) {
        console.error(`[${source.toUpperCase()}] Failed to renew job ${id}:`, e);
        return 'failed';
      }
    };

    // Process each job — with time budget
    let stoppedEarly = false;
    for (let i = 0; i < rawJobs.length; i++) {
      // Check time budget — stop before hitting Vercel's 300s limit
      if (Date.now() - startTime > MAX_INGESTION_MS) {
        console.warn(`[${source.toUpperCase()}] ⏰ Time budget exceeded at job ${i + 1}/${rawJobs.length} — stopping gracefully after ${((Date.now() - startTime) / 1000).toFixed(0)}s`);
        stoppedEarly = true;
        break;
      }

      const rawJob = rawJobs[i];

      try {
        // ── PRE-FILTER: Quick relevance check on raw title BEFORE expensive normalization ──
        // This saves CPU on salary extraction, location parsing, description cleaning
        // for jobs that will be rejected anyway. JSearch already pre-filters internally,
        // but other sources don't.
        const rawTitle = extractRawTitle(rawJob);
        const rawDesc = String(rawJob.description || rawJob.job_description || '');
        const rawEmployer = String(
          rawJob.employer || rawJob.company || rawJob.employer_name || rawJob.organizationName || ''
        );
        if (source !== null && rawTitle) {
          const classification = classifyRelevance(rawTitle, rawDesc, rawEmployer);
          if (!classification.passes) {
            rejectedJobs.push({
              title: rawTitle,
              employer: rawEmployer || null,
              location: String(rawJob.location || rawJob.locationsText || rawJob.job_city || null),
              applyLink: String(rawJob.applyLink || rawJob.apply_link || rawJob.url || rawJob.link || null),
              externalId: String(rawJob.externalId || rawJob.id || rawJob.job_id || null),
              sourceProvider: source,
              // Sub-bucketed reason: 'relevance_no_keyword' | 'relevance_generic_title'
              // | 'relevance_wrong_role'. Old single-bucket 'relevance_filter' is
              // gone. Migrations / queries that filter by reason should be updated.
              rejectionReason: classification.reason,
              rawData: rawJob as object,
            });
            continue;
          }
        }

        // Normalize the job (field extraction, salary parsing, gates, etc.)
        const normalizeResult = normalizeJobWithReason(rawJob, source);

        if (!normalizeResult.job) {
          // Sub-bucketed reasons:
          //   normalizer_missing_required_field
          //   normalizer_missing_description
          //   normalizer_stale_post
          //   normalizer_indirect_apply
          //   normalizer_exception
          rejectedJobs.push({
            title: rawTitle || 'Unknown',
            employer: String(rawJob.employer || rawJob.company || rawJob.employer_name || rawJob.organizationName || null),
            location: String(rawJob.location || rawJob.locationsText || rawJob.job_city || null),
            applyLink: String(rawJob.applyLink || rawJob.apply_link || rawJob.url || rawJob.link || null),
            externalId: String(rawJob.externalId || rawJob.id || rawJob.job_id || null),
            sourceProvider: source,
            rejectionReason: normalizeResult.rejectionReason ?? 'normalizer_exception',
            rawData: rawJob as object,
          });
          continue;
        }
        // Title normalised BEFORE dedup so per-state copies of one posting
        // share an identity key (see normalizeIngestedTitle).
        let normalizedJob = {
          ...normalizeResult.job,
          title: normalizeIngestedTitle(normalizeResult.job.title),
        };

        // ── Inline LLM-rescue pass for borderline-completeness jobs ──
        // If completeness score is between the hard floor (20, enforced by
        // normalizer) and the soft floor (40), we give the job ONE shot at
        // LLM enrichment before rejecting. Only fires when the description
        // is substantive enough for the LLM to do something useful.
        // Time-budgeted to keep us inside the 240s ingest envelope.
        const SOFT_COMPLETENESS_FLOOR = 40;
        const initialScore = computeCompleteness(normalizedJob);
        // The same text already failed the rescue this week: do not ask again.
        const rescueAlreadyFailed =
          initialScore < SOFT_COMPLETENESS_FLOOR &&
          !!normalizedJob.externalId &&
          llmRescueAlreadyFailed(failedLlmRescues.get(normalizedJob.externalId), rawDesc.length);
        if (rescueAlreadyFailed) llmRescuesSkipped++;
        if (
          initialScore < SOFT_COMPLETENESS_FLOOR &&
          !rescueAlreadyFailed &&
          (normalizedJob.description?.length ?? 0) >= 200 &&
          // Don't burn LLM time when the orchestrator's clock is almost up.
          Date.now() - startTime < MAX_INGESTION_MS - 30_000
        ) {
          try {
            const llm = await extractWithLLM(
              normalizedJob.description ?? '',
              normalizedJob.title,
              normalizedJob.employer ?? '',
              normalizedJob.location ?? '',
            );
            if (llm.result) {
              normalizedJob = mergeLlmIntoNormalized(normalizedJob, llm.result);
            }
          } catch (e) {
            // LLM down / network error → fall through with original score.
            console.warn(`[Ingest][${source}] inline LLM enrich failed:`, e);
          }
        }

        const finalScore = computeCompleteness(normalizedJob);
        if (finalScore < SOFT_COMPLETENESS_FLOOR) {
          rejectedJobs.push({
            title: normalizedJob.title,
            employer: normalizedJob.employer || null,
            location: normalizedJob.location || null,
            applyLink: normalizedJob.applyLink || null,
            externalId: normalizedJob.externalId || null,
            sourceProvider: source,
            rejectionReason: 'normalizer_low_completeness',
            rawData: rawJob as object,
          });
          continue;
        }

        // The posting the source just listed, as the renewal reads it
        // (lib/health/renewal-decision.ts has the rules).
        const incomingListing: Omit<RenewalListing, 'listedThisRun'> = {
          source,
          externalId: normalizedJob.externalId || null,
          applyLink: normalizedJob.applyLink || null,
          sourceSite: normalizedJob.sourceSite ?? null,
          title: normalizedJob.title,
          employer: normalizedJob.employer,
          location: normalizedJob.location,
        };

        // Strategy 1: Fast in-memory lookup for exact externalId match
        if (normalizedJob.externalId && existingJobsMap.has(normalizedJob.externalId)) {
          // AUTO-RENEWAL: Job exists, so we extend its life instead of ignoring it
          const existing = existingJobsMap.get(normalizedJob.externalId)!;
          const renewal = await renewJob(existing.id, normalizedJob.title, existing.originalPostedAt, normalizedJob as Record<string, unknown>, incomingListing);

          // Track duplicate for analysis
          rejectedJobs.push({
            title: normalizedJob.title,
            employer: normalizedJob.employer || null,
            location: normalizedJob.location || null,
            applyLink: normalizedJob.applyLink || null,
            externalId: normalizedJob.externalId || null,
            sourceProvider: source,
            rejectionReason: 'duplicate_externalid',
            rawData: { matchedJobId: existing.id, renewal } as object,
          });

          duplicates++; // Count as duplicate (it IS a duplicate, just renewed)
          continue;
        }

        // Strategy 2: Fuzzy matching (only if not found by ID)
        const dupCheck = await checkDuplicate(
          {
            title: normalizedJob.title,
            employer: normalizedJob.employer,
            location: normalizedJob.location,
            externalId: normalizedJob.externalId ?? undefined,
            sourceProvider: normalizedJob.sourceProvider ?? undefined,
            applyLink: normalizedJob.applyLink ?? undefined,
            description: normalizedJob.description ?? null,
          },
          {
            globalTitleKeyMap: globalTitleKeyMap ?? undefined,
            globalSiteKeyMap: globalSiteKeyMap ?? undefined,
            globalApplyLinkMap: globalApplyLinkMap ?? undefined,
          },
        );

        // A match is a duplicate unless the renewal answers 'separate': the
        // matched job is down, this posting may not bring it back, and it
        // stands on its own. It then goes on to be stored like any new job.
        let renewal: string | null = null;
        if (dupCheck.isDuplicate && dupCheck.matchedJobId) {
          // AUTO-RENEWAL: renew the matched job. The match can be a
          // different posting of the same role, which is why the renewal is
          // told which posting this is.
          // Look up the existing job's originalPostedAt for age-cap enforcement
          const matchedJob = await prisma.job.findUnique({
            where: { id: dupCheck.matchedJobId },
            select: { originalPostedAt: true },
          });
          renewal = await renewJob(dupCheck.matchedJobId, normalizedJob.title, matchedJob?.originalPostedAt, normalizedJob as Record<string, unknown>, incomingListing);
        }

        if (dupCheck.isDuplicate && renewal !== 'separate') {
          // Track duplicate for analysis
          rejectedJobs.push({
            title: normalizedJob.title,
            employer: normalizedJob.employer || null,
            location: normalizedJob.location || null,
            applyLink: normalizedJob.applyLink || null,
            externalId: normalizedJob.externalId || null,
            sourceProvider: source,
            rejectionReason: `duplicate_${dupCheck.matchType || 'fuzzy'}`,
            rawData: { matchedJobId: dupCheck.matchedJobId, matchType: dupCheck.matchType, renewal } as object,
          });

          duplicates++;
          continue;
        }

        // ── Ingest-level dead probe ──
        // Cheapest fix for "dead jobs in the catalog": never insert one
        // that's already dead at the source. We probe only on the
        // post-dedup new-insert path — duplicates/renewals are already
        // trusted by prior probes via the dead-link cron.
        //
        // Only the high-confidence dead reasons block the insert. soft_404
        // and inconclusive_* fall through; the dead-link cron's
        // multi-signal voting will catch a real dead on the next pass
        // and a transient probe failure shouldn't reject a valid job.
        //
        // Skipped when applyLink is missing (employer-posted apply-on-
        // platform jobs) since there's nothing external to probe.
        const applyLinkStr =
          typeof normalizedJob.applyLink === 'string' ? normalizedJob.applyLink : null;
        if (applyLinkStr && applyLinkStr.length > 0) {
          try {
            const externalIdForProbe =
              typeof normalizedJob.externalId === 'string'
                ? normalizedJob.externalId
                : null;
            // G4 retry-once (2026-05-06): transient network/timeout/other
            // failures shouldn't blind us to a real http_404. Retry exactly
            // ONCE after a 250ms back-off if the first probe was inconclusive
            // due to a transient error. We do not retry on inconclusive_403
            // (anti-scraper signal — won't change on retry) or _429 (would
            // make the rate-limit worse).
            let probeDecision = await checkJobHealth(applyLinkStr, source, { externalId: externalIdForProbe });
            const TRANSIENT_REASONS = new Set([
              'inconclusive_network',
              'inconclusive_other',
              'inconclusive_3xx_loop',
              'inconclusive_5xx',
            ]);
            if (TRANSIENT_REASONS.has(probeDecision.reason)) {
              await new Promise((resolve) => setTimeout(resolve, 250));
              probeDecision = await checkJobHealth(applyLinkStr, source, { externalId: externalIdForProbe });
            }
            if (INGEST_DEAD_REASONS.has(probeDecision.reason)) {
              rejectedJobs.push({
                title: normalizedJob.title as string,
                employer: (normalizedJob.employer as string) || null,
                location: (normalizedJob.location as string) || null,
                applyLink: applyLinkStr,
                externalId: (normalizedJob.externalId as string) || null,
                sourceProvider: source,
                rejectionReason: 'dead_at_ingest',
                rawData: {
                  probeReason: probeDecision.reason,
                  finalStatus: probeDecision.evidence.finalStatus,
                  finalUrl: probeDecision.evidence.finalUrl,
                  redirectHops: probeDecision.evidence.redirectHops,
                } as object,
              });
              continue;
            }
          } catch (probeErr) {
            // Probe-system failure → accept the job. We never want a
            // bug or transient fault to reject otherwise-valid postings.
            console.warn(
              `[${source.toUpperCase()}] Ingest probe failed for "${normalizedJob.title}" — accepting job:`,
              probeErr,
            );
          }
        }

        // Step 7 enrichment is folded INTO the create payload (was previously
        // 3 SELECTs + 3 UPDATEs after the insert). parseJobLocation post-insert
        // was dead work — the normalizer already populates city/state/etc.
        // companyId and qualityScore can be resolved/computed from in-memory
        // data, so they go into the same `prisma.job.create` call.
        const newId = randomUUID();
        // Use the shared slugify helper so the ingest path and the post-free
        // employer flow can never drift on slug shape. slug is written here
        // at insert and never overwritten on any subsequent update path
        // (renewal/edit/etc.) — see app/jobs/[slug]/page.tsx for the
        // canonical-emit logic that depends on this immutability.
        const slug = slugify(normalizedJob.title as string, newId);

        // Resolve / create the Company row first so we can write companyId
        // in the same insert. Errors are non-fatal — a null companyId is OK.
        let companyId: string | null = null;
        try {
          if (normalizedJob.employer) {
            companyId = await getOrCreateCompany(normalizedJob.employer as string);
          }
        } catch (companyError) {
          console.error(`[${source.toUpperCase()}] Failed to resolve company for "${normalizedJob.title}":`, companyError);
        }

        // Quality score from in-memory normalizedJob — no extra SELECT.
        const qualityScore = computeQualityScore({
          applyLink: (normalizedJob.applyLink as string | null) ?? null,
          displaySalary: (normalizedJob.displaySalary as string | null) ?? null,
          normalizedMinSalary: (normalizedJob.normalizedMinSalary as number | null) ?? null,
          normalizedMaxSalary: (normalizedJob.normalizedMaxSalary as number | null) ?? null,
          descriptionSummary: (normalizedJob.descriptionSummary as string | null) ?? null,
          description: (normalizedJob.description as string | null) ?? null,
          city: (normalizedJob.city as string | null) ?? null,
          state: (normalizedJob.state as string | null) ?? null,
          isEmployerPosted: false, // aggregated jobs are never employer-posted
        });

        // ── Profession classification at insert (live-review fix #1) ──
        // Deterministic rules over title+description (no LLM, no network).
        // Two quarantine triggers, both inserted UNPUBLISHED with
        // isManuallyUnpublished=true so the renewal path (renewJob above)
        // can never silently revive them:
        //   - a confident NON-NP class (pa_only/physician/other_clinical/
        //     nonclinical) — wrong profession, never in scope;
        //   - confidence below the publish floor (incl. unclassifiable
        //     rows) — we quarantine rather than guess.
        // Rows are inserted, never dropped, so the audit trail and a human
        // review path survive. NULL-class rows above the floor cannot occur
        // (null carries confidence 0), so every published insert carries a
        // real class going forward.
        const profession = classifyProfession(
          normalizedJob.title as string,
          (normalizedJob.description as string | null) ?? rawDesc,
        );
        const professionQuarantineReason =
          profession.professionClass !== null &&
          (NON_NP_PROFESSION_CLASSES as readonly ProfessionClass[]).includes(profession.professionClass)
            ? 'non_np_class'
            : profession.confidence < PROFESSION_PUBLISH_CONFIDENCE_FLOOR
              ? 'below_confidence_floor'
              : null;

        const savedJob = await prisma.job.create({
          data: {
            id: newId,
            ...normalizedJob,
            slug,
            companyId,
            qualityScore,
            // A new posting's content is new now (sitemap lastmod, "Last
            // updated"). Later bookkeeping writes never move it.
            contentChangedAt: new Date(),
            professionClass: profession.professionClass,
            professionConfidence: profession.confidence,
            ...(professionQuarantineReason
              ? { isPublished: false, isManuallyUnpublished: true }
              : {}),
          },
        });

        if (professionQuarantineReason) {
          console.warn(
            `[${source.toUpperCase()}] Profession quarantine (${professionQuarantineReason}): "${normalizedJob.title}" ` +
            `class=${profession.professionClass ?? 'null'} confidence=${profession.confidence} rule=${profession.rule}`,
          );
          // Audit row via the JobHealthCheck append-only log — same table the
          // dead-link/expiry unpublish paths use, so "why is this job hidden?"
          // has one answer surface. Non-fatal: losing the audit row must not
          // block the ingest.
          try {
            await prisma.jobHealthCheck.create({
              data: {
                jobId: savedJob.id,
                checkType: 'profession_class',
                outcome: `profession_quarantined_${professionQuarantineReason}`,
                // The listing itself is alive at the source — this is an
                // editorial out-of-scope quarantine, not a dead-link kill.
                alive: true,
                errorMessage:
                  `class=${profession.professionClass ?? 'null'} ` +
                  `confidence=${profession.confidence} rule=${profession.rule}`,
                checkerVersion: PROFESSION_CLASSIFIER_VERSION,
              },
            });
          } catch (auditErr) {
            console.warn(`[Ingest] profession-quarantine audit row failed for ${savedJob.id}:`, auditErr);
          }
        }
        added++;
        newJobIds.push(savedJob.id);
        qualityScoreSum += qualityScore;
        qualityScoreCount++;

        // C1 fix (2026-06-01): emit embedding.refresh.job so the new
        // job gets a vector for AI search + candidate recommendations.
        // Fire-and-forget — Inngest no-ops if INNGEST_EVENT_KEY is unset
        // (logged once at boot), and the manual backfill script
        // (scripts/backfill-embeddings.ts) catches anything we miss.
        // Per-jobId 30s throttle in the Inngest handler dedupes any
        // ingest-side races with the post-free / admin-edit dispatches.
        inngest.send({
          name: 'embedding.refresh.job',
          data: { jobId: savedJob.id },
        }).catch((err) => {
          console.warn(`[Ingest] inngest.send embedding.refresh.job failed for ${savedJob.id}:`, err);
        });

        // Lead-mining: regex emails / phones / websites out of the
        // description and upsert into employer_leads. Non-fatal — a bad
        // regex match must never block the ingest.
        try {
          await mineAndPersistFromJob({
            id: savedJob.id,
            employer: normalizedJob.employer as string,
            description: (normalizedJob.description as string | null) ?? null,
          });
        } catch (leadErr) {
          console.warn(`[Lead-Mining] Skipped job ${savedJob.id}:`, leadErr);
        }

        // Keep global dedup maps in sync so a later source in the same run
        // recognises this job. Without this, source N+1 would re-ingest the
        // job source N just inserted (the legacy lifestance lever+fantastic
        // double-rows are exactly this pattern).
        if (globalExternalIdMap && normalizedJob.externalId) {
          globalExternalIdMap.set(normalizedJob.externalId, {
            id: savedJob.id,
            sourceProvider: source,
            originalPostedAt: normalizedJob.originalPostedAt ?? null,
          });
        }
        if (globalApplyLinkMap && normalizedJob.applyLink) {
          const pathKey = buildApplyUrlPathKey(normalizedJob.applyLink);
          if (pathKey && !globalApplyLinkMap.has(pathKey)) globalApplyLinkMap.set(pathKey, savedJob.id);
        }
        if (globalTitleKeyMap && normalizedJob.title && normalizedJob.employer && normalizedJob.location) {
          const idKey = buildJobIdentityKey(normalizedJob.title, normalizedJob.employer, normalizedJob.location);
          if (!globalTitleKeyMap.has(idKey)) globalTitleKeyMap.set(idKey, savedJob.id);
        }
        if (globalSiteKeyMap && normalizedJob.title && normalizedJob.employer && normalizedJob.location) {
          const siteKey = buildSiteIdentityKey(normalizedJob.title, normalizedJob.employer, normalizedJob.location);
          if (siteKey && !globalSiteKeyMap.has(siteKey)) globalSiteKeyMap.set(siteKey, savedJob.id);
        }

        // Quarantined rows are unpublished — pinging search engines with a
        // URL that middleware will 410 would be self-inflicted crawl waste.
        if (!professionQuarantineReason) {
          newJobUrls.push(`${brand.baseUrl}/jobs/${slug}`);
        }

        // NOTE: Link validation (validateApplyLink) is skipped during ingestion
        // to avoid HTTP timeout overhead. It runs separately via check-dead-links cron.

        // Log progress every 10 jobs
        if ((i + 1) % 10 === 0) {
          console.log(`[${source.toUpperCase()}] Processed ${i + 1}/${fetched} jobs (${added} added, ${duplicates} renewed/dup, ${errors} errors)`);
        }

      } catch (error) {
        console.error(`[${source.toUpperCase()}] Error processing job:`, error);
        errors++;
        const kind = classifyJobError(error);
        errorsByKind[kind] = (errorsByKind[kind] ?? 0) + 1;
      }
    }

    const duration = Date.now() - startTime;
    const duplicateRate = fetched > 0 ? ((duplicates / fetched) * 100).toFixed(1) : '0.0';

    console.log(`[${source.toUpperCase()}] Complete:`, {
      fetched,
      added,
      duplicates,
      expiredByAge,
      tookOver,
      leftUnpublished,
      storedSeparately,
      llmRescuesSkipped,
      errors,
      duplicateRate: `${duplicateRate}%`,
      duration: `${(duration / 1000).toFixed(1)}s`
    });

    // Record stats — running quality average and per-reason rejection
    // breakdown both come from in-memory state so this is a single
    // upsert with no extra SELECT.
    const rejectedByReason = countRejectionsByReason(rejectedJobs);
    try {
      await recordIngestionStats({
        source,
        fetched,
        added,
        duplicates,
        avgQualityScore: qualityScoreCount > 0 ? qualityScoreSum / qualityScoreCount : undefined,
        rejectedByReason,
      });
    } catch (statsError) {
      console.error(`Failed to record stats for ${source}:`, statsError);
    }

    // Source-presence tracking. Two paths:
    //   - Non-chunked sources: run the presence check directly here.
    //   - Chunked sources (greenhouse, workday): hand the chunk to the
    //     cross-chunk aggregator which buffers in Redis, and runs the
    //     presence check only after the LAST chunk for the cycle lands.
    // Both paths skip when:
    //   - the run hit the time budget (partial fetches must not strike jobs)
    //   - the source has no historical baseline (returns 0)
    if (!stoppedEarly && fetched > 0) {
      try {
        if (fetchedExternalIds.length > 0) {
          const recorder = new HealthRecorder(prisma);

          if (CHUNKED_SOURCES.has(source) && options?.chunk !== undefined) {
            const chunkResult = await recordChunkAndMaybeAggregate({
              prisma,
              source,
              chunkIndex: options.chunk,
              fetchedExternalIds,
              fetchedCount: fetched,
              // A tenant this chunk could not read whole: its postings keep
              // their miss counters (2026-12-16; dropped here before).
              unavailableExternalIdPrefixes: [...unavailablePrefixes],
              // A tenant behind Workday's browser check: its postings are
              // held until they expire.
              walledExternalIdPrefixes: [...walledPrefixes],
              recorder,
            });
            await recorder.flush();
            console.log(`[${source.toUpperCase()}] Chunked-presence chunk ${options.chunk}:`, {
              outcome: chunkResult.outcome,
              chunksSeen: chunkResult.chunksSeen,
              totalChunks: chunkResult.totalChunks,
              presence: chunkResult.presenceResult
                ? {
                    outcome: chunkResult.presenceResult.outcome,
                    seenAgain: chunkResult.presenceResult.seenAgain,
                    missing: chunkResult.presenceResult.missingThisRun,
                    updates: chunkResult.presenceResult.updatesIssued,
                  }
                : null,
              audit: recorder.stats(),
            });
          } else if (!CHUNKED_SOURCES.has(source)) {
            const baseline = await loadHistoricalAvgFetched(prisma, source);
            const presence = await recordSourcePresence(prisma, {
              source,
              fetchedExternalIds,
              fetchedCount: fetched,
              historicalAvgFetched: baseline,
              unavailableExternalIdPrefixes: [...unavailablePrefixes],
              walledExternalIdPrefixes: [...walledPrefixes],
              coveredSince,
              recorder,
            });
            await recorder.flush();
            console.log(`[${source.toUpperCase()}] Source-presence:`, {
              outcome: presence.outcome,
              seenAgain: presence.seenAgain,
              missing: presence.missingThisRun,
              updates: presence.updatesIssued,
              skipped: presence.skippedReason,
              audit: recorder.stats(),
            });
          }
        }
      } catch (presenceErr) {
        console.error(`[${source.toUpperCase()}] Source-presence check failed (non-fatal):`, presenceErr);
      }
    }

    // Batch-insert rejected jobs for accuracy analysis
    if (rejectedJobs.length > 0) {
      try {
        await prisma.rejectedJob.createMany({
          data: rejectedJobs,
          skipDuplicates: true,
        });
        console.log(`[${source.toUpperCase()}] Logged ${rejectedJobs.length} rejected jobs for analysis`);
      } catch (rejErr) {
        console.error(`[${source.toUpperCase()}] Failed to log rejected jobs:`, rejErr);
      }
    }

    return { source, fetched, added, duplicates, errors, duration, newJobUrls, newJobIds, rejectedByReason, errorsByKind, apiCallsUsed };

  } catch (error) {
    console.error(`[${source.toUpperCase()}] Fatal error during ingestion:`, error);
    const duration = Date.now() - startTime;
    // Per-source fatal: alert Discord with the source-namespaced cron
    // key. The 30-min cooldown is per-name so different sources flapping
    // independently each get one alert. Pre-2026-05-06 source-level
    // fatals were silent — only top-level (whole-run) failures hit
    // Discord, so a single broken source could go unnoticed in the
    // funnel summary.
    try {
      const { sendCronFailureAlert } = await import('./discord-notifier');
      await sendCronFailureAlert(`ingest:${source}`, error);
    } catch (alertErr) {
      console.error(`[${source.toUpperCase()}] Failed to send Discord alert:`, alertErr);
    }
    return { source, fetched, added, duplicates, errors: fetched, duration, newJobUrls: [], newJobIds: [], rejectedByReason: {}, errorsByKind: { source_fatal: 1 }, apiCallsUsed };
  }
}

/**
 * Coarse classification of per-job exceptions for the errorsByKind
 * bucket on IngestionResult. Resolves to one of:
 *   - "db_unique"        — Prisma P2002 unique constraint
 *   - "db_other"          — any other Prisma error code starting with "P"
 *   - "fetch_or_network" — message mentions fetch / network / ECONN / EAI
 *   - "unknown"           — everything else
 *
 * The labels are intentionally coarse — fine-grained error analysis
 * happens via stack traces in logs; this is just for the Discord summary
 * to distinguish "ten DB conflicts" from "ten normalizer crashes".
 */
export function classifyJobError(err: unknown): string {
  if (err && typeof err === 'object') {
    const e = err as { code?: unknown; name?: unknown; message?: unknown };
    if (typeof e.code === 'string') {
      if (e.code === 'P2002') return 'db_unique';
      if (e.code.startsWith('P')) return 'db_other';
    }
    if (typeof e.message === 'string') {
      const m = e.message.toLowerCase();
      if (m.includes('fetch') || m.includes('network') || m.includes('econn') || m.includes('eai_') || m.includes('socket hang up')) {
        return 'fetch_or_network';
      }
    }
  }
  return 'unknown';
}

/**
 * Aggregate rejected_jobs entries by `rejectionReason` for the IngestionResult.
 * Cheap O(n) over the in-memory buffer; called once at end of each source run.
 */
function countRejectionsByReason(
  rejectedJobs: Array<{ rejectionReason: string }>,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const r of rejectedJobs) {
    counts[r.rejectionReason] = (counts[r.rejectionReason] ?? 0) + 1;
  }
  return counts;
}

/**
 * Compute a Prisma update delta of fields the fresh source data would
 * IMPROVE on the existing row. Renewal-time enrichment lets repeat
 * ingests fill in fields that were missing the first time around (e.g.
 * Adzuna ingests with no salary, then a Greenhouse ingest of the same
 * job comes in with a salary range — the existing row should pick that
 * up rather than waiting for the LLM enrichment cron).
 *
 * Conservative — never replaces a non-null with another non-null value
 * except for description (where longer wins), benefits (set union), a
 * location text that names no place (replaced by one that does), and the
 * work-mode flags (kept consistent with the stored mode).
 * Lifecycle fields (originalPostedAt, expiresAt) and identity/audit
 * fields (title, employer, applyLink, externalId, isPublished, counters)
 * are deliberately out of scope.
 */
export function buildRenewalEnrichmentDelta(
  existing: {
    description: string | null;
    descriptionSummary: string | null;
    minSalary: number | null;
    maxSalary: number | null;
    salaryPeriod: string | null;
    salaryRange: string | null;
    displaySalary: string | null;
    normalizedMinSalary: number | null;
    normalizedMaxSalary: number | null;
    city: string | null;
    state: string | null;
    stateCode: string | null;
    jobType: string | null;
    mode: string | null;
    experienceLevel: string | null;
    minYearsExperience?: number | null;
    experienceLabel?: string | null;
    newGradFriendly?: boolean | null;
    setting: string | null;
    population: string | null;
    benefits: string[];
    location?: string | null;
    isRemote?: boolean;
    isHybrid?: boolean;
  },
  fresh: Record<string, unknown>,
): Record<string, unknown> {
  const delta: Record<string, unknown> = {};

  const freshDesc = typeof fresh.description === 'string' ? fresh.description : null;
  if (freshDesc && (!existing.description || freshDesc.length > existing.description.length + 50)) {
    delta.description = freshDesc;
    if (typeof fresh.descriptionSummary === 'string') delta.descriptionSummary = fresh.descriptionSummary;
  }

  const fillIfNull = (key: keyof typeof existing, freshKey: string = key as string) => {
    if (existing[key] == null && fresh[freshKey] != null && fresh[freshKey] !== '') {
      delta[key] = fresh[freshKey];
    }
  };
  fillIfNull('minSalary');
  fillIfNull('maxSalary');
  fillIfNull('salaryPeriod');
  fillIfNull('salaryRange');
  fillIfNull('displaySalary');
  fillIfNull('normalizedMinSalary');
  fillIfNull('normalizedMaxSalary');
  fillIfNull('city');
  fillIfNull('state');
  fillIfNull('stateCode');
  fillIfNull('jobType');
  fillIfNull('mode');
  fillIfNull('experienceLevel');
  fillIfNull('setting');
  fillIfNull('population');

  // The years the source's text states (lib/stated-years.ts), with the label
  // that says them: one group, taken only where the row holds neither, so a
  // figure an employer or a backfill gave is never replaced. The label keeps
  // the row's own new-graduate mark, which a renewal does not change.
  if (typeof fresh.minYearsExperience === 'number' && existing.minYearsExperience == null && existing.experienceLabel == null) {
    const years = {
      minYearsExperience: fresh.minYearsExperience,
      maxYearsExperience: typeof fresh.maxYearsExperience === 'number' ? fresh.maxYearsExperience : null,
    };
    Object.assign(delta, years, {
      experienceLabel: deriveExperienceLabel({ ...years, newGradFriendly: existing.newGradFriendly === true }),
    });
  }

  // Benefits: set-union when fresh has new entries
  if (Array.isArray(fresh.benefits) && fresh.benefits.length > 0) {
    const existingSet = new Set(existing.benefits ?? []);
    const additions = (fresh.benefits as unknown[]).filter(
      (b) => typeof b === 'string' && !existingSet.has(b),
    ) as string[];
    if (additions.length > 0) {
      delta.benefits = [...existingSet, ...additions];
    }
  }

  // Location text that names no place ("2 Locations", "United States") is
  // replaced once the source supplies one that does. The Workday detail
  // fix resolves these at fetch time; this heals rows ingested before it
  // (indexing audit CS-03 / fixSoon 6). city/state/stateCode are filled
  // by fillIfNull above from the same fresh parse.
  const freshLocation = typeof fresh.location === 'string' ? fresh.location.trim() : '';
  if (existing.location !== undefined && freshLocation && freshLocation !== existing.location) {
    const before = parseLocation(existing.location ?? '');
    const after = parseLocation(freshLocation);
    const beforeNamesPlace = !!(before.city || before.stateCode || before.isRemote || before.isHybrid);
    const afterNamesPlace = !!(after.city || after.stateCode);
    if (!beforeNamesPlace && afterNamesPlace) delta.location = freshLocation;
  }

  // Work-mode flags follow the mode. Rows written before workModeFlagsFor
  // existed can carry isRemote and isHybrid together, or a flag that
  // contradicts their mode, and renewal only ever filled nulls, so they never
  // healed (indexing audit GFJ-01 / fixSoon 6). The mode itself is not
  // re-inferred here; only the flags are made to agree with it.
  if (existing.isRemote !== undefined && existing.isHybrid !== undefined) {
    const finalMode = (delta.mode as string | undefined) ?? existing.mode;
    const canonical = finalMode === 'Remote' || finalMode === 'Hybrid' || finalMode === 'In-Person';
    const flags = canonical
      ? workModeFlagsFor(finalMode)
      : planExclusiveWorkModeRepair({ mode: finalMode, isRemote: existing.isRemote, isHybrid: existing.isHybrid });
    if (flags && (flags.isRemote !== existing.isRemote || flags.isHybrid !== existing.isHybrid)) {
      delta.isRemote = flags.isRemote;
      delta.isHybrid = flags.isHybrid;
    }
  }

  return delta;
}

/**
 * Hard lifetime cap for an aggregated job: 60 days from originalPostedAt.
 * No renewal goes past it. A posting the source dated gets
 * expiresAt = originalPostedAt + its lifetime once, and it stays there. A
 * posting the source gave no date for is stamped with the time it was first
 * seen and a 30-day expiry; while its own source keeps listing it, each
 * renewal moves that expiry on (renewedExpiresAt), up to this cap.
 */
const MAX_JOB_AGE_MS = 60 * 24 * 60 * 60 * 1000;

/**
 * The expiry a revive writes, or null to leave the stored one as it is.
 *
 * The fresh normalized copy carries the expiry the normalizer would give the
 * posting today: for a dated posting that is the same date as before, and
 * for an undated one (JazzHR, most Ashby boards) it is 30 days from now.
 * Without this, an undated posting came down 30 days after it was first
 * seen even though its board still listed it. The later of the two wins,
 * never past MAX_JOB_AGE_MS from the stored posting date, and never earlier
 * than the stored expiry. Called only for a revive on the stored job's own
 * posting (same source, same external id). Exported for tests.
 */
export function renewedExpiresAt(
  storedExpiresAt: Date | null,
  storedPostedAt: Date | null | undefined,
  freshExpiresAt: unknown,
): Date | null {
  if (!storedPostedAt) return null;
  if (!(freshExpiresAt instanceof Date) || Number.isNaN(freshExpiresAt.getTime())) return null;
  const capMs = new Date(storedPostedAt).getTime() + MAX_JOB_AGE_MS;
  const candidateMs = Math.min(freshExpiresAt.getTime(), capMs);
  if (storedExpiresAt && candidateMs <= storedExpiresAt.getTime()) return null;
  return new Date(candidateMs);
}

/**
 * The posting a source just listed, as the renewal needs it: its identity
 * (IncomingListing), the title, employer and location the duplicate check
 * read, and every external id the same fetch returned.
 */
export interface RenewalListing extends IncomingListing {
  title: string;
  employer: string;
  location: string;
  listedThisRun: ReadonlySet<string>;
}

/** What renewExistingJob did with a stored job a source's posting was matched to. */
export type RenewalOutcome =
  | { outcome: 'missing' | 'manually-unpublished' | 'expired' | 'renewed' | 'took-over' | 'left-unpublished' | 'separate' }
  | { outcome: 'age-expired'; ageDays: number };

/** The check types of a link verdict in job_health_checks (lib/health/recorder.ts). */
const LINK_VERDICT_CHECK_TYPES: ReadonlySet<string> = new Set(['http_probe', 'greenhouse_api', 'engagement_anomaly']);

/**
 * What took an unpublished job down, read from the job's own health record.
 *
 * Every automated takedown writes a row there with alive=false as it flips
 * the job: the presence sweep ('source_presence'), the dead-link check and
 * the engagement check (a link verdict). Nothing probes an unpublished job
 * afterwards except the recovery re-probes, which republish it when they find
 * it alive, so the newest row of a job the health checks took down is that
 * verdict. A job whose newest row says alive, or that has none, was taken
 * down by something else: a person, a report threshold, a cleanup.
 *
 * The audit write is best effort (a failed flush never blocks a takedown), so
 * a job at or above the sweep's own miss threshold also reads as the sweep's.
 */
async function takedownCauseOf(id: string, consecutiveMisses: number): Promise<TakedownCause> {
  const newest = await prisma.jobHealthCheck.findFirst({
    where: { jobId: id },
    orderBy: { checkedAt: 'desc' },
    select: { checkType: true, alive: true },
  });
  if (newest && newest.alive === false) {
    if (newest.checkType === 'source_presence') return 'presence';
    if (LINK_VERDICT_CHECK_TYPES.has(newest.checkType)) return 'dead-link';
  }
  return consecutiveMisses >= presenceUnpublishMinMisses() ? 'presence' : 'other';
}

/**
 * Renew a stored job that a posting in a source feed was matched to.
 *
 * The match is either the stored job's own posting (the same source and the
 * same external id) or a different posting the duplicate check resolved to
 * it. lib/health/renewal-decision.ts has the rules and why; in short, ingest
 * brings back only what the health checks took down, a job comes back as it
 * is only on the source's word about the stored posting itself, and a
 * different posting takes the job over only when it is the same job exactly.
 *
 * Outcomes:
 *  - 'renewed': the fetch returned the job's own posting (published if it
 *    was down, and its presence misses cleared), or a published job a
 *    different posting only refreshed. updatedAt is touched and whatever the
 *    fresh copy improves is merged (longer description, a salary where there
 *    was none, missing location parts); richer stored data is never
 *    overwritten.
 *  - 'took-over': the job now carries the listed posting's source, external
 *    id and apply link, is published, and has no presence miss.
 *  - 'left-unpublished': an unpublished job the posting may not bring back.
 *    Nothing is written, so the row is not queued for another deindex notice.
 *    The caller drops the posting as a duplicate.
 *  - 'separate': an unpublished job the posting may not bring back, and a
 *    posting that stands on its own. Nothing is written; the caller stores
 *    the posting as a job of its own.
 *
 * Three states are left alone before any of that:
 *  - A job a person took down (isManuallyUnpublished).
 *  - A job past the 60 day age cap: unpublished, and only when it is still
 *    published. Writing isPublished:false to a row that already is would
 *    change nothing but updatedAt, and deindex-expired reads a newer
 *    updatedAt as a removal it has not sent yet, so every ingest run that
 *    still sees the job would resend it to the search engines.
 *  - A job past its own expiresAt (an undated job gets 30 days). The job
 *    page and middleware already answer 410 on the date, every public
 *    listing, sitemap and feed filters on expiresAt too, and
 *    cleanupExpiredJobs would unpublish a revived row again, so a revive
 *    changes nothing a visitor sees. It would only move updatedAt, which
 *    deindex-expired reads as a new removal to send.
 *    One exception (2026-12-16): an undated posting that its OWN board still
 *    lists, whose fresh 30-day expiry still falls inside the 60-day cap
 *    (renewedExpiresAt returns a later date), comes back with that expiry.
 *    Before the e1fc16a6 renewal fix such postings came down at day 30 while
 *    listed (89 of one telehealth board's on 2026-12-12, 11 of them among
 *    the job pages that ranked in Google in November), and an expired row
 *    was never looked at again. A dated posting's fresh expiry equals its
 *    stored one, so it never qualifies; a dead-link takedown, an employer's
 *    post and a look-alike posting never do either.
 */
export async function renewExistingJob(
  id: string,
  existingPostedAt: Date | null | undefined,
  fresh: Record<string, unknown> | null | undefined,
  listing: RenewalListing,
  now: Date = new Date(),
): Promise<RenewalOutcome> {
  // Single SELECT: the lifecycle and identity fields the rules read AND all
  // the fields we'd consider enriching with fresh source data. Avoids a
  // second roundtrip per renewal at the per-source-loop scale.
  const existing = await prisma.job.findUnique({
    where: { id },
    select: {
      isManuallyUnpublished: true,
      isPublished: true,
      expiresAt: true,
      sourceType: true,
      sourceProvider: true,
      externalId: true,
      healthConsecutiveMissing: true,
      description: true,
      descriptionSummary: true,
      minSalary: true,
      maxSalary: true,
      salaryPeriod: true,
      salaryRange: true,
      displaySalary: true,
      normalizedMinSalary: true,
      normalizedMaxSalary: true,
      city: true,
      state: true,
      stateCode: true,
      jobType: true,
      mode: true,
      experienceLevel: true,
      experienceLabel: true,
      setting: true,
      population: true,
      benefits: true,
      location: true,
      isRemote: true,
      isHybrid: true,
      // The remaining category tagger inputs and the stored tags
      // (CQ-05: renewalCategoryTags below).
      title: true,
      employer: true,
      newGradFriendly: true,
      minYearsExperience: true,
      categoryTags: true,
    },
  });
  if (!existing) return { outcome: 'missing' };
  if (existing.isManuallyUnpublished) {
    return { outcome: 'manually-unpublished' }; // A person took this down.
  }

  // Enforce 60-day-from-original cap. Past it → unpublish, do not renew.
  if (existingPostedAt) {
    const ageMs = now.getTime() - new Date(existingPostedAt).getTime();
    if (ageMs > MAX_JOB_AGE_MS) {
      if (existing.isPublished) {
        await prisma.job.update({
          where: { id },
          data: { isPublished: false },
        });
      }
      return { outcome: 'age-expired', ageDays: Math.round(ageMs / (24 * 60 * 60 * 1000)) };
    }
  }

  if (existing.expiresAt && existing.expiresAt.getTime() < now.getTime()) {
    // The one revival of an expired row (see the doc comment): the stored
    // posting's own listing, an aggregated job, a later expiry the fresh copy
    // can give inside the 60-day cap, and no dead-link verdict against it.
    const ownListing = existing.sourceProvider === listing.source &&
      existing.externalId !== null &&
      existing.externalId === listing.externalId;
    const revivedExpiry = ownListing && existing.sourceType === 'external'
      ? renewedExpiresAt(existing.expiresAt, existingPostedAt, fresh?.expiresAt)
      : null;
    if (!revivedExpiry || revivedExpiry.getTime() <= now.getTime()) {
      return { outcome: 'expired' };
    }
    if (!existing.isPublished &&
      (await takedownCauseOf(id, existing.healthConsecutiveMissing ?? 0)) === 'dead-link') {
      return { outcome: 'expired' };
    }
    const delta = fresh ? buildRenewalEnrichmentDelta(existing, fresh) : {};
    const update: Record<string, unknown> = {
      ...renewalWrite('revive', listing, now),
      ...delta,
      expiresAt: revivedExpiry,
      // The page answers 200 again: its "Last updated" and sitemap lastmod
      // move, and index-urls sends it to Google as changed content.
      contentChangedAt: now,
    };
    const tags = renewalCategoryTags(existing, delta);
    if (tags) update.categoryTags = tags;
    await prisma.job.update({ where: { id }, data: update });
    return { outcome: 'renewed' };
  }

  const consecutiveMisses = existing.healthConsecutiveMissing ?? 0;
  const action = decideRenewal(
    {
      isPublished: existing.isPublished,
      isAggregated: existing.sourceType === 'external',
      sourceProvider: existing.sourceProvider,
      externalId: existing.externalId,
      healthConsecutiveMissing: consecutiveMisses,
      // Read only for a job that is down: one indexed read of its health record.
      downBy: existing.isPublished ? null : await takedownCauseOf(id, consecutiveMisses),
    },
    listing,
    {
      storedIdListedThisRun:
        existing.sourceProvider === listing.source &&
        existing.externalId !== null &&
        listing.listedThisRun.has(existing.externalId),
      sameIdentity:
        buildJobIdentityKey(existing.title, existing.employer, existing.location) ===
        buildJobIdentityKey(listing.title, listing.employer, listing.location),
    },
  );
  if (action === 'leave') return { outcome: 'left-unpublished' };
  if (action === 'separate') return { outcome: 'separate' };

  // Within window. A dated posting keeps its expiry: the window from
  // originalPostedAt is the absolute clock. An undated posting its own source
  // still lists moves its expiry on, up to the same 60-day cap
  // (renewedExpiresAt).
  const delta = fresh ? buildRenewalEnrichmentDelta(existing, fresh) : {};
  const update: Record<string, unknown> = {
    ...renewalWrite(action, listing, now),
    ...delta,
  };
  // Only on the stored posting's own listing: a revive also happens when a
  // look-alike is matched while the stored id is listed beside it, and the
  // look-alike's fresh expiry is not this posting's.
  const ownPosting = existing.sourceProvider === listing.source &&
    existing.externalId !== null &&
    existing.externalId === listing.externalId;
  if (action === 'revive' && ownPosting) {
    const nextExpiry = renewedExpiresAt(existing.expiresAt, existingPostedAt, fresh?.expiresAt);
    if (nextExpiry) update.expiresAt = nextExpiry;
  }
  // contentChangedAt (sitemap lastmod, the page's "Last updated") moves
  // only when the visible posting changes: a non-empty enrichment delta,
  // or a row coming back from unpublished. A plain "still listed"
  // renewal leaves it alone (indexing audit CS-02 / fixSoon 5).
  if (shouldStampContentChange(delta, existing.isPublished)) {
    update.contentChangedAt = now;
  }
  // CQ-05: a delta that rewrites a tagger input re-derives the tags
  // from the updated row in the same write.
  const categoryTags = renewalCategoryTags(existing, delta);
  if (categoryTags) update.categoryTags = categoryTags;
  await prisma.job.update({ where: { id }, data: update });
  return { outcome: action === 'take-over' ? 'took-over' : 'renewed' };
}

/**
 * Whether a renewal write changes what the posting shows, and so must move
 * contentChangedAt: a non-empty enrichment delta, or a row coming back from
 * unpublished. Exported for tests.
 */
export function shouldStampContentChange(delta: Record<string, unknown>, wasPublished: boolean): boolean {
  return Object.keys(delta).length > 0 || !wasPublished;
}

/**
 * Main ingestion function - processes multiple sources
 */
export async function ingestJobs(
  sources: JobSource[] = ALL_SOURCES,
  options?: { chunk?: number; fantasticEndpoint?: '24h' | '7d' | '6m' }
): Promise<IngestionResult[]> {
  const overallStartTime = Date.now();
  const timestamp = new Date().toISOString();

  console.log('\n' + '='.repeat(80));
  console.log(`JOB INGESTION STARTED: ${timestamp}`);
  console.log(`Sources: ${sources.join(', ')}`);
  console.log('='.repeat(80) + '\n');

  // ── Pre-load ALL externalIds + applyLinks + identity keys (eliminates per-job DB roundtrips) ──
  try {
    console.log('[Dedup] Pre-loading global externalId + applyLink + title-key maps...');
    const allJobs = await prisma.job.findMany({
      where: { isPublished: true },
      select: {
        id: true,
        externalId: true,
        sourceProvider: true,
        originalPostedAt: true,
        applyLink: true,
        title: true,
        employer: true,
        location: true,
      },
    });
    globalExternalIdMap = new Map();
    globalApplyLinkMap = new Map();
    globalTitleKeyMap = new Map();
    globalSiteKeyMap = new Map();
    for (const job of allJobs) {
      if (job.externalId) {
        globalExternalIdMap.set(job.externalId, {
          id: job.id,
          sourceProvider: job.sourceProvider || '',
          originalPostedAt: job.originalPostedAt,
        });
      }
      if (job.applyLink) {
        const pathKey = buildApplyUrlPathKey(job.applyLink);
        if (pathKey) globalApplyLinkMap.set(pathKey, job.id);
      }
      // Identity key only set if all three fields are present — missing
      // fields would produce ambiguous keys ("|employer|") that collide.
      if (job.title && job.employer && job.location) {
        // Same title normalisation as the insert path, so a fresh copy of a
        // stored multi-state posting keys onto the stored row.
        const key = buildJobIdentityKey(normalizeIngestedTitle(job.title), job.employer, job.location);
        // First-write wins so we point new dupes at the original job we'll
        // renew. (Map.set replaces, so guard explicitly.)
        if (!globalTitleKeyMap.has(key)) globalTitleKeyMap.set(key, job.id);
        const siteKey = buildSiteIdentityKey(normalizeIngestedTitle(job.title), job.employer, job.location);
        if (siteKey && !globalSiteKeyMap.has(siteKey)) globalSiteKeyMap.set(siteKey, job.id);
      }
    }
    console.log(
      `[Dedup] Loaded ${globalExternalIdMap.size} externalIds, ` +
      `${globalApplyLinkMap.size} applyLinks, ${globalTitleKeyMap.size} identityKeys, ` +
      `${globalSiteKeyMap.size} siteKeys`,
    );
  } catch (e) {
    console.error('[Dedup] Failed to pre-load global maps, falling back to per-source:', e);
    globalExternalIdMap = null;
    globalApplyLinkMap = null;
    globalTitleKeyMap = null;
    globalSiteKeyMap = null;
  }

  const results: IngestionResult[] = [];

  // Process each source sequentially
  for (const source of sources) {
    const useChunk = source === 'workday' || source === 'greenhouse';
    const isFantastic = source === 'fantastic-jobs-db';
    let sourceOptions: typeof options = undefined;
    if (useChunk) sourceOptions = { chunk: options?.chunk };
    if (isFantastic && options?.fantasticEndpoint) {
      sourceOptions = { ...(sourceOptions ?? {}), fantasticEndpoint: options.fantasticEndpoint };
    }
    const result = await ingestFromSource(source, sourceOptions);
    results.push(result);
  }

  // Clean up global maps after ingestion
  globalExternalIdMap = null;
  globalApplyLinkMap = null;
  globalTitleKeyMap = null;
  globalSiteKeyMap = null;

  // Calculate totals
  const totals = results.reduce(
    (acc, r) => ({
      fetched: acc.fetched + r.fetched,
      added: acc.added + r.added,
      duplicates: acc.duplicates + r.duplicates,
      errors: acc.errors + r.errors,
    }),
    { fetched: 0, added: 0, duplicates: 0, errors: 0 }
  );

  const overallDuration = Date.now() - overallStartTime;
  const overallDuplicateRate = totals.fetched > 0
    ? ((totals.duplicates / totals.fetched) * 100).toFixed(1)
    : '0.0';

  // Final summary — use ingestion monitor for rich formatting
  const { generateIngestionSummary } = await import('./ingestion-monitor');
  console.log('\n' + generateIngestionSummary(results));
  console.log('='.repeat(80) + '\n');

  // Discord summary REMOVED 2026-05-06.
  //
  // Was firing ~26 times/day (one per source cron) on top of the rich
  // per-cron summary that app/api/cron/ingest/route.ts already sends.
  // Net effect was a wall of duplicate embeds — exactly what Goal #4
  // asks us to stop. The route-level summary stays; this redundant call
  // is removed. Direct script invocations (scripts/run-ingestion.ts) no
  // longer notify Discord, which is desirable — dev runs shouldn't.

  // Post-ingestion description cleanup REMOVED 2026-05-06.
  // Both insertion paths now produce clean descriptions at write-time:
  //   - Aggregated ingests: lib/job-normalizer.ts:813 calls cleanDescription()
  //     before building the create payload.
  //   - Employer-posted: /api/jobs/post-free + /api/jobs/update both call
  //     summarizeForMeta() at submit-time.
  // The end-of-cron `cleanAllJobDescriptions()` whole-table scan was
  // therefore a no-op on every run (filters by `description contains '<'`
  // → nothing matched). Quality-score recompute that depended on this
  // step is also gone — Step 7 already writes the final score at insert.
  // If legacy dirty rows ever surface, run cleanAllJobDescriptions
  // manually as a one-off; the function is still exported.

  // Auto-collect employer emails into leads
  try {
    const emailResult = await collectEmployerEmails();
    console.log(`[Employer Emails] Auto-collected: ${emailResult.created} new, ${emailResult.updated} updated`);
  } catch (emailError) {
    console.error('[Employer Emails] Failed to collect:', emailError);
  }

  // Ping search engines for the newly added jobs, minus copies of a live paid post
  const allNewUrls = await withoutPaidPostCopies(results.flatMap(r => r.newJobUrls));
  if (allNewUrls.length > 0) {
    console.log(`\n[Indexing] Submitting ${allNewUrls.length} new job URLs to search engines...`);
    try {
      const indexResults = await pingAllSearchEnginesBatch(allNewUrls, 'unreserved');
      const googleOk = indexResults.google.filter(r => r.success).length;
      const bingOk = indexResults.bing.filter(r => r.success).length;
      const indexNowOk = indexResults.indexNow.filter(r => r.success).length;
      console.log(`[Indexing] Results: Google ${googleOk}/${indexResults.google.length}, Bing ${bingOk}/${allNewUrls.length}, IndexNow ${indexNowOk}/${allNewUrls.length}`);
    } catch (indexError) {
      console.error('[Indexing] Failed to ping search engines:', indexError);
    }
  }

  return results;
}

/**
 * Clean up expired jobs by marking them as unpublished.
 *
 * Called at the END of every ingest cron firing (13×/day) so the catalog
 * stays fresh in near-real-time. Identical filter to the dedicated
 * /api/cron/cleanup-expired daily safety-net cron — both paths converge
 * on the same `expiresAt < NOW()` check.
 *
 * Simplification (2026-05-07): removed the legacy `originalPostedAt < 60d`
 * OR-branch that was only there to catch rows with NULL or drifted
 * `expiresAt` values. The live pipeline now sets
 * `expiresAt = originalPostedAt + 60d` at insert and never mutates it,
 * and there are no NULL-expiresAt rows left in the catalog. Any drifted
 * legacy rows from past bulk migrations cycle out naturally via this
 * single condition once their (drifted) expiresAt fires.
 *
 * Audit (G1, 2026-05-07): every unpublish writes a job_health_checks
 * row with checkType='expiry' so the daily catalog churn is traceable.
 */
export async function cleanupExpiredJobs(): Promise<number> {
  try {
    const now = new Date();

    // Snapshot what we're about to unpublish so audit rows describe the
    // same set we flip. Includes sourceProvider + expiresAt for the
    // audit context (mirrors the cron route's stageExpiry payload).
    const jobsToExpire = await prisma.job.findMany({
      where: {
        isPublished: true,
        expiresAt: { lt: now },
      },
      select: { id: true, title: true, sourceProvider: true, expiresAt: true },
    });

    if (jobsToExpire.length === 0) {
      console.log('[Cleanup] No expired jobs found');
      return 0;
    }

    const ids = jobsToExpire.map((j) => j.id);
    const updateResult = await prisma.job.updateMany({
      where: { id: { in: ids } },
      data: { isPublished: false },
    });

    const total = updateResult.count;
    console.log(`[Cleanup] Unpublished ${total} expired/aged-out jobs (single sweep)`);

    // Write per-job audit rows so the catalog churn is traceable.
    // Failures are non-fatal — losing an audit row is bad but not as
    // bad as a flaky cleanup loop.
    try {
      const { HealthRecorder } = await import('./health/recorder');
      const recorder = new HealthRecorder(prisma);
      for (const j of jobsToExpire) {
        await recorder.stageExpiry({
          id: j.id,
          sourceProvider: j.sourceProvider,
          expiresAt: j.expiresAt,
        });
      }
      await recorder.flush();
      const stats = recorder.stats();
      if (stats.failedFlushes > 0) {
        console.warn(`[Cleanup] Audit flush had ${stats.failedFlushes} failures; ${stats.flushed}/${stats.staged} written`);
      }
    } catch (auditError) {
      console.error('[Cleanup] Audit write failed (non-fatal):', auditError);
    }

    // Notify search engines to de-index expired job URLs
    // Uses dedicated deletion quota (100/day Google, unlimited IndexNow)
    const allExpiredJobs = [...jobsToExpire];
    if (allExpiredJobs.length > 0) {
      try {
        // For de-indexing we recompute the slug from (title, id) — these are
        // expired rows being removed, so the recomputed value matches what
        // was stored at insert (slug is immutable per the post-free / ingest
        // create paths). Anchoring on stored job.slug would be more correct
        // for legacy rows that pre-date the slug column, which is why the
        // detail-page canonical falls back to slugify(title, id) too.
        const { pingAllSearchEnginesBatchDeleted } = await import('./search-indexing');
        const expiredUrls = allExpiredJobs.map(job => {
          const slug = slugify(job.title, job.id);
          return `${brand.baseUrl}/jobs/${slug}`;
        });

        console.log(`[Cleanup] De-indexing ${expiredUrls.length} expired jobs via dedicated deletion quota...`);

        const results = await pingAllSearchEnginesBatchDeleted(expiredUrls, 'unreserved');
        const googleOk = results.google.filter(r => r.success).length;
        const indexNowOk = results.indexNow.filter(r => r.success).length;

        console.log(`[Cleanup] De-index results: Google ${googleOk}/${results.google.length}, IndexNow ${indexNowOk}/${expiredUrls.length}`);
      } catch (indexError) {
        console.error('[Cleanup] Failed to notify search engines about expired jobs:', indexError);
      }
    }

    return total;
  } catch (error) {
    console.error('[Cleanup] Error cleaning up expired jobs:', error);
    return 0;
  }
}

/**
 * Get ingestion statistics
 */
export async function getIngestionStats(): Promise<{
  totalActive: number;
  bySource: Record<string, number>;
  addedLast24h: number;
}> {
  try {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    // Get total active jobs
    const totalActive = await prisma.job.count({
      where: {
        isPublished: true,
      },
    });

    // Get jobs by source
    const jobsBySource = await prisma.job.groupBy({
      by: ['sourceProvider'],
      where: {
        isPublished: true,
      },
      _count: true,
    });

    const bySource: Record<string, number> = {};
    jobsBySource.forEach((item: { sourceProvider: string | null; _count: number }) => {
      if (item.sourceProvider) {
        bySource[item.sourceProvider] = item._count;
      }
    });

    // Get jobs added in last 24 hours
    const addedLast24h = await prisma.job.count({
      where: {
        createdAt: {
          gte: yesterday,
        },
        isPublished: true,
      },
    });

    return {
      totalActive,
      bySource,
      addedLast24h,
    };
  } catch (error) {
    console.error('[Stats] Error getting ingestion stats:', error);
    return {
      totalActive: 0,
      bySource: {},
      addedLast24h: 0,
    };
  }
}
