/**
 * Email chains removed on 2026-12-10 because they were not worth sending.
 * Each stays gone: no schedule, no route, no sender, no preview and no
 * switch a reader could still flip.
 *
 *   1. The saved jobs reminder (the daily batch ran it on Wednesdays and
 *      Saturdays). Saved jobs themselves stay.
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

/** Production files whose code (comments blanked) contains the text. */
function filesMentioning(text: string): string[] {
    return sourceFilesUnder(PRODUCTION_ROOTS).filter((file) => readCode(file).includes(text));
}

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
