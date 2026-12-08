/**
 * The trust pages after their Berry Editorial pass (2026-12-08): /contact,
 * /testimonials, /press, /editorial-policy and /ai-apps.
 *
 * Pins:
 *  1. The shared parts (components/trust): one band box, the section heading
 *     size, static style blocks only, and motion with its off switches
 *     (prefers-reduced-motion and print). No framer island: the site keeps
 *     framer-motion to the four home sections its accessibility statement
 *     counts.
 *  2. The page hero (TrustHero): the shape wall is left out on a phone, and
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
] as const;

/** The trust pages that lead with TrustHero, by route. */
const HERO_PAGES: [route: string, file: string][] = [
    ['/contact', 'app/contact/page.tsx'],
    ['/testimonials', 'app/testimonials/page.tsx'],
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
        expect(ruleBody(hero, '.trh-in')).toMatch(/max-width:\s*var\(--be-band-max\)/);
    });

    it('sets a section heading in the home page size', () => {
        const h2 = ruleBody(TRUST_BASE_CSS, '.tr-h2') ?? '';
        expect(h2).toContain('font-family: var(--font-heading)');
        expect(h2).toContain('font-size: clamp(38px, 4.3vw, 66px)');
        expect(ruleBody(TRUST_BASE_CSS, '.tr-h2 em')).toMatch(/font-style:\s*normal/);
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
                round: { ground: 'apricot', icon: null },
                dot: 'leaf',
                petal: 'berry',
            }) as ReactElement,
        );

    it('leaves its picture wall out on a phone and sends a phone the smallest copy', () => {
        const html = hero({ kind: 'scene', src: '/images/berry/scenes/telehealth.webp', alt: 'A scene' });
        expect(html).toContain('<div class="trh-wall" data-phone-hide="">');
        const img = /<img [^>]*>/.exec(html)?.[0] ?? '';
        expect(img).toContain('data-priority="yes"');
        expect(img).toMatch(/sizes="\(max-width: 760px\) 1px, /);
        expect(html).toContain('<h1 id="probe-heading" class="trh-h1">Probe</h1>');
        expect(html).toContain('aria-labelledby="probe-heading"');
    });

    it('draws a large icon instead of a picture when it has none, and hides it from a screen reader', () => {
        const html = hero({ kind: 'icon', icon: createElement('svg', { 'data-probe': 'icon' }) });
        expect(html).not.toContain('<img');
        expect(html).toMatch(/<div class="trh-bigicon" aria-hidden="true"><svg data-probe="icon"><\/svg><\/div>/);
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
        const wall = /<div class="trh-wall" data-phone-hide="">([\s\S]*?)<\/section>/.exec(html)?.[1] ?? '';
        expect(wall).toContain('src="/images/berry/scenes/telehealth.webp"');
        expect(wall).toContain('data-priority="yes"');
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
        const wall = /<div class="trh-wall" data-phone-hide="">([\s\S]*?)<\/section>/.exec(html)?.[1] ?? '';
        expect(wall).toContain('src="/images/berry/scenes/outpatient.webp"');
    });

    it('paints each band on a ground of its own, the last under the footer', async () => {
        expectBands(await render());
    });
});
