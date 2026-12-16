/**
 * Greenhouse boards that could not be read are reported (2026-12-16).
 *
 * A board answering an HTTP error other than 404/410, a thrown fetch, or a
 * 200 with no job list used to return an empty list and say nothing, so the
 * presence check counted every posting of that board as missing. The board
 * is now named through FetchOptions.onUnavailable and its postings keep their
 * miss counters. A 404 or 410 means the board is gone and stays unreported.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchGreenhouseJobs } from '@/lib/aggregators/greenhouse';

function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('fetchGreenhouseJobs reports the boards it could not read', () => {
    it('names the 500, the thrown fetch and the 200 without a list; not the 404 or the empty board', async () => {
        for (const method of ['log', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => undefined);
        const behaviours = ['500', 'throw', 'nolist', '404', 'empty'] as const;
        const assigned = new Map<string, (typeof behaviours)[number] | 'ok'>();
        vi.spyOn(globalThis, 'fetch').mockImplementation((async (url: string | URL | Request) => {
            const slug = String(url).match(/boards\/([^/]+)\/jobs/)?.[1] ?? '';
            if (!assigned.has(slug)) assigned.set(slug, behaviours[assigned.size] ?? 'ok');
            switch (assigned.get(slug)) {
                case '500': return json({ error: 'boom' }, 500);
                case 'throw': throw new TypeError('fetch failed');
                case 'nolist': return json({ meta: {} });
                case '404': return json({}, 404);
                default: return json({ jobs: [] });
            }
        }) as unknown as typeof fetch);
        const onUnavailable = vi.fn();

        await fetchGreenhouseJobs({ chunk: 0, onUnavailable });

        const slugOf = (b: string) => [...assigned].find(([, v]) => v === b)?.[0];
        expect(assigned.size).toBeGreaterThanOrEqual(behaviours.length);
        const reported = onUnavailable.mock.calls.map(([prefix]) => prefix).sort();
        expect(reported).toEqual(
            [`greenhouse-${slugOf('500')}-`, `greenhouse-${slugOf('throw')}-`, `greenhouse-${slugOf('nolist')}-`].sort(),
        );
    }, 30_000);
});
