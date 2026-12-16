/**
 * The employer analytics screens show a click-through rate only where there
 * is one.
 *
 * Views count people only from the release, while apply clicks keep a post's
 * whole history, so a post that went live before PEOPLE_RATES_FROM has no
 * rate (the routes answer null), and neither has a summary with no such
 * post, or a typical rate from too few posts. Where there is no number the
 * screens say nothing: no CTR card, no "%" in that post's row, no CTR
 * comparison, and an empty CSV cell. A post with no rate sorts last.
 *
 * Rendered with renderToStaticMarkup and useState seeded in call order, as
 * tests/regressions/employer-views-note.test.ts does. Fictional figures.
 */
import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AnalyticsTab from '@/components/employer/AnalyticsTab';
import EmployerAnalyticsClient, { perJobCsv } from '@/app/employer/analytics/EmployerAnalyticsClient';
import { brand } from '@/config/brand';

const seeded = vi.hoisted(() => ({ values: [] as unknown[], index: 0 }));

vi.mock('react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('react')>();
    return {
        ...actual,
        useState: (initial: unknown) => {
            const i = seeded.index++;
            const value = i < seeded.values.length
                ? seeded.values[i]
                : typeof initial === 'function' ? (initial as () => unknown)() : initial;
            return [value, () => undefined];
        },
    };
});
vi.mock('next/link', async () => {
    const { createElement } = await vi.importActual<typeof import('react')>('react');
    return {
        default: ({ href, children }: { href: string; children?: React.ReactNode }) => createElement('a', { href }, children),
    };
});
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

function render(element: React.ReactElement, seeds: unknown[]): string {
    seeded.values = seeds;
    seeded.index = 0;
    return renderToStaticMarkup(element);
}

/** The table row that names the given post. */
function rowOf(html: string, title: string): string {
    const at = html.indexOf(title);
    expect(at, `a row for ${title}`).toBeGreaterThan(-1);
    return html.slice(html.lastIndexOf('<tr', at), html.indexOf('</tr>', at));
}

const OLDER = { id: 'job-older', title: 'Family Nurse Practitioner, older post (Fictional)', views: 2, clicks: 12, ctr: null };
const NEWER = { id: 'job-newer', title: 'Psychiatric Nurse Practitioner, newer post (Fictional)', views: 40, clicks: 3, ctr: 7.5 };
const CHART = { labels: [], clicks: [] };

const benchmarks = (avgCtr: number | null) => ({
    avgViews: 30, avgClicks: 3, avgCtr,
    medianViews: 25, medianClicks: 2,
    featuredAvgViews: 0, featuredAvgClicks: 0, standardAvgViews: 30, standardAvgClicks: 3,
    totalJobsInPool: 20, platformMedianSalary: 0, platformAvgSalary: 0, jobsWithSalary: 0,
});

describe('the Analytics tab', () => {
    // useState in call order: data, benchmarks, employerJobs, loading, error.
    it('with no rate: no Click-through Rate card, and no "%" in the older post\'s row', () => {
        const data = { summary: { totalViews: 2, totalClicks: 12, ctr: null }, jobs: [OLDER], chart: CHART };
        const html = render(React.createElement(AnalyticsTab), [data, null, [], false, false]);

        expect(html).not.toContain('Click-through Rate');
        expect(html).toContain('sm:grid-cols-2');
        expect(rowOf(html, OLDER.title)).not.toContain('%');
        expect(html).not.toContain('null');
    });

    it('with a rate: the card and the row show it', () => {
        const data = { summary: { totalViews: 42, totalClicks: 15, ctr: 7.5 }, jobs: [OLDER, NEWER], chart: CHART };
        const html = render(React.createElement(AnalyticsTab), [data, null, [], false, false]);

        expect(html).toContain('Click-through Rate');
        expect(html).toContain('sm:grid-cols-3');
        expect(rowOf(html, NEWER.title)).toContain('7.5%');
        expect(rowOf(html, OLDER.title)).not.toContain('%');
    });

    it('compares the rate only when both it and the typical rate exist', () => {
        const data = { summary: { totalViews: 42, totalClicks: 15, ctr: 7.5 }, jobs: [NEWER], chart: CHART };

        const withoutTypical = render(React.createElement(AnalyticsTab), [data, benchmarks(null), [], false, false]);
        expect(withoutTypical).toContain('How You Compare');
        expect(withoutTypical).not.toMatch(/>CTR<\/div>/);

        const withTypical = render(React.createElement(AnalyticsTab), [data, benchmarks(10), [], false, false]);
        expect(withTypical).toMatch(/>CTR<\/div>/);
        expect(withTypical).toContain('Platform avg: 10%');

        const noRate = { ...data, summary: { ...data.summary, ctr: null } };
        const withoutYours = render(React.createElement(AnalyticsTab), [noRate, benchmarks(10), [], false, false]);
        expect(withoutYours).not.toMatch(/>CTR<\/div>/);
    });
});

describe('/employer/analytics', () => {
    // useState in call order: data, loading, error, days, sortKey.
    it('with no summary rate: no CTR figure, and no "%" in the older post\'s row', () => {
        const data = { tier: 'pro', summary: { totalViews: 2, totalClicks: 12, ctr: null }, jobs: [OLDER] };
        const html = render(React.createElement(EmployerAnalyticsClient), [data, false, null, 30, 'views']);

        expect(html).not.toMatch(/CTR<\/span><span[^>]*>/);
        expect(rowOf(html, OLDER.title)).not.toContain('%');
        expect(html).not.toContain('null');
    });

    it('with a summary rate: the CTR figure shows it', () => {
        const data = { tier: 'pro', summary: { totalViews: 42, totalClicks: 15, ctr: 7.5 }, jobs: [OLDER, NEWER] };
        const html = render(React.createElement(EmployerAnalyticsClient), [data, false, null, 30, 'views']);

        expect(html).toMatch(/CTR<\/span><span[^>]*>7\.5%<\/span>/);
        expect(rowOf(html, NEWER.title)).toContain('7.5%');
    });

    it('sorted by CTR, a post with no rate comes last', () => {
        const data = { tier: 'pro', summary: { totalViews: 42, totalClicks: 15, ctr: 7.5 }, jobs: [OLDER, NEWER] };
        const html = render(React.createElement(EmployerAnalyticsClient), [data, false, null, 30, 'ctr']);

        expect(html.indexOf(NEWER.title)).toBeLessThan(html.indexOf(OLDER.title));
    });

    it("downloads an empty CTR cell for a post with no rate, under this site's own file name", () => {
        const { csv, fileName } = perJobCsv([OLDER, NEWER], new Date('2026-12-20T12:00:00.000Z'));

        expect(csv.split('\n')).toEqual([
            '"Job ID","Title","Views","Clicks","CTR %"',
            `"job-older","${OLDER.title}","2","12",""`,
            `"job-newer","${NEWER.title}","40","3","7.5"`,
        ]);
        expect(fileName).toBe(`${brand.domain.split('.')[0]}-job-analytics-2026-12-20.csv`);
    });
});
