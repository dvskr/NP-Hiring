-- Calls from employers (2026-12-16): a job seeker's "Let employers call me about jobs" switch in
-- Settings, and the record of every time an employer showed a job seeker's phone number
-- (lib/candidate-phone). The number itself stays in user_profiles.phone, as before.
--
-- user_profiles.phone_call_consent: false until the job seeker turns the switch on; every
-- account starts off and nothing is backfilled. phone_call_consent_at: when it was turned on,
-- null while it is off.
--
-- candidate_phone_reveals: one row per "Show phone number" press that showed a number. Which
-- employer (viewer_id), which job seeker (candidate_id), when, and what allowed it ('unlock' or
-- 'application', with the application's id). It never holds the number. Both ids are Supabase
-- ids with a foreign key that cascades, so the rows go when either account is erased (the
-- purge cron and an admin's hard delete remove the profile row). The daily cap counts these
-- rows per employer.
--
-- Additive, applied by `prisma migrate deploy` while the previous deployment still serves: a
-- new table with its indexes and keys, a boolean with a constant default and a nullable
-- timestamp, which PostgreSQL adds from the catalog without rewriting user_profiles. No backfill,
-- no row changed. The old code never reads the new columns or the new table. Row level security
-- for the table is the next migration, 20261216000002_candidate_phone_reveals_rls.
-- tests/regressions/candidate-phone-migration.test.ts pins this file.

-- Wait at most 5 seconds for each lock: a deploy that would queue behind a
-- long transaction fails and is retried, instead of stalling every read and
-- write queued behind it. SET LOCAL, for this migration's transaction only: a
-- session-level SET would outlive it on a pooled connection. user_profiles,
-- which every signed-in request reads, is locked only by the last three
-- statements: each foreign key blocks writes to it (the new table is empty,
-- so the key is checked at once), and the new columns, added last, block its
-- reads as well. Both locks are held until the migration commits,
-- milliseconds later.
SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "candidate_phone_reveals" (
    "id" TEXT NOT NULL,
    "viewer_id" TEXT NOT NULL,
    "candidate_id" TEXT NOT NULL,
    "via" VARCHAR(16) NOT NULL,
    "application_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "candidate_phone_reveals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "candidate_phone_reveals_viewer_id_created_at_idx" ON "candidate_phone_reveals"("viewer_id", "created_at");

-- CreateIndex
CREATE INDEX "candidate_phone_reveals_candidate_id_created_at_idx" ON "candidate_phone_reveals"("candidate_id", "created_at");

-- AddForeignKey: ON DELETE CASCADE, so a log row goes with the employer's account.
ALTER TABLE "candidate_phone_reveals" ADD CONSTRAINT "candidate_phone_reveals_viewer_id_fkey" FOREIGN KEY ("viewer_id") REFERENCES "user_profiles"("supabase_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: ON DELETE CASCADE, so a log row goes with the job seeker's account.
ALTER TABLE "candidate_phone_reveals" ADD CONSTRAINT "candidate_phone_reveals_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "user_profiles"("supabase_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "user_profiles" ADD COLUMN "phone_call_consent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "phone_call_consent_at" TIMESTAMP(3);
