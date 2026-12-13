import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adzunaCoveredSince, fetchAdzunaJobs, ADZUNA_MAX_PAGES_PER_QUERY } from '@/lib/aggregators/adzuna';
import { ADZUNA_SEARCH_QUERIES } from '@/lib/aggregators/search-terms/adzuna';

/**
 * The Adzuna fetch reads only the newest postings, so it reports how far
 * back it reached and the presence check strikes only jobs newer than that.
 */

const START = Date.parse('2026-12-13T09:05:00Z');
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe('adzunaCoveredSince', () => {
    it('terms read to the end cover the window, one day short', () => {
        const since = adzunaCoveredSince(
            [{ complete: true, oldestPostedMs: START - 10 * HOUR }, { complete: true, oldestPostedMs: null }],
            START,
            3,
        );
        expect(since.getTime()).toBe(START - 2 * DAY);
    });

    it('a term cut short covers only back to its oldest posting, and the latest reach wins', () => {
        const since = adzunaCoveredSince(
            [
                { complete: false, oldestPostedMs: START - 5 * HOUR },
                { complete: true, oldestPostedMs: START - 30 * HOUR },
            ],
            START,
            3,
        );
        expect(since.getTime()).toBe(START - 5 * HOUR);
    });

    it('a term never read covers nothing, so no stored job is in reach', () => {
        const since = adzunaCoveredSince(
            [{ complete: true, oldestPostedMs: null }, { complete: false, oldestPostedMs: null }],
            START,
            3,
        );
        expect(since.getTime()).toBe(START);
    });
});

describe('fetchAdzunaJobs reports its coverage', () => {
    let respond: (url: URL) => Response;

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(START);
        process.env.ADZUNA_APP_ID = 'id';
        process.env.ADZUNA_APP_KEY = 'key';
        vi.spyOn(console, 'log').mockImplementation(() => {});
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal('fetch', async (input: string) => respond(new URL(input)));
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        delete process.env.ADZUNA_APP_ID;
        delete process.env.ADZUNA_APP_KEY;
    });

    function page(query: string, pageNo: number, size: number) {
        return {
            count: 100_000,
            results: Array.from({ length: size }, (_, i) => ({
                id: `${query}-${pageNo}-${i}`,
                title: 'Nurse Practitioner',
                company: { display_name: 'Clinic' },
                location: { display_name: 'Austin, Travis County', area: ['US', 'Texas', 'Travis County', 'Austin'] },
                description: 'x',
                redirect_url: `https://www.adzuna.com/land/ad/${query}-${pageNo}-${i}`,
                // Newest first: each page is an hour older than the last.
                created: new Date(START - pageNo * HOUR).toISOString(),
            })),
        };
    }

    it('when every term ends on a short page, covers the whole window', async () => {
        respond = (url) => Response.json(page(url.searchParams.get('title_only') ?? '', 1, 3));
        const onCoverage = vi.fn();
        await fetchAdzunaJobs(0, onCoverage);
        expect(onCoverage).toHaveBeenCalledOnce();
        expect(onCoverage.mock.calls[0][0].getTime()).toBe(START - 2 * DAY);
    });

    it('when the call budget cuts the run, nothing is in reach (later terms never ran)', async () => {
        respond = (url) => {
            const p = Number(url.pathname.split('/').pop());
            return Response.json(page(url.searchParams.get('title_only') ?? '', p, 50));
        };
        const onCoverage = vi.fn();
        await fetchAdzunaJobs(0, onCoverage);
        expect(ADZUNA_SEARCH_QUERIES.length).toBeGreaterThan(1);
        expect(onCoverage.mock.calls[0][0].getTime()).toBe(START);
    });

    it('when only the first term hits its page cap, covers back to its oldest posting', async () => {
        const first = ADZUNA_SEARCH_QUERIES[0];
        respond = (url) => {
            const q = url.searchParams.get('title_only') ?? '';
            const p = Number(url.pathname.split('/').pop());
            return Response.json(q === first ? page(q, p, 50) : page(q, 1, 2));
        };
        const onCoverage = vi.fn();
        await fetchAdzunaJobs(0, onCoverage);
        expect(onCoverage.mock.calls[0][0].getTime()).toBe(START - ADZUNA_MAX_PAGES_PER_QUERY * HOUR);
    });

    it('when Adzuna refuses the key, nothing is in reach', async () => {
        respond = () => new Response('no', { status: 401 });
        const onCoverage = vi.fn();
        await fetchAdzunaJobs(0, onCoverage);
        expect(onCoverage.mock.calls[0][0].getTime()).toBe(START);
    });
});
