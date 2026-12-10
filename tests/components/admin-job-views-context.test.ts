/**
 * The two lines under the admin Analytics funnel
 * (app/admin/analytics/JobViewsContext.tsx): what the Job Views figure counts,
 * and Search Console's clicks beside it. The words are
 * lib/admin/job-views-context.ts's; this is what reaches the page. Fictional
 * figures.
 */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import JobViewsContext from '@/app/admin/analytics/JobViewsContext';

const COUNTING = { peopleOnlySince: '2026-11-22', periodIncludesEarlierDays: true };
const CLICKS = { clicks: 280, from: '2026-11-27', to: '2026-12-03', days: 7, daysRead: 7 };

function render(props: Parameters<typeof JobViewsContext>[0]): string {
    return renderToStaticMarkup(createElement(JobViewsContext, props));
}

describe('JobViewsContext', () => {
    it('shows what the figure counts and the Google clicks', () => {
        const html = render({ counting: COUNTING, googleClicks: CLICKS });
        expect(html).toContain('Job Views count people only since Nov 22, 2026.');
        expect(html).toContain('so its total also includes crawler views.');
        expect(html).toContain('Google clicks, Nov 27 to Dec 3: 280.');
    });

    it('shows the note alone when no Google clicks were sent', () => {
        const html = render({ counting: COUNTING, googleClicks: null });
        expect(html).toContain('Job Views count people only since Nov 22, 2026.');
        expect(html).not.toContain('Google clicks');
    });

    it('shows the Google clicks alone when an older answer carries no note', () => {
        const html = render({ counting: undefined, googleClicks: CLICKS });
        expect(html).not.toContain('Job Views count');
        expect(html).toContain('Google clicks, Nov 27 to Dec 3: 280.');
    });

    it('renders nothing when there is nothing to say', () => {
        expect(render({ counting: undefined, googleClicks: undefined })).toBe('');
    });
});
