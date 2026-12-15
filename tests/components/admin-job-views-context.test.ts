/**
 * The two lines under the admin Analytics funnel
 * (app/admin/analytics/JobViewsContext.tsx): what the Job Views figure counts,
 * always, and Search Console's clicks beside it when the answer carried
 * them. The words are lib/admin/job-views-context.ts's; this is what reaches
 * the page. Fictional figures.
 */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import JobViewsContext from '@/app/admin/analytics/JobViewsContext';
import { jobViewsNote } from '@/lib/admin/job-views-context';

const CLICKS = { clicks: 280, from: '2026-11-27', to: '2026-12-03', days: 7, daysRead: 7 };

function render(props: Parameters<typeof JobViewsContext>[0]): string {
    return renderToStaticMarkup(createElement(JobViewsContext, props));
}

describe('JobViewsContext', () => {
    it('shows what the figure counts and the Google clicks', () => {
        const html = render({ googleClicks: CLICKS });
        expect(html).toContain(jobViewsNote());
        expect(html).toContain('Job Views count people who scrolled, tapped or typed on a job page, since ');
        expect(html).toContain('Earlier views, which mixed in crawlers, are kept and not shown.');
        expect(html).toContain('Google clicks, Nov 27 to Dec 3: 280.');
    });

    it('shows the note alone when no Google clicks were sent', () => {
        for (const googleClicks of [null, undefined]) {
            const html = render({ googleClicks });
            expect(html).toContain(jobViewsNote());
            expect(html).not.toContain('Google clicks');
        }
    });
});
