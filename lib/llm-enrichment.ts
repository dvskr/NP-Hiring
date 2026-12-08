/**
 * Shared LLM extractor for job descriptions.
 *
 * Used by:
 *   - app/api/cron/enrich-jobs/route.ts (batched post-publish enrichment)
 *   - lib/ingestion-service.ts (inline borderline-completeness rescue)
 *
 * Returns parsed structured fields when the model can find them, null
 * otherwise. Callers decide what to do with the result (merge into
 * existing record, etc.) — this module just does the extraction.
 */

import OpenAI from 'openai';
import { salaryConfig } from '@/config/niche/salary';
import { brand } from '@/config/brand';
import { conformExtraction, type LLMExtractResult } from './llm-extraction-shape';

// The result type and its check live in ./llm-extraction-shape, which reads
// nothing from the network, so a script or a test can use them alone.
export type { LLMExtractResult };

export interface LLMExtractResponse {
    result: LLMExtractResult | null;
    inputTokens: number;
    outputTokens: number;
    elapsedMs: number;
    /**
     * True when the extraction ATTEMPT failed (API error, timeout, malformed
     * JSON) as opposed to succeeding with no extractable data (audit B92).
     * Callers use this to decide whether to stamp lastEnrichedAt: a genuine
     * "nothing found" is terminal, a failed attempt should stay eligible for
     * the next run instead of being skipped forever after an outage.
     */
    failed: boolean;
}

const SYSTEM_PROMPT = `You extract structured job posting data. Return JSON with ONLY fields you can CONFIDENTLY find. Never guess or fabricate.

Fields:
- salary_min: number, minimum annual salary in USD. Convert: hourly×2080, monthly×12, weekly×52
- salary_max: number, maximum annual salary in USD
- salary_period: "hour", "month", or "year" (original unit BEFORE conversion)
- job_type: "Full-Time", "Part-Time", "Contract", "Per Diem", or "PRN"
- work_mode: EXACTLY ONE of "Remote", "Hybrid", "In-Person" (use these strings verbatim — do NOT use "On-site", "Onsite", "Telehealth", or other variants; map "Telehealth" to "Remote" and "On-site"/"Onsite" to "In-Person")
- city: string, job city (not employer HQ)
- state: string, full US state name
- experience_level: "Entry Level", "Mid Level", "Senior Level", or "Director"
- clinical_setting: e.g. "Outpatient", "Inpatient", "Residential", "Emergency", "Community Health", "Private Practice", "Correctional", "Telehealth", "Hospital"
- patient_population: e.g. "Adults", "Children", "Adolescents", "Geriatric", "All Ages", "Veterans", "Substance Abuse"
- benefits: string array, e.g. ["Health Insurance", "401k", "PTO", "CME Allowance", "Malpractice Coverage", "Student Loan Repayment", "Signing Bonus", "Relocation Assistance"]

Rules:
- ONLY include if explicitly stated in text
- Salary must be ${salaryConfig.enrichment.promptBandText} range for ${brand.niche.short} roles
- Return {} if nothing found`;

let _openai: OpenAI | null = null;
function getOpenAI(): OpenAI | null {
    if (!process.env.OPENAI_API_KEY) return null;
    if (!_openai) _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    return _openai;
}

// Measured on the sister board 2026-11-11 with this prompt (its lib/ai/tasks.ts,
// jd_enrichment): at the model's default reasoning effort a call takes 14 to
// 24 seconds, at 'low' 5 to 10, at 'minimal' 3 to 5. 'low' agrees with the
// default on what a posting states; 'minimal' fills in "Full-Time" and
// "Mid Level" for postings that say neither, which the prompt forbids.
const REASONING_EFFORT = 'low' as const;

// Hard wall on one call. It was 8 seconds, written for a model that answered
// in 1 to 2: on the sister board that wall aborted every gpt-5-mini call on 2026-11-11.
// Here gpt-6.1-terra at its default effort finished each batch in about 6 to
// 8 seconds on 2026-12-04, just under it. 25 seconds is over twice the slowest
// call measured at 'low', and under the 30 seconds the ingest loop keeps free
// before each inline call (lib/ingestion-service.ts).
export const DEFAULT_ENRICHMENT_TIMEOUT_MS = 25_000;

export interface ExtractWithLLMOptions {
    /** Per-call timeout (ms). Default DEFAULT_ENRICHMENT_TIMEOUT_MS. */
    timeoutMs?: number;
}

export async function extractWithLLM(
    description: string,
    title: string,
    employer: string,
    location: string,
    options: ExtractWithLLMOptions = {},
): Promise<LLMExtractResponse> {
    const start = Date.now();
    const openai = getOpenAI();
    if (!openai) {
        // No API key configured — treated as a failed attempt so callers
        // don't stamp jobs as "enriched" without any extraction having run.
        return { result: null, inputTokens: 0, outputTokens: 0, elapsedMs: 0, failed: true };
    }
    const { timeoutMs = DEFAULT_ENRICHMENT_TIMEOUT_MS } = options;
    try {
        const truncated = description.substring(0, 2500);

        const response = await openai.chat.completions.create({
            model: 'gpt-6.1-terra',
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: SYSTEM_PROMPT },
                {
                    role: 'user',
                    content: `Title: ${title}\nEmployer: ${employer}\nLocation: ${location}\n\n${truncated}`,
                },
            ],
            max_completion_tokens: 4096,
            reasoning_effort: REASONING_EFFORT,
        }, {
            // Hard wall on per-call latency. Without this, a hung OpenAI
            // request can starve the orchestrator's 240s ingest budget.
            timeout: timeoutMs,
            // The SDK's timeout is per attempt and it retries twice by
            // default, so one hung call could hold a slot for three walls.
            // A failed call is already retried by the next cron run (it stays
            // unstamped, audit B92), so no in-call retry is needed.
            maxRetries: 0,
        });

        const inputTokens = response.usage?.prompt_tokens || 0;
        const outputTokens = response.usage?.completion_tokens || 0;
        const elapsedMs = Date.now() - start;

        const content = response.choices[0]?.message?.content;
        if (!content) return { result: null, inputTokens, outputTokens, elapsedMs, failed: true };

        // The answer is JSON the model wrote: a list where the prompt's examples
        // invite one (["Adults", "Children"]) or a number written as text. It is
        // made the result type before a writer sees it, because a list copied into
        // a text column made the database refuse the whole job write.
        const parsed = conformExtraction(JSON.parse(content));

        // Validate salary range — toss obviously wrong values rather than letting
        // them through. Same band as the prompt text (config/niche/salary.ts) so
        // the two enforcement points can never drift.
        if (parsed.salary_min && (parsed.salary_min < salaryConfig.enrichment.annualMin || parsed.salary_min > salaryConfig.enrichment.annualMax)) {
            delete parsed.salary_min;
            delete parsed.salary_max;
            delete parsed.salary_period;
        }

        const result = Object.keys(parsed).length > 0 ? parsed : null;
        return { result, inputTokens, outputTokens, elapsedMs, failed: false };
    } catch {
        // API error / timeout / malformed JSON — a FAILED attempt, not an
        // empty result (audit B92). Callers must not stamp lastEnrichedAt.
        return { result: null, inputTokens: 0, outputTokens: 0, elapsedMs: Date.now() - start, failed: true };
    }
}
