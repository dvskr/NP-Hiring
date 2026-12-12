# Pending Work

> The single list of everything still open, checked against the code on 2026-10-27 (after the auth hotfix
> `e78f037`, the security and register batch `8d32e1e` of 2026-10-20, the sweep follow-ups `a8f1d4b`, the alert
> salary rule `4a445ce` and the Stripe SDK upgrade `85116c1` of 2026-10-22, the content follow-ups of
> 2026-10-23, the edit token hotfix `3574809` and its follow-ups `862b8af` of 2026-10-24, the CI fixes and the
> 2027 re-price `8ac1d66` of 2026-10-25, the 5-post pack `08f2e33` of 2026-10-26, and on 2026-10-27 the
> deletion of the retired Employer plan's code (2.27 phase 4) with the 2.29 and 2.30 follow-ups and their
> review fixes, the AI apps `ba12bc5` of 2026-11-03, the career guides store `831000c` of 2026-11-07 and its
> follow-ups `aef4fbe` later that day; all are live,
> and `main` is the only branch). Shipped work is at the end.
>
> **Who acts:** **OWNER** only you can do it. **DECISION** you decide, then Claude implements.
> **CLAUDE** engineering that needs no decision from you.

## Dates that matter

| When | What happens | What must be done by then |
|---|---|---|
| 2026-10-01 to about 2026-10-29 | Google and Bing make their first passes over the submitted sitemap | OWNER watches Search Console weekly (1.4); submit nothing else |
| Since about 2026-10-21 | The Department of Education's decision on the NP residency consortium's recognition was due (90 days after the July advisory committee meeting). The committee's recommendation is in the fellowship post; the decision letter is in a system that refuses automated requests | Open it in a browser, then CLAUDE states the outcome in the fellowship post (2.24) |
| About 2026-10-29 | Four weeks after the sitemap submission | DECISION D12: re-admit the specialty and setting by state pages if indexing looks healthy. Claude's advice from the 2026-10-25 exports (1.4): wait, Google passed on 178 crawled pages and had not fetched 586 more |
| 2026-10-30 | ANCC's new FNP test content outline takes effect | CLAUDE rewords the three posts that say it is about to change (2.24) |
| 2026-10-30 | Plaintiffs' reply in the Massachusetts student loan case | CLAUDE re-checks that docket, whether the government's 2026-10-16 motion is also a cross motion for summary judgment, and Federal Student Aid for an announcement carrying out the Oregon injunction (2.24) |
| 2026-11-06 | Government cross motions in AANP v. McMahon; the Department's reply closes briefing in the Maryland case | CLAUDE updates the student loan post's case table and confirms the states' 2026-10-16 reply (2.24) |
| 2026-11-13 and 2026-11-20 | The government's reply closes the Massachusetts briefing; plaintiffs' reply in AANP v. McMahon | CLAUDE (2.24) |
| 2026-12-04 | The government's reply closes briefing in AANP v. McMahon; a ruling on the merits may follow and would end or replace the stay | CLAUDE re-checks the stay and GENERAL-26-42 (2.24) |
| Early 2026-11 | The next monthly jobs report | CLAUDE refreshes the job outlook post (2.24) |
| About 2026-11-06 | Quarterly re-check of the /compare claims is due (dated 2026-08-06) | CLAUDE, section 6 |
| About 2026-11-11 | Quarterly NLC roster and scope-of-practice review is due (last 2026-08-11) | CLAUDE, section 6 |
| After 2026-11-14 | NP Week 2026 is over | CLAUDE refreshes or redirects the NP Week post (2.24) |
| About 2026-11-21 | First expiry warning emails for promo posts (sent 5 days before a 60-day post ends) | Only if the $199 renewal should be on sale by then: Stripe live and paid posting on (1.1, 1.2), with the 2027 re-price shipped first (code that predates it would sell the renewal at the old price). Otherwise the email offers a free repost, which is fine |
| When the Stripe key and webhook secret are set in Production (and redeployed) | The career guides at /guides go on sale at their catalog prices ($9 to $39 a guide, bundles $39, $49 and $69: the launch prices again since 2026-12-11, an owner decision, a two week test against the list of 2026-11-26), whatever the posting promo does. Until then every guide and bundle stays free to claim with an email, and no page shows a Buy button. A guide claimed before stays in its reader's library | Stripe live (1.1) and the two Stripe values of 1.2. `ENABLE_PAID_POSTING` is not needed for the guides, so posting stays free and renewals stay closed until it is turned on |
| Before 2027-01-01 10:00 UTC | The promo ends (midnight Hawaii time, `config.promoEndsAt`) and the paid ladder starts on its own. With no deploy, the pricing copy switches: emails at send time, the employer app on its next render, and each page when its cached render is replaced. A page re-renders at most once an hour (the homepage once a minute), and the first request after that window is still answered with the old render while it triggers the new one, so a page shows the promo once more to its first visitor after the switch, however late that visit comes. /terms does not switch (2.15) | Stripe live (1.1), paid posting on (1.2), pricing decisions made (3.1) |
| 2026-12-31 | The fourth DEA telemedicine extension ends. DEA's final special registration rule (91 FR 77660, published 2026-12-02) takes effect 2027-01-01 with a temporary audio-video authority to 2027-08-15; the prescribing post, the remote guide, the telehealth FAQ and the prescriptive authority lookup already say so | Nothing; the two DEA rows below are the next checks |
| About 2027-03-01 | Promo posts made on 2026-12-31 reach their 60 days | CLAUDE may retire the promo code paths (`docs/pricing-system.md` section 11) |
| About 2027-06-15 | DEA expects its online application for the telemedicine special registrations to open (91 FR 77660, an expectation, not a fixed date) | CLAUDE confirms it on DEA's site and updates the prescribing post's dates table (2.24) |
| 2027-08-15 | The temporary authority (21 CFR 1307.42) ends, and so does the window to apply and keep prescribing while DEA reviews (1307.43) | CLAUDE re-checks the prescribing post, the remote guide, the telehealth FAQ on the remote, telehealth and psychiatric hubs, and the prescriptive authority lookup (2.24) |
| 2030-07-01 | New York's NP Modernization Act sunset date | Re-check New York before then (section 6) |

## 1. Owner setup (OWNER)

