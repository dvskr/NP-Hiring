import { NextRequest, NextResponse } from 'next/server';
import { brand } from '@/config/brand';
import { prisma } from '@/lib/prisma';
import {
    GOOGLE_INDEXING_LANES,
    googleWasNotAsked,
    pingAllSearchEnginesBatchDeleted,
    withGoogleIndexingInvocation,
} from '@/lib/search-indexing';
import { slugify } from '@/lib/utils';
import { verifyCronOrAdmin } from '@/lib/auth/verify-cron-or-admin';
import { sendCronFailureAlert } from '@/lib/discord-notifier';
import { withCronTracking, type CronRunResult } from '@/lib/cron/track';
import { logger } from '@/lib/logger';
import {
    CURSOR_VERSION,
    DEINDEX_EXPIRED_CRON,
    advanceCursor,
    behindLookbackWhere,
    isDeadLinkJob,
    isPresenceClosedJob,
    pendingJobsWhere,
    planWindow,
    readLastRun,
    rememberRemovedDeadLinks,
    stillRemovedDeadLinks,
    type CursorHold,
    type DeindexCursor,
    type OfferedJob,
} from './cursor';

// Google publishes are paced 100 ms apart and capped per run by the lane, so a
// normal run takes seconds. The ceiling covers a slow Google or IndexNow.
export const maxDuration = 300;

/**
 * Jobs offered per run: exactly what the expired-job-removal lane lets one run
 * publish to Google. IndexNow gets the same list. A longer list would reach
 * IndexNow now and Google only on a later run, so IndexNow would hear about
 * those URLs twice.
 */
const BATCH_SIZE = GOOGLE_INDEXING_LANES['expired-job-removal'].perInvocation;

/**
 * Dedicated de-indexing cron for expired jobs and jobs dead at their source.
 *
 * WHY THIS EXISTS. Expiry unpublishes a job (cleanup-expired, and the sweep at
 * the end of every ingest run), and a dead job URL that is still in Google's
 * index has no other way out: IndexNow reaches Bing, Yandex and Seznam but
 * cannot remove anything from Google. This cron is the caller that tells
 * Google, out of the expired-job-removal lane in lib/search-indexing.ts. A job
 * whose source stopped listing it answers 410 from the middleware job gate, so
 * it is sent the same way: one source-presence-unpublish took down (at
 * JOB_HEALTH_MIN_PRESENCE_MISSES, usually long before its expiresAt), and one
 * at or above DEAD_LINK_MISS_THRESHOLD. ./cursor.ts explains both, and how a
 * published dead-link job, which source presence keeps writing, is still sent
 * only once.
 *
 * HOW IT PICKS JOBS. Oldest first, from a resume point stored in cron_runs, so a
 * job is sent once unless another writer updates it after it was sent
 * (./cursor.ts explains the cursor, the lookback, the settle margin and that
 * exception, which ingest renewal is guarded against). The cursor moves past a job only
 * once Google has given a final answer for it, so a job Google was not asked
 * about stays ahead of the cursor, a batch Google refused outright is offered
 * again, and so are the jobs Google failed after the last one it accepted (a
 * quota that ran out, or an outage that began, partway through the batch);
 * everything past the run's share carries over to the next run instead of
 * being dropped, however long the backlog takes to drain.
 *
 * EACH RUN GETS ITS OWN SHARE. The run counts its Google grants inside
 * withGoogleIndexingInvocation, so a firing that Vercel Fluid compute hands to
 * a warm instance that already served the run before it still sends its
 * share (lib/search-indexing.ts explains).
 *
 * A CAUSE THE CRON CANNOT FIX (no key, a key Google refuses, a spent quota, an
 * outage) holds the cursor where Google stopped answering, and the run says so
 * in one error line, so the stall is seen the day it starts.
 *
 * WITHOUT THE GOOGLE KEY the run reads no jobs and sends nothing, and carries
 * the cursor forward. Sending to IndexNow alone would move the cursor past jobs
 * Google was never told about. Meanwhile IndexNow still hears about every job
 * the sweep at the end of an ingest run expires (lib/ingestion-service.ts);
 * jobs the cleanup-expired safety net flips, and jobs closed at their source,
 * wait for this cron.
 *
 * Schedule: the midday batch in config/cron-schedule.ts, twice daily, after
 * cleanup-expired.
 */
