/**
 * Source-presence tracking.
 *
 * After every successful ingest run, this module compares the set of
 * external_ids returned by the source against the set of currently-published
 * jobs from that source. The result is written to two columns on `jobs`:
 *
 *   - `health_consecutive_missing` — incremented on each consecutive miss,
 *     reset to 0 on re-appearance.
 *   - `health_last_seen_at` — bumped to NOW() when the external_id was
 *     present in the latest fetch.
 *
 * Sprint 2 deploys this in shadow mode — columns are written, but
 * `is_published` is never flipped here. Sprint 3 will introduce a separate
 * cron that unpublishes jobs whose `health_consecutive_missing >= N` once
 * production telemetry has tuned the threshold and the "full fetch" guard.
 *
 * False-positive guard: source outages (partial responses) must not strike
 * jobs as missing. The caller is required to pass a `fetchedCount` plus a
 * `historicalAvgFetched` floor; we abort the presence check when the run
 * looks too small relative to baseline.
 */

import type { PrismaClient } from '@prisma/client';
import { logger } from '@/lib/logger';
import type { HealthRecorder } from './recorder';

export const PRESENCE_CHECKER_VERSION = 'v1.3.0';

/** Default minimum ratio of fetched/historicalAvg required to trust the run. */
export const DEFAULT_MIN_FETCH_RATIO = 0.5;

/** Cap how many missing-job updates we will issue per run, for safety. */
export const DEFAULT_MAX_UPDATES_PER_RUN = 5_000;

/**
 * How long a job on a part of the source that could not be read is left
 * alone. A board that has answered 403, 5xx or timed out on every run for
 * this long is treated as gone, so a company that left the platform does not
 * keep its dead jobs up until they expire. Measured from the job's last
 * sighting, or from its creation when it was never seen. A board that comes
 * back renews its jobs.
 */
export const UNREADABLE_PART_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

export interface PresenceCheckInput {
    /** The aggregator source name (matches `jobs.source_provider`). */
    source: string;
    /** External IDs returned by the latest successful fetch. */
    fetchedExternalIds: ReadonlyArray<string>;
    /**
     * Total raw fetch count this run, before any per-job filtering. Used
     * with `historicalAvgFetched` to detect partial outages.
     */
    fetchedCount: number;
    /** 7-day rolling average of fetched count for this source. */
    historicalAvgFetched: number;
    /** Override the partial-fetch guard ratio. */
    minFetchRatio?: number;
    /** Cap update fan-out for safety. */
    maxUpdates?: number;
    /**
     * External-id prefixes of the parts of the source this run could not
     * read (a tenant board that errored, timed out or refused the request).
     * A published job under one of them that was not fetched is left as it
     * is, neither struck nor reset: the run says nothing about it. See
     * FetchOptions.onUnavailable. Past UNREADABLE_PART_GRACE_MS without a
     * sighting it is struck after all.
     */
    unavailableExternalIdPrefixes?: ReadonlyArray<string>;
    /**
     * External-id prefixes of the employers that walled the importer this run
     * (an HTTP 429 from Workday's browser check, or a marker still set from an
     * earlier one). Real visitors pass the wall, so a published job under one
     * of them that was not fetched is held, with no miss counted, whatever its
     * last sighting. Its expires_at is not moved: once it passes, the normal
     * expiry retires the job (app/api/cron/cleanup-expired). Checked before
     * the unreadable prefixes, which a walled employer is reported under too.
     * See FetchOptions.onWalled.
     */
    walledExternalIdPrefixes?: ReadonlyArray<string>;
    /**
     * For a source whose fetch only reaches recent postings (Adzuna: a
     * three-day date window and a per-run call budget), the moment this run
     * covered back to (FetchOptions.onCoverage). A published job posted at
     * or before it that was not fetched is left as it is, neither struck nor
     * reset: it was outside what the run could see, so its absence says
     * nothing. Its listing lifetime takes it down instead. A job that was
     * fetched is still reset, whatever its date. Unset for sources that read
     * whole boards, where every published job is in reach.
     */
    coveredSince?: Date;
    /**
     * Optional audit recorder. When supplied, a single summary row is
     * staged per run, anchored to a representative job_id from this
     * source (chosen deterministically for traceability). Skip-path runs
     * are recorded too — anchored to any published job from this source
     * if one exists, otherwise dropped.
     */
    recorder?: HealthRecorder;
}

export type PresenceCheckOutcome =
    | 'completed'
    | 'skipped_partial_fetch'
    | 'skipped_zero_fetched'
    | 'skipped_no_baseline';