**1.1 Stripe live mode.** Activate the account and set the statement descriptor, then create the live
webhook with its 7 events (the retired plan's four subscription and dunning events are no longer needed).
There is no Price, Payment Link or Customer Portal to create, and no failed-payment retry setting to change:
you retired the Employer plan on 2026-10-24, its code was deleted on 2026-10-27, and every post, renewal and
pack checkout prices itself from `lib/config.ts`. In test mode, archive the plan's Product, Price and
Payment Link, and drop the four plan events from the test endpoint: a session from that link is alerted
for a refund and never fulfilled.
- Why: nothing can be sold without it. The career guides go on sale as soon as the live key and the webhook secret are set (owner decision 2026-11-26), so they wait on it today. Hard deadline for posting 2027-01-01, or about 2026-11-21 if renewals should sell for the first expiry warnings.
- Where: Stripe Dashboard, live mode. Step list with exact values: `docs/LAUNCH_RUNBOOK.md` section 8a.

**1.2 Vercel Production env for paid posting.** Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `ENABLE_PAID_POSTING=true` and `NEXT_PUBLIC_BASE_URL=https://nphiring.com`.
The retired plan's Payment Link variable is gone from the code (2026-10-27): nothing reads it, and
`npm run fork:preflight` no longer checks it. Keep `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`,
`DISCORD_WEBHOOK_URL` and `SENTRY_DSN` set.
- Why: without the flag and the key, checkout answers 503. Turning the flag on during the promo only opens renewals; new posts stay free. The career guides need only the key and the webhook secret, never the flag, and their checkout opens as soon as both are set: set the live key, never a test-mode one. Set the key and the webhook secret before the flag, or in the same deploy: the webhook answers 503 to every Stripe event until both are set. After 2027-01-01, no test-mode key may stay in Production.
- Where: Vercel, then redeploy. Table: `docs/LAUNCH_RUNBOOK.md` section 8b. A restricted live key can stand in for the secret key; its permissions are in `docs/pricing-system.md` section 9b.

**1.3 Google Analytics.** Done 2026-09-28 (`G-PT7KQ9ZEXQ`, 14 month retention). Optional: `GA_API_SECRET`
(plus `GA_MEASUREMENT_ID` if it differs) for server-side purchase events once paid posting is on.

**1.4 Search Console follow-through.** The sitemap index is submitted (Success), the Indexing API and the
Search Console API are on, and the health check passes. Left:
1. If not done yet, Request indexing (URL Inspection) on the 10 hub URLs: home, /jobs, /jobs/remote,
   /jobs/state/california, /jobs/state/texas, /salary-guide, /scope-of-practice, /companies, /tools and /blog.
   All ten answered 200, `index, follow` and a self canonical on 2026-10-24. Bing gets them through IndexNow.
2. Once a week, read Pages, Job postings and Sitemaps, and send Claude the three drilldown exports (Crawled,
   Discovered, Not found) when the chart moves. Submit nothing else: never `/sitemap.xml` on its own, never
   the image sitemap.
3. The service account key whose JSON was pasted into a chat (id starting `87bf15c7`): you chose on
   2026-10-23 to leave it. It can still submit URLs as nphiring.com. To rotate it later: Google Cloud, IAM,
   Service accounts, `nphiring-indexing@np-hiring.iam.gserviceaccount.com`, Keys: delete that key, create a new
   JSON key, paste it into `GOOGLE_INDEXING_CREDENTIALS` in Vercel (and `GSC_SERVICE_ACCOUNT_KEY` if it is the
   same key), then redeploy.
- What the 2026-10-25 exports showed (data to 2026-10-16): 524 pages indexed, 1,160 not. Not found 308, all
  expired jobs (now 410) or retired listing pages, none in the sitemap. Discovered but never fetched 586,
  among them /jobs, /companies, /blog, 23 state hubs and 340 live jobs. Crawled but not indexed 178: 126 job
  pages, 17 posts (13 state license guides), 12 company pages. Job postings: 9 valid, 0 errors, although the
  Indexing API accepted every job URL sent since 2026-10-07. The limit is crawl attention for a young site;
  the levers are links from other sites and more unique content (2.32).
- Where: Search Console, Bing Webmaster Tools.

**1.5 Bing.** Done 2026-10-01: verified (imported from Search Console), `INDEXNOW_KEY` set, the key file is
served, and IndexNow accepted all 165 URLs of the first run. Optional: `BING_WEBMASTER_API_KEY` for the
Webmaster API channel (IndexNow already reaches Bing).

**1.6 Hero art for 12 categories.** urgent-care, emergency, neonatal, women-health, oncology, cardiology,
dermatology, orthopedic, aesthetics, pain-management, anesthesia, midwifery. Each is a watercolor NP scene on
a flat pastel ground or an isometric clay diorama, with no text, badges, logos, credentials or psychiatric
iconography. For aesthetics: no close-up needles and no before-and-after.
- Why: these category pages still show the old sage art.
- Where: the list lives in the header of `lib/pseo/category-asset-registry.ts`.

**1.7 Re-render undersized art.** The 13 images in `PENDING_RERENDER` (contact and terms heroes, 3 employer
bentos, 3 job-seeker bentos and the CTA card, 4 job-seeker scenes at 400x300) and the 6 salary-guide factor
icons (location, experience, setting, employment, specialty, negotiate; since 2026-12-08 only the salary guide
PDF uses them, from `scripts/assets/salary-guide/`; the
sources are 96px, and they need at least 144px, ideally 1024px). The script rebuilds their 48 to 96px size
files. Optional, from the August wishlist: per-benefit and explore-card icon sets, homepage hero art, an
/about employer scene.
- Why: they render soft on high-density screens.
- Where: drop files over the same names, then run `node scripts/regen-image-ladders.mjs`.

**1.8 A non-production database** (a Supabase branch or a second project).
- Why: the only database is production, so Playwright journeys that write data can never run safely, and `npm run dev` and `npm run build` both run `prisma migrate deploy` against whatever `.env` names.
- Where: Supabase, then a `.env.test` copied from `.env.test.example` (see `tests/e2e/README.md`).

**1.9 Named NP reviewer.** A real, credentialed NP who agrees to review content.
- Why: turns "Reviewed by the editorial team" into a named byline with Person schema on every post.
- Where: `config/brand.ts`, `editorial.reviewer` (now `null`).

**1.10 Stripe Tax (B113).** Decide registrations, head office address and product tax code, then enable it.
- Why: checkout collects tax IDs but calculates no tax (`automatic_tax` is not set).
- Where: Stripe Dashboard; then CLAUDE wires it into checkout.

**1.11 Supabase point-in-time recovery plus one restore drill (B111).**
- Why: production is the only copy of the data.
- Where: Supabase Dashboard.

**1.12 Indexing data repairs (indexing readiness audit).** Run on 2026-10-01 with your approval, each as a
dry run first and then with `--apply` in one transaction:
1. `scripts/indexing-fixes/backfill-content-changed-at.ts`: nothing to do; the migration filled every row.
2. The job row fixes, listed in the order of `RUN_ORDER` in `scripts/indexing-fixes/lib/runtime.ts` (the
   location and pay fix was applied first):
   unpublish-misrepresented-jobs (none left once the location and pay fix had run), unpublish-non-us-jobs (4),
   hold-stub-description-jobs (1), backfill-job-locations (31 rows changed: 19 given a place, 12 a corrected work
   mode; 32 could not be placed and were left alone; its pass for rows that store a state but no town found none
   left), correct-location-and-pay (73), collapse-duplicate-jobs (none; the 32 look-alike groups are
   different postings), rederive-job-type (145) and retag-category-tags (375), then the aggregate-pseo refresh.
3. **Still open:** `scripts/backfill-remote-flags.ts` was not previewed in this pass. Run it as a dry run (or ask Claude
   to: its read-only `--check` on 2026-10-24 was blocked by auto mode, so approve that run or turn auto mode
   off), then `--apply`, then `--check` (exit 0 when clean). Until then, /jobs/remote can list a job whose own
   page does not call it Remote; the daily job-posting-integrity cron reports those rows. Once `--check`
   passes, CLAUDE moves `scripts/indexing-fixes/sql/work-mode-check-constraints.sql` into `prisma/migrations`.
4. `scripts/indexing-fixes/populate-company-website-logo.ts` filled 23 companies. **Still open:** fill the
   other 72 by hand on /admin/companies.
- Why: the code fixes stop new bad rows; these repair the rows already stored.
- Where: a terminal on a trusted machine. The repo `.env` is the production database.

**1.15 The NP Hiring app in Claude and ChatGPT.** Rebuilt 2026-11-23 on PMHNP Hiring's design (`docs/mcp/README.md`):
one endpoint, `https://nphiring.com/mcp`, for every host, and sign-in that needs no secret, so it works on deploy.
To list it, in this order (steps and copy in `docs/ai-apps/submission.md`):
1. Sign up the reviewer account (email and password, no magic link), fill its profile, add a sample resume, and
   put its email in `MCP_TEST_ACCOUNTS` (its applications from an assistant are checked and never sent).
2. Try it yourself in Claude and ChatGPT (submission.md 1.3).
3. Claude: submit at claude.ai/directory/manage (Pro, Max, Team or Enterprise account).
4. ChatGPT: business verification for Akari Labs LLC on platform.openai.com, the domain token in
   `OPENAI_APPS_CHALLENGE_TOKEN`, the package, the five plus three test cases and a 1 to 2 minute demo video.
- Why: the directories are where candidates find the app; a custom connector works for anyone today.
- Where: Vercel, nphiring.com, claude.ai, platform.openai.com.

**1.16 The psychiatric NP editions' PDFs.** Since 2026-11-26 the guides store sells PMHNP Hiring's six guides as
the psychiatric NP editions, with a Psychiatric NP Library of all six (`config/psych-editions.ts`). Each needs
its PDF in the private Supabase Storage bucket `guides` under the name on the left; the file on the right is in
PMHNP Hiring's ignored `PMHNP Guides` folder (the library has no file of its own):
- `psych-compensation-report.pdf`: `pmhnphiring-2026-pmhnp-compensation-report.pdf`
- `psych-first-year-playbook.pdf`: `pmhnphiring-first-year-pmhnp-playbook.pdf`
- `psych-interview-prep-pack.pdf`: `pmhnphiring-pmhnp-interview-prep-pack.pdf`
- `psych-negotiation-guide.pdf`: `pmhnphiring-negotiate-like-a-pmhnp.pdf`
- `psych-telepsychiatry-playbook.pdf`: `pmhnphiring-telepsychiatry-np-playbook.pdf`
- `psych-launch-your-practice.pdf`: `pmhnphiring-launch-your-pmhnp-practice.pdf`

Upload each in the Supabase dashboard under its new name, or copy the six files into this repo's `NP Guides`
folder and run `scripts/guides/upload-guides.ts` with `--edition=psych` (a dry run first, then `--apply`; its
header says which project each flag reaches). The bucket stays private.
- Why: until its file is there, a reader who claims or buys an edition gets "That file is not available right
  now" from the download link. The editions are free to claim, like every guide, until checkout is set up (1.2).
- Where: Supabase Storage on the production project, or a terminal in the main checkout.

## 2. Engineering (CLAUDE)

**2.3 Repair garbled city slugs.** `PseoStats` and the snippet tables still hold slugs such as
`la-caada-flintridge-ca`, and those pages sit out of the sitemap. `scripts/repair-city-slug-diacritics-db.ts`
(run `--check` first) writes to production, so it needs your OK.

**2.11 Guest Easy Apply: closed.** Closed (owner decision 2026-09): applying requires an NP Hiring account
for external and Easy Apply jobs alike; guest Easy Apply will not be built; JobPosting directApply stays false.

**2.13 Work-mode check constraints.** Once the remote-flags repair passes `--check` (1.12), move
`scripts/indexing-fixes/sql/work-mode-check-constraints.sql` into `prisma/migrations`.

**2.14 Colorado license guide.** Colorado publishes no initial APRN fee, so its guide stays noindexed. At each
quarterly review (section 6), re-check the board and fill `initialFee` in `lib/license-guide-facts.ts` once a
fee is published.

**2.15 /terms after the promo.** /terms is static and keeps its dated "Launch promotion (through December 31,
2026)" section after the promo ends. It stays true, but in the first deploy after 2027-01-01, move that section
to the past tense and update "Last updated".

**2.24 Dated posts to re-check.** The ten posts published on 2026-10-13 carry claims that expire. Each was
re-checked against its sources that day; the dates table at the top lists the next ones.
- `np-student-loan-limits-professional-degree`: re-checked against every docket on 2026-10-17 (its review date).
  The Oregon court's 2026-10-16 opinion was read from GovInfo on 2026-10-20 and the post now states it: a
  preliminary injunction that makes the Department treat the N.D. degree as a professional degree for the
  plaintiff groups and their members, with no stay pending appeal; it changes nothing for NP programs. Next: the
  dates in the table at the top. The AFL-CIO briefing ends about 2027-01-08 (from a law firm summary; the
  court's scheduling order could not be read). A ruling in Oregon, Maryland or Massachusetts can come at any
  time. The review date stays the docket check day, not the ship day, because the post's own test ties every
  "As of" date to it (`tests/regressions/student-loan-post-docket-recheck.test.ts`).
- `np-fellowship-residency-programs`: re-checked on 2026-10-22. The advisory committee's report of its July
  2026 meeting (the NACIQI archive) records a 12 to 0 vote recommending five more years of recognition and a
  monitoring report within 12 months, and the post now states it (its review date is that check day). The senior Department official's
  decision letter, due about 2026-10-21, is posted in the Department's e-Recognition system, which refuses
  automated requests, as does the consortium's own site, so a person has to open them in a browser; then
  state the outcome with its date. The same post's UC Davis line ("reaccreditation due in 2026") should be
  re-read against the consortium's August 2026 notice of accreditation actions, on that site.
- `how-to-become-a-nurse-practitioner`, `fnp-certification-aanp-vs-ancc` and `fnp-vs-pmhnp-vs-agacnp`: reword
  "about to change" once the ANCC outline is in force.
- `nurse-practitioner-job-outlook`: refresh after each monthly jobs report it cites.
- `nurse-practitioner-week-2026`: refresh or redirect after the week ends.
- `can-nurse-practitioners-prescribe-controlled-substances`, `remote-telehealth-np-jobs-guide` and
  `TELEHEALTH_RULES_FAQ` in `lib/pseo/category-faq-data.ts`: restated for DEA's final special registration rule
  (91 FR 77660, published 2026-12-02, effective 2027-01-01); re-date them when DEA opens applications and after
  2027-08-15 (calendar above).
- `nurse-practitioner-noncompete-laws`: one reviewer read the Colorado row ("with a limited exception for some
  minority owners") as looser than the session law, which keeps sale of business covenants and caps their length
  for some minority owners. Confirm against the statute, then tighten the cell. The Maine statute page also
  flags a second version of subsection 5 that takes effect on 2027-01-01.

**2.25 Smaller follow-ups from the content release.** Three shipped on 2026-10-23 (see Closed). Left:
- A blog post has no "content changed" stamp apart from `reviewed`. A post served from its `.mdx` file
  (`lib/blog-mdx-posts.ts`) is dated in the sitemap by `reviewed`; a post synced into `blog_posts` is dated by
  that row's `updated_at`, which Prisma stamps on every write of `scripts/sync-blog-to-db.ts` (a production
  write you run). BlogPosting.dateModified reads `reviewed` first either way, so a refreshed post can keep an
  earlier date than its copy. Under-claiming is the safe side; a frontmatter stamp read by both paths, and a
  sync run, would fix it.
- /resources/1099-vs-w2, /resources/fpa-guide and /resources/private-practice-guide print "Last Updated" from
  review dates older than the copy the plain copy pass changed. They are review dates, so they stay until the
  guides are reviewed again (section 6).

**2.26 Follow-ups from the 2026-10 security sweep.** All but one shipped on 2026-10-22 (see Closed). Left:
`lib/compare-data.ts` says Indeed's licensure guidance was not found (2026-08-06), while the job seeker table
marks it limited; settle it at the quarterly /compare review (section 6). The avatar check found nothing to clean (2026-10-24, 1.14 under Closed).

**2.27 The 2027 re-price build.** Phase 1 (the new ladder, both renewal prices, and the Employer plan taken off
every page) is live since 2026-10-25 (8ac1d66). Phases 2 and 3 shipped together on 2026-10-26: the 5-post
pack's backend (00282e6), its pages and copy (1d3e18b: `/employer/post-pack`, the /pricing card, the dashboard
card, Settings, Billing, the wizard captions, the emails, the GA events and the admin page `/admin/post-packs`,
with all sales final on /terms and in every refund answer, D38), and the code and security review fixes
(e0e9d4e). The deploy applied migration `20261025000000_add_employer_post_packs`; the eight pages carry
2026-10-26 in `PAGE_CONTENT_DATES`. The pack sells only once the ladder starts (2027-01-01) and paid posting
is on. Phase 4, the deletion of the retired plan's code, is under Closed (2026-10-27). Left:
- known gaps the reviews left open: no real-Postgres concurrency test (no non-production database, 1.8); if the
  verify page or the sweep wins a post's claim and then fails the ledger write, nothing backfills it unless
  Stripe is still retrying; the pack checkout return page names "ready" for a pack recorded refunded or
  disputed before fulfilment (the pack list below it is right).