export async function GET(request: NextRequest) {
    const authError = await verifyCronOrAdmin(request);
    if (authError) return authError;

    const startTime = Date.now();
    logger.info('[CRON:deindex-expired] Starting expired URL de-indexing');

    try {
        return await withGoogleIndexingInvocation(() => withCronTracking(DEINDEX_EXPIRED_CRON, async () => {
            const now = new Date();
            // Read before anything else, so that every successful run, including
            // one that sends nothing, carries the resume point forward.
            const last = await readLastRun();
            const previous = last.cursor;
            if (last.rewound) {
                logger.warn('[CRON:deindex-expired] Resuming from before the removals an older run skipped at the lookback floor', {
                    cursor: previous,
                });
            }

            if (!process.env.GOOGLE_INDEXING_CREDENTIALS) {
                reportHold('google-not-configured', { cursor: previous });
                return report(startTime, {
                    ...NOTHING_SENT,
                    message: 'Google Indexing API is not configured, so no expired job was sent',
                    hold: 'google-not-configured',
                    rewound: last.rewound,
                    cursor: previous,
                    removedDeadLinks: last.removedDeadLinks,
                });
            }

            const window = planWindow(previous, now);
            const removedDeadLinks = await stillRemovedDeadLinks(last.removedDeadLinks, window);
            const pending = pendingJobsWhere(window, now, removedDeadLinks);
            const [waiting, behindLookback] = await Promise.all([
                prisma.job.count({ where: pending }),
                window.behindLookback
                    ? prisma.job.count({ where: behindLookbackWhere(window, now, removedDeadLinks) })
                    : Promise.resolve(0),
            ]);
            if (behindLookback > 0) {
                logger.warn('[CRON:deindex-expired] Removals are waiting longer than the lookback; sending them oldest first', {
                    behindLookback,
                    cursor: previous,
                });
            }

            const batch = await prisma.job.findMany({
                where: pending,
                select: {
                    id: true,
                    title: true,
                    slug: true,
                    updatedAt: true,
                    isPublished: true,
                    isManuallyUnpublished: true,
                    sourceType: true,
                    healthConsecutiveMissing: true,
                },
                orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
                take: BATCH_SIZE,
            });

            if (batch.length === 0) {
                return report(startTime, {
                    ...NOTHING_SENT,
                    message: 'No expired or closed jobs waiting for removal',
                    rewound: last.rewound,
                    cursor: previous,
                    removedDeadLinks,
                });
            }

            // Same expression as the job page's canonical URL.
            const offered: OfferedJob[] = batch.map((job) => ({
                id: job.id,
                updatedAt: job.updatedAt,
                url: `${brand.baseUrl}/jobs/${job.slug || slugify(job.title, job.id)}`,
            }));

            const results = await pingAllSearchEnginesBatchDeleted(
                offered.map((job) => job.url),
                'expired-job-removal',
            );
            const outcome = advanceCursor(previous, offered, results.google);
            // Dead-link jobs the cursor moved past are remembered, so the
            // presence writes that keep moving their updatedAt never bring them
            // back. A job the cursor stopped short of is offered again anyway.
            const deadLinkIds = new Set(batch.filter(isDeadLinkJob).map((job) => job.id));
            // Presence closed rows below the dead-link threshold are counted
            // for the report only: nothing rewrites them, so the cursor alone
            // sends each once.
            const presenceClosedCount = batch.filter(
                (job) => !isDeadLinkJob(job) && isPresenceClosedJob(job),
            ).length;
            const removedThisRun = offered
                .slice(0, outcome.completed)
                .map((job) => job.id)
                .filter((id) => deadLinkIds.has(id));

            if (outcome.hold) {
                reportHold(outcome.hold, {
                    cursor: outcome.cursor,
                    offered: batch.length,
                    completed: outcome.completed,
                    firstError: results.google.slice(outcome.completed).find((r) => !r.success)?.error?.slice(0, 300),
                });
            }

            const googleNotAsked = results.google.filter(googleWasNotAsked).length;
            const googleDeleted = results.google.filter((r) => r.success).length;
            const indexNowDeleted = results.indexNow.filter((r) => r.success).length;

            return report(startTime, {
                message: `Offered ${batch.length} expired or closed job URLs; the cursor moved past ${outcome.completed}`,
                expiredCount: batch.length,
                deadLinkCount: deadLinkIds.size,
                presenceClosedCount,
                completed: outcome.completed,
                backlog: Math.max(0, waiting - outcome.completed),
                behindLookback,
                rewound: last.rewound,
                hold: outcome.hold,
                cursor: outcome.cursor,
                removedDeadLinks: rememberRemovedDeadLinks(removedDeadLinks, removedThisRun),
                google: {
                    deleted: googleDeleted,
                    failed: results.google.length - googleDeleted - googleNotAsked,
                    notAsked: googleNotAsked,
                },
                indexNow: {
                    deleted: indexNowDeleted,
                    failed: results.indexNow.length - indexNowDeleted,
                },
            });
        }));
    } catch (error) {
        await sendCronFailureAlert(DEINDEX_EXPIRED_CRON, error);
        logger.error('[CRON:deindex-expired] Error', error);

        return NextResponse.json(
            {
                success: false,
                error: 'De-indexing cron failed',
                details: error instanceof Error ? error.message : 'Unknown error',
                timestamp: new Date().toISOString(),
            },
            { status: 500 },
        );
    }
}

