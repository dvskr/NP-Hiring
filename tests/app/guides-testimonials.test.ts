/**
 * The store's "what readers say" band (components/guides/GuideTestimonials.tsx)
 * draws lib/guides/testimonials.ts and nothing else. That list holds only real
 * buyers' words, printed with their consent, so it starts empty, and an empty
 * list must leave no trace on the store: no heading, no placeholder, no sample.
 *
 * The quotes rendered below are fixtures that exist only in this file. They
 * are worded so nobody could take one for a reader's words.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import GuideTestimonials from '@/components/guides/GuideTestimonials';
import { GUIDE_TESTIMONIALS, type GuideTestimonial } from '@/lib/guides/testimonials';
import { BUNDLES, GUIDES, getProduct } from '@/lib/guides/catalog';
import * as storePage from '@/app/guides/page';

const ROOT = process.cwd();
const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const FIXTURES: readonly GuideTestimonial[] = [
    {
        quote: 'TEST FIXTURE ONE. Not a real quote.',
        name: 'Fixture Reader',
        credentials: 'TEST-C',
        product: 'compensation-report',
        approvedOn: '2026-12-17',
    },
    {
        quote: 'TEST FIXTURE TWO. Not a real quote.',
        name: 'Second Fixture',
        product: 'complete-library',
        approvedOn: '2026-12-17',
    },
];

const render = (testimonials?: readonly GuideTestimonial[]): string =>
    renderToStaticMarkup(createElement(GuideTestimonials, testimonials ? { testimonials } : {}));

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the guides testimonials list', () => {
    it('holds only complete entries: words, a name, a product on sale and the day the buyer agreed', () => {
        for (const entry of GUIDE_TESTIMONIALS) {
            expect(entry.quote.trim().length, entry.name).toBeGreaterThan(0);
            expect(entry.name.trim().length).toBeGreaterThan(0);
            expect(getProduct(entry.product), entry.product).not.toBeNull();
            expect(entry.approvedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            expect(Number.isNaN(Date.parse(entry.approvedOn))).toBe(false);
            // No stand-in text ever ships as a reader's words.
            expect(`${entry.quote} ${entry.name}`).not.toMatch(/lorem ipsum|placeholder|test fixture|\bTODO\b|\bTBD\b/i);
        }
    });

    it('says in its own file that only real, permissioned quotes go in', () => {
        const source = read('lib/guides/testimonials.ts');
        expect(source).toContain('a real buyer');
        expect(source).toContain('agreed, in writing');
        expect(source).toMatch(/Never put a sample, a placeholder or a paraphrase here/);
    });
});

describe('the "what readers say" band', () => {
    it('renders nothing at all when the list is empty', () => {
        expect(render([])).toBe('');
    });

    it('by default draws the list on file, so it is empty for as long as the list is', () => {
        const html = render();
        expect(html === '').toBe(GUIDE_TESTIMONIALS.length === 0);
    });

    it.each(['free', 'paid'] as const)('%s: the store shows the band only when the list has an entry', (phase) => {
        vi.stubEnv('STRIPE_SECRET_KEY', phase === 'paid' ? 'sk_test_x' : '');
        vi.stubEnv('STRIPE_WEBHOOK_SECRET', phase === 'paid' ? 'whsec_x' : '');
        const html = renderToStaticMarkup(storePage.default() as ReactElement);
        expect(html.includes('id="readers-heading"')).toBe(GUIDE_TESTIMONIALS.length > 0);
        expect(/What <em>readers<\/em> say/.test(html)).toBe(GUIDE_TESTIMONIALS.length > 0);
    });

    it('the store page mounts the band between the comparison table and the questions', () => {
        const source = read('app/guides/page.tsx');
        const compare = source.indexOf('<ComparisonTable copies');
        const band = source.indexOf('<GuideTestimonials />');
        const faq = source.indexOf('aria-labelledby="faq-heading"');
        expect(compare).toBeGreaterThan(-1);
        expect(band).toBeGreaterThan(compare);
        expect(faq).toBeGreaterThan(band);
    });

    it('prints each entry as the words, the name with any credentials, and the product bought', () => {
        const html = render(FIXTURES);
        expect(html).toContain('aria-labelledby="readers-heading"');
        expect(html.match(/<figure/g)).toHaveLength(2);
        expect(html).toContain('<blockquote>TEST FIXTURE ONE. Not a real quote.</blockquote>');
        expect(html).toContain('Fixture Reader, TEST-C');
        expect(html).toContain(`Bought ${GUIDES['compensation-report'].title}`);
        expect(html).toContain('Second Fixture</span>');
        expect(html).toContain(`Bought ${BUNDLES['complete-library'].title}`);
        // The day the buyer agreed is the record of consent, not copy.
        expect(html).not.toContain('2026-12-17');
    });

    it('carries no star rating and no review structured data', () => {
        const html = render(FIXTURES);
        expect(html).not.toMatch(/ld\+json|itemprop|itemtype|schema\.org/i);
        expect(html).not.toMatch(/rating|\bstars?\b|★|☆/i);
        const source = read('components/guides/GuideTestimonials.tsx') + read('lib/guides/testimonials.ts');
        expect(source).not.toMatch(/AggregateRating|ratingValue|reviewRating|"@type"/);
    });
});