**2.29 Security follow-ups from the 2026-10-24 sweep.** The four parts the sweep listed shipped on 2026-10-27
(Closed). Left, found on the way, all low:
- Two casts the new guard does not reach, of a body value already read as unknown: `jobDataInput as
  UpdateJobData` in `app/api/jobs/update/route.ts`, where a field that is not text answers 500 to the token's
  holder (reading each field as text needs required field rules that the live edit form and legacy posts
  meet), and `parsed as CreateAlertBody` in `app/api/job-alerts/route.ts`, whose values go through
  `sanitizeJobAlert`, which takes unknowns.
- The paid checkout still skips three steps the free post runs: the work mode check (`normalizeWorkMode`),
  remote and hybrid from the mode (`deriveWorkModeFlags`), and the profession classifier. A paid post stores its
  mode as sent, takes remote and hybrid from the location text, and has no profession class. It sells only once
  paid posting is on.
- Nothing deletes expired drafts: the job-draft route drops one only when its owner reads it, and the purge
  drops a deleted account's. Drafts saved before 2026-05-14 with no account, which the contact email cleanup
  used to clear by chance, stay. A daily delete of rows past `expiresAt` would do it.

Found by the 2026-10-27 security review, all low:
- The renewal checkout (`app/api/create-renewal-checkout/route.ts`) still takes the edit token with no window:
  the dashboard's Renew sends it, and a renewal is for posts past the window. It should check the signed in
  owner instead. It answers 503 while paid posting is off.
- The new guard sees typed body reads only. 35 routes read the body into an untyped value it does not see (36
  reads; the review traced every body read in `app/` and found none that puts a body object into a query
  today). The lint rules
  `no-unsafe-assignment` and `no-unsafe-member-access` on `app/api` would; `findUnique` on the unique token
  columns (`app/api/jobs/update/route.ts`, `app/api/jobs/edit/[token]/route.ts`) would add Prisma's own
  refusal of a filter object.
- `POST /api/jobs/update` sanitizes the whole description, and throws on a field that is not text, before it
  looks the token up: a caller with no token can make it work and answer 500. Look the token up first, and
  cap the description before sanitizing it.
- The full edit token is in addresses (the edit page, `DELETE /api/jobs/update?token=`), so request logs and
  Sentry's request URLs can hold it. Take the unpublish token from the body, and scrub token paths in Sentry.
- Drafts are deleted by account id, which is always set today, but Prisma reads an undefined filter as no
  filter at all. A helper that refuses an empty id, or a delete on the unique `JobDraft.userId`, would stop a
  later change from clearing every draft.
- The paid checkout only checks that `contactEmail` is not empty: a value that is not an email address
  creates the rows, then Stripe refuses it and the route answers 500, leaving a `'pending'` row. It also skips
  the free post's swap of a reversed salary range, and writes screening questions outside its transaction.
- Rows saved before 2026-10-27 may hold a logo address the new rule refuses (javascript:, data:, a tab). A
  read only look at `employer_jobs.company_logo_url` would tell; it reads production, so it waits for your OK.

**2.30 Monitoring that reports the wrong thing.** CI (2026-10-25), the Search Console snapshot and the
index-urls Bing count (2026-10-27) are Closed. Left:
- The snapshot's "today" is yesterday, which Search Console has usually not processed when the
  gsc-health-check cron runs at 09:30 UTC (its data lags about two days), so the week over week drop alert
  seldom has two answered days to compare. Reading the newest day Search Console has processed (a query by
  the `date` dimension) would make it fire.
- `app/api/cron/index-pseo/route.ts` still counts a Bing submission skipped for want of
  `BING_WEBMASTER_API_KEY` as failed. `lib/search-indexing.ts` now marks those results `skipped`, so it needs
  the same count index-urls has.

**2.32 Grow what Google will index.** Today the sitemaps list about 1,000 URLs (781 jobs, 213 others) by
design: a listing page needs 5 jobs from 3 employers, a company page 5 live jobs, and the specialty by state
pages wait on D12. Waiting on your go:
- More jobs: every live job is a page, and they fill city, specialty and company pages until those pass the
  listing floor on their own. Find the NP employers and job sources the ingest misses.
- Make job pages say what the employer's own posting does not (state practice authority, licensure, pay
  context): Google passed on 126 job pages.
- Make the state license guides more distinct: 13 of them sit in "Crawled, currently not indexed".

**2.33 Stripe checks to finish before paid posting goes on (by 2027-01-01).** Found by the 2026-10-27 security
review of the plan deletion. None is reachable while paid posting is off, and none blocked that release:
- Nothing refuses a test mode key in Production. A test key and its webhook secret left there after the ladder
  starts would let anyone pay with a test card and get posts, renewals or packs; only the runbook warns (1.2).
  Refuse `sk_test_` and `rk_test_` keys in production once the promo ends, and ignore or alert on an event whose
  `livemode` is false.
- A refund or dispute that arrives before its per post or renewal payment is fulfilled is acknowledged and
  dropped, and the late fulfilment then publishes a refunded post. The 5-post pack already makes Stripe retry
  until its record exists; tag the per post and renewal payment intents the same way, or read the charge before
  activating.
- The checkout and renewal return pages (`app/api/verify-checkout-session/route.ts`,
  `app/api/verify-renewal-session/route.ts`) trust a cookie holding the plain session id, so whoever knows a
  session id gets the post's dashboard token, which opens its invoice and receipt. Sign the cookie, or require
  the signed in owner, as the pack's return page does.
- Only the webhook refuses a Checkout Session in subscription mode. The three fulfilment functions it shares with
  the return pages and the daily sweep do not; nothing can reach them that way today, since only the server and
  a link made in Stripe set a session's metadata.

**2.34 AI apps follow-ups (after the 2026-10-28 build).**
- Listing screenshots from the live app in both hosts (Claude: 3 to 5 PNGs at least 1000px wide with their
  prompts), and the ChatGPT package: add the manifest `$schema` from OpenAI's packaging page, zip
  `docs/ai-apps/openai-plugin/`, and fix whatever the upload dashboard reports.
- (Closed 2026-11-23 by the rebuild: the daily `oauth-cleanup` in the morning cron batch deletes spent codes,
  tokens, ended connections and unused registrations, as privacy sections 11 and 17 say.)
- ChatGPT can hand a widget a file (`openai/fileParams`); a resume picked in the chat could be uploaded for a
  candidate without one. Claude has no such API yet, so the profile resume is the only source today.
- Put the listing links in `config/ai-apps.ts` once each directory publishes them.

**2.35 Career guides store follow-ups.** Closed on 2026-11-07 by `aef4fbe` (see "Closed since the last version"). The
source PDFs and the scripts that clean them are in the ignored `NP Guides/originals` and `tmp/guides-fix` on
the machine that built them; after any edit, upload with `scripts/guides/upload-guides.ts` from the main
checkout and keep each guide's `pages` in `lib/guides/catalog.ts` equal to the PDF (cover excluded).

**2.38 Job alerts made from an APRN filter miss most of its jobs.** "Create Alert for This Search" turns a
checked specialty into the alert keyword, and the digest matches that keyword as a substring of the job title
or employer name (`app/jobs/JobsPageClient.tsx`). The plain labels "Anesthesia" and "Midwifery" are not in
titles such as "Certified Registered Nurse Anesthetist" or "Certified Nurse Midwife (CNM)", so those alerts
catch only the few jobs that use the word itself. The same holds for an alert made from the /jobs/anesthesia and
/jobs/midwifery pages. Fix: store the category slug on the alert and match it through `Job.categoryTags`, as
the filter does.

**2.39 Store the board's exclusion rule on the job row.** Every listing read (the /jobs list and count, each
state and category page, the company job counts) repeats the board's exclusion rule for every published row
(`GLOBAL_EXCLUSIONS` in `lib/filters.ts`: dozens of title and employer patterns, about 14 KB of SQL). That is
why a count over about 6,000 rows took 780 ms and the live company read 2.4 s on the production database
(`pg_stat_statements`, 2026-11-14 to 2026-11-23). The caches of 2026-11-23 run the worst of those reads less
often; they do not make any read faster. Fix: a boolean column set at ingest and on every edit (migration and
backfill), an index on it, and every listing predicate reading the column. Reads still run on each render and
worth caching the same way before then: the state pages' list, count and salary rows (130 to 160 ms each, about
7,000 renders a day) and their top employers (1.2 s).

## 3. Decisions (DECISION)

Reply with the id (for example "D2: keep Hawaii") and Claude implements it.

