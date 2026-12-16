-- People-only job views and apply clicks (lib/bot-detection.ts).
--
-- On 2026-12-15 most job views counted as people came from automated
-- browsers that run page scripts. From this release a view counts
-- only when the job page reports that a person scrolled, tapped or typed
-- (POST /api/jobs/[id]/track-view), and an apply click only for a signed-in
-- person on a live job (POST /api/jobs/[id]/track-apply).
--
-- job_view_events.is_bot and apply_clicks.is_bot: true for a row recorded for
-- a bot, with bot_reason saying why ('user-agent', 'webdriver',
-- 'no-human-signal'), false for a person. NULL means the row was recorded
-- before this release, when no such check ran: readers count views from
-- false rows only, and apply clicks from every row that is not true (those
-- rows came only from signed-in visitors' clicks).
-- job_view_events.country: the two-letter country the edge reported.
-- jobs.human_view_count: the people-only view counter every reader shows.
-- jobs.view_count stays as history; nothing writes or reads it any more.
--
-- Additive, applied by `prisma migrate deploy` while the previous deployment
-- still serves: five nullable columns with no default, and one NOT NULL
-- column with a constant default, which PostgreSQL adds from the catalog
-- without rewriting the table. No backfill, no row changed. The old code
-- never reads the new columns.
-- tests/regressions/people-only-counting-migration.test.ts pins this file.

-- Wait at most 5 seconds for each lock: a deploy that would queue behind a
-- long transaction fails and is retried, instead of stalling every read and
-- write queued behind it. SET LOCAL, for this migration's transaction only: a
-- session-level SET would outlive it on a pooled connection. jobs, which
-- every page reads, is altered last, so its lock is held the shortest time.
SET LOCAL lock_timeout = '5s';

ALTER TABLE "job_view_events" ADD COLUMN "is_bot" BOOLEAN,
ADD COLUMN "bot_reason" VARCHAR(40),
ADD COLUMN "country" VARCHAR(2);

ALTER TABLE "apply_clicks" ADD COLUMN "is_bot" BOOLEAN,
ADD COLUMN "bot_reason" VARCHAR(40);

ALTER TABLE "jobs" ADD COLUMN "human_view_count" INTEGER NOT NULL DEFAULT 0;
