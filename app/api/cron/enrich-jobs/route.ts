import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyCronOrAdmin } from '@/lib/auth/verify-cron-or-admin';
import { sendCronFailureAlert } from '@/lib/discord-notifier';
import { extractWithLLM } from '@/lib/llm-enrichment';
import { withCronTracking } from '@/lib/cron/track';
import { inngest } from '@/lib/inngest/client';
import { contentChangeStamp } from '@/lib/job-content-change';
import { renewalCategoryTags } from '@/lib/ingestion-service';

export const maxDuration = 300; // 5 minutes

// Concurrent model calls per batch. A batch lasts as long as its slowest call,
// measured at 5 to 10 seconds at 'low' effort (lib/llm-enrichment.ts), so 200
// jobs in batches of 8 is about 25 batches and fits the time budget below. At 5
// it took 40 batches: on 2026-12-04 the 06:00 and 18:00 UTC runs stopped at
// 150 and 190 of 200. Same change as the sister board's enrich-jobs.
const BATCH_SIZE = 8;
const MAX_JOBS_PER_RUN = 200; // Process up to 200 jobs per run
const TIME_BUDGET_MS = 250_000; // 250s (Vercel 300s max)
const BATCH_DELAY_MS = 200;

// gpt-6.1-terra pricing (per 1M tokens, Standard tier)
const INPUT_COST_PER_1M = 1.00;  // $1.00 per 1M input tokens
const OUTPUT_COST_PER_1M = 5.00; // $5.00 per 1M output tokens

// US state name -> code mapping
const STATE_CODES: Record<string, string> = {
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
  'west virginia':'WV','wisconsin':'WI','wyoming':'WY','district of columbia':'DC'
};

// extractWithLLM and prompt now live in lib/llm-enrichment.ts (shared with
// the inline-rescue path in lib/ingestion-service.ts).