export interface PresenceCheckResult {
    outcome: PresenceCheckOutcome;
    source: string;
    fetched: number;
    historicalAvgFetched: number;
    publishedFromSource: number;
    seenAgain: number;
    missingThisRun: number;
    updatesIssued: number;
    skippedReason: string | null;
    elapsedMs: number;
    checkerVersion: string;
}

/**
 * Run a presence check for one source.
 *
 * Behavior:
 *   1. Validate `fetchedCount >= max(1, historicalAvgFetched * minFetchRatio)`.
 *      Otherwise → outcome=skipped_partial_fetch (likely source outage).
 *   2. Load all published jobs for this source.
 *   3. For jobs whose `external_id` is in `fetchedExternalIds`:
 *      reset `health_consecutive_missing=0`, bump `health_last_seen_at=NOW()`.
 *   4. For jobs whose `external_id` is NOT in `fetchedExternalIds`:
 *      `health_consecutive_missing += 1`, unless the job was posted at or
 *      before `coveredSince` (a windowed source that could not see it),
 *      sits on a part of the source that walled the importer (held until
 *      its own expiry), or sits on a part of the source this run could not
 *      read.
 *   5. Sprint 2 stops here — no `is_published` flip.
 */
export async function recordSourcePresence(
    prisma: PrismaClient,
    input: PresenceCheckInput,
): Promise<PresenceCheckResult> {
    const start = Date.now();
    const log = logger.withContext({ component: 'source-presence', source: input.source });
    const minFetchRatio = input.minFetchRatio ?? DEFAULT_MIN_FETCH_RATIO;
    const maxUpdates = input.maxUpdates ?? DEFAULT_MAX_UPDATES_PER_RUN;

    const baseResult: Omit<PresenceCheckResult, 'outcome' | 'skippedReason'> = {
        source: input.source,
        fetched: input.fetchedCount,
        historicalAvgFetched: input.historicalAvgFetched,
        publishedFromSource: 0,
        seenAgain: 0,
        missingThisRun: 0,
        updatesIssued: 0,
        elapsedMs: 0,
        checkerVersion: PRESENCE_CHECKER_VERSION,
    };

    const finalize = (
        outcome: PresenceCheckOutcome,
        skippedReason: string | null,
        partial: Partial<PresenceCheckResult> = {},
    ): PresenceCheckResult => ({
        ...baseResult,
        ...partial,
        outcome,
        skippedReason,
        elapsedMs: Date.now() - start,
    });

    const recordSkip = async (
        outcome: PresenceCheckOutcome,
        skippedReason: string,
    ): Promise<PresenceCheckResult> => {
        const result = finalize(outcome, skippedReason);
        if (input.recorder) {
            const anchor = await findRepresentativeJobId(prisma, input.source);
            await input.recorder.stagePresence(anchor, result);
        }
        return result;
    };

    if (input.fetchedCount === 0) {
        log.warn('Skipping presence check — source returned 0 jobs');
        return recordSkip('skipped_zero_fetched', 'fetchedCount=0');
    }

    if (input.historicalAvgFetched <= 0) {
        log.info('Skipping presence check — no baseline yet for this source');
        return recordSkip('skipped_no_baseline', 'historicalAvgFetched<=0');
    }

    const minRequired = Math.max(1, Math.floor(input.historicalAvgFetched * minFetchRatio));
    if (input.fetchedCount < minRequired) {
        log.warn('Skipping presence check — partial fetch suspected', {
            fetched: input.fetchedCount,
            required: minRequired,
            avg: input.historicalAvgFetched,
        });
        // Gap G6 (2026-05-06): surface partial-fetch guard fires to Discord
        // so source outages don't silently disable orphan detection. Throttled
        // in-memory to one alert per source per 6h.
        await maybeAlertPartialFetch(input.source, {
            fetched: input.fetchedCount,
            required: minRequired,
            avg: input.historicalAvgFetched,
        });
        return recordSkip('skipped_partial_fetch', `fetched=${input.fetchedCount} < required=${minRequired}`);
    }

    const fetchedSet = new Set(input.fetchedExternalIds);

    const published = await prisma.job.findMany({
        where: {
            sourceProvider: input.source,
            isPublished: true,
            externalId: { not: null },
        },
        select: { id: true, externalId: true, healthLastSeenAt: true, createdAt: true, originalPostedAt: true },
    });

    const coveredSinceMs = input.coveredSince && !Number.isNaN(input.coveredSince.getTime())
        ? input.coveredSince.getTime()
        : null;

    const unavailable = input.unavailableExternalIdPrefixes ?? [];
    const walled = input.walledExternalIdPrefixes ?? [];
    const seenAgainIds: string[] = [];
    const missingIds: string[] = [];
    let heldBack = 0;
    let heldWalled = 0;
    let unreadableTooLong = 0;
    let outsideCoverage = 0;
    for (const job of published) {
        if (job.externalId && fetchedSet.has(job.externalId)) {
            seenAgainIds.push(job.id);
        } else if (coveredSinceMs !== null && !postedAfter(job, coveredSinceMs)) {
            outsideCoverage++;
        } else if (job.externalId && walled.some((prefix) => job.externalId!.startsWith(prefix))) {
            // Walled, not gone: no grace limit, and no update at all.
            heldWalled++;
        } else if (job.externalId && unavailable.some((prefix) => job.externalId!.startsWith(prefix))) {
            const lastSighting = job.healthLastSeenAt ?? job.createdAt ?? null;
            if (lastSighting && start - new Date(lastSighting).getTime() > UNREADABLE_PART_GRACE_MS) {
                unreadableTooLong++;
                missingIds.push(job.id);
            } else {
                heldBack++;
            }
        } else {
            missingIds.push(job.id);
        }
    }

    let updates = 0;

    if (seenAgainIds.length > 0) {
        const slice = seenAgainIds.slice(0, maxUpdates);
        await prisma.job.updateMany({
            where: { id: { in: slice } },
            data: {
                healthConsecutiveMissing: 0,
                healthLastSeenAt: new Date(),
            },
        });
        updates += slice.length;
    }

    if (missingIds.length > 0 && updates < maxUpdates) {
        const remaining = maxUpdates - updates;
        const slice = missingIds.slice(0, remaining);
        await prisma.job.updateMany({
            where: { id: { in: slice } },
            data: { healthConsecutiveMissing: { increment: 1 } },
        });
        updates += slice.length;
    }

    const result = finalize('completed', null, {
        publishedFromSource: published.length,
        seenAgain: seenAgainIds.length,
        missingThisRun: missingIds.length,
        updatesIssued: updates,
    });

    log.info('Presence check complete', {
        publishedFromSource: result.publishedFromSource,
        seenAgain: result.seenAgain,
        missing: result.missingThisRun,
        heldBackUnreadable: heldBack,
        leftAloneOutsideCoverage: outsideCoverage,
        coveredSince: input.coveredSince?.toISOString() ?? null,
        struckUnreadableTooLong: unreadableTooLong,
        unreadableParts: unavailable.length,
        heldBackWalled: heldWalled,
        walledParts: walled.length,
        updates: result.updatesIssued,
        elapsedMs: result.elapsedMs,
    });

    if (input.recorder) {
        // Anchor to the first published job from this source for FK
        // traceability. Audit row carries the run-level metrics in the
        // presence_* columns; per-job state lives on the jobs table.
        const anchor = published.length > 0 ? published[0].id : null;
        await input.recorder.stagePresence(anchor, result);
    }

    return result;
}

