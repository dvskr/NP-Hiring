/**
 * A rate sets apply clicks beside views only where both cover the same days.
 *
 * Views count people only from the release (HUMAN_VIEWS_SINCE), while apply
 * clicks keep a post's whole history, so an older post's clicks over its new
 * views would read as a rate far above any real one (12 clicks over 2 views:
 * 600%). A post that went live at PEOPLE_RATES_FROM or later has both over
 * the same days and gets a rate; an older post gets none.
 */
import { describe, it, expect } from 'vitest';
import {
    HUMAN_VIEWS_SINCE,
    PEOPLE_RATES_FROM,
    clickThroughRatePercent,
    liveSincePeopleCounting,
    postClickThroughRate,
} from '@/lib/admin/job-views-context';

describe('PEOPLE_RATES_FROM', () => {
    it('is midnight Central (06:00 UTC) on the day after HUMAN_VIEWS_SINCE, so the two move together', () => {
        const dayAfter = new Date(`${HUMAN_VIEWS_SINCE}T06:00:00.000Z`);
        dayAfter.setUTCDate(dayAfter.getUTCDate() + 1);
        expect(PEOPLE_RATES_FROM).toBe(dayAfter.toISOString());
    });
});

describe('liveSincePeopleCounting', () => {
    it('is true from PEOPLE_RATES_FROM on, as a Date or a string', () => {
        expect(liveSincePeopleCounting(new Date(PEOPLE_RATES_FROM))).toBe(true);
        expect(liveSincePeopleCounting(PEOPLE_RATES_FROM)).toBe(true);
        expect(liveSincePeopleCounting(new Date(Date.parse(PEOPLE_RATES_FROM) + 24 * 60 * 60 * 1000))).toBe(true);
    });

    it('is false a moment before, and for a missing or unreadable date', () => {
        expect(liveSincePeopleCounting(new Date(Date.parse(PEOPLE_RATES_FROM) - 1))).toBe(false);
        expect(liveSincePeopleCounting(`${HUMAN_VIEWS_SINCE}T20:00:00.000Z`)).toBe(false);
        expect(liveSincePeopleCounting(null)).toBe(false);
        expect(liveSincePeopleCounting(undefined)).toBe(false);
        expect(liveSincePeopleCounting('not a date')).toBe(false);
    });
});

describe('clickThroughRatePercent', () => {
    it('is apply clicks per 100 views, to one decimal', () => {
        expect(clickThroughRatePercent(3, 40)).toBe(7.5);
        expect(clickThroughRatePercent(1, 3)).toBe(33.3);
    });

    it('is 0 with no views', () => {
        expect(clickThroughRatePercent(4, 0)).toBe(0);
    });
});

describe('postClickThroughRate', () => {
    const after = new Date(Date.parse(PEOPLE_RATES_FROM) + 60 * 60 * 1000);
    const before = new Date(Date.parse(PEOPLE_RATES_FROM) - 60 * 60 * 1000);

    it("is the post's rate when it went live from PEOPLE_RATES_FROM and has views", () => {
        expect(postClickThroughRate(after, 3, 40)).toBe(7.5);
        expect(postClickThroughRate(after, 0, 40)).toBe(0);
    });

    it('is null for an older post, however many views and clicks it has', () => {
        expect(postClickThroughRate(before, 12, 2)).toBeNull();
        expect(postClickThroughRate(null, 3, 40)).toBeNull();
    });

    it('is null for a post with no views yet', () => {
        expect(postClickThroughRate(after, 0, 0)).toBeNull();
    });
});