export async function GET(req: Request) {
  const authError = await verifyCronOrAdmin(req);
  if (authError) return authError;

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ error: 'OPENAI_API_KEY not configured' }, { status: 500 });
  }

  const startTime = Date.now();

  try {
   return await withCronTracking('enrich-jobs', async () => {
    console.log('[Enrich Jobs] Starting LLM enrichment...');

    // Find published jobs that need enrichment.
    //
    // Two cohorts in priority order:
    //   1. NEVER-enriched: lastEnrichedAt IS NULL and at least one core
    //      field is null. Fresh first (orderBy createdAt desc).
    //   2. RE-ENRICH null-mode: lastEnrichedAt was set by an earlier pass
    //      that returned null mode under the OLD prompt. Now that the
    //      prompt + canonicalization are tightened (2026-04-30), give them
    //      one more shot. Capped at 50/run + only attempted if the row
    //      hasn't been re-tried in 30 days, so we don't burn tokens
    //      forever on descriptions that genuinely have no mode signal.
    const REENRICH_CAP = 50;
    const REENRICH_COOLDOWN_DAYS = 30;
    const reenrichCutoff = new Date(Date.now() - REENRICH_COOLDOWN_DAYS * 24 * 60 * 60 * 1000);

    const select = {
      id: true,
      title: true,
      employer: true,
      location: true,
      description: true,
      normalizedMinSalary: true,
      salaryPeriod: true,
      jobType: true,
      mode: true,
      city: true,
      state: true,
      stateCode: true,
      country: true,
      isRemote: true,
      isHybrid: true,
      experienceLevel: true,
      setting: true,
      population: true,
      benefits: true,
      sourceProvider: true,
      // The rest of the category tagger's inputs, and the stored tags, so a
      // run that fills a tagger input re-derives categoryTags (CQ-05).
      descriptionSummary: true,
      newGradFriendly: true,
      minYearsExperience: true,
      categoryTags: true,
    } as const;

    const freshJobs = await prisma.job.findMany({
      where: {
        isPublished: true,
        description: { not: '' },
        lastEnrichedAt: null,
        OR: [
          { normalizedMinSalary: null },
          { jobType: null },
          { mode: null },
          { city: null },
          { state: null },
          { setting: null },
          { population: null },
        ],
      },
      select,
      orderBy: { createdAt: 'desc' },
      take: MAX_JOBS_PER_RUN,
    });

    // Reserve some headroom for the re-enrich cohort.
    const remainingBudget = Math.max(0, MAX_JOBS_PER_RUN - freshJobs.length);
    const reenrichJobs = remainingBudget > 0
      ? await prisma.job.findMany({
          where: {
            isPublished: true,
            description: { not: '' },
            mode: null,
            lastEnrichedAt: { not: null, lt: reenrichCutoff },
            // Only sources actively producing inventory — the dead ones
            // (jooble/jsearch/usajobs/ashby/icims/jazzhr) are aging out
            // and not worth re-enrichment spend.
            sourceProvider: { in: ['adzuna', 'greenhouse', 'lever', 'workday', 'ats-jobs-db', 'fantastic-jobs-db', 'smartrecruiters'] },
          },
          select,
          orderBy: { lastEnrichedAt: 'asc' },
          take: Math.min(remainingBudget, REENRICH_CAP),
        })
      : [];

    const jobs = [...freshJobs, ...reenrichJobs];

    if (reenrichJobs.length > 0) {
      console.log(`[Enrich Jobs] Including ${reenrichJobs.length} null-mode re-enrichment candidates (cooldown ${REENRICH_COOLDOWN_DAYS}d).`);
    }

    console.log(`[Enrich Jobs] Processing ${jobs.length} jobs...`);

    if (jobs.length === 0) {
      return {
        response: NextResponse.json({ success: true, message: 'No jobs need enrichment', processed: 0 }),
        metrics: { processed: 0, enriched: 0, errors: 0 },
      };
    }

    const stats = {
      processed: 0, enriched: 0, salaryUpdated: 0, jobTypeUpdated: 0, modeUpdated: 0,
      cityUpdated: 0, stateUpdated: 0, settingUpdated: 0, populationUpdated: 0,
      expLevelUpdated: 0, benefitsUpdated: 0, errors: 0, noData: 0, skippedThin: 0,
      totalInputTokens: 0, totalOutputTokens: 0, embeddingRefreshes: 0,
    };

    for (let i = 0; i < jobs.length; i += BATCH_SIZE) {
      // Time budget check
      if (Date.now() - startTime >= TIME_BUDGET_MS) {
        console.warn(`[Enrich Jobs] Time budget exhausted at ${stats.processed}/${jobs.length}`);
        break;
      }

      const batch = jobs.slice(i, i + BATCH_SIZE);

      const results = await Promise.allSettled(
        batch.map(async (job) => {
          // Too thin to send to the LLM, but still mark it processed below so a
          // 50-99-char JD (above ingest's 50-char floor) doesn't requalify on
          // every run, burning batch budget and inflating the error count.
          if (!job.description || job.description.length < 100) return { job, tooThin: true as const };
          const llmResponse = await extractWithLLM(job.description, job.title, job.employer, job.location);
          return { job, ...llmResponse };
        })
      );

      for (const r of results) {
        stats.processed++;
        if (r.status === 'rejected' || !r.value) { stats.errors++; continue; }

        if ('tooThin' in r.value && r.value.tooThin) {
          // Stamp lastEnrichedAt so it ages into the re-enrich cohort cooldown
          // instead of re-selecting forever.
          await prisma.job.update({ where: { id: r.value.job.id }, data: { lastEnrichedAt: new Date() } });
          stats.skippedThin++;
          continue;
        }

        // Audit B92: a FAILED extraction attempt (API error, timeout,
        // malformed JSON, missing key) must NOT stamp lastEnrichedAt —
        // stamping would permanently evict the job from the never-enriched
        // cohort, so a one-hour OpenAI outage would leave every job in that
        // window unenriched forever. Leave it unstamped and let the next
        // run retry. Only a SUCCESSFUL call that found nothing ("noData")
        // falls through to the stamp + heuristic fallback below.
        if ('failed' in r.value && r.value.failed) {
          stats.errors++;
          console.warn(`[Enrich Jobs] LLM extraction failed for job ${r.value.job.id} — leaving lastEnrichedAt unstamped for retry`);
          continue;
        }

        const { job, result: extracted, inputTokens, outputTokens } = r.value;

        // Track token usage
        stats.totalInputTokens += inputTokens;
        stats.totalOutputTokens += outputTokens;

        // Build Prisma update data — ALWAYS set lastEnrichedAt to prevent re-processing
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const updateData: Record<string, any> = {
          lastEnrichedAt: new Date(),
        };

        if (!extracted) {
          stats.noData++;
          // Don't continue — fall through to the heuristic fallback block
          // at the end of this iteration so missing mode/jobType/location
          // still get filled by the default rules.
        }

        let fieldsUpdated = 0;

        // Apply LLM-extracted fields when present. When extracted is null
        // (LLM found nothing), we fall through to the heuristic-fallback
        // block below, which doesn't depend on extracted.
        if (extracted) {

        // Salary (only if missing)
        if (extracted.salary_min && !job.normalizedMinSalary) {
          const min = Math.round(extracted.salary_min);
          const max = Math.round(extracted.salary_max || extracted.salary_min);
          updateData.normalizedMinSalary = min;
          updateData.normalizedMaxSalary = max;
          updateData.minSalary = min;
          updateData.maxSalary = max;
          updateData.salaryIsEstimated = true;
          updateData.salaryConfidence = 0.7;
          // salary_min/max are annualized by the LLM; salary_period is the
          // original unit. Store 'year' to match the annual values (else the
          // detail page renders "$140,000/hr").
          updateData.salaryPeriod = 'year';
          const dispMin = `$${Math.round(min / 1000)}k`;
          const dispMax = `$${Math.round(max / 1000)}k`;
          updateData.displaySalary = `${dispMin} to ${dispMax}/yr`;
          stats.salaryUpdated++;
          fieldsUpdated++;
        }

        // Job Type
        if (extracted.job_type && !job.jobType) {
          updateData.jobType = extracted.job_type;
          stats.jobTypeUpdated++;
          fieldsUpdated++;
        }

        // Work Mode — canonicalize defensively (the prompt asks for the
        // canonical taxonomy but LLMs sometimes ignore instructions).
        if (extracted.work_mode && !job.mode) {
          const raw = extracted.work_mode.trim();
          const canon = raw === 'Telehealth' ? 'Remote'
            : (raw === 'On-site' || raw === 'Onsite') ? 'In-Person'
            : (raw === 'Remote' || raw === 'Hybrid' || raw === 'In-Person') ? raw
            : null;
          if (canon) {
            // Flags are derived from the mode as a pair (workModeFlagsFor in
            // lib/ingestion-service.ts): OR-ing a flag on left a stale
            // isRemote beside a new Hybrid or In-Person mode, which is how
            // on-site jobs kept TELECOMMUTE markup (indexing audit GFJ-01).
            updateData.mode = canon;
            updateData.isRemote = canon === 'Remote';
            updateData.isHybrid = canon === 'Hybrid';
            stats.modeUpdated++;
            fieldsUpdated++;
          }
        }

        // City
        if (extracted.city && !job.city) {
          updateData.city = extracted.city;
          stats.cityUpdated++;
          fieldsUpdated++;
        }

        // State: only a real US state. An LLM answer such as "United
        // States" or "Remote" is not a state and must not become one.
        const extractedStateCode = extracted.state ? STATE_CODES[extracted.state.trim().toLowerCase()] : undefined;
        if (extracted.state && extractedStateCode && !job.state) {
          updateData.state = extracted.state.trim();
          if (!job.stateCode) {
            updateData.stateCode = extractedStateCode;
          }
          stats.stateUpdated++;
          fieldsUpdated++;
        }

        // Experience Level
        if (extracted.experience_level && !job.experienceLevel) {
          updateData.experienceLevel = extracted.experience_level;
          stats.expLevelUpdated++;
          fieldsUpdated++;
        }

        // Clinical Setting
        if (extracted.clinical_setting && !job.setting) {
          updateData.setting = extracted.clinical_setting;
          stats.settingUpdated++;
          fieldsUpdated++;
        }

        // Patient Population
        if (extracted.patient_population && !job.population) {
          updateData.population = extracted.patient_population;
          stats.populationUpdated++;
          fieldsUpdated++;
        }

        // Benefits
        if (extracted.benefits && Array.isArray(extracted.benefits) && extracted.benefits.length > 0 && (!job.benefits || job.benefits.length === 0)) {
          updateData.benefits = extracted.benefits;
          stats.benefitsUpdated++;
          fieldsUpdated++;
        }

        if (fieldsUpdated > 0) stats.enriched++;
        } // end if (extracted)

        // ── FINAL CONSISTENCY PASS ─────────────────────────────────────
        // Until 2026-09-28 this block filled still-missing fields with
        // guesses: a job with no parsed location was marked REMOTE, a job
        // with no mode became In-Person, a job with no type became
        // Full-Time (or Contract from its pay period), and a remote job
        // with no state got state "United States". Every guess was then
        // published as fact on the job page and in JobPosting markup
        // (indexing audit GFJ-01 / GFJ-06 / CS-03: on-site inpatient roles
        // marked TELECOMMUTE, unknown job types marked FULL_TIME). A missing
        // location is not evidence of remote work, and an unknown field
        // stays unknown. What remains: a mode is recorded only when the
        // stored flags already say exactly one thing.
        // Helper: resolve "what value the row will have after this update".
        const fin = <K extends keyof typeof job>(key: K) =>
          (updateData[key as string] !== undefined ? updateData[key as string] : job[key]) as (typeof job)[K];

        if (!fin('mode')) {
          if (fin('isRemote') && !fin('isHybrid')) updateData.mode = 'Remote';
          else if (fin('isHybrid') && !fin('isRemote')) updateData.mode = 'Hybrid';
        }

        // CQ-05: a run that filled a field the category tagger reads (the
        // job type, the work mode, setting, population) re-derives the
        // category tags in the same write, so the listings and PseoStats
        // never count the job under a category its fields no longer support.
        // The same rule a renewal applies (lib/ingestion-service.ts).
        const categoryTags = renewalCategoryTags(job, updateData);
        if (categoryTags) updateData.categoryTags = categoryTags;

        // contentChangedAt (sitemap lastmod, the page's "Last updated")
        // moves only when this run filled a rendered field; a run that
        // only stamps lastEnrichedAt leaves it alone.
        Object.assign(updateData, contentChangeStamp(job, updateData));

        // Execute update (always writes lastEnrichedAt)
        try {
          await prisma.job.update({
            where: { id: job.id },
            data: updateData,
          });
        } catch {
          stats.errors++;
          continue;
        }

        // Audit V6: enrichment just mutated fields that are part of the
        // job's embedding text (buildJobEmbeddingText embeds setting,
        // population, state, benefits alongside title/description). Emit
        // the refresh event so semantic search / recommendations rank on
        // the enriched content. The worker throttles per-job, so repeated
        // emits coalesce. Best-effort — enrichment itself already landed.
        const EMBEDDED_FIELDS = ['setting', 'population', 'state', 'benefits'] as const;
        if (EMBEDDED_FIELDS.some((f) => updateData[f] !== undefined)) {
          try {
            await inngest.send({ name: 'embedding.refresh.job', data: { jobId: job.id } });
            stats.embeddingRefreshes++;
          } catch (err) {
            console.warn(`[Enrich Jobs] inngest.send embedding.refresh.job failed for ${job.id}:`, err);
          }
        }
      }

      // Rate limit
      if (i + BATCH_SIZE < jobs.length) {
        await new Promise(resolve => setTimeout(resolve, BATCH_DELAY_MS));
      }
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    const estimatedCost = (
      (stats.totalInputTokens / 1_000_000) * INPUT_COST_PER_1M +
      (stats.totalOutputTokens / 1_000_000) * OUTPUT_COST_PER_1M
    ).toFixed(4);

    const summary = {
      processed: stats.processed,
      enriched: stats.enriched,
      noDataFound: stats.noData,
      errors: stats.errors,
      embeddingRefreshes: stats.embeddingRefreshes,
      fieldsUpdated: {
        salary: stats.salaryUpdated,
        jobType: stats.jobTypeUpdated,
        mode: stats.modeUpdated,
        city: stats.cityUpdated,
        state: stats.stateUpdated,
        setting: stats.settingUpdated,
        population: stats.populationUpdated,
        experienceLevel: stats.expLevelUpdated,
        benefits: stats.benefitsUpdated,
      },
      gptUsage: {
        model: 'gpt-6.1-terra',
        inputTokens: stats.totalInputTokens,
        outputTokens: stats.totalOutputTokens,
        totalTokens: stats.totalInputTokens + stats.totalOutputTokens,
        estimatedCostUSD: `$${estimatedCost}`,
      },
      elapsedSeconds: elapsed,
    };

    console.log('[Enrich Jobs] Complete:', JSON.stringify(summary, null, 2));

    return {
      response: NextResponse.json({ success: true, ...summary }),
      metrics: {
        processed: summary.processed,
        enriched: summary.enriched,
        errors: summary.errors,
        inputTokens: summary.gptUsage.inputTokens,
        outputTokens: summary.gptUsage.outputTokens,
        estimatedCostUSD: summary.gptUsage.estimatedCostUSD,
      },
    };
   });
  } catch (error) {
      await sendCronFailureAlert('enrich-jobs', error);
    console.error('[Enrich Jobs] Fatal error:', error);
    return NextResponse.json({ error: 'Enrichment failed' }, { status: 500 });
  }
}
