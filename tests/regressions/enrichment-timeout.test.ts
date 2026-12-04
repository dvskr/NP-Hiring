/**
 * Regression guard: the enrichment call's timeout and reasoning effort.
 *
 * An 8-second wall with the model's default reasoning effort aborted every
 * enrichment call on the sister board on 2026-11-11. NP Hiring kept the same
 * pair; on 2026-12-04 its batches ran at 6 to 8 seconds, just under the
 * wall, and two of four enrich-jobs runs stopped short of their 200 jobs.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_ENRICHMENT_TIMEOUT_MS } from '@/lib/llm-enrichment';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

describe('enrichment call timeout', () => {
    it('defaults to 25 seconds, under the 30 seconds the ingest loop keeps free', () => {
        expect(DEFAULT_ENRICHMENT_TIMEOUT_MS).toBe(25_000);
        expect(read('lib/ingestion-service.ts')).toContain('MAX_INGESTION_MS - 30_000');
    });

    it('asks for low reasoning effort and does not retry inside the call', () => {
        const src = read('lib/llm-enrichment.ts');
        expect(src).toContain("const REASONING_EFFORT = 'low' as const;");
        expect(src).toContain('reasoning_effort: REASONING_EFFORT');
        expect(src).toContain('maxRetries: 0');
        expect(src).not.toMatch(/timeoutMs = 8000/);
    });

    it('enrich-jobs runs 8 calls per batch', () => {
        expect(read('app/api/cron/enrich-jobs/route.ts')).toContain('const BATCH_SIZE = 8;');
    });
});