/**
 * True when a job's posting date (the source's own date, else when the row
 * was made) is after `sinceMs`. A job with neither date is treated as in
 * reach, so it keeps the ordinary check.
 */
function postedAfter(
    job: { originalPostedAt?: Date | null; createdAt?: Date | null },
    sinceMs: number,
): boolean {
    const posted = job.originalPostedAt ?? job.createdAt ?? null;
    if (!posted) return true;
    const ms = new Date(posted).getTime();
    if (Number.isNaN(ms)) return true;
    return ms > sinceMs;
}

/**
 * Throttled Discord alert for partial-fetch guard fires (Gap G6).
 * One alert per source per 6h. Vercel functions are stateless so this
 * coalesces only within a single function instance — repeated cold starts
 * may send a few extra alerts, which is acceptable for an outage signal.
 */
const partialFetchAlertSeen = new Map<string, number>();
const PARTIAL_FETCH_ALERT_COOLDOWN_MS = 6 * 60 * 60 * 1000;

async function maybeAlertPartialFetch(
    source: string,
    args: { fetched: number; required: number; avg: number },
): Promise<void> {
    const last = partialFetchAlertSeen.get(source) ?? 0;
    if (Date.now() - last < PARTIAL_FETCH_ALERT_COOLDOWN_MS) return;
    partialFetchAlertSeen.set(source, Date.now());

    try {
        const { sendDiscordMessage } = await import('@/lib/discord-notifier');
        await sendDiscordMessage('', [{
            title: `⚠️ ${source} partial fetch — orphan check skipped`,
            description: `${args.fetched} fetched · need ≥${args.required} (7d avg ${args.avg.toFixed(0)}/run)`,
            color: 0xFFAA00,
        }]);
    } catch {
        // Discord failures are never fatal here.
    }
}

/**
 * Find any published job from a source — used to anchor presence audit rows
 * when no jobs were touched in the run (skip paths).
 */
