import { GREENHOUSE_SLUGS as GREENHOUSE_COMPANIES, GREENHOUSE_NAMES as COMPANY_NAMES } from './tenants/greenhouse';

interface GreenhouseJob {
  id: number;
  title: string;
  updated_at: string;
  /**
   * The TRUE first-publish date. Confirmed via API probe 2026-05-05 —
   * Greenhouse exposes BOTH `updated_at` (last-edit) AND `first_published`
   * (original post). Earlier docs claimed only updated_at was available;
   * that was wrong. We now read first_published for originalPostedAt
   * accuracy, falling back to updated_at if absent.
   */
  first_published?: string;
  requisition_id: string;
  location: {
    name: string;
  };
  absolute_url: string;
  internal_job_id: number;
  metadata: Array<Record<string, unknown>>;
  departments: Array<{
    id: number;
    name: string;
  }>;
  offices: Array<{
    id: number;
    name: string;
    location: string;
  }>;
  content: string;
}

interface GreenhouseResponse {
  jobs: GreenhouseJob[];
  meta: {
    total: number;
  };
}

export interface GreenhouseJobRaw {
  externalId: string;
  title: string;
  company: string;
  location: string;
  description: string;
  applyLink: string;
  postedDate?: string;
  /**
   * The board's employment-type custom field ("Employment Type", "Job
   * Type", "Time Type" metadata), when the employer publishes one. The
   * normalizer prefers it over any text scan (H-03).
   */
  jobType?: string;
}

/** Metadata names that carry the employment type on Greenhouse boards. */
const EMPLOYMENT_TYPE_METADATA_RE =
  /^(?:employment|job|position|time|employee|worker)\s*(?:type|status|category|schedule)$|^(?:schedule|full\s*\/\s*part\s*time)$/i;

/**
 * The employment type a Greenhouse job's custom metadata states, or
 * undefined. Values arrive as a string, a list of strings (multi select) or
 * an object with a name; the first non-empty text wins.
 */
export function greenhouseEmploymentType(metadata: ReadonlyArray<Record<string, unknown>> | null | undefined): string | undefined {
  for (const field of metadata ?? []) {
    const name = typeof field?.name === 'string' ? field.name.trim() : '';
    if (!EMPLOYMENT_TYPE_METADATA_RE.test(name)) continue;
    const value = field.value;
    const texts = Array.isArray(value) ? value : [value];
    for (const v of texts) {
      if (typeof v === 'string' && v.trim()) return v.trim();
      if (v && typeof v === 'object' && typeof (v as { name?: unknown }).name === 'string') {
        const text = ((v as { name: string }).name).trim();
        if (text) return text;
      }
    }
  }
  return undefined;
}

/**
 * Where a Greenhouse job is: its location name, else its first office's
 * name, else "United States". A posting with no location is not a remote
 * posting: the old "Remote" default published unknown-location jobs as
 * TELECOMMUTE (indexing audit GFJ-01, CS-03). "United States" says only
 * that the place is unknown; remote work still comes from the title or the
 * description, and a place from lib/location-fallback.ts at ingest.
 */
export function greenhouseLocation(job: {
  location?: { name?: string | null } | null;
  offices?: ReadonlyArray<{ name?: string | null }> | null;
}): string {
  return job.location?.name?.trim() || job.offices?.[0]?.name?.trim() || 'United States';
}

