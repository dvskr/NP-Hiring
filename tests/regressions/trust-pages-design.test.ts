/**
 * The trust pages after their Berry Editorial pass (2026-12-08): /contact,
 * /testimonials, /press, /editorial-policy and /ai-apps.
 *
 * Pins:
 *  1. The shared parts (components/trust): one band box, the section heading
 *     size, links told apart by colour and weight with no underline, static
 *     style blocks only, and motion with its off switches
 *     (prefers-reduced-motion and print). No framer island: the site keeps
 *     framer-motion to the four home sections its accessibility statement
 *     counts.
 *  2. The page hero (TrustHero): its one arch is left out on a phone, and
 *     its picture loads at once with a 1 pixel size hint, so a phone fetches
 *     the smallest copy. (This replaces the /contact row of the hero table in
 *     phone-restructure.test.ts, which pinned the old hero frame.)
 *  3. /contact, rendered: one H1, the same headings at the same levels, every
 *     FAQ answer in the served HTML under faq-answer and in the same order as
 *     the FAQPage block, the form's four fields and its button, the support
 *     address and the quick links in their order, and two in-page jumps that
 *     land on real ids.
 *  4. /testimonials, rendered: every approved quote in order with its
 *     consented name, the newest across the band, a rating only where one was
 *     given; the collection rules; no review markup.
 *  5. /press, rendered: every national figure from lib/stats-sources.ts with
 *     its source and date, the practice authority counts from the dataset,
 *     the live listing counts (and no block at all when they cannot be read),
 *     every report, the CSV, the citation, the brand files and the press
 *     address.
 *  6. /editorial-policy, rendered: one H1 and its headings at their levels,
 *     every cited figure with its source and date in the phone-stacked
 *     table, the correction and press addresses, the related policy links in
 *     their order, and a large icon (no picture) leading the hero.
 *  7. /ai-apps, rendered: one H1 and its headings at their levels, every
 *     section id links point at, the connector URL in both connect steps,
 *     every permission, prompt and tool (with its sign-in answer), the
 *     settings, privacy and support links, and two jumps that land.
 * Every page paints each band on a ground of its own beside its neighbours,
 * with one berry band at most, and its last band runs under the footer.
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { readCode } from '../helpers/source';

vi.mock('next/link', () => ({
    default: ({ href, children, prefetch, ...rest }: { href: string; children?: unknown; prefetch?: boolean }) => {
        // A real <a> takes no prefetch attribute.
        void prefetch;
        return createElement('a', { href, ...rest }, children as never);
    },
}));
// The picture's loading choices, written where a test can read them.
vi.mock('next/image', () => ({
    default: ({ src, alt, sizes, priority, loading }: { src: string; alt?: string; sizes?: string; priority?: boolean; loading?: string }) =>
        createElement('img', { src, alt: alt ?? '', sizes, loading, 'data-priority': priority ? 'yes' : 'no' }),
}));

import TrustHero from '@/components/trust/TrustHero';
import { TRUST_BASE_CSS } from '@/components/trust/trust-styles';
import ContactPage from '@/app/contact/page';
import TestimonialsPage from '@/app/testimonials/page';
import { formatAttribution } from '@/components/FeaturedTestimonials';
import PressPage from '@/app/press/page';
import { STAT_SOURCES, STATS_LAST_REVIEWED } from '@/lib/stats-sources';
import { getStatesByAuthority } from '@/lib/state-practice-authority';
import { ALL_REPORTS } from '@/lib/reports/editions';
import { NP_PAY_CSV_PATH } from '@/lib/reports/np-pay-model';
import { logger } from '@/lib/logger';
import EditorialPolicyPage from '@/app/editorial-policy/page';
import AiAppsPage from '@/app/ai-apps/page';
import { SCOPE_PERMISSIONS, resourceUrl } from '@/lib/mcp/oauth/config';
import { CANDIDATE_ENDPOINT } from '@/lib/mcp/endpoints/candidate';
import { prisma } from '@/lib/prisma';
import { brand } from '@/config/brand';

/** The global Prisma mock predates the testimonial table; /testimonials reads it. */
const prismaMock = prisma as unknown as Record<string, unknown> & {
    employerTestimonial: { findMany: ReturnType<typeof vi.fn> };
};
prismaMock.employerTestimonial = { findMany: vi.fn() };

