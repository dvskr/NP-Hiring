/**
 * Every employer page that shows views says what they count, right under
 * the figures: people who scrolled, tapped or typed on a job page since
 * people-only counting began, with earlier views, which mixed in crawlers,
 * kept and not shown (lib/admin/job-views-context.ts employerViewsNote).
 * Without it a figure that restarted on that day reads as lost traffic.
 *
 * The three pages: the dashboard's summary, its Analytics tab, and
 * /employer/analytics. This repo has no jsdom, so each is rendered with
 * renderToStaticMarkup and its useState seeded in call order, as the
 * dashboard render suites do. Fictional figures.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import EmployerDashboardClient from '@/components/employer/EmployerDashboardClient';
import AnalyticsTab from '@/components/employer/AnalyticsTab';
import EmployerAnalyticsClient from '@/app/employer/analytics/EmployerAnalyticsClient';
import { employerViewsNote } from '@/lib/admin/job-views-context';
import { LADDER_START, RUNS_UNTIL, dashboardProps, dashboardSeeds, jobRow, rendered } from '../support/employer-surface-state';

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
vi.mock('@/lib/analytics', () => ({ trackBeginCheckout: vi.fn() }));
vi.mock('@/components/ui/ToastProvider', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/employer/UsageWidget', () => ({ default: () => null }));
vi.mock('@/components/employer/ApplicantsTab', () => ({ default: () => null }));
vi.mock('@/components/employer/SavedCandidatesTab', () => ({ default: () => null }));
vi.mock('@/components/employer/MessagesTab', () => ({ default: () => null }));

function render(element: React.ReactElement, seeds: unknown[]): string {
    seeded.values = seeds;
    seeded.index = 0;
    return renderToStaticMarkup(element);
}

const NOTE = rendered(employerViewsNote());

const SUMMARY = { totalViews: 120, totalClicks: 9, ctr: 7.5 };
const JOBS = [{ id: 'job-fictional-1', title: 'Family Nurse Practitioner (Fictional)', views: 120, clicks: 9, ctr: 7.5 }];

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(LADDER_START);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the views note on employer pages', () => {
    it('reads as plain words with no long dash', () => {
        expect(employerViewsNote()).toMatch(/^Views count people who scrolled, tapped or typed on a job page, since /);
        expect(employerViewsNote()).not.toMatch(/[–—]/);
    });

    it('sits under the dashboard summary figures', () => {
        const state = { jobs: [jobRow({ id: 'job-live', expiresAt: RUNS_UNTIL, viewCount: 120 })], paidPostingAvailable: true };
        const html = render(React.createElement(EmployerDashboardClient, dashboardProps(state)), dashboardSeeds(state));

        expect(html).toContain(NOTE);
        expect(html.indexOf(NOTE)).toBeGreaterThan(html.indexOf('Total Views'));
        expect(html.indexOf(NOTE)).toBeGreaterThan(html.indexOf('Applicants'));
    });

    it("sits under the Analytics tab's summary cards", () => {
        // useState in call order: data, benchmarks, employerJobs, loading, error.
        const data = { summary: SUMMARY, jobs: JOBS, chart: { labels: [], clicks: [] } };
        const html = render(React.createElement(AnalyticsTab), [data, null, [], false, false]);

        expect(html).toContain(NOTE);
        expect(html.indexOf(NOTE)).toBeGreaterThan(html.indexOf('Click-through Rate'));
        expect(html.indexOf(NOTE)).toBeLessThan(html.indexOf('Apply Clicks: Last 30 Days'));
    });

    it('sits under the figures on /employer/analytics', () => {
        // useState in call order: data, loading, error, days, sortKey.
        const data = { tier: 'pro', summary: SUMMARY, jobs: JOBS };
        const html = render(React.createElement(EmployerAnalyticsClient), [data, false, null, 30, 'views']);

        expect(html).toContain(NOTE);
        expect(html.indexOf(NOTE)).toBeGreaterThan(html.indexOf('Total views'));
        expect(html.indexOf(NOTE)).toBeLessThan(html.indexOf('Per-job breakdown'));
    });
});

/**
 * The emails leave out a zero views figure and its line (owner, 2026-12-16:
 * "hide views when 0"). The pages do not: they show the real figure, zero
 * included, with the line under it.
 */
describe('the employer pages with no views yet', () => {
    const NO_VIEWS = { totalViews: 0, totalClicks: 9, ctr: 0 };
    const NO_VIEW_JOBS = [{ ...JOBS[0], views: 0, ctr: 0 }];

    it('the dashboard shows Total Views at 0, with the line', () => {
        const state = { jobs: [jobRow({ id: 'job-quiet', expiresAt: RUNS_UNTIL, viewCount: 0 })], paidPostingAvailable: true };
        const html = render(React.createElement(EmployerDashboardClient, dashboardProps(state)), dashboardSeeds(state));

        expect(html).toMatch(/>0<\/p><p[^>]*>Total Views</);
        expect(html).toContain(NOTE);
    });

    it('the Analytics tab shows Total Views at 0, with the line', () => {
        const data = { summary: NO_VIEWS, jobs: NO_VIEW_JOBS, chart: { labels: [], clicks: [] } };
        const html = render(React.createElement(AnalyticsTab), [data, null, [], false, false]);

        expect(html).toMatch(/Total Views\s*<\/span><\/div><p[^>]*>\s*0\s*<\/p>/);
        expect(html).toContain(NOTE);
    });

    it('/employer/analytics shows Total views at 0, with the line', () => {
        const data = { tier: 'pro', summary: NO_VIEWS, jobs: NO_VIEW_JOBS };
        const html = render(React.createElement(EmployerAnalyticsClient), [data, false, null, 30, 'views']);

        expect(html).toMatch(/Total views<\/span><span[^>]*>0<\/span>/);
        expect(html).toContain(NOTE);
    });
});