async function findRepresentativeJobId(
    prisma: PrismaClient,
    source: string,
): Promise<string | null> {
    const job = await prisma.job.findFirst({
        where: { sourceProvider: source, isPublished: true },
        select: { id: true },
    });
    return job?.id ?? null;
}

/**
 * Per-source-per-day cron run count. `recordIngestionStats` upserts one
 * row per source per day with `jobsFetched: { increment: fetched }`, so
 * the value in `source_stats` is the SUM across all cron runs that day.
 *
 * The partial-fetch guard compares against a SINGLE-RUN fetch count, so
 * we must divide the daily baseline by this number to compare apples to
 * apples. Otherwise per-run fetches always look ~half the baseline and
 * the guard incorrectly aborts.
 *
 * Reflects the cron schedule in vercel.json. Update this map when a cron
 * frequency changes.
 *
 * For chunked sources (greenhouse, workday) the chunked-presence
 * aggregator passes `fetchedCount = sum of all chunks in one cycle`, so
 * the same divide-by-cycles math holds.
 */
// Runs (ingest CYCLES) per day per source — MUST match vercel.json crons. For
// chunked sources (greenhouse, workday) this is cycles/day, NOT the number of
// per-chunk cron entries (chunked-presence sums all chunks into one cycle).
// Derived directly from vercel.json: a drifted value miscalibrates the presence
// guard (too-low baseline → false skipped_partial_fetch; too-high → missed
// orphan detection). Verified 2026-11-12 against config/cron-schedule.ts: the
// 8 ATS sources run 2 cycles/day (Wave A + Wave B); usajobs and adzuna run 1.
const RUNS_PER_DAY: Readonly<Record<string, number>> = {
    // ── ATS sources (scheduled twice daily; see config/cron-schedule.ts) ──
    greenhouse: 2,       // 4 chunks × 2 cycles, presence math uses cycles
    lever: 2,            // runs at 09:32 and 23:22
    workday: 2,          // 16 chunks × 2 cycles, presence math uses cycles
    smartrecruiters: 2,  // runs at 09:37 and 23:27
    ashby: 2,            // runs at 09:42 and 23:32
    bamboohr: 2,         // runs at 09:47 and 23:37
    jazzhr: 2,           // runs at 09:52 and 23:42
    workable: 2,         // runs at 09:57 and 23:47
    // ── Once-a-day sources (added 2026-11-12) ──
    usajobs: 1,          // runs at 09:00
    adzuna: 1,           // runs at 09:05
    // ── Disabled on this board (DISABLED_SOURCES in config/cron-schedule.ts);
    //    values kept as template defaults for boards that re-enable them ──
    'fantastic-jobs-db': 2,
    doccafe: 2,
    healthcareercenter: 2,
    // ── Not present in this template's registry at all ──
    jooble: 3,
    icims: 3,
    'ats-jobs-db': 3,
};

/**
 * Read the rolling per-RUN fetch baseline for a source. Used by the
 * partial-fetch guard inside recordSourcePresence.
 *
 * Implementation: takes the average of `source_stats.jobs_fetched` over
 * `windowDays` days (which is a per-day total) and divides by the
 * source's expected runs-per-day.
 *
 * Returns 0 when the source has no `source_stats` rows yet (caller
 * should skip the presence check in that case).
 */
export async function loadHistoricalAvgFetched(
    prisma: PrismaClient,
    source: string,
    windowDays = 7,
): Promise<number> {
    const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);
    const rows = await prisma.$queryRaw<Array<{ avg: bigint | number | null }>>`
        SELECT AVG(jobs_fetched)::float AS avg
        FROM source_stats
        WHERE source = ${source} AND date >= ${since}
    `;
    const value = rows[0]?.avg;
    if (value === null || value === undefined) return 0;
    const dailyAvg = typeof value === 'bigint' ? Number(value) : Number(value);
    const runsPerDay = RUNS_PER_DAY[source] ?? 1;
    return dailyAvg / runsPerDay;
}

/** Exposed for tests + admin scripts. */
export { RUNS_PER_DAY };

/**
 * Pure helper for tests / dry-runs. Computes the diff between published and
 * fetched without touching the DB.
 */
export function computePresenceDiff(
    publishedExternalIds: ReadonlyArray<string>,
    fetchedExternalIds: ReadonlyArray<string>,
): { seenAgain: string[]; missing: string[] } {
    const fetchedSet = new Set(fetchedExternalIds);
    const seenAgain: string[] = [];
    const missing: string[] = [];
    for (const id of publishedExternalIds) {
        if (fetchedSet.has(id)) seenAgain.push(id);
        else missing.push(id);
    }
    return { seenAgain, missing };
}