/** The files of the trust pages that hold style blocks. */
const STYLED_FILES = [
    'components/trust/trust-styles.ts',
    'components/trust/TrustHero.tsx',
    'app/contact/page.tsx',
    'app/contact/ContactFAQ.tsx',
    'app/contact/ContactForm.tsx',
    'app/testimonials/page.tsx',
    'app/press/page.tsx',
    'app/editorial-policy/page.tsx',
    'app/ai-apps/page.tsx',
] as const;

/** The trust pages that lead with TrustHero, by route. */
const HERO_PAGES: [route: string, file: string][] = [
    ['/contact', 'app/contact/page.tsx'],
    ['/testimonials', 'app/testimonials/page.tsx'],
    ['/press', 'app/press/page.tsx'],
    ['/editorial-policy', 'app/editorial-policy/page.tsx'],
    ['/ai-apps', 'app/ai-apps/page.tsx'],
];

const decode = (s: string) =>
    s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const text = (html: string) => decode(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
const headings = (html: string, level: number) =>
    [...html.matchAll(new RegExp(`<h${level}\\b[^>]*>([\\s\\S]*?)</h${level}>`, 'g'))].map((m) => text(m[1]));
const jsonLd = (html: string) =>
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]) as Record<string, unknown>);

/** The body of the first CSS rule whose selector is exactly `selector`. */
function ruleBody(css: string, selector: string): string | undefined {
    const at = css.indexOf(`\n${selector} {`);
    if (at < 0) return undefined;
    const open = css.indexOf('{', at);
    return css.slice(open + 1, css.indexOf('}', open));
}

/** The text of an `@media (...)` block that starts with `query`, braces balanced. */
function mediaBlocks(css: string, query: string): string[] {
    const out: string[] = [];
    let from = 0;
    for (;;) {
        const at = css.indexOf(`@media ${query}`, from);
        if (at < 0) return out;
        const open = css.indexOf('{', at);
        let depth = 0;
        let end = open;
        for (let i = open; i < css.length; i += 1) {
            if (css[i] === '{') depth += 1;
            else if (css[i] === '}') {
                depth -= 1;
                if (depth === 0) {
                    end = i;
                    break;
                }
            }
        }
        out.push(css.slice(open + 1, end));
        from = end;
    }
}

/** Every `const NAME_CSS = \`...\`` block of a file. */
function cssBlocks(code: string): string[] {
    return [...code.matchAll(/const [A-Z_]*CSS = `([\s\S]*?)`;/g)].map((m) => m[1]);
}

/** The class lists of a rendered page's bands (`tr-band` elements), in order. */
const bands = (html: string) =>
    [...html.matchAll(/<(?:section|div)\b[^>]*\bclass="(tr-band\b[^"]*)"/g)].map((m) => m[1].split(/\s+/));

/**
 * Each band on a ground of its own beside its neighbours (the hero is cream),
 * one berry band at most, and only the last band runs under the footer.
 */
function expectBands(html: string): void {
    const list = bands(html);
    expect(list.length).toBeGreaterThan(1);
    const order = ['tr-g-cream', ...list.map((classes) => classes.find((c) => c.startsWith('tr-g-')) ?? 'none')];
    expect(order).not.toContain('none');
    order.slice(1).forEach((ground, index) => expect(ground, `band ${index + 1} against the one above`).not.toBe(order[index]));
    expect(order.filter((ground) => ground === 'tr-g-berry').length).toBeLessThanOrEqual(1);
    expect(list.map((classes) => classes.includes('tr-last'))).toEqual(list.map((_, index) => index === list.length - 1));
}

