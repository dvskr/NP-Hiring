/**
 * Two places printed the clock's year as if it were a fact about the page
 * (2027 content refresh, 2026-12-14):
 *
 *   1. The blog "Cite This" button built its line with
 *      `new Date().getFullYear()`, so from January 1 every post written and
 *      reviewed in 2026 was cited as 2027. The year now comes from the post's
 *      own review date (the one the page prints as "Last Reviewed"), or its
 *      publish date when it has no review.
 *   2. The /resources CollectionPage JSON-LD was named "... Resources &
 *      Career Guides <clock year>", so the same hub was relabelled each
 *      January 1 with nothing on the page changed. The name carries no year.
 *
 * The clock is pinned to January 2027 below: nothing here may follow it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { brand } from '@/config/brand';
import { buildCitation, citationYear } from '@/components/blog/EditorialToolbar';
import { readCode } from '../helpers/source';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

describe('blog "Cite This": the year is the post\'s, not the clock\'s', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2027-01-15T12:00:00Z'));
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('reads the year from the ISO text of a date or a timestamp', () => {
        expect(citationYear('2026-12-02')).toBe('2026');
        expect(citationYear('2026-07-29T00:00:00.000Z')).toBe('2026');
        expect(citationYear('2027-03-01')).toBe('2027');
    });

    it('keeps a December 31 and a January 1 date in their own year, whatever the time zone', () => {
        // Through a Date, 2027-01-01T00:00:00Z is still 2026 west of Greenwich.
        expect(citationYear('2026-12-31T23:59:59.000Z')).toBe('2026');
        expect(citationYear('2027-01-01T00:00:00.000Z')).toBe('2027');
        expect(citationYear('2027-01-01')).toBe('2027');
    });

    it('gives no year for a missing or unreadable date', () => {
        expect(citationYear(null)).toBeNull();
        expect(citationYear(undefined)).toBeNull();
        expect(citationYear('')).toBeNull();
        expect(citationYear('December 2, 2026')).toBeNull();
    });

    it('cites a post reviewed in 2026 as 2026 when it is copied in January 2027', () => {
        const citation = buildCitation({
            title: 'Remote and Telehealth NP Jobs: Licensure, Rules and Pay',
            url: `${brand.baseUrl}/blog/remote-telehealth-np-jobs-guide`,
            date: '2026-12-02',
        });
        expect(citation).toBe(
            `${brand.name} Editorial Team. "Remote and Telehealth NP Jobs: Licensure, Rules and Pay". ${brand.name}, 2026. ${brand.baseUrl}/blog/remote-telehealth-np-jobs-guide`,
        );
        expect(citation).not.toContain('2027');
    });

    it('prints no year, and never the clock\'s, when the post has no date', () => {
        const citation = buildCitation({ title: 'A post', url: `${brand.baseUrl}/blog/a-post`, date: null });
        expect(citation).toBe(`${brand.name} Editorial Team. "A post". ${brand.name}. ${brand.baseUrl}/blog/a-post`);
    });

    it('the toolbar no longer reads the clock, and the post page hands it the post\'s own date', () => {
        const toolbar = readCode('components/blog/EditorialToolbar.tsx');
        expect(toolbar).not.toMatch(/getFullYear|new Date\(/);
        expect(toolbar).toContain('buildCitation({ title, url, date: citationDate })');

        const page = read('app/blog/[slug]/page.tsx');
        // The same date the page prints as "Last Reviewed", then "Published".
        expect(page).toContain('citationDate={post.reviewed_at || post.updated_at || post.publish_date || post.created_at}');
    });
});

describe('/resources JSON-LD: the collection name claims no year', () => {
    const code = readCode('app/resources/page.tsx');

    it('names the collection without a year', () => {
        expect(code).toContain('name: `${brand.niche.short} Resources & Career Guides`,');
    });

    it('reads no year from the clock anywhere on the page', () => {
        expect(code).not.toMatch(/getFullYear/);
        expect(code).not.toMatch(/\bcurrentYear\b/);
    });
});
