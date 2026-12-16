/**
 * Views count people only since HUMAN_VIEWS_SINCE: a person who scrolled,
 * tapped or typed on a job page (POST /api/jobs/[id]/track-view). Before
 * that day automated browsers that run page scripts were counted too; those
 * views are kept and no figure shows them. So the admin funnel says what its
 * Job Views figure counts and from when, and puts Search Console's clicks,
 * a figure whose meaning never changed, beside it. These are the words and
 * the figures it uses. Fictional figures throughout.
 */
import { describe, expect, it } from 'vitest';
import {
    HUMAN_VIEWS_SINCE,
    googleClicksFromSnapshots,
    googleClicksLine,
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

describe('HUMAN_VIEWS_SINCE', () => {
    it('is one calendar day, written YYYY-MM-DD', () => {
        expect(HUMAN_VIEWS_SINCE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(new Date(`${HUMAN_VIEWS_SINCE}T00:00:00Z`).toISOString().slice(0, 10)).toBe(HUMAN_VIEWS_SINCE);
    });
});

describe('jobViewsNote', () => {
    it('says what a view is, from when, and that earlier views are kept and not shown', () => {
        expect(jobViewsNote('2026-12-16')).toBe(
            'Job Views count people who scrolled, tapped or typed on a job page, since Dec 16, 2026. Earlier views, which mixed in crawlers, are kept and not shown.',
        );
    });

    it('reads the day from HUMAN_VIEWS_SINCE', () => {
        expect(jobViewsNote()).toBe(jobViewsNote(HUMAN_VIEWS_SINCE));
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
            jobViewsNote(),
            googleClicksLine({ clicks: 220, from: '2026-11-27', to: '2026-12-03', days: 7, daysRead: 6 }),
        ];
        for (const line of lines) expect(line).not.toMatch(/[\u2013\u2014]/);
    });
});