describe('the trust pages: shared parts', () => {
    it('writes every style block as static text, printed by name', () => {
        for (const file of STYLED_FILES) {
            const code = readCode(file);
            const blocks = cssBlocks(code);
            expect(blocks.length, file).toBeGreaterThan(0);
            for (const css of blocks) expect(css, `${file}: a style block interpolates`).not.toContain('${');
            // A <style> prints one of those constants, never a template of its own.
            for (const m of code.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) {
                expect(m[1].trim(), file).toMatch(/^\{[A-Z_]+CSS\}$/);
            }
        }
    });

    it('starts every band at the same edge as the hero heading', () => {
        expect(ruleBody(TRUST_BASE_CSS, '.tr-band')).toMatch(/padding:\s*var\(--be-band-pad-y\) var\(--be-band-gutter\)/);
        expect(ruleBody(TRUST_BASE_CSS, '.tr-in')).toMatch(/max-width:\s*var\(--be-band-max\);\s*margin:\s*0 auto/);
        const hero = readCode('components/trust/TrustHero.tsx');
        expect(ruleBody(hero, '.trh')).toMatch(/padding:[^;]*var\(--be-band-gutter\)/);
        // The hero's row runs wider (--be-hero-max) only for its arch; the
        // words are inset back to the band box's left edge.
        expect(ruleBody(hero, '.trh-in')).toMatch(/max-width:\s*var\(--be-hero-max\)/);
        expect(ruleBody(hero, '.trh-copy')).toMatch(/padding-left:\s*var\(--be-hero-inset\)/);
        expect(readCode('app/globals.css')).toMatch(/--be-hero-inset:\s*max\(0px, calc\(\(100% - var\(--be-band-max\)\) \/ 2\)\);/);
    });

    it("sets a section heading in the site's one section size", () => {
        const h2 = ruleBody(TRUST_BASE_CSS, '.tr-h2') ?? '';
        expect(h2).toContain('font-family: var(--font-heading)');
        expect(h2).toContain('font-size: var(--be-h2)');
        expect(ruleBody(TRUST_BASE_CSS, '.tr-h2 em')).toMatch(/font-style:\s*normal/);
    });

    it('marks a link in running words by colour and weight, never an underline', () => {
        // Owner, 2026-12-09: nothing is underlined. Colour alone is not enough
        // (WCAG 1.4.1), so the link is heavier than the words around it.
        const link = ruleBody(TRUST_BASE_CSS, '.tr-link') ?? '';
        expect(link).toContain('color: #B8185F');
        expect(link).toMatch(/font-weight:\s*600/);
        expect(link).toMatch(/text-decoration:\s*none/);
        expect(TRUST_BASE_CSS).not.toMatch(/text-decoration(?:-line)?:\s*underline|text-underline-offset|text-decoration-thickness/);
        // On the berry band the link takes the apricot of a heading's coloured word.
        expect(ruleBody(TRUST_BASE_CSS, '.tr-g-berry .tr-link')).toContain('color: #FFDCC6');
    });

    it('moves nothing for a reader who asked for less motion, or on paper', () => {
        let animated = 0;
        for (const file of STYLED_FILES) {
            const css = cssBlocks(readCode(file)).join('\n');
            // Every animation a file starts sits inside a no-preference block...
            const calm = mediaBlocks(css, '(prefers-reduced-motion: no-preference)').join('\n');
            const started = [...css.matchAll(/animation:\s*([a-z-]+)/g)].map((m) => m[1]).filter((name) => name !== 'none');
            for (const name of started) expect(calm, `${file}: ${name}`).toContain(`animation: ${name}`);
            // ...and print stops them all.
            if (started.length > 0) expect(mediaBlocks(css, 'print').join('\n'), file).toMatch(/animation:\s*none !important/);
            animated += started.length;
        }
        expect(animated).toBeGreaterThan(0);
        // Scroll entrances only where the browser has view timelines.
        const calm = mediaBlocks(TRUST_BASE_CSS, '(prefers-reduced-motion: no-preference)').join('\n');
        expect(calm).toMatch(/@supports \(animation-timeline: view\(\)\)/);
    });

    it('adds no framer-motion island', () => {
        for (const file of [...STYLED_FILES, 'app/contact/layout.tsx']) {
            expect(readCode(file), file).not.toMatch(/from ['"]framer-motion['"]/);
        }
    });
});

describe('the trust page hero', () => {
    const hero = (art: Parameters<typeof TrustHero>[0]['art']) =>
        renderToStaticMarkup(
            createElement(TrustHero, {
                id: 'probe-heading',
                heading: 'Probe',
                art,
                arch: 'blush',
            }) as ReactElement,
        );

    it('leaves its one arch out on a phone and sends a phone the smallest copy', () => {
        const html = hero({ kind: 'scene', src: '/images/berry/scenes/telehealth.webp', alt: 'A scene' });
        expect(html).toContain('<div class="trh-arch tr-g-blush" data-phone-hide="">');
        const img = /<img [^>]*>/.exec(html)?.[0] ?? '';
        expect(img).toContain('data-priority="yes"');
        expect(img).toMatch(/sizes="\(max-width: 760px\) 1px, /);
        expect(html).toContain('<h1 id="probe-heading" class="trh-h1">Probe</h1>');
        expect(html).toContain('aria-labelledby="probe-heading"');
    });

    it('centres an icon on the shared rings when it has no picture, and hides it from a screen reader', () => {
        const html = hero({ kind: 'icon', icon: createElement('svg', { 'data-probe': 'icon' }) });
        expect(html).not.toContain('<img');
        expect(html).toMatch(/<span class="be-arch-emblem" aria-hidden="true"><svg data-probe="icon"><\/svg><\/span>/);
        // The shared rule (2026-12-09): two white rings, the drawing 120 pixels at most.
        const globals = readCode('app/globals.css');
        expect(globals).toMatch(/\.be-arch-emblem::before \{ width: 64%; opacity: 0\.9; \}/);
        expect(globals).toMatch(/\.be-arch-emblem::after \{ width: 92%; opacity: 0\.55; \}/);
        expect(globals).toMatch(/\.be-arch-emblem \.bi \{ width: clamp\(72px, 8vw, 120px\); height: auto; \}/);
    });

    it('rises into the main column\'s top padding exactly where the route has it', () => {
        // components/MainContent.tsx pads every route but its BARE_ROUTES by
        // 64 pixels (pt-16); a hero there pulls up by the same, so each page
        // starts the same distance under the header.
        const main = readCode('components/MainContent.tsx');
        const bare = [...(/const BARE_ROUTES = \[([^\]]*)\]/.exec(main)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
        expect(bare.length).toBeGreaterThan(10);
        expect(main).toContain("let className = 'pt-16 pb-20 md:pb-0';");
        expect(ruleBody(readCode('components/trust/TrustHero.tsx'), '.trh--pulled')).toMatch(/margin-top:\s*-64px/);
        for (const [route, file] of HERO_PAGES) {
            const tag = /<TrustHero\b[^>]*?(?=\s+heading=)/.exec(readCode(file))?.[0] ?? '';
            expect(tag, file).toContain('<TrustHero');
            const isBare = bare.some((r) => route.startsWith(r));
            expect(/\bpulled\b/.test(tag), `${route} pulled`).toBe(!isBare);
        }
    });
});

describe('/contact', () => {
    const html = renderToStaticMarkup(createElement(ContactPage) as ReactElement);

    it('keeps one H1 and its headings at their levels', () => {
        expect(headings(html, 1)).toEqual(['We\'d love to hear from you']);
        expect(headings(html, 2)).toEqual(['Quick Answers', 'Send Us a Message']);
        expect(headings(html, 3)).toEqual(['Contact Info', 'Quick Links']);
    });

    it('serves every FAQ answer under faq-answer, in the order of the FAQPage block', () => {
        const faq = jsonLd(html).find((block) => block['@type'] === 'FAQPage') as
            | { mainEntity: { name: string; acceptedAnswer: { text: string } }[] }
            | undefined;
        expect(faq).toBeDefined();
        const questions = [...html.matchAll(/<summary>([\s\S]*?)<\/summary>/g)].map((m) => text(m[1]));
        const answers = [...html.matchAll(/<p class="faq-answer">([\s\S]*?)<\/p>/g)].map((m) => text(m[1]));
        expect(questions).toEqual(faq!.mainEntity.map((q) => q.name));
        expect(answers).toEqual(faq!.mainEntity.map((q) => q.acceptedAnswer.text));
        expect(jsonLd(html).map((block) => block['@type'])).toEqual(expect.arrayContaining(['ContactPage', 'FAQPage']));
    });

    it('opens the first question and lets a phone fold them all', () => {
        const folds = [...html.matchAll(/<details\b[^>]*>/g)].map((m) => m[0]);
        expect(folds.length).toBe(6);
        folds.forEach((tag, index) => {
            expect(tag, `question ${index + 1}`).toContain('data-phone-fold=""');
            expect(/\bopen=""/.test(tag), `question ${index + 1}`).toBe(index === 0);
        });
    });

    it('keeps the form: four fields, nine subject choices and the send button', () => {
        for (const field of ['<input id="name"', '<input id="email"', '<select id="subject"', '<textarea id="message"']) {
            expect(html).toContain(field);
        }
        expect([...html.matchAll(/<option value="[^"]*">/g)].length).toBe(9);
        expect(html).toMatch(/<button type="submit" class="tr-btn ct-submit">[\s\S]*Send Message<\/button>/);
    });

    it('keeps the support address and the quick links in their order', () => {
        expect(html).toContain(`href="mailto:${brand.email.support}"`);
        const links = /<h3 class="tr-h3">Quick Links<\/h3>([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
        expect([...links.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(['/faq', '/post-job', '/pricing', '/about', '/terms', '/privacy']);
    });

    it('jumps only to places on the page', () => {
        const jumps = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
        expect(jumps).toEqual(['contact-form', 'quick-answers']);
        for (const id of jumps) expect(html).toContain(`id="${id}"`);
    });

    it('leads with the telehealth scene in the hero, left out on a phone', () => {
        const arch = /<div class="trh-arch tr-g-blush" data-phone-hide="">([\s\S]*?)<\/section>/.exec(html)?.[1] ?? '';
        expect(arch).toContain('src="/images/berry/scenes/telehealth.webp"');
        expect(arch).toContain('data-priority="yes"');
    });

    it('paints each band on a ground of its own, the last under the footer', () => {
        expectBands(html);
    });
});

describe('/testimonials', () => {
    const rows = [
        { id: 't1', employerName: 'Jane Doe', content: 'First words.', rating: 5, displayAs: 'initial', featuredAt: new Date('2026-10-01T00:00:00.000Z') },
        { id: 't2', employerName: 'Clinic Co', content: 'Second words.', rating: null, displayAs: 'anonymous', featuredAt: new Date('2026-09-01T00:00:00.000Z') },
        { id: 't3', employerName: 'Sam Roe', content: 'Third words.', rating: 4, displayAs: 'full', featuredAt: new Date('2026-08-01T00:00:00.000Z') },
    ];
    const render = async () => {
        prismaMock.employerTestimonial.findMany.mockResolvedValue(rows);
        return renderToStaticMarkup((await TestimonialsPage()) as ReactElement);
    };

    it('shows every approved quote in order, the newest across the band, each with its consented name', async () => {
        const html = await render();
        const figures = [...html.matchAll(/<figure class="([^"]+)">([\s\S]*?)<\/figure>/g)];
        expect(figures.map((m) => text(/<blockquote>([\s\S]*?)<\/blockquote>/.exec(m[2])?.[1] ?? ''))).toEqual(
            rows.map((r) => `“${r.content}”`),
        );
        expect(figures.map((m) => m[1].split(' ').includes('tt-quote--lead'))).toEqual([true, false, false]);
        figures.forEach((m, index) => {
            expect(text(/<span class="tt-who">([\s\S]*?)<\/span>/.exec(m[2])?.[1] ?? '')).toBe(
                formatAttribution(rows[index].employerName, rows[index].displayAs),
            );
        });
        // A rating shows only where the employer gave one.
        expect(figures.map((m) => m[2].includes('aria-label="Rated '))).toEqual([true, false, true]);
    });

    it('keeps one H1, the collection rules under their heading, and no review markup', async () => {
        const html = await render();
        expect(headings(html, 1)).toEqual(['What Hiring Teams Say']);
        expect(headings(html, 2)).toEqual(['How these are collected']);
        const rules = /<ul class="tt-rules">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
        expect([...rules.matchAll(/<li\b/g)].length).toBe(5);
        expect(jsonLd(html).map((block) => block['@type'])).toEqual(['BreadcrumbList']);
    });

    it('leads with the outpatient scene in a pulled hero', async () => {
        const html = await render();
        expect(html).toContain('<section class="trh trh--pulled" aria-labelledby="testimonials-heading">');
        const arch = /<div class="trh-arch tr-g-leaftint" data-phone-hide="">([\s\S]*?)<\/section>/.exec(html)?.[1] ?? '';
        expect(arch).toContain('src="/images/berry/scenes/outpatient.webp"');
    });

    it('paints each band on a ground of its own, the last under the footer', async () => {
        expectBands(await render());
    });
});

describe('/press', () => {
    const job = prisma.job as unknown as { count: ReturnType<typeof vi.fn>; groupBy: ReturnType<typeof vi.fn> };
    /** The global Prisma mock has no company count; /press reads one. */
    const company = prisma.company as unknown as { count: ReturnType<typeof vi.fn> };
    company.count = vi.fn();
    /** Renders the page with its live listing counts readable, or with the database down. */
    const render = async (live: boolean) => {
        if (live) job.count.mockResolvedValue(1234);
        else job.count.mockRejectedValue(new Error('database unreachable'));
        company.count.mockResolvedValue(56);
        job.groupBy.mockResolvedValue([{ state: 'Texas' }, { state: 'Ohio' }, { state: 'Maine' }]);
        return renderToStaticMarkup((await PressPage()) as ReactElement);
    };

    it('keeps one H1, its headings at their levels and its anchors', async () => {
        const html = await render(true);
        expect(headings(html, 1)).toEqual(['Press & Data Room']);
        expect(headings(html, 2)).toEqual([
            'The figures we publish',
            'What our own listings show',
            'Data reports',
            'Methodology',
            'How to cite us',
            'Brand assets',
            'Company facts',
            'Media contact',
        ]);
        expect(headings(html, 3)).toEqual(['Practice authority across the 50 states and DC']);
        for (const id of ['data', 'inventory', 'reports']) expect(html).toContain(`id="${id}"`);
    });

    it('quotes every national figure from its one source, with the source and its date', async () => {
        const html = await render(true);
        const table = /<table class="phone-stack pr-table">([\s\S]*?)<\/table>/.exec(html)?.[1] ?? '';
        const rows = [...table.matchAll(/<tr><th scope="row">[\s\S]*?<\/th>([\s\S]*?)<\/tr>/g)].map((m) => decode(m[1]));
        const stats = [
            STAT_SOURCES.npMedianWageBls,
            STAT_SOURCES.blsGrowth2035,
            STAT_SOURCES.hrsaShortagePopulation,
            STAT_SOURCES.fullPracticeStates,
        ];
        expect(rows.length).toBe(stats.length);
        rows.forEach((cells, index) => {
            const stat = stats[index];
            expect(text(/<td data-label="Value"[^>]*>([\s\S]*?)<\/td>/.exec(cells)?.[1] ?? '')).toBe(stat.formatted);
            expect(cells).toContain(`<a href="${stat.sourceUrl}" target="_blank" rel="noopener noreferrer" class="tr-link">${stat.source}</a>`);
            expect(text(/<td data-label="As of"[^>]*>([\s\S]*?)<\/td>/.exec(cells)?.[1] ?? '')).toBe(stat.asOf);
        });
    });

    it('takes the practice authority counts from the dataset', async () => {
        const html = await render(true);
        const tiles = [...html.matchAll(/<p class="pr-tile-n">([\s\S]*?)<\/p>\s*<p class="pr-tile-label">([\s\S]*?)<\/p>/g)].map((m) => [
            text(m[2]),
            Number(text(m[1])),
        ]);
        expect(tiles).toEqual([
            ['Full practice states, plus DC', getStatesByAuthority('full').filter((s) => s !== 'District of Columbia').length],
            ['Reduced practice', getStatesByAuthority('reduced').length],
            ['Restricted practice', getStatesByAuthority('restricted').length],
        ]);
    });

    it('counts the live listings, and leaves the block out when they cannot be read', async () => {
        const live = await render(true);
        const block = /<section id="inventory"[\s\S]*?<\/section>/.exec(live)?.[0] ?? '';
        expect([...block.matchAll(/<p class="pr-big-n">([\s\S]*?)<\/p>/g)].map((m) => text(m[1]))).toEqual(
            [1234, 56, 3].map((n) => n.toLocaleString()),
        );
        expect(text(block)).toContain('They describe this board only, not the national job market.');
        // A press page never quotes a placeholder: no count, no block, and the failure is logged.
        const errors = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
        const down = await render(false);
        expect(down).not.toContain('id="inventory"');
        expect(down).not.toContain('class="pr-big-n"');
        expect(errors).toHaveBeenCalled();
        errors.mockRestore();
        expectBands(down);
    });

    it('lists every report the hub lists and offers the CSV as a download', async () => {
        const html = await render(true);
        const reports = /<section id="reports"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
        const list = /<ul class="tr-rows">([\s\S]*?)<\/ul>/.exec(reports)?.[1] ?? '';
        expect([...list.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(ALL_REPORTS.map((report) => report.path));
        expect(reports).toContain(`href="${NP_PAY_CSV_PATH}" class="tr-link" download=""`);
    });

    it('keeps the five method rules, the citation, the brand files and the press address', async () => {
        const html = await render(true);
        const rules = /<ul class="pr-rules">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
        expect([...rules.matchAll(/<li\b/g)].length).toBe(5);
        expect(text(html)).toContain(`Data last verified ${STATS_LAST_REVIEWED}. ${brand.baseUrl}/salary-guide`);
        const files = [...html.matchAll(/<a [^>]*class="pr-asset\b[^"]*"[^>]*>/g)].map((m) => m[0]);
        expect(files.length).toBe(3);
        for (const tag of files) expect(tag).toContain('download=""');
        // The press address in the hero, beside the citation and in the media
        // contact band, which also names the corrections address.
        const press = `href="mailto:${brand.email.press}"`;
        expect(/<p class="trh-meta">[\s\S]*?<\/p>/.exec(html)?.[0]).toContain(press);
        expect(/<div class="pr-cite-card[\s\S]*?<\/section>/.exec(html)?.[0]).toContain(press);
        const contact = /<section id="contact"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
        expect(contact).toContain(press);
        expect(contact).toContain(`href="mailto:${brand.email.contact}"`);
        expect(jsonLd(html).map((block) => block['@type'])).toEqual(['BreadcrumbList', 'Organization']);
    });

    it('leads with the employer track drawing in a pulled hero', async () => {
        const html = await render(true);
        expect(html).toContain('<section class="trh trh--pulled" aria-labelledby="press-heading">');
        const arch = /<div class="trh-arch tr-g-apricot" data-phone-hide="">([\s\S]*?)<\/section>/.exec(html)?.[1] ?? '';
        expect(arch).toContain('src="/images/berry/steps/step-employer-track.webp"');
        expect(arch).toContain('data-priority="yes"');
    });

    it('paints each band on a ground of its own, one berry band, the last under the footer', async () => {
        const html = await render(true);
        expectBands(html);
        const list = bands(html);
        expect(list[list.length - 1]).toContain('tr-g-berry');
    });
});

describe('/editorial-policy', () => {
    const html = renderToStaticMarkup(createElement(EditorialPolicyPage) as ReactElement);

    it('keeps one H1 and its headings at their levels', () => {
        expect(headings(html, 1)).toEqual(['Editorial Policy']);
        expect(headings(html, 2)).toEqual([
            'How our pages are produced',
            'Where our numbers come from',
            'Review status',
            'Content standards',
            'Corrections',
            'Related policies',
        ]);
        expect(headings(html, 3)).toEqual([]);
    });

    it('cites every headline figure with its source and date, in a table a phone stacks', () => {
        const table = /<table class="phone-stack ep-table">([\s\S]*?)<\/table>/.exec(html)?.[1] ?? '';
        const rows = [...table.matchAll(/<tbody>([\s\S]*?)<\/tbody>/g)].flatMap((m) => [...m[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => decode(r[1])));
        const stats = [
            STAT_SOURCES.npMedianWageBls,
            STAT_SOURCES.blsGrowth2035,
            STAT_SOURCES.hrsaShortagePopulation,
            STAT_SOURCES.fullPracticeStates,
        ];
        expect(rows.length).toBe(stats.length);
        rows.forEach((cells, index) => {
            const stat = stats[index];
            expect(text(/<td data-label="Current figure"[^>]*>([\s\S]*?)<\/td>/.exec(cells)?.[1] ?? '')).toBe(stat.formatted);
            expect(cells).toContain(`<a href="${stat.sourceUrl}" target="_blank" rel="noopener noreferrer" class="tr-link">${stat.source}</a>`);
            expect(text(/<td data-label="As of"[^>]*>([\s\S]*?)<\/td>/.exec(cells)?.[1] ?? '')).toBe(stat.asOf);
        });
    });

    it('keeps the correction and press addresses and the related policies in their order', () => {
        const corrections = /<section class="tr-band tr-g-berry"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
        expect(corrections).toContain(`href="mailto:${brand.email.contact}"`);
        expect(corrections).toContain(`href="mailto:${brand.email.press}"`);
        const related = /<ul class="ep-related">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
        expect([...related.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(['/about', '/security', '/privacy', '/terms']);
        const standards = /<ul class="ep-standards">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
        expect([...standards.matchAll(/<li\b/g)].length).toBe(4);
    });

    it('leads with its icon on the shared rings, not a picture, in a pulled hero', () => {
        const hero = /<section class="trh trh--pulled" aria-labelledby="editorial-policy-heading">([\s\S]*?)<\/section>/.exec(html)?.[1] ?? '';
        expect(hero).toContain('<span class="be-arch-emblem" aria-hidden="true"><svg');
        expect(hero).not.toContain('<img');
        // Flipped: the arch on the left, the words on the right.
        expect(hero).toContain('<div class="trh-in trh-in--flip">');
        expect(hero).toContain('<div class="trh-arch tr-g-blush" data-phone-hide="">');
    });

    it('paints each band on a ground of its own, one berry band, the last under the footer', () => {
        expectBands(html);
    });
});

describe('/ai-apps', () => {
    const html = renderToStaticMarkup(createElement(AiAppsPage) as ReactElement);

    it('keeps one H1, its headings at their levels and every section id', () => {
        expect(headings(html, 1)).toEqual([`${brand.name} in Claude and ChatGPT`]);
        expect(headings(html, 2)).toEqual([
            'What it does',
            'Connect in Claude',
            'Connect in ChatGPT',
            'Signing in',
            'Applying',
            'Example prompts',
            'Tools',
            'Privacy',
            'Support',
        ]);
        expect(headings(html, 3)).toEqual([]);
        for (const id of ['what-it-does', 'connect-claude', 'connect-chatgpt', 'sign-in', 'applying', 'examples', 'tools', 'privacy', 'support']) {
            expect(html.split(`<section id="${id}"`).length - 1, id).toBe(1);
        }
    });

    it('jumps only to places on the page', () => {
        const jumps = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
        expect(jumps).toEqual(['connect-claude', 'connect-chatgpt']);
        for (const id of jumps) expect(html).toContain(`id="${id}"`);
    });

    it('gives the connector URL in both connect steps', () => {
        const urls = [...html.matchAll(/<code class="ai-url">([\s\S]*?)<\/code>/g)].map((m) => decode(m[1]));
        expect(urls).toEqual([resourceUrl('candidate'), resourceUrl('candidate')]);
        const claude = /<section id="connect-claude"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
        const chatgpt = /<section id="connect-chatgpt"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
        expect(text(claude)).toContain('a custom connector in Claude with this URL:');
        expect(text(chatgpt)).toContain('ChatGPT plans that allow custom MCP servers can');
    });

    it('lists every permission, prompt and tool, each tool with its sign-in answer', () => {
        const ticks = /<ul class="ai-ticks">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
        expect([...ticks.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1]))).toEqual(SCOPE_PERMISSIONS.candidate.map((line) => `${line}.`));
        const prompts = /<ul class="ai-prompts">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
        expect([...prompts.matchAll(/<li\b/g)].length).toBe(5);
        const table = /<table class="phone-stack ai-table">([\s\S]*?)<\/table>/.exec(html)?.[1] ?? '';
        const rows = [...table.matchAll(/<tr><td class="ai-tool">([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td data-label="Sign-in">([\s\S]*?)<\/td><\/tr>/g)].map((m) => [
            text(m[1]),
            text(m[2]),
            text(m[3]),
        ]);
        expect(rows).toEqual(CANDIDATE_ENDPOINT.tools.map((tool) => [tool.name, tool.title, tool.auth === 'required' ? 'Yes' : 'No']));
    });

    it('keeps the settings, privacy and support links', () => {
        expect(html).toContain('href="/settings?tab=account"');
        expect(html).toContain('href="/privacy#ai-apps"');
        const support = /<section id="support"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
        for (const address of [brand.email.support, brand.email.privacy, brand.email.security]) {
            expect(support).toContain(`href="mailto:${address}"`);
        }
    });

    it('leads with the apply drawing in a pulled hero', () => {
        expect(html).toContain('<section class="trh trh--pulled" aria-labelledby="ai-apps-heading">');
        const arch = /<div class="trh-arch tr-g-leaftint" data-phone-hide="">([\s\S]*?)<\/section>/.exec(html)?.[1] ?? '';
        expect(arch).toContain('src="/images/berry/steps/seeker-step3-v2.webp"');
        expect(arch).toContain('data-priority="yes"');
    });

    it('paints each band on a ground of its own, one berry band, the last under the footer', () => {
        expectBands(html);
        const list = bands(html);
        expect(list[list.length - 1]).toContain('tr-g-berry');
    });
});