interface RunReport {
    readonly message: string;
    /** Jobs offered to the search engines this run, expired and closed alike. */
    readonly expiredCount: number;
    /** Of those, jobs at or past the dead-link threshold. */
    readonly deadLinkCount: number;
    /** Of those, jobs source-presence-unpublish took down below that threshold. */
    readonly presenceClosedCount: number;
    /** Jobs the cursor moved past; the next run will not offer them again. */
    readonly completed: number;
    /** Expired and closed jobs after the cursor still waiting after this run. */
    readonly backlog: number;
    /** Of the jobs waiting at the start of this run, those older than the lookback. */
    readonly behindLookback: number;
    /** True when this run resumed from before removals an older run skipped. */
    readonly rewound: boolean;
    readonly hold: CursorHold | 'google-not-configured' | null;
    /** The resume point the next run reads back from this run's metrics. */
    readonly cursor: DeindexCursor | null;
    /** Dead-link jobs already sent, carried forward in the metrics (./cursor.ts). */
    readonly removedDeadLinks: readonly string[];
    readonly google: { readonly deleted: number; readonly failed: number; readonly notAsked: number };
    readonly indexNow: { readonly deleted: number; readonly failed: number };
}

const NOTHING_SENT: Omit<RunReport, 'message' | 'cursor' | 'removedDeadLinks' | 'rewound'> = {
    expiredCount: 0,
    deadLinkCount: 0,
    presenceClosedCount: 0,
    completed: 0,
    backlog: 0,
    behindLookback: 0,
    hold: null,
    google: { deleted: 0, failed: 0, notAsked: 0 },
    indexNow: { deleted: 0, failed: 0 },
};

/** What each hold means, in the run's one error line. */
const HOLD_MESSAGES: Readonly<Record<CursorHold | 'google-not-configured', string>> = {
    'google-not-configured':
        'GOOGLE_INDEXING_CREDENTIALS is not set, so no removal reached Google; the cursor waits for a run that can',
    'google-rejected-every-url':
        'Google refused every removal it was asked for (a key Search Console does not accept, a key that will not exchange, a spent quota or an outage); the cursor holds and the batch is offered again',
    'google-failed-after-last-success':
        'Google failed every removal after its last success (a quota that ran out or an outage that began mid batch); the cursor stops after the last success and the rest is offered again',
    'google-not-asked':
        'Google was not asked about part of the batch; the cursor stops before it and the rest is offered again',
};

/**
 * The one error line of a run whose cursor stopped short of the batch. Each of
 * these is a cause the cron cannot fix by itself, and the cursor stays where
 * Google stopped answering, so nothing is lost while it lasts; the error level
 * makes sure someone sees it the day it starts. Once per run, never per URL.
 */
function reportHold(hold: CursorHold | 'google-not-configured', context: Record<string, unknown>): void {
    logger.error(`[CRON:deindex-expired] ${HOLD_MESSAGES[hold]}`, undefined, { hold, ...context });
}

/**
 * The response and the run metrics. Every successful run records `cursor`,
 * `cursorVersion` and `removedDeadLinks`, because the next run reads its
 * resume state from the newest successful run. The response reports only how
 * many ids are remembered; the ids themselves live in the metrics.
 */
function report(startTime: number, run: RunReport): CronRunResult {
    const { removedDeadLinks, ...counts } = run;
    const summary = {
        success: true,
        ...counts,
        rememberedDeadLinks: removedDeadLinks.length,
        duration: `${((Date.now() - startTime) / 1000).toFixed(1)}s`,
        timestamp: new Date().toISOString(),
    };
    logger.info('[CRON:deindex-expired] Complete', {
        expiredCount: run.expiredCount,
        deadLinkCount: run.deadLinkCount,
        presenceClosedCount: run.presenceClosedCount,
        completed: run.completed,
        backlog: run.backlog,
        behindLookback: run.behindLookback,
        hold: run.hold,
    });

    return {
        response: NextResponse.json(summary),
        metrics: {
            expiredCount: run.expiredCount,
            deadLinkCount: run.deadLinkCount,
            presenceClosedCount: run.presenceClosedCount,
            completed: run.completed,
            backlog: run.backlog,
            behindLookback: run.behindLookback,
            rewound: run.rewound,
            hold: run.hold,
            googleDeleted: run.google.deleted,
            googleFailed: run.google.failed,
            googleNotAsked: run.google.notAsked,
            indexNowDeleted: run.indexNow.deleted,
            indexNowFailed: run.indexNow.failed,
            cursor: run.cursor,
            cursorVersion: CURSOR_VERSION,
            removedDeadLinks: [...removedDeadLinks],
        },
    };
}