### 3.1 Pricing and billing (before the paid ladder starts on 2027-01-01)

| # | Question | Today | Where |
|---|---|---|---|
| D2 | Promo end instant | 2027-01-01 10:00 UTC (midnight Hawaii), so "free through December 31" holds in every US zone. Alternative: midnight Eastern with "11:59 pm ET" printed | `lib/config.ts` |
| D3 | Intro price taken more than once | A company can open several $249 checkouts before its first paid post and pay each. `detectIntroDoubleCharge` tells staff to "refund the difference", the wrong direction: the company paid $100 less, not more. Block a second open intro checkout per domain, or accept it? The alert wording gets fixed either way | `app/api/webhooks/stripe/activate-paid-job.ts` |
| D4 | A full refund of a renewal on a post that cost nothing to post | It takes the whole post down, even inside its original free window: the rule for a promo post, and for a pack post since the 5-post pack was built. Keep it, or keep such a post up until its original end date? (The plan money cases this row used to list ended with the plan.) | `app/api/webhooks/stripe/route.ts` |
| D13 | A post archived while its checkout was open, then paid | The payment is recorded and the post stays archived. It goes live only once the employer restores it and then republishes it: the archive route clears `archivedAt` and leaves `isPublished` false ("Republish it to make it visible again"), and the republish route answers 409 for an archived post until it is restored. Stripe's receipt goes out, but no NP Hiring confirmation, because both confirmation emails say the listing is live. Add an archived variant ("Payment received. Restore the post from the Archived tab, then republish it to put it live")? | `lib/email-service.ts`, `app/api/employer/jobs/[jobId]/archive/route.ts`, `app/api/webhooks/stripe/apply-renewal.ts`, `activate-paid-job.ts` |
| D15 | Should archiving a paid post pause its 60-day listing window? | It does not. `expiresAt` is stamped when the post is created (`expiresFromNow(config.durationDays)`), and again only if an abandoned checkout is resumed; neither the archive route nor the later republish writes it, so the days it spends archived count against it and the post can expire while it sits in the Archived tab. Only a renewal extends it (`renewalExpiresAt`). Pausing the clock means writing a fresh `expiresAt` on restore | `app/api/employer/jobs/[jobId]/archive/route.ts`, `app/api/employer/jobs/[jobId]/toggle-publish/route.ts`, `lib/expires-at.ts` |

### 3.1b The 2027 re-price (recorded 2026-10-24)

You decided the 2027 re-price on 2026-10-24: $249 for a company's first paid post and $349 for every later
post; renewals at $199, or $249 for a post bought at $349; the Employer plan retired; and a one-time 5-post
pack at $1,245 in its place. The rows below record the pack decision, the defaults set the same day for the
questions it left open, and your decision of 2026-10-25 that all sales are final (D38). Reply with an id to
change any of them.

