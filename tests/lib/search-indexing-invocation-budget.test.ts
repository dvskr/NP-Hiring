/**
 * The Google Indexing budget is counted per invocation, in a warm instance too.
 *
 * lib/search-indexing.ts splits Google's daily allowance into lane shares per
 * scheduled firing, and kept the grants it had made in module memory. That is
 * one record per invocation only while every invocation gets a fresh process.
 * Vercel Fluid compute reuses an instance across invocations, so a firing that
 * landed in the instance of an earlier one the same UTC day found its lane
 * already spent and published nothing, without a word: deindex-expired's
 * cursor stood still on it. withGoogleIndexingInvocation gives a cron run a
 * record of its own; callers outside one keep the process-wide record.
 *
 * No Google key is set here, so no publish reaches the network: the budget is
 * checked before the key (lib/search-indexing.ts, pingGoogle).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    GOOGLE_INDEXING_LANES,
    isGoogleBudgetRefusal,
    pingGoogle,
    resetGoogleIndexingBudget,
    withGoogleIndexingInvocation,
} from '@/lib/search-indexing';
import { readCode, sourceFilesUnder } from '../helpers/source';

const LANE = 'backlog-removal';
const CAP = GOOGLE_INDEXING_LANES[LANE].perInvocation;

const jobUrl = (i: number): string =>
    `https://example.com/jobs/role-${i}-00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;

/** Ask for `n` publishes and count how many the budget granted. */
async function granted(n: number): Promise<number> {
    let count = 0;
    for (let i = 0; i < n; i++) {
        const result = await pingGoogle(jobUrl(i), 'URL_DELETED', LANE);
        if (!isGoogleBudgetRefusal(result)) count++;
    }
    return count;
}

let savedKey: string | undefined;

beforeEach(() => {
    savedKey = process.env.GOOGLE_INDEXING_CREDENTIALS;
    delete process.env.GOOGLE_INDEXING_CREDENTIALS;
    resetGoogleIndexingBudget();
});

afterEach(() => {
    if (savedKey === undefined) delete process.env.GOOGLE_INDEXING_CREDENTIALS;
    else process.env.GOOGLE_INDEXING_CREDENTIALS = savedKey;
    resetGoogleIndexingBudget();
});

describe('withGoogleIndexingInvocation', () => {
    it('gives each invocation its full share when one warm process serves them one after another', async () => {
        const first = await withGoogleIndexingInvocation(() => granted(CAP + 5));
        const second = await withGoogleIndexingInvocation(() => granted(CAP + 5));

        expect([first, second]).toEqual([CAP, CAP]);
    });

    it('keeps two invocations that run at once apart', async () => {
        const both = await Promise.all([
            withGoogleIndexingInvocation(() => granted(CAP + 5)),
            withGoogleIndexingInvocation(() => granted(CAP + 5)),
        ]);

        expect(both).toEqual([CAP, CAP]);
    });

    it('still caps one invocation however many times it asks', async () => {
        const asked = await withGoogleIndexingInvocation(async () => [await granted(CAP), await granted(5)]);

        expect(asked).toEqual([CAP, 0]);
    });

    it('leaves callers outside any invocation on the process-wide record', async () => {
        expect(await granted(CAP)).toBe(CAP);
        expect(await withGoogleIndexingInvocation(() => granted(CAP))).toBe(CAP);
        expect(await granted(1)).toBe(0);
    });
});

describe('the crons that spend a scheduled Google lane', () => {
    const SCHEDULED_LANE_CALL =
        /pingAllSearchEngines\w*\(([\s\S]{0,200}?)'(?:expired-job-removal|new-content|backlog-removal)'/;

    const spenders = sourceFilesUnder(['app/api/cron'])
        .filter((file) => file.endsWith('/route.ts'))
        .filter((file) => SCHEDULED_LANE_CALL.test(readCode(file)));

    it('finds the three that do today', () => {
        expect(spenders).toEqual(
            expect.arrayContaining([
                'app/api/cron/deindex-expired/route.ts',
                'app/api/cron/historical-deindex/route.ts',
                'app/api/cron/index-urls/route.ts',
            ]),
        );
    });

    it.each(spenders)('%s counts its grants in an invocation of its own', (file) => {
        expect(readCode(file)).toContain('withGoogleIndexingInvocation(');
    });
});
