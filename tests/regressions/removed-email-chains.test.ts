/**
 * Email chains removed on 2026-12-10 because they were not worth sending.
 * Each stays gone: no schedule, no route, no sender, no preview and no
 * switch a reader could still flip.
 *
 *   1. The saved jobs reminder (the daily batch ran it on Wednesdays and
 *      Saturdays). Saved jobs themselves stay.
 *   2. The weekly recommendation digest (an Inngest function behind the
 *      ai.candidate.recommendations_email flag, with an opt-in on /settings).
 *      Recommendation generation and the dashboard panel stay.
 *   3. The program directors campaign copies: another site's send script,
 *      with its template seeder, its previews and its runbook, never run
 *      from this board. The leads table, its admin page and the widget stay.
 *   4. The Draft Saved entry in the admin email preview, left behind when
 *      the email itself was removed, and the art only it named.
 *
 * Production source is read with its comments blanked (tests/helpers/source.ts),
 * so a note explaining a removal does not count as a live reference.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { CRON_BATCHES, CRON_ENTRIES } from '@/config/cron-schedule';
import { v2Templates } from '@/app/api/email-preview/v2-templates';
import { PREFERENCE_KEYS, parsePreferences } from '@/app/api/email/_lib/subscription';
import { listFlags } from '@/lib/ai/feature-flags';
import { readCode, sourceFilesUnder } from '../helpers/source';

const ROOT = path.resolve(__dirname, '../..');
const exists = (rel: string): boolean => fs.existsSync(path.join(ROOT, rel));

/** Every scheduled path: the vercel.json entries and every batch dispatcher's targets. */
function scheduledPaths(): string[] {
    return [
        ...CRON_ENTRIES.map((entry) => entry.path),
        ...CRON_BATCHES.flatMap((batch) => batch.targets.map((target) => target.path)),
    ];
}

/** The cron paths vercel.json itself schedules. */
function vercelCronPaths(): string[] {
    const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as { crons: Array<{ path: string }> };
    return vercel.crons.map((cron) => cron.path);
}

const PRODUCTION_ROOTS = ['app', 'components', 'lib', 'config'];

/** Each production file with its comments blanked, read once for every check below. */
let productionCode: ReadonlyArray<readonly [string, string]> | null = null;

/** Production files whose code (comments blanked) contains the text. */
function filesMentioning(text: string): string[] {
    productionCode ??= sourceFilesUnder(PRODUCTION_ROOTS).map((file) => [file, readCode(file)] as const);
    return productionCode.filter(([, code]) => code.includes(text)).map(([file]) => file);
}

describe('the scan these checks use', () => {
    it('reads the production tree and sees live code', () => {
        expect(filesMentioning('export async function sendAndLog(')).toEqual(['lib/email-service.ts']);
    });
});

describe('the saved jobs reminder stays gone', () => {
    it('has no schedule, in config/cron-schedule.ts or in vercel.json', () => {
        expect(scheduledPaths().length).toBeGreaterThan(20);
        expect(scheduledPaths().filter((p) => p.includes('saved-job-reminder'))).toEqual([]);
        expect(vercelCronPaths().filter((p) => p.includes('saved-job-reminder'))).toEqual([]);
    });

    it('has no route, no sender and no email type', () => {
        expect(exists('app/api/cron/saved-job-reminder/route.ts')).toBe(false);
        expect(filesMentioning('sendSavedJobReminderEmail')).toEqual([]);
        expect(filesMentioning("'saved_job_reminder'")).toEqual([]);
    });

    it('has no preview and no preference a reader could flip', () => {
        expect(Object.keys(v2Templates)).not.toContain('saved-job-reminder');
        expect(PREFERENCE_KEYS).not.toContain('savedJobReminder');
        expect(filesMentioning('savedJobReminder')).toEqual([]);
        // A stored row can still carry the key. The API refuses it, which is
        // why the preferences page sends back only the keys it shows.
        expect(parsePreferences({ savedJobReminder: false })).toBeNull();
        expect(parsePreferences({ profileNudge: false })).toEqual({ profileNudge: false });
    });

    it('keeps saved jobs themselves', () => {
        expect(exists('app/api/saved-jobs/route.ts')).toBe(true);
        expect(exists('app/saved/page.tsx')).toBe(true);
    });
});

describe('the weekly recommendation digest stays gone', () => {
    const flags = (): string[] => listFlags().map((entry) => entry.flag);

    it('has no function, template, opt-in route or settings toggle', () => {
        for (const rel of [
            'lib/inngest/functions/recommendation-digest.ts',
            'lib/email/recommendation-digest-template.ts',
            'app/api/user/email-preferences/ai-digest/route.ts',
            'components/settings/AIRecommendationsToggle.tsx',
        ]) {
            expect(exists(rel), rel).toBe(false);
        }
        expect(filesMentioning('functions/recommendation-digest')).toEqual([]);
        expect(filesMentioning('recommendation-digest-template')).toEqual([]);
        expect(filesMentioning('email-preferences/ai-digest')).toEqual([]);
        expect(filesMentioning('AIRecommendationsToggle')).toEqual([]);
    });

    it('has no flag and no email type', () => {
        expect(flags()).not.toContain('ai.candidate.recommendations_email');
        expect(filesMentioning('recommendations_email')).toEqual([]);
        expect(filesMentioning("'recommendation_digest'")).toEqual([]);
    });

    it('keeps recommendation generation and its flag', () => {
        expect(exists('lib/inngest/functions/recommendations.ts')).toBe(true);
        expect(readCode('app/api/inngest/route.ts')).toContain('...recommendationFunctions');
        expect(flags()).toContain('ai.candidate.recommendations');
    });
});

describe('the program directors campaign copies stay gone', () => {
    it('has no send script, template seeder, preview, bounce backfill or runbook', () => {
        for (const rel of [
            'scripts/send-pd-wave.ts',
            'scripts/seed-pd-email-templates.ts',
            'scripts/preview-touch2.ts',
            'scripts/backfill-pd-bounces.ts',
            'docs/runbooks/program-directors-campaign.md',
        ]) {
            expect(exists(rel), rel).toBe(false);
        }
    });

    it('has no email type and no sender address', () => {
        expect(filesMentioning("'pd_outreach'")).toEqual([]);
        expect(filesMentioning('EMAIL_FROM_PD_OUTREACH')).toEqual([]);
        const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
        expect(envExample).not.toMatch(/^\s*EMAIL_FROM_PD_OUTREACH\s*=/m);
    });

    it('keeps the leads admin page and the widget', () => {
        expect(exists('app/admin/pd-campaign/page.tsx')).toBe(true);
        expect(exists('app/widget/route.ts')).toBe(true);
    });
});

describe('the Draft Saved preview stays gone', () => {
    it('has no preview entry and no art', () => {
        expect(Object.keys(v2Templates)).not.toContain('draft-saved');
        expect(Object.values(v2Templates).map((entry) => entry.label)).not.toContain('Draft Saved');
        expect(exists('public/images/email/hero-draft-saved.png')).toBe(false);
        expect(filesMentioning('hero-draft-saved')).toEqual([]);
    });

    it('keeps the other previews', () => {
        expect(Object.keys(v2Templates).length).toBeGreaterThan(10);
        expect(Object.keys(v2Templates)).toContain('renewal');
    });
});
