/**
 * Guide cards on four tools and two posts (2026-12-17): each tool's reader is
 * shown the one guide on the tool's topic, right under the tool, and the two
 * posts on DEA's telemedicine rule link the telehealth guide.
 *
 * The card is components/guides/GuidePromo.tsx, which prints no price and no
 * phase copy (tests/components/guide-promo.test.ts), so these pages never go
 * stale when a price or the free period changes. A page component cannot be
 * rendered here, so the placement is read from the page file, comments
 * blanked, and the card itself is rendered with each page's own wording.
 */
import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({ usePathname: () => '/tools' }));

import GuidePromo from '@/components/guides/GuidePromo';
import { GUIDES, type OwnGuideSlug } from '@/lib/guides/catalog';
import { guideMentionForPost } from '@/lib/guides/blog-guide';
import { TOOLS } from '@/app/tools/tools-registry';
import { brand } from '@/config/brand';
import { readCode } from '../helpers/source';

interface ToolPrompt {
    readonly tool: string;
    /** The tool's own widget, which the card follows. */
    readonly widget: string;
    readonly guide: OwnGuideSlug;
    readonly heading: string;
    readonly pitch: string;
}

const TOOL_PROMPTS: readonly ToolPrompt[] = [
    {
        tool: 'cost-of-living-comparison',
        widget: 'CostOfLivingComparator',
        guide: 'compensation-report',
        heading: 'Want the pay picture for every state?',
        pitch: 'A state by state pay table for all 50 states and DC, pay by specialty and setting, W-2 vs. 1099 math and a negotiation method built on the data.',
    },
    {
        tool: 'salary-benchmark',
        widget: 'EmployerBenchmarkWidget',
        guide: 'compensation-report',
        heading: 'Setting a pay range for a posting?',
        pitch: 'Pay from BLS, AANP and live postings: a state by state table for all 50 states and DC, pay by specialty and setting, and W-2 vs. 1099 math.',
    },
    {
        tool: 'private-practice-revenue-calculator',
        widget: 'PracticeRevenueProjector',
        guide: 'launch-your-practice',
        heading: 'Planning to open your own practice?',
        pitch: 'A launch timeline with the forms, billing codes and templates for each step, from choosing your entity to your first claim.',
    },
    {
        tool: 'specialty-finder',
        widget: 'SpecialtyFinderQuiz',
        guide: 'first-year-playbook',
        heading: `Heading into your first ${brand.niche.short} job?`,
        pitch: 'Your board exam, first-job green and red flags, collaborative agreements and a year-one checklist.',
    },
];

/** The one GuidePromo element in a page file, as written. */
function promoIn(code: string): string {
    const cards = code.match(/<GuidePromo\b[\s\S]*?\/>/g) ?? [];
    expect(cards).toHaveLength(1);
    return cards[0] ?? '';
}

describe('guide cards under four tools', () => {
    it.each(TOOL_PROMPTS)('$tool shows the $guide card right under the tool', ({ tool, widget, guide, heading, pitch }) => {
        expect(TOOLS.some((entry) => entry.path === `/tools/${tool}`)).toBe(true);
        const code = readCode(`app/tools/${tool}/page.tsx`);
        const card = promoIn(code);

        expect(card).toContain(`slug="${guide}"`);
        expect(card).toContain(`pitch="${pitch}"`);
        // The specialty finder's heading reads the board's short name from config/brand.
        const writtenHeading = heading.replace(brand.niche.short, '${brand.niche.short}');
        expect(card.includes(`heading="${heading}"`) || card.includes(`heading={\`${writtenHeading}\`}`)).toBe(true);

        // In the tool's own panel, after the widget and before the panel closes.
        const widgetAt = code.indexOf(`<${widget}`);
        const cardAt = code.indexOf(card);
        expect(widgetAt).toBeGreaterThan(-1);
        expect(cardAt).toBeGreaterThan(widgetAt);
        expect(code.slice(widgetAt, cardAt)).not.toContain('</section>');
    });

    it.each(TOOL_PROMPTS)('$tool: the card links the guide page and prints no price, no free wording and no dash', ({ guide, heading, pitch }) => {
        const html = renderToStaticMarkup(createElement(GuidePromo, { slug: guide, heading, pitch }));
        expect(html).toContain(`href="/guides/${guide}"`);
        expect(html).toContain(GUIDES[guide].title);
        expect(html).toContain(heading);
        expect(html).toContain('See the guide');
        expect(html).not.toMatch(/\$\d|\bfree\b/i);
        expect(`${heading} ${pitch}`).not.toMatch(/[\u2013\u2014]|\s-\s/);
    });

    it('every pitch says only what the guide lists in the catalog', () => {
        const report = GUIDES['compensation-report'];
        expect(report.summary).toContain('BLS, AANP and live postings');
        expect(report.summary).toContain('state by state table for all 50 states and DC');
        expect(report.summary).toContain('W-2 vs. 1099 math');
        expect(report.summary).toContain('negotiation method built on the data');
        expect(report.contents).toContain('Specialty and setting');

        const launch = GUIDES['launch-your-practice'];
        expect(launch.summary).toContain('launch timeline with the forms, costs, billing codes and templates for each step, from choosing your entity to your first claim');

        const firstYear = GUIDES['first-year-playbook'];
        expect(firstYear.contents).toEqual(expect.arrayContaining([
            'Choosing and passing your board exam',
            'Green flags and red flags in your first job search',
            'Collaborative agreements',
            'The year-one checklist',
        ]));
    });

    it('the private practice calculator types no number in its card: the page prints none its model does not hold', () => {
        const prompt = TOOL_PROMPTS.find((p) => p.tool === 'private-practice-revenue-calculator')!;
        expect(`${prompt.heading} ${prompt.pitch}`).not.toMatch(/\d/);
    });
});

describe("the two posts on DEA's telemedicine rule", () => {
    it.each([
        'what-changes-for-nurse-practitioners-in-2027',
        'can-nurse-practitioners-prescribe-controlled-substances',
    ])('%s links The Telehealth NP Playbook on its controlled substance chapter', (slug) => {
        const mention = guideMentionForPost(slug);
        expect(mention?.guide).toBe('telehealth-playbook');
        expect(mention?.phrase).toBe('controlled substance prescribing by telehealth');
        // The chapters the sentence names are in the guide.
        const contents = GUIDES['telehealth-playbook'].contents.join('\n');
        expect(contents).toContain('DEA registration strategy for multistate practice');
        expect(contents).toMatch(/Controlled-substance telehealth/);
    });
});
