/**
 * The admin Analytics page's Job Views figure changed its meaning on
 * 2026-11-21: until then the page render wrote a view, so crawlers were
 * counted with people; since then the visitor's browser reports it (POST
 * /api/jobs/[id]/track-view), so the figure counts people only. A total that reaches back past that day mixes
 * the two counts and reads as a collapse in traffic that never happened.
 *
 * So the page says which count it is showing, and puts Search Console's
 * clicks beside it. These are the words and the figures it uses. Fictional
 * figures throughout.
 */
import { describe, expect, it } from 'vitest';
import {
    googleClicksFromSnapshots,
    googleClicksLine,
    jobViewsCounting,
    jobViewsNote,
} from '@/lib/admin/job-views-context';

/** A row as app/api/cron/gsc-health-check stores it: "today" not processed yet, the day six days before read. */
function row(capturedOn: string, weekAgoClicks: number | null) {
    return {
        capturedOn: new Date(`${capturedOn}T00:00:00Z`),
        raw: {
            searchAnalytics: {
                today: null,
                weekAgo: weekAgoClicks === null ? null : { clicks: weekAgoClicks, impressions: 900, ctr: 0.02, position: 16 },
            },
        },
    };
}

/** Captured Dec 3 to Dec 9, newest first: the days Nov 27 to Dec 3. */
const WEEK = [
    row('2026-12-09', 70),
    row('2026-12-08', 60),
    row('2026-12-07', 50),
    row('2026-12-06', 40),
    row('2026-12-05', 30),
    row('2026-12-04', 20),
    row('2026-12-03', 10),
];

describe('jobViewsCounting', () => {
    it('marks a period that starts before the first day views counted people only', () => {
        // The 30 day period on 2026-12-10 starts at Central midnight on Nov 11.
        expect(jobViewsCounting(new Date('2026-11-11T06:00:00Z'))).toEqual({
            peopleOnlySince: '2026-11-22',
            periodIncludesEarlierDays: true,
        });
    });

    it('does not mark a period that starts on that day', () => {
        expect(jobViewsCounting(new Date('2026-11-22T06:00:00Z')).periodIncludesEarlierDays).toBe(false);
    });

    it('does not mark a later period', () => {
        expect(jobViewsCounting(new Date('2026-12-04T06:00:00Z')).periodIncludesEarlierDays).toBe(false);
    });
});

describe('jobViewsNote', () => {
    it('says the total also holds crawler views when the period reaches back past the change', () => {
        expect(jobViewsNote({ peopleOnlySince: '2026-11-22', periodIncludesEarlierDays: true })).toBe(
            'Job Views count people only since Nov 22, 2026. This period starts before that date, so its total also includes crawler views.',
        );
    });

    it('is one sentence once the whole period counts people only', () => {
        expect(jobViewsNote({ peopleOnlySince: '2026-11-22', periodIncludesEarlierDays: false })).toBe(
            'Job Views count people only since Nov 22, 2026.',
        );
    });
});

describe('googleClicksFromSnapshots', () => {
    it('adds the seven final days the newest seven rows hold, ending six days before the newest capture', () => {
        expect(googleClicksFromSnapshots(WEEK)).toEqual({
            clicks: 280,
            from: '2026-11-27',
            to: '2026-12-03',
            days: 7,
            daysRead: 7,
        });
    });

    it('reads the rows in any order', () => {
        expect(googleClicksFromSnapshots([...WEEK].reverse())).toEqual(googleClicksFromSnapshots(WEEK));
    });

    it('counts a day Search Console returned no row for as not read, never as zero clicks', () => {
        const rows = [row('2026-12-09', 70), row('2026-12-08', null), ...WEEK.slice(2)];
        expect(googleClicksFromSnapshots(rows)).toEqual({
            clicks: 220,
            from: '2026-11-27',
            to: '2026-12-03',
            days: 7,
            daysRead: 6,
        });
    });

    it('counts a day with no stored row as not read', () => {
        const rows = WEEK.filter((r) => r.capturedOn.toISOString().slice(0, 10) !== '2026-12-06');
        expect(googleClicksFromSnapshots(rows)).toMatchObject({ clicks: 240, daysRead: 6, from: '2026-11-27', to: '2026-12-03' });
    });

    it('leaves out rows older than the seven days', () => {
        const rows = [...WEEK, row('2026-12-02', 400), row('2026-11-20', 900)];
        expect(googleClicksFromSnapshots(rows)?.clicks).toBe(280);
    });

    it('answers null when no row is stored', () => {
        expect(googleClicksFromSnapshots([])).toBeNull();
    });

    it('answers null when none of the seven days was read', () => {
        expect(googleClicksFromSnapshots([row('2026-12-09', null), row('2026-12-08', null)])).toBeNull();
    });

    it('answers null for rows with nothing stored', () => {
        expect(googleClicksFromSnapshots([{ capturedOn: new Date('2026-12-09T00:00:00Z'), raw: null }])).toBeNull();
    });
});

describe('googleClicksLine', () => {
    it('names the first and last day and the total', () => {
        expect(googleClicksLine({ clicks: 280, from: '2026-11-27', to: '2026-12-03', days: 7, daysRead: 7 })).toBe(
            'Google clicks, Nov 27 to Dec 3: 280.',
        );
    });

    it('says how many of the days were read when some were not', () => {
        expect(googleClicksLine({ clicks: 220, from: '2026-11-27', to: '2026-12-03', days: 7, daysRead: 6 })).toBe(
            'Google clicks, Nov 27 to Dec 3 (6 of 7 days read): 220.',
        );
    });

    it('groups thousands', () => {
        expect(googleClicksLine({ clicks: 1234, from: '2026-12-28', to: '2027-01-03', days: 7, daysRead: 7 })).toBe(
            'Google clicks, Dec 28 to Jan 3: 1,234.',
        );
    });
});

describe('the words on the page', () => {
    it('carry no long dash', () => {
        const lines = [
            jobViewsNote({ peopleOnlySince: '2026-11-22', periodIncludesEarlierDays: true }),
            googleClicksLine({ clicks: 220, from: '2026-11-27', to: '2026-12-03', days: 7, daysRead: 6 }),
        ];
        for (const line of lines) expect(line).not.toMatch(/[\u2013\u2014]/);
    });
});
