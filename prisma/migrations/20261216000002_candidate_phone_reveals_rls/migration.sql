-- Service-role-only access for candidate_phone_reveals, like social_post_logs
-- (20261126000003_social_post_logs_rls).
--
-- The table records which employer was shown which job seeker's phone number,
-- and is read and written through Prisma by the app's database role, which
-- bypasses row level security. With RLS on and no policies, the anon and
-- authenticated roles behind Supabase's public API can read nothing here even
-- if a later grant ever reached the table.

ALTER TABLE "candidate_phone_reveals" ENABLE ROW LEVEL SECURITY;