| # | Question | Recorded 2026-10-24 | Where |
|---|---|---|---|
| D36 | A one-time 5-post pack, or a monthly subscription? | Decided by the owner on 2026-10-24: a one-time pack, 5 posts for $1,245 ($249 a post), used within 12 months of purchase. It replaces the Employer plan, and a paid pack uses up the company's intro price. Built on 2026-10-25: the backend (phase 2) and its pages, copy, emails and admin page (phase 3, item 2.27). It goes on sale on its own when the ladder starts, once paid posting is live | the pack phases |
| D37 | Pack posts for the buying account only, or for anyone at the company domain? | Default set 2026-10-24, the owner may change it: the buying account only, as the plan was. A colleague at the same domain pays $349 a post | the pack phases |
| D38 | What a refund of a pack does | Decided by the owner on 2026-10-25: all sales are final ("all post are non refundable"). Posts, renewals and packs are not refunded, unused pack posts included; /terms §8 keeps only two exceptions, a refund the law requires and a billing error such as a charge made twice for the same post, and every refund answer on /pricing, /faq and /for-employers says the same. A refund you still issue by hand in Stripe, or a chargeback, is honoured by the code: a full refund or a dispute revokes the pack's unused posts and takes its live posts down (a won dispute puts them back); a partial refund changes nothing on its own and alerts staff, and the posts it paid back can be revoked by hand in /admin/post-packs | `app/terms/page.tsx`, `app/api/webhooks/stripe/post-pack-refunds.ts` |
| D39 | The renewal price of the legacy `free_renewed` and `free_upgraded` posts | Default set 2026-10-24, the owner may change it: $199, the price of every renewal except one of a post bought at $349 | `lib/renewal-price.ts` |
| D40 | May the pack copy name a saving? | Default set 2026-10-24, the owner may change it: copy never says "save $500" (a first-time buyer's single posts would cost $1,645, not $1,745, and the pack also uses up the intro price). It says "5 posts for $1,245, $249 a post" and, where a comparison helps, "Bought one at a time at $349, five posts cost $1,745." | the pack phases |
| D41 | A reminder email before unused pack posts expire? | Default set 2026-10-24, the owner may change it: no reminder email. Unused posts lapse 12 months after purchase, and the dashboard shows the date | the pack phases |
| D42 | Tell the employers with live promo posts that a renewal now costs $199? The welcome emails since 2026-09-12 quoted $179 | Default set 2026-10-24, the owner may change it: no notice. Renewals have never been on sale, so nobody was charged the old price | none |

### 3.2 Moderation and takedowns

| # | Question | Today | Where |
|---|---|---|---|
| D5 | After enough reports take a job down, may the employer put it back up? | 3 distinct reports unpublish a job (only `isPublished` changes). The employer can republish it from the dashboard, because the republish route checks payment status, not why the post came down. Setting `isManuallyUnpublished` would pin reported aggregator jobs against ingest renewal but would not stop the employer's own republish; that needs the takedown marker in D6 | `app/api/jobs/report/route.ts` |
| D6 | Admin takedown vs employer pause | Both write the same fields, so an employer can unpause a post an admin took down. Telling them apart needs a schema change, for example an `unpublishedBy` column | `app/api/admin/jobs/_lib/job-input.ts` |
| D7 | Should republishing a paused promo post count against the promo cap? | It does not re-check `config.promoMaxActivePostsPerDomain` (10 live promo posts per domain) | `app/api/employer/jobs/[jobId]/toggle-publish/route.ts` |
| D16 | Should a new account inherit the unclaimed posts filed under its sign-in email? | It does. One rule, `employerJobOwnershipBranches`, decides what the dashboard lists: the rows this user claimed (`userId` is their Supabase id) plus the unclaimed ones (`userId` null) whose `contactEmail` equals the sign-in email. A row another account already claimed stays off the page even on the same contact email (P5.A). So whoever signs up with the address a pre-account post was filed under gets that post, its applicant counts and its edit token, with no separate claim step. Keep it (it is how pre-account posters reach their posts), or require a claim you approve, as company claims already work? | `lib/employer-ownership.ts`, `app/employer/dashboard/page.tsx` |

### 3.3 Data and growth calls

| # | Question | Today | Where |
|---|---|---|---|
| D8 | Turn on semantic search? | `ai.search.semantic` is off; UI, endpoint and eval suites exist. Run the evals, review the cost, then decide | `lib/ai/feature-flags.ts` |
| D9 | Classify companies (direct employer or staffing) | On 2026-11-19 none of the 1,422 companies was classified (1,020 have live jobs), so the /jobs Employer Type filter stays hidden: it appears once a job in view has a classified employer, with a count on each option. The 25 companies with the most live jobs hold 2,523 of them and the top 100 hold 3,963 of 6,136, so start there. Claude can draft a list of likely staffing agencies for you to check and apply in the admin page | `/admin/companies`, `components/jobs/employer-type-facet.ts` |
| D12 | Re-admit the specialty and setting by state pages (`/jobs/{specialty}/{state}`, for example /jobs/telehealth/texas) about 2026-10-29? | They are out of the sitemap and noindexed (`SETTING_STATE_INDEXING_ENABLED` is false); 10 pass the strict content gate today. Say go once Search Console shows the first month indexing cleanly ("Crawled, currently not indexed" low), and Claude flips the switch for those 10 only | `lib/pseo/render-gate.ts`, `lib/gsc-coverage.ts` |
| D14 | Per-state compact verdicts in the multi-state planner and licensure checker? | The NLC member set is verified (2026-08-11) and the metro guides use it, but these two tools state the compact rules and link NCSBN instead of printing "member" or "not a member" per state. A verdict there is personal licensing advice, only as current as the last roster check. Recommended: keep it this way; lifting it needs a fixed re-check cadence and the check date beside every verdict | `components/tools/MultiStatePlanner.tsx`, `app/tools/licensure-checker/page.tsx` |
| D53 | Move the database to a larger Supabase compute size? | It runs on the smallest class (`max_connections` is 60), and on 2026-11-23 its slow listing reads were the cause of the /jobs error pages. Crawlers make about 80,000 requests a day against roughly 6,000 jobs, and your own Ahrefs Site Audit adds about 10,500 at 30 pages a minute. Recommended: one size up now (more CPU for the same queries, more pooled connections), and a slower crawl speed in the Ahrefs project settings; 2.39 is the code fix that makes the size matter less | Supabase dashboard, Compute and Disk; Ahrefs Site Audit, crawl settings |

### 3.4 Copy approvals

| # | Question | Today | Where |
|---|---|---|---|
| D10 | Stripe line-item names | Only the new-post checkout's item name and description still contain an em dash and spaced hyphens; the renewal items already read "Job renewal: (title)" and "(employer), 60 more days". Proposed for the new post: "Intro job post: (title)" or "Pro job post: (title)", described "(employer), (location), 60-day Featured listing". The 5-post pack's checkout already uses the wording proposed for it: "5-post pack", described "5 job posts, each a 60-day Featured listing, to use within 12 months". Approve both, or send other wording | `app/api/create-checkout/route.ts`, `app/api/create-pack-checkout/route.ts` |
| D11 | Renewal wording | While renewals cannot be bought the dashboard says "Renewal is not available yet": keep "yet"? The edit page names the saving against the $349 post price, which overstates it for a company whose next post is the $249 intro: a $199 renewal saves 20% against that, not 42%, and a $249 renewal saves nothing (the dashboard knows the next post price and gets it right). After the promo, if paid posting is still off, renewal offers are withheld and no free repost is offered | `components/employer/EmployerDashboardClient.tsx`, `app/jobs/edit/[token]/page.tsx` |
| D17 | The post-promo pricing copy you have not read yet | Both pricing surfaces switch themselves at `config.promoEndsAt` with no deploy (2.1), to wording written here, not approved by you. /pricing then runs the eyebrow "Per post" over the heading "What a post costs" (plain per-post wording since the plan was retired; they read "Per post or by the month" and "Three ways to post" while it was on sale), carries a new FAQ "Do all prices include the same features?" and titles itself "NP Job Post Pricing: $249 First, $349 After" (Job Post Pricing: $249 First). /for-employers titles itself "Hire a Nurse Practitioner: Post Jobs From $249" (2026-11-23 search titles; during the promo the titles name the free period instead), stamps its receipt card "No bidding, no contracts" and labels its bento "Flat Per-Post Pricing · From $249". Approve it, or send replacement wording before 2027-01-01 | `app/pricing/pricing-page-copy.ts`, `app/for-employers/for-employers-copy.ts` |
| D18 | The /resources card for the salary guide | Its description now reads "Interactive calculator by state, experience, setting, and specialty, with the BLS national median and state medians from live postings." It names no edition year and claims no completeness, because the figures refresh daily and a state below the publishing gate prints none. Approve that line, or name an edition instead | `app/resources/page.tsx` |
| D19 | What a post that costs nothing is told at the till | House rule: never print $0. So the preview shows the price as "Free", and /post-job/checkout shows "Free" over the caption "no payment needed" whenever the server quote says this post needs no payment. A post from the 5-post pack is captioned "Included in your post pack." on both pages, as proposed (built in phase 3); the plan caption went with the plan's posting mode. Approve both captions, or word them differently | `app/post-job/preview/page.tsx`, `app/post-job/checkout/page.tsx` |

### 3.4b Left from the 2026-10-12 text cleanup

| # | Question | Today | Where |
|---|---|---|---|
| D20 | Two alert buttons on every landing page | Specialty, setting, state and metro pages show a hero "Set Alert" button and a sidebar "Create Alert" card. Keep both, or one? | `lib/pseo/category-landing-template.tsx`, the landing pages |
| D21 | Repeated benefit cards on 15 landing pages | The bento grids repeat themselves (hospital "Acute Inpatient Care" and "Acute Care", part-time "Work-Life Balance" twice). Removing them means re-laying out each grid | `app/jobs/<category>/page.tsx` |
| D22 | Newsletter cadence | The blog sidebar says "delivered weekly", the exit popup checkbox says "monthly". Which is true? | `components/blog/**`, `components/ExitIntentPopup.tsx` |
| D23 | Marketing blocks kept for your call | Employer dashboard "Hiring Tips" card, the /job-alerts "Why Set Up Alerts?" card, and the /for-programs "How It Works" steps (they describe emailing us although the page has a self-serve builder) | `components/employer/EmployerDashboardClient.tsx`, `app/job-alerts/page.tsx`, `app/for-programs/page.tsx` |
| D24 | The family NP credential letters | The content release session reported that AANPCB's handbook writes the credential as NP-C, while the posts and the tests write FNP-C. Not re-checked on 2026-10-13. Which form should the site print? | the certification posts in `content/blog`, `lib/pseo/category-faq-data.ts` |

### 3.4c Left from the 2026-10 security sweep

| # | Question | Today | Where |
|---|---|---|---|
| D26 | Anonymous job alert signups (sweep JA-2) | POST /api/job-alerts takes no session. For an address that unsubscribed it lifts the suppression, and for an existing alert it turns a paused alert back on and rewrites its frequency, for whoever typed the address. The exit popup promises re-enabling on repeat. Recommended: do either only for a signed-in owner of the address, or after a click on an emailed confirmation link | `app/api/job-alerts/route.ts`, `components/ExitIntentPopup.tsx` |
| D27 | Employers created from sign-up metadata skip the free email block | The block exists only in POST /api/auth/profile and the sign-up form; an employer created in the email confirmation flow or by Google sign-in never meets it. Should such an account become a job seeker, an employer pending review, or be refused? | `lib/auth/ensure-profile.ts`, `app/auth/callback/route.ts` |
| D28 | A signed-out newsletter signup turns a settings opt-out back on | Opt-out and the status check now need a matching session, but the public opt-in still flips a stored opt-out for any address. Double opt-in, or never flip a stored opt-out without a session? | `app/api/newsletter/route.ts` |
| D29 | What deletion and restore do to pool visibility | A restore sets both visibility switches on, Clear All turns them back on, and Google sign-in never restores a deleted account (only the password form does), so such a session stays signed in with the account deleted. Keep the person's earlier choice, and restore on any sign-in? | `app/api/auth/restore-account/route.ts`, `app/api/profile/clear/route.ts`, `app/auth/callback/route.ts` |
| D30 | The license states filter for employers without a posting | An alert or a candidate search filtered to a state tells an employer with no live post that every listed candidate holds that license, although the cards hide license states from them. Ignore the filter for them? | `app/api/employer/candidates/route.ts`, `app/api/cron/candidate-alerts/route.ts` |
| D31 | What the inbox shows | Once a thread exists the inbox shows a pool candidate's full last name (the pool masks it), and a thread whose other side deleted the account stays listed with their profile fields until the purge; only replies are refused | `app/api/conversations/route.ts`, `app/api/conversations/[id]/route.ts` |
| D32 | Moving files when a profile is relinked | A profile relinked to a new sign-in keeps resume, avatar and application files under the old account id, which the new ownership checks refuse: the person sees no resume and must upload again. Move the files and rewrite the keys, or clear them? | `lib/auth/ensure-profile.ts` |
| D33 | Naming and token follow-ups | The FNP guide's title and tags keep "AANP vs ANCC" as a search phrase; the candidate settings list stores "AANP" as a certifying body (`config/niche/credentials.ts`); existing alert and unsubscribe tokens are cuid values. Rename, keep, rotate? | `content/blog/fnp-certification-aanp-vs-ancc.mdx`, `config/niche/credentials.ts` |
| D34 | Newsletter consent that someone else can give | Since 2026-10-22 a new account joins the Beehiiv newsletter only when it opted in, but the email sign-up form and the exit popup tick the box for the person. US law allows that; a privacy reader, or a European visitor's law, counts a pre-ticked box as no choice. The opt-in is also whatever the sign-up form sent, so a stranger who signs up someone else's address opts it in once its owner clicks the confirmation link, and the anonymous newsletter and alert forms subscribe any typed address. Start both boxes unchecked, and send a Beehiiv double opt-in? | `components/auth/SignUpForm.tsx`, `components/ExitIntentPopup.tsx`, `app/api/newsletter/route.ts` |
| D35 | What deleting a resume does to the applications sent with it | An application stores the key of the resume it was sent with, which is usually the profile resume itself. Deleting the resume removes that file even when an application names it, so the employer's resume link for that application stops working; since 2026-10-22 older files an application names are kept. Keep the file while an application names it, or remove every copy on delete? | `app/api/profile/resume/route.ts`, `app/api/applications/apply-direct/route.ts` |

### 3.4d The AI apps for Claude and ChatGPT (recorded 2026-10-28)

| # | Question | Today | Where |
|---|---|---|---|
| D43 | Should /ai-apps be in the sitemap and the footer? | Indexable but unlinked: only the directories, the consent page and the OAuth metadata point to it. Adding it to the sitemap or the footer changes those surfaces' copy dates | `app/sitemap.ts`, `components/Footer.tsx` |
| D44 | Email candidates about the privacy policy change? | Section 9 of the policy says changes are announced by the "Last updated" date, email and a homepage notice. Section 17 (AI assistants) is new and narrows nothing, and only the date moved | `app/privacy/page.tsx` |
| D45 | ChatGPT listing countries | Recommended `US` only: every listing is a US job | `docs/ai-apps/submission.md` 3.4 |
| D46 | Should /terms mention the AI apps? | Not required by either directory; the privacy policy carries the data rules | `app/terms/page.tsx` |

### 3.4e The career guides store (recorded 2026-11-07)

D47 to D49 were decided on 2026-11-07, when you asked Claude to apply its recommendations (see "Closed since
the last version").

### 3.5 Audit-era items (enterprise audit)

- **B93** Make the AI quality gates (`.github/workflows/ai-gates.yml`) a required check, or leave them advisory.
- **B40** `GscSnapshot` coverage columns: Search Console has no API for that data. Drop them or fill them from a manual export.
- **B74** Broadcast `scheduledFor` is stored and shown in /admin/email, but nothing sends at that time. Wire it or remove it.
- **B22** Where the employer CSV export lives (applicants tab and analytics today).
- **B1** Each new InMail thread uses one of the posting's 25 InMails and replies are free. Change only if you meant per candidate.
- B113 (Stripe Tax) and B111 (point-in-time recovery) are owner setup, 1.10 and 1.11.

### 3.6 Product bets (decided, revisit only on the trigger)

- **Employer reviews:** don't, until employer volume is real, with takedown terms and a named moderator.
- **Schools directory:** blocked on a licensed or hand-verified accredited-program dataset (4.2).
- **Preceptor marketplace:** don't. At most a self-declared checkbox on /post-job once employer posts are material.
- **Full city-slug rename:** don't now; ride along at the next `cities.ts` regeneration.

### 3.7 Deferred taxonomy verticals (recorded 2026-08-11)

Eight NP verticals from the 2026-07 content-gap synthesis section 7 were deferred: endocrinology/diabetes,
sleep-medicine, utilization-review, informatics, education-faculty, wound-care, iv-infusion,
functional-medicine. The synthesis was never committed; this entry is its in-repo record.

Rationale: **add after checking live inventory coverage.** A new slug launches with zero rows carrying it
in `Job.categoryTags`, so a vertical without real inventory ships as a permanently noindexed empty shell.
Check live job counts for each vertical's keywords first. Adding one is a full tier build, and the drift
tests fail until every side agrees:

1. **Registry:** the slug in `CATEGORY_AXES` in `lib/pseo/taxonomy-registry.ts` (plus
   `STATE_ELIGIBLE_CATEGORY_SLUGS` and a `SETTING_CONFIGS` entry in `lib/pseo/setting-state-config.ts`
   if promoted to the state tier).
2. **Folders:** `app/jobs/<slug>/` with `page.tsx` and `city/[slug]/` (and `[state]/` if state
   eligible); `tests/seo/jobs-segments-drift.test.ts` enforces registry and folder parity.
3. **Tagger:** rules in `lib/pseo/category-tagger.ts`, then the deploy step
   `npx tsx scripts/backfill-category-tags.ts --force --apply`.
4. **Art:** an entry in `lib/pseo/category-asset-registry.ts`.
5. **FAQ:** content in `lib/pseo/category-faq-data.ts` (or a documented null).

## 4. Data procurement (OWNER)

| # | Dataset | Unblocks |
|---|---|---|
| 4.1 | HRSA "Designated HPSA, Primary Care" quarterly file, keyed by city and state | All-NP shortage signals on pSEO pages (today only behavioral-health HPSA). Spec in `lib/pseo/city-data/types.ts` |
| 4.2 | Accredited NP program dataset (CCNE and ACEN status with an as-of date) | The schools directory, only if 3.6 changes. Needs re-verification every quarter |
| 4.3 | CEU course inventory from provider partnerships or licensed feeds | A CEU directory. Never scrape and assert credit values |

## 5. Business investments (OWNER)

- **Association partnerships:** a business development motion; the free `/for-programs` widget is the opening.
- **Career fairs and virtual events:** an operations business, not a feature.
- **Native mobile app:** measure PWA and web push engagement first.
- **Community salary survey:** wait until the alert and newsletter base supports honest per-specialty samples.
- **Walkthrough videos:** `lib/video-seo.ts` stays empty until real videos are recorded.

## 6. Recurring maintenance

| Cadence | Who | What | Where |
|---|---|---|---|
| Weekly | OWNER | Approval queues: testimonials and company claims (0 pending today). Public surfaces show nothing until you approve | `/admin/testimonials`, `/admin/company-claims` |
| Weekly, through 2026-10-29 | OWNER | Search Console: Pages, Job postings, Sitemaps (1.4) | Search Console |
| Quarterly | CLAUDE | Re-verify the NLC roster against NCSBN; bump `NLC_ROSTER_VERIFIED_AT` (2026-08-11) | `lib/blog-license-guides.ts` |
| Quarterly | CLAUDE | Re-verify practice authority and scope of practice against AANP and each state's source; bump `SOP_LAST_REVIEWED` (2026-08-11), and `LICENSE_GUIDE_REVIEWED_AT` (2026-09-25) when the guides change. Every licensing statement must match that state's `details` string. New York's NP Modernization Act is a sunset provision, now running to 2030-07-01. `STAT_SOURCES.fullPracticeStates` records the AANP map vintage (`asOf`); bump it when AANP revises the map | `lib/state-practice-authority.ts`, `components/ScopeOfPracticeData.ts`, `lib/stats-sources.ts` |
| Quarterly, or on a competitor change | CLAUDE | Re-verify /compare claims; bump `COMPARE_REVIEW_DATE` (2026-08-06) | `lib/compare-data.ts` |
| On each BLS OEWS release | CLAUDE | Refresh the salary vintage (drift tests enforce consumers) | `lib/stats-sources.ts` |
| Annual | CLAUDE | Issue the next data report edition | `lib/reports/editions.ts` |
| On a real content review | CLAUDE | Bump per-surface `LAST_REVIEWED` literals; never automate them to render time | salary guide, resource guides |

## Closed since the last version (2026-09-27)

- /jobs error pages (2026-11-23): visitors got the error screen on /jobs and on job pages in bursts ("timeout
  exceeded when trying to connect": 199 server errors and 1,034 error lines in 48 hours; one iPhone visitor had
  four /jobs loads fail within three seconds). Cause, from `pg_stat_statements`: the listing reads are slow on
  the production database (the /jobs count 780 ms and its list 876 ms on average, a read of every live company
  on each company profile render 2.4 s, two grouped reads on the homepage 1.7 s each), every instance had two
  database connections (three since 7ec9b0d, the same day), and one filter click on /jobs ran five of those reads (the page's list and count, the
  title's count, then the browser's `/api/jobs` list and count). A crawler burst or a few quick clicks filled
  the pool, the next read waited ten seconds, and the page failed. Now the page, its title and `/api/jobs` share
  one loader (`lib/jobs-board-data.ts`), so each view is read once. For a view built from the sidebar's own
  options (with a US state or Remote as the location, and four values at most) the count and page 1 of the list
  are kept in the shared data cache for a minute (`lib/data-cache.ts`), and that copy is served while a refresh
  runs. A copy more than three minutes old is served only when the database fails or takes longer than 2.5
  seconds; a search phrase, a city, an employer name and deeper pages are read from the database each time.
  The same query never runs twice at once in one instance. The live company list behind profile URLs is read
  once an hour (`app/companies/[slug]/live-companies.ts`), with a second copy at most five minutes old for a
  slug the hourly one does not know, so a company whose first job just went live is not answered with a 404.
  The homepage's top states and employer strip are read once an hour too. Those reads were about half of all
  database time. Tests: `tests/lib/jobs-board-data.test.ts`, `tests/lib/data-cache.test.ts`,
  `tests/regressions/shared-read-cache-windows.test.ts`, `tests/regressions/jobs-board-db-failure.test.ts`,
  `tests/regressions/indexing-company-slugs.test.ts`. Left open: 2.39 (the reads themselves stay slow) and D53.
- Crawler load (2026-11-17): readers got error pages and a slow /jobs because crawler bursts exhausted the
  database pool ("timeout exceeded when trying to connect", up to 1,000+ an hour since about 2026-11-12, when the
  board passed 6,000 jobs; the Supabase pooler also hit its 200-client cap). In one hour, job pages took 1,552
  hits: meta-externalagent 874, GPTBot 197, MJ12bot 107, PerplexityBot 91, Googlebot 9. `171bef4` caches job
  pages for a day instead of an hour and refreshes one at once after an employer or admin edit
  (`lib/job-page-revalidation.ts`). That window only takes effect with the footer fix of 2026-11-18: the
  sitewide footer read its category links through an hourly `unstable_cache`, and Next.js gives a page the
  shortest window in its tree, so every job page still re-rendered hourly; the footer now reads through a
  daily cache (`FOOTER_LANDING_VERDICT_CACHE_SECONDS`, guarded by
  `tests/regressions/job-page-isr-window.test.ts`). D50 (owner, same day): MJ12bot is blocked in robots.txt, and
  meta-externalagent gets a 10 second Crawl-delay plus a middleware cap of 10 requests a minute across all of
  its IPs (`lib/crawler-policy.ts`); every other crawler keeps the open posture of 2026-05-11. Reading the logs:
  `vercel logs --scope sathishs-projects-ca92cf45 --project np-hiring`. Checked in the first 70 minutes after
  the footer fix: one job page served stale (931 an hour before), no pooler cap errors, no meta-externalagent
  requests. The 71 pool timeouts left all came in one nine minute burst from a scraper on rotating proxies just
  after the deploy had emptied the page cache, so the hours after a deploy are the weak spot. Page 1 of /jobs,
  the one listing still rendered on every visit (176 renders in those 70 minutes), is now held at the edge for a
  minute for every visitor (`JOBS_BOARD_EDGE_CACHE` in `middleware.ts`, guarded by
  `tests/regressions/middleware-listing-edge-cache.test.ts`). Since the edge stores any 200, a failed database
  read on /jobs now answers 500 instead of an empty board at 200, and a failed count in its metadata (logged
  with digest 3466345125 on a response that went out as 200) drops the number from the title instead of
  failing the page (`tests/regressions/jobs-board-db-failure.test.ts`).
- /jobs filter counts and D51 (2026-11-19): the Specialty and Employer Type sections of the /jobs sidebar showed
  no numbers, because `POST /api/jobs/filter-counts` never reported them. It now counts each of the 17 registry
  specialties and each employer type from the rows it already loads (no extra query) and honors the employer
  type in the total, so the sidebar's second request for that total is gone
  (`tests/regressions/jobs-filter-facet-badges.test.ts`,
  `tests/regressions/p10-jobs-search-api-counts-and-params.test.ts`). The in-memory evaluator now compiles each
  clause once instead of walking it for every row: the whole tally for 6,200 jobs takes about 80 ms, less than
  before the new badges. Employer Type stays hidden while no job in view has a classified employer, which on
  2026-11-19 was every job (D9). D51 (owner, same day, "fix all of them"): ShapBot, Parallel's AI search crawler
  (4,477 requests in 43 minutes on 2026-11-18), gets the Crawl-delay and the per-crawler middleware cap Meta's
  crawler has, and AI crawlers skip numbered listing pages (`?page=`) in robots.txt, since each renders on
  every request; Google and Bing keep them (`lib/crawler-policy.ts`, `tests/lib/crawler-policy.test.ts`). The CI
  typecheck runs with a 6 GB heap after the 047aca6 run aborted with exit 134. A Vercel firewall rule for the
  scraper on rotating residential proxies, "Scraper guard: non-US job pages" (a browser challenge on /jobs and
  /companies pages for visitors outside the US and India, verified crawlers excepted by user agent), was staged
  the same day for the owner's approval; replayed over the 2026-11-18 request logs it would have caught 65 of the
  68 server errors in the 05:48 UTC burst and 257 of 273 in the 11:49 UTC one. Check it with
  `vercel firewall rules list --scope sathishs-projects-ca92cf45 --project np-hiring`. The owner approved it the
  same day and it was published at 23:41 UTC.
- D52 (owner, 2026-11-19): the /jobs Specialty filter lists the APRN roles after the 17 NP specialties, as
  "Nurse Anesthesia (CRNA)", "Nurse Midwifery (CNM)" and "Clinical Nurse Specialist (CNS)" (the labels the
  /jobs hub links use), with counts like every other option (`SPECIALTY_FILTER_OPTIONS` in `lib/filters.ts`,
  `tests/regressions/p0-filters-taxonomy-specialty-filter.test.ts`). On 2026-11-19 they held 723, 139 and 47
  live jobs that no filter reached. Alerts made from them are 2.38.
- 2.37 Ingest renewal and takedowns (2026-11-11): a posting a source lists no longer republishes a stored job
  just because the duplicate check matched the two (`lib/health/renewal-decision.ts`, `renewExistingJob` in
  `lib/ingestion-service.ts`).
  - Before, any match set `isPublished`. When the match was a different posting (the same role under a new id,
    or another source's copy), the job came back still carrying the id and the apply link of a posting that
    was gone. The presence sweep or the dead-link check took it down again and the next run put it back, with
    a dead apply link served in between and a removal and a return sent to the search engines each time. The
    same revive also undid takedowns the health checks never made, such as a job that reached the report
    threshold.
  - Now: ingest brings back only what the health checks took down (read from the job's own health record). A
    job comes back as it is only when the fetch returned its own id, and after a dead-link verdict only on an
    employer feed's word. A different posting takes the job over (id, link, source, a clean presence count)
    only when it is the same job by exact identity. One that may not is stored as a job of its own when it
    comes from the same source or an employer feed, and dropped when it is a relisted copy from elsewhere.
  - Found on the way and fixed with it: the fuzzy duplicate strategy read its 20 candidates in no order (now
    published first, then newest); the normalizer and the ingest run read a posting's external id two
    different ways (now one reader, `rawExternalId`); a recovery re-probe scheduled before a take-over could
    republish the job on its old link (now skipped).
  - Tests: `tests/lib/renewal-decision.test.ts`, `renew-existing-job.test.ts`, `renewal-support.test.ts`,
    `deduplicator-live-first.test.ts`. The three test blocks that read the renewal's source now run it
    (`tests/helpers/renewal.ts`). The diorama sweep no longer walks into `.claude` worktrees.
- 2.36 Redis key namespace (2026-11-10): every key this board writes to Redis starts with `nphiring:`
  (`REDIS_NAMESPACE` in `lib/redis-key.ts`, a durable identity like `INNGEST_APP_ID`).
  - The fork inherited the donor template's key names (`@upstash/ratelimit:...`, `ai-gateway:...`,
    `ai:cache:...`, `presence:<source>:run:<bucket>`), and the donor board writes the same names with no
    prefix. On one database the two boards would share rate-limit windows and cached AI answers and overwrite
    each other's Greenhouse and Workday chunk payloads (the chunk crons run at the same minutes on both), so
    the presence check would strike jobs against the wrong board's catalog.
  - It never happened: the two boards have never shared a database. The prefix is what makes it safe to point
    this board at any database, the sister board's included.
  - The four Redis callers (`lib/rate-limit.ts`, `lib/ai/rate-limiter.ts`, `lib/ai/cache.ts`,
    `lib/health/chunked-presence.ts`) take their keys from `redisKey()`.
    `tests/regressions/redis-key-namespace.test.ts` fails on a key that reaches Redis without the prefix and
    on a new Redis caller that skips the helper.
  - Changing `REDIS_NAMESPACE` later is a migration, not a rename: live rate-limit windows, cached answers and
    a presence run in flight stay behind under the old prefix until they expire.
- 2.35 Career guides store follow-ups (`aef4fbe`, 2026-11-07):
  - Claims for one address run under a transaction lock (`pg_advisory_xact_lock`, as the job alert and
    application routes do), so two at the same instant make one row and one email.
  - Only the webhook sends a paid purchase's delivery email; the success page records the purchase, asks
    again until the email is out, and Stripe's retries cover a failed send.
  - A claim answers the same whether or not the address held one: the link goes by email, and only a reader
    signed in with that confirmed address gets the guides in the browser at once.
  - One Stripe read per unmatched refund or dispute (`lib/payment-intent-reader.ts`).
  - `missing_required_field` and `invalid_parameter` count as permanent email errors, and a paid purchase
    whose email cannot be sent alerts staff to send the link from the new /admin/guides.
  - GA4 `claim_guide` on a claim and `begin_checkout` (type `guide`) on a checkout start.
  - The privacy policy names guide emails and how to remove one claimed or bought with another address.
  - A download from a browser without `Sec-Fetch-Site` needs a Referer on this site.
  - /admin/guides finds a reader's purchases by email and gives one a new library link: the old link and every
    browser holding it stop working, and the new link is emailed (not for a refunded or disputed purchase).
  - Server log lines and Sentry events mask library tokens wherever they appear (path, cookie or bare).
- D47 (2026-11-07): the comparison row's new wording stays: "Free Job Search and Applications" / "Free to
  Search and Apply", with the guides named as optional.
- D48 (2026-11-07): the claim form has an unticked "Send me career tips, salary insights, and market updates."
  box; ticked, it opts the address in to the newsletter (source `guide_claim`): for the address's signed-in
  owner as the public signup does, and for anyone else only when the site has never seen the address, so a
  claim can never re-subscribe someone who unsubscribed.
- D49 (2026-11-07): the free Salary Guide PDF stays as the lead magnet on /resources and /salary-guide; those
  pages already link the store, so the Compensation Report is the paid next step, not a competitor.

- 2.27 phase 4 (2026-10-27): the retired Employer plan's dormant code is deleted. Production had no `employer_plans` row and no `'plan'` post (both read only, 2026-10-26). Gone: the plan, subscribe and Customer Portal routes, the plan checkout and subscription webhook handlers with the dunning notice on `invoice.payment_failed`, the daily plan-lapse and plan reconciliation jobs, the admin plan page, its API and its sidebar link, the four plan emails and their EmailTypes, the plan expiry copy and confirmation mode, `config.planPrice`, `planSlots` and `planGraceDays`, the `'plan'` tier, the Payment Link variable, and the plan-only test suites. Kept as guards: a Checkout Session in subscription mode, and every paid invoice of a subscription, is alerted ("Employer plan retired: refund it in Stripe") and answered 200 with nothing granted; a legacy `'plan'` row is refused a renewal (409, and a renewal paid for one anyway is ledgered, not applied) and a republish (402), and the dashboard still never offers it Renew. The EmployerPlan model and the `employer_plans` table stay, deprecated; dropping them is a separate, deliberate migration (`docs/pricing-system.md` section 11). The webhook needs 7 events now, and a restricted key no Subscriptions or Customer portal permission (1.1, `docs/pricing-system.md` section 9b). Inngest drops the two deleted daily jobs at its next sync of `https://nphiring.com/api/inngest` (`docs/LAUNCH_RUNBOOK.md` section 6 step 4); until then it may record failed runs for them, which does no harm.
- 1.14 Security checks (done 2026-10-23 to 2026-10-24; you asked Claude to run the read-only ones): no planted admin account (both queries empty; no admin role exists at all); the leaked audit test password belonged to the PMHNP Hiring project, not this one, and was replaced there on 2026-10-23 with an unseen random one, its sessions ended; Supabase Authentication checked on screen (Site URL `https://nphiring.com`, no `*.vercel.app` redirect, Confirm email on); all 4 profile pictures are the account's own upload or Google photo; no unconfirmed employer owns an unclaimed post. The comparison table stays as it is: Indeed's own help page says it no longer supports its paid Career Services, and its California and Texas NP articles are still indexed. You chose to leave the indexing key (1.4).
- 2.28 Pricing review follow-ups: the renewal price can no longer be computed from a row loaded without its charges, a failed first-post ledger write makes Stripe retry, and the long test file was split (`00282e6`, `e0e9d4e`).
- 2.31 AI in production: production had no `OPENAI_API_KEY` until you added it on 2026-10-24, so every AI call had failed since launch (555 calls, 485 of them the site's own daily eval). Since the redeploy every call succeeds; the 2026-10-25 08:00 UTC eval made 5 of 5 scoring calls (about $0.25 a month). One application from 2026-10-23 still has no AI score; scoring it is a production write, so it waits for your OK.
- 2.30 (part) CI: every workflow failed on every push in October. `9e1a154`, `ff42e8f` and `0ad137e` fixed the installs (a placeholder `DIRECT_URL` for prisma generate), the PII scan (the resume parser's do-not-extract list), SEO Guard's base address, and run the AI evals dry without the OpenAI key secret. The migration workflow now skips with a notice without `PROD_DIRECT_DATABASE_URL` (the Vercel build applies migrations).
- 2.30 (part) The Search Console snapshot and the Bing count (2026-10-27): every `gsc_snapshots` row read as
  zeros because its coverage columns are never written (no API for coverage, B40) and because its "today" is a
  day Search Console has usually not processed yet, which the cron stores as null and which its drop alerts
  and the admin SEO health page (`app/admin/seo-health/page.tsx`) read as zero traffic. The key and the
  property were right (a wrong one fails the run). A run that reads nothing at all now writes no row, logs
  once and alerts Discord once per such streak. A run that reads anything still writes it, and in production
  the sitemap list is always read, so a row is still written every day; what changes is that a day with no
  answer reads as not read: the admin page prints N/A and no change for it, and the drop alerts compare only
  two answered days. The daily index-urls cron reports Bing Webmaster submissions as skipped (`bing.skipped`,
  `bingSkipped` in cron_runs), not failed, while `BING_WEBMASTER_API_KEY` is unset.
- 2.29 Security follow-ups from the 2026-10-24 sweep (2026-10-27), the four parts it listed, all low: the save
  and the unpublish (`app/api/jobs/update/route.ts`) now refuse an edit token the edit form refuses, by one
  rule in `lib/edit-token-window.ts` (a post unpublished more than 30 days past its expiry, or with no expiry,
  answers the edit form's 401), and the unpublish is rate limited like the save; the paid checkout runs the
  free post's benefits, setting and population validators with the same 400s, and both create paths and the
  edit store the logo address through `sanitizeUrl` (one helper, which also refuses an address with a control
  character, a space or a backslash in it, such as "/\host" or a tab between the slashes, or one longer than
  2048 characters); the invoice and receipt links open with the dashboard token only, never the edit token,
  and no cron email falls back to the edit token; a new
  post, free or paid (`app/api/webhooks/stripe/activate-paid-job.ts` did the same), clears only its author's
  saved draft, by account, never by the contact email, which let one employer delete another's draft; and
  `tests/regressions/json-body-type-annotation.test.ts` fails when an API route annotates or casts what
  `request.json()`, or JSON.parse of the request text, returns with a type other than unknown, the pattern
  behind the edit token hole. It found 4 such routes (the paid checkout, send-confirmation, job-draft and
  toggle-publish); all 4 now read the body as unknown, so its allow list is empty. Left: 2.29.
- Edit token hotfix (2026-10-24): `POST /api/jobs/update` read the edit token from the JSON body into a non-unique Prisma query, so a filter object matched any post; it and the renewal checkout now accept only a plain string (`lib/request-body.ts`, `3574809`). A read-only look at all 13 employer posts found no sign it was used. Six low cases of the same kind followed in `862b8af`.

- D1 Plan posts, 60 days each or live for the whole subscription: moot. You retired the Employer plan on 2026-10-24 (3.1b); no page offers it and none is sold, and its code was deleted on 2026-10-27 (2.27 phase 4).
- 1.3 Google Analytics: live since 2026-09-28.
- 1.4 Search Console and Google indexing: sitemap index submitted 2026-10-01, Indexing API and Search Console API on, service account is an Owner, health check passes (key rotation and the first month's watch remain, 1.4).
- 1.5 Bing and IndexNow: verified, key file served (`96f035e`), first run accepted 165 of 165.
- 1.12 Indexing data repairs: applied 2026-10-01 (counts in 1.12); remote flags and 72 company records remain.
- 2.1 Ladder copy: every pricing surface switches at `config.promoEndsAt` with no deploy (this release).
- 2.2, 2.4 to 2.7, 2.10: done in this release (see Shipped).
- 2.11 Guest Easy Apply: closed by your decision; applying requires an account.
- 2.12 Job rows that stored a state but no town: the planner shipped as `planStateOnlyTownBackfill` in `scripts/indexing-fixes/lib/planners.ts`, `scripts/indexing-fixes/backfill-job-locations.ts` runs it in every pass, and the 2026-10-01 pass found no such row left.
- 2.17 Dashes in email subjects and previews: every subject, preview and preheader in `lib/email-service.ts` now uses a colon, a comma or two sentences (plain UI copy sweep, 2026-10-12).
- Explanatory text sweep (2026-10-12, same branch): field hints, page narration, label restatements, duplicated lines and filler removed across the public site at the owner's request; legal, billing, consent, provenance and accuracy text kept. Follow-ups: 2.18, 2.21, D20 to D23.
- 2.9 Worktree housekeeping: done on 2026-10-13. Every merged worktree and branch is gone, here and on GitHub, and the main checkout is on `main`. Each worktree's `.next` held links into the shared `node_modules`; they were removed first, link by link, and the shared folder was checked before and after. Two old stashes were left alone (a July work in progress and the Clay 2.0 redesign you asked to keep), and so was an untracked file named `text` in the main checkout (a saved state board rule page from license research).
- The content release's open item "sitemap lastmod for changed tools": `PAGE_CONTENT_DATES` now dates all 33 pages the plain copy pass or the content release changed to 2026-10-13, the UTC day both went live; /terms, /privacy and /sub-processors kept their dates. The /compare hub is 2.22.
- Ship-day review of the content release (2026-10-13): 195 time-bound claims in the ten new posts and the refreshed surfaces were re-checked at their sources. 189 held. Four were corrected: the student loan post counted three open federal cases where the dockets show at least five (in the body and in one FAQ answer), the fellowship post said every VA site names a program director, and the noncompete post described Maine's statute page as the text before the 2026 amendment. Two, on the residency consortium's federal recognition, could not be confirmed because the Department's pages refuse automated requests, so that sentence now says so. Follow-ups: 2.23 to 2.25, D24, D25, 1.13.
- Prisma migrations: applied, most recently `20261025000000_add_employer_post_packs` on 2026-10-26 (by the Vercel build, checked read-only afterwards).
- 2.16 Plan sales and the Stripe key: the plan sale also required `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, so no buyer went to Stripe while the webhook would answer 503 and could not record the plan. The per post checkout and renewal routes and the availability endpoint apply the same rule (2026-10-20), and so does the 5-post pack's sale (`lib/post-pack-sale.ts`). The plan's own code was deleted on 2026-10-27.
- Route authorization sweep (2026-10-13): all 193 API routes read, every finding checked by two skeptics. The three critical holes (sign-up metadata could grant admin, the anonymous alert signup answered with the alert's token, and reset links could point at any vercel.app host) shipped as `e78f037` on 2026-10-17. The rest shipped in the 2026-10-20 batch: resume and avatar paths held to the owner's folder at every writer and reader; the applications and dashboard answers stopped sending employer notes and AI scores to candidates; saved candidates, candidate search, candidate alerts and the alert cron follow the talent pool rules; employer messages, replies and candidate messages refuse recipients the employer may not contact or deleted accounts; employer testimonials need an employer account; newsletter opt-out and status need a matching session; the autofill quota no longer trusts the client; admin and job list parameters are bounded; checkout resume ownership matches the employer rule; the welcome email's unsubscribe links work; new alert tokens are UUIDs and the three alert token routes are rate limited; message attachment keys are matched whole; the alert digest escapes the alert's own criteria and the welcome email the first name; employers see a signed link to an applicant's cover letter, and a cover letter upload no longer replaces the profile resume. Owner checks: 1.14. Follow-ups: 2.26, D26 to D33.
- 1.13 Salary guide PDF: regenerated on 2026-10-13 from live, read-only counts (491 postings with pay from 65 employers in 43 states) with the 41% and 100 million+ figures and a cited quick answer.
- 2.19 Employer analytics: a job the caller does not own answers 404, and `days` is held to 1 to 365.
- 2.20 The dashboard handles an account with no email.
- 2.21 Coverage claims: every card and the footer link to /jobs/locations read without a coverage count ("States and cities" on the cards), and the /jobs/locations travel tile no longer names locum tenens.
- 2.22 The /compare hub has its own copy date.
- 2.23 The certifying body reads AANPCB in the hiring guide, the 51 license guides, the CE hub, the category by city template, the job description templates and nine posts.
- D25 The job seeker comparison table was audited row by row against the code and each competitor's own pages and rebuilt from the cells that hold (`lib/seeker-comparison.ts`); the "how it works" steps on the home page lost the AI and no recruiter claims.
- 2.26 Sweep follow-ups (2026-10-22): a new account joins the newsletter only when it opted in, on all three sign-up paths, and the stored newsletter flag takes the same explicit opt-in; the alert welcome email skips an address suppressed after a bounce or a complaint (and skips the email, not the signup, when that check fails), and an alert signup no longer lifts the suppression of a deleted account; the legacy ownership branch (an unclaimed post filed under the session's email) needs a confirmed sign-in email, in every route that uses it (the applicants and notification settings writes included) and in the checkout and renewal verify routes; every capability token defaults to a UUID; a Stripe key or webhook secret made only of spaces counts as unset, and the expiry warning offers a renewal only while the webhook secret is set; every talent pool read uses one rule (`lib/candidate-pool.ts`), which also leaves deleted accounts out, the AI search's vector query included, and the candidate alert caps live in one module (`lib/candidate-alert-filters.ts`), so the settings page gets back a row stored over the caps cut to what the digest uses; the featured jobs on the home page hide what /jobs hides; JazzHR apply pages count as the employer's site in the label and on every surface that features such jobs; account erasure empties the upload folders under every upload prefix, re-reads each account first so one restored mid-run keeps its files, and names any folder it could not empty in the purge audit record; deleting a resume also removes the earlier uploads older than a day that no application names (D35 covers the current file); the job page's type links go to the landing that lists the job (a contract job was sent to Travel), and the travel and locum tenens card check reads components and lib modules too. Owner check: the last bullet of 1.14.
- 2.8 Stripe SDK and the restricted key (2026-10-22): `stripe` is on ^22 (22.6.2) and `lib/stripe.ts` pins its API version, `2026-08-26.dahlia`; none of the Dahlia breaking changes touches a field the code sends or reads, and a test holds the pin to the installed SDK. The permission list for a restricted live key is in `docs/pricing-system.md` section 9b, checked against every Stripe call in the code, and the launch runbook (8a) gives the live webhook the same API version.
- 2.25 Content release follow-ups (2026-10-23): on 2026-10-22 /jobs/anesthesia answered 200, but /jobs/adult-gerontology and /jobs/private-practice had no jobs and answered 404 (TECH-06), and a post body, the private practice guide and the private practice income calculator linked them. Post bodies, the blog's related jobs box and those two pages now drop a link to a landing whose stats row counts no job (`lib/pseo/live-landing-links.ts`); a landing with a few jobs renders and stays linked, and every link stays while the rows cannot be read. The category auto-linker no longer links three /jobs pages the board never had. The three tool breadcrumbs name the tools as their titles do (Specialty Quiz, Private Practice Income, Cost to Hire). The six priority posts of the content plan sit inside the 700 to 1,200 word band (`tests/regressions/p1-content-library-blog-seed.test.ts` holds them there); the 21 longer posts are the long-form guides of July and October, outside that plan.
- 2.18 Job alert salary rule (2026-10-22, shipped on its own): an alert's minimum salary now keeps exactly the jobs the /jobs salary filter keeps (`salaryClause` in `lib/filters.ts`): a job whose low or high figure reaches it, never a job with no pay. A single-figure posting ("$130,000/yr") now reaches a $100k+ alert, and jobs that post no pay no longer do, so the email and its "View All Matching Jobs" link list the same jobs. A maximum keeps its rule.

## Shipped since 2026-08-16

- `4252d28` pSEO restyle and the thin-content repair of every programmatic page.
- `dc7308f`, `287ba7c` GA4 tag correctness and indexing safety (Google indexing takes job URLs only).
- `d2fbffe`, `1790c1d` Practice-authority dataset corrected for 26 jurisdictions; templates no longer infer rules from the AANP tier.
- `d588dfd` Metro guides on verified data, one-time expired-job de-indexing, DC location parsing.
- `4212caf` Employer pricing: free launch promo through 2026-12-31, then $199 intro, $299 per post or the $399 per month Employer plan; Stripe hardening and release fixes (migrations applied 2026-09-27).
- `8c023e4` Unsourced generalizations softened; this register rebuilt.
- `b393f53`, `f984ba2` Indexing readiness release: honest sitemap lastmod (`jobs.content_changed_at`), cited license guide facts for 51 jurisdictions (50 indexable), apply requires an account, the blush header, and every readiness audit finding.
- `96f035e` IndexNow key file.
- `ff6aa1c` Pricing copy that switches itself when the promo ends (2.1), /resources and /for-programs served from code (2.2), Stripe subscription events applied from the live subscription (2.4), one payable renewal session per post (2.5), one client-safe renewal-offer rule (2.6), archive route tests (2.7), small leftovers (2.10).
- `71236b5` Psychiatric job seekers and employers are pointed to the sister board from the homepage, the psychiatric landing page and the post-job form.
- `a74a4d5` Plain UI copy, email subjects without dashes, and explanatory text removed site-wide.
- `6263323` The SEO, AEO and GEO content release (2026-10-13): ten new posts, 18 refreshed, the 2025 to 2035 growth figure and the HRSA floor, the full practice quick answer on /scope-of-practice, retitled tools, the ClaudeBot sitemap carve-out and rebuilt llms files.
- `3574809`, `862b8af` (2026-10-24) Request body values reach Prisma only as plain strings (the edit token hotfix and its six follow-ups).
- `9e1a154`, `ff42e8f`, `0ad137e` (2026-10-25) CI green again.
- `8ac1d66` (2026-10-25) The 2027 re-price: $249 first post, $349 after, renewals $199 or $249 by post, the Employer plan retired from every page.
- `00282e6`, `1d3e18b`, `e0e9d4e`, `08f2e33` (2026-10-26) The one-time 5-post pack for $1,245 (backend, pages, emails, admin), all sales final, and the code and security review fixes; migration `20261025000000_add_employer_post_packs` applied by the build.
- `4210512`, `b014700` and the review fixes on top (2026-10-27) The retired Employer plan's code deleted (2.27 phase 4), the 2.29 security follow-ups (edit token window on every route that edits, paid checkout validators, the logo rule, drafts cleared by account, the typed body guard) and the 2.30 monitoring fixes (no zero Search Console snapshots, Bing skips counted as skipped).
- `ba12bc5` (2026-11-03) The NP Hiring app for Claude and ChatGPT: job search and Easy Apply from the chat, its own sign-in (off until 1.15), migration `20261028000000_add_oauth_for_ai_apps`. Replaced on 2026-11-23 (1.15).
- `831000c` (2026-11-07) The career guides store at /guides, ported from pmhnphiring.com: six cleaned NP guides (no dashes, no edition labels, the Compensation Report sold whole, covers), three bundles, free to claim with an email until the paid ladder starts, then sold through Stripe at the same prices as the PMHNP store; private downloads from the `guides` bucket; migration `20261107000000_add_guide_purchases`.