function formatCompanyName(slug: string): string {

  return COMPANY_NAMES[slug] || slug
    .split(/[-_]/)
    .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function isPMHNPJob(_title: string, _content: string): boolean {
  return true; // All jobs pass through — central filter in ingestFromSource handles rejection tracking
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * One board's postings. `onUnavailable` hears the board's external-id prefix
 * when the board could not be read (an HTTP error other than 404/410, or a
 * thrown fetch), so the source-presence check leaves its postings' miss
 * counters alone instead of counting every one of them as gone (2026-12-16).
 * A board that answers 404 or 410 is gone and is not reported.
 */
async function fetchCompanyJobs(
  companySlug: string,
  onUnavailable?: (externalIdPrefix: string) => void,
): Promise<GreenhouseJobRaw[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${companySlug}/jobs?content=true`;
  const companyName = formatCompanyName(companySlug);
  const reportUnavailable = () => onUnavailable?.(`greenhouse-${companySlug}-`);

  try {
    const response = await fetch(url);

    if (!response.ok) {
      console.warn(`[Greenhouse] ${companySlug}: API error ${response.status}`);
      if (response.status !== 404 && response.status !== 410) reportUnavailable();
      return [];
    }

    const data: GreenhouseResponse = await response.json();
    // A 200 without a job list is an answer this reader cannot read, not an
    // empty board; an empty list is a real "no openings".
    if (!Array.isArray(data?.jobs)) {
      console.warn(`[Greenhouse] ${companySlug}: answer had no job list`);
      reportUnavailable();
      return [];
    }
    const jobs = data.jobs;
    const totalJobs = jobs.length;

    console.log(`[Greenhouse] ${companySlug}: ${totalJobs} jobs fetched`);

    const allJobs = jobs.map((job: GreenhouseJob): GreenhouseJobRaw => ({
      jobType: greenhouseEmploymentType(job.metadata),
      externalId: `greenhouse-${companySlug}-${job.id}`,
      title: job.title,
      company: companyName,
      location: greenhouseLocation(job),
      description: job.content || '',
      applyLink: job.absolute_url,
      // Greenhouse exposes first_published (true original post date) AND
      // updated_at (last-edit). Use first_published for accuracy so the
      // 60-day-from-original lifecycle cap measures from the real post
      // date. Fall back to updated_at when first_published is absent
      // (rare; a few legacy boards omit it).
      postedDate: job.first_published || job.updated_at,
    }));

    // Pre-filter for PMHNP relevance
    const relevantJobs = allJobs.filter(job => isPMHNPJob(job.title, job.description));
    console.log(`[Greenhouse] ${companySlug}: ${relevantJobs.length}/${totalJobs} jobs relevant`);

    return relevantJobs;
  } catch (error) {
    console.error(`[Greenhouse] ${companySlug}: Error -`, error);
    reportUnavailable();
    return [];
  }
}

/**
 * Total number of chunks for Greenhouse. Reduced from 8 → 4 on
 * 2026-05-05 after a production audit trimmed the tenant list. The
 * donor NP board runs the same value (verified 2026-07-02). With the
 * current 58-slug tenant list that is ~15 boards per chunk — 4 chunks
 * complete comfortably inside the 240s budget.
 *
 * MUST match the number of /api/cron/ingest?source=greenhouse&chunk=N
 * entries in vercel.json — see tests/aggregators/chunk-count.test.ts —
 * and CHUNKED_SOURCE_TOTAL_CHUNKS in lib/health/chunked-presence.ts.
 */
export const GREENHOUSE_TOTAL_CHUNKS = 4;
const GREENHOUSE_CHUNK_SIZE = Math.ceil(GREENHOUSE_COMPANIES.length / GREENHOUSE_TOTAL_CHUNKS);

export async function fetchGreenhouseJobs(
  options?: { chunk?: number; onUnavailable?: (externalIdPrefix: string) => void },
): Promise<GreenhouseJobRaw[]> {
  let companies = GREENHOUSE_COMPANIES;

  if (options?.chunk !== undefined) {
    const start = options.chunk * GREENHOUSE_CHUNK_SIZE;
    const end = start + GREENHOUSE_CHUNK_SIZE;
    companies = GREENHOUSE_COMPANIES.slice(start, end);
    console.log(`[Greenhouse] Chunk ${options.chunk}/${GREENHOUSE_TOTAL_CHUNKS - 1}: Processing companies ${start + 1}-${Math.min(end, GREENHOUSE_COMPANIES.length)} of ${GREENHOUSE_COMPANIES.length}`);
  } else {
    console.log(`[Greenhouse] Checking ${GREENHOUSE_COMPANIES.length} companies for PMHNP jobs...`);
  }

  const allJobs: GreenhouseJobRaw[] = [];
  const failedCompanies: string[] = [];
  const BATCH_SIZE = 10;

  try {
    for (let i = 0; i < companies.length; i += BATCH_SIZE) {
      const batch = companies.slice(i, i + BATCH_SIZE);

      const results = await Promise.allSettled(
        batch.map(companySlug => fetchCompanyJobs(companySlug, options?.onUnavailable))
      );

      for (let j = 0; j < results.length; j++) {
        const result = results[j];
        if (result.status === 'fulfilled') {
          allJobs.push(...result.value);
        } else {
          failedCompanies.push(batch[j]);
          console.error(`[Greenhouse] Failed to fetch from ${batch[j]}`);
          options?.onUnavailable?.(`greenhouse-${batch[j]}-`);
        }
      }

      // Small delay between batches
      if (i + BATCH_SIZE < companies.length) {
        await sleep(200);
      }
    }

    console.log(`[Greenhouse] Total PMHNP jobs fetched: ${allJobs.length}`);

    if (failedCompanies.length > 0) {
      console.log(`[Greenhouse] Failed companies (${failedCompanies.length}): ${failedCompanies.join(', ')}`);
    }

    return allJobs;
  } catch (error) {
    console.error('[Greenhouse] Error in main fetch:', error);
    return allJobs;
  }
}

import type { Aggregator, RawJobData, FetchOptions } from './types';
import { checkJobHealth, type HealthDecision } from '@/lib/health/check-job-health';

export const greenhouseAggregator: Aggregator = {
    key: 'greenhouse',
    chunkCount: GREENHOUSE_TOTAL_CHUNKS,
    async fetch(opts: FetchOptions = {}): Promise<RawJobData[]> {
        return (await fetchGreenhouseJobs({ chunk: opts.chunk, onUnavailable: opts.onUnavailable })) as unknown as RawJobData[];
    },
    async probeJob(externalId: string, applyLink: string): Promise<HealthDecision | null> {
        // Routes through checkJobHealth, which dispatches to the
        // Greenhouse JSON API probe (lib/health/probes/greenhouse-api.ts).
        return checkJobHealth(applyLink, 'greenhouse', { externalId });
    },
};
