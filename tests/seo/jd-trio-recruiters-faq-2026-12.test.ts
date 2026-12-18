/**
 * Rank #1 build B16 (2026-12-04): the job description trio and the
 * recruiters question on /for-employers.
 *
 *   1. One page per search. Three pages used to open their titles with
 *      "Nurse Practitioner Job Description" (the guide, the template library
 *      and the generator). Now only the guide does ("... and Duties"); the
 *      library leads with its count and the generator with "NP".
 *   2. The guide opens with the duties BLS lists for the role, in BLS's own
 *      words and order, with the source, the page's own modified date and the
 *      day it was read.
 *   3. /for-employers answers "Are there recruiters for nurse practitioners?"
 *      in its FAQ and its FAQPage JSON-LD (one array), and the visible answer
 *      links the employer directory.
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Metadata } from 'next';
import { brand } from '@/config/brand';
import {
    BLS_APRN_DUTIES,
    BLS_APRN_DUTIES_LEAD,
    BLS_APRN_DUTIES_URL,
    DUTIES_PAGE_MODIFIED,
    DUTIES_READ_ON,
} from '@/lib/bls-aprn-duties';
import { RECRUITERS_FAQ } from '@/app/for-employers/for-employers-copy';
import JobDescriptionGuidePage, { metadata as guideMetadata } from '@/app/for-employers/resources/job-description-guide/page';
import { metadata as templatesMetadata } from '@/app/for-employers/resources/job-description-templates/page';
import { metadata as generatorMetadata } from '@/app/tools/job-description-generator/page';
import * as templatePage from '@/app/for-employers/resources/job-description-templates/[id]/page';
import * as employersPage from '@/app/for-employers/page';

// The two async server components on /for-employers read the database; the
// page is rendered around them.
vi.mock('@/components/FeaturedTestimonials', () => ({ default: () => null }));
vi.mock('@/components/tools/EmployerBenchmarkWidget', () => ({ default: () => null }));

const COLD_IMPORT_TIMEOUT_MS = 30_000;
const SEARCH_PHRASE = `${brand.niche.long} Job Description`;
/** The page part of a title; the layout appends " | {brand}". */
const TITLE_PAGE_PART_MAX = 48;

const decode = (html: string): string =>
    html
        .replace(/&quot;/g, '"')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&ldquo;|&rdquo;|&#8220;|&#8221;/g, '"')
        .replace(/&amp;/g, '&');

const text = (html: string): string => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function longDate(iso: string): string {
    return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

describe('one page per "nurse practitioner job description" search', () => {
    it('only the guide opens its title with the phrase', async () => {
        const templateTitles: string[] = [];
        for (const { id } of templatePage.generateStaticParams()) {
            const meta: Metadata = await templatePage.generateMetadata({ params: Promise.resolve({ id }) });
            templateTitles.push(String(meta.title));
        }
        expect(templateTitles.length).toBeGreaterThan(0);
        const titles = [String(guideMetadata.title), String(templatesMetadata.title), String(generatorMetadata.title), ...templateTitles];
        const owners = titles.filter((title) => title.startsWith(SEARCH_PHRASE));
        expect(owners).toEqual([`${SEARCH_PHRASE} and Duties`]);
    }, COLD_IMPORT_TIMEOUT_MS);

    it('the guide, library and generator titles fit the page part budget', () => {
        for (const title of [guideMetadata.title, templatesMetadata.title, generatorMetadata.title].map(String)) {
            expect(title.length, title).toBeLessThanOrEqual(TITLE_PAGE_PART_MAX);
            expect(title, title).not.toContain(brand.name);
        }
        expect(String(generatorMetadata.title)).toBe(`${brand.niche.short} Job Description Generator`);
    });

    it('the guide description fits 155 characters and names the duties', () => {
        const description = String(guideMetadata.description);
        expect(description.length).toBeLessThanOrEqual(155);
        expect(description).toMatch(/duties/);
    });
});

describe('the guide opens with the duties BLS lists', () => {
    const html = renderToStaticMarkup(React.createElement(JobDescriptionGuidePage));
    const start = html.indexOf('id="duties"');
    const section = html.slice(start, html.indexOf('</div>', html.indexOf('</ul>', start)) + 6);
    const anatomy = html.indexOf('The Anatomy of a Strong');

    it('puts the duties heading before the nine-section anatomy', () => {
        expect(start).toBeGreaterThan(-1);
        expect(anatomy).toBeGreaterThan(start);
        expect(html).toMatch(new RegExp(`<h2[^>]*>${brand.niche.long} Duties</h2>`));
    });

    it("prints BLS's lead-in and every duty, in BLS's order", () => {
        const sectionText = text(section);
        expect(sectionText).toContain(BLS_APRN_DUTIES_LEAD);
        const items = [...section.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((match) => text(match[1]));
        expect(items).toEqual([...BLS_APRN_DUTIES]);
        expect(BLS_APRN_DUTIES).toHaveLength(12);
    });

    it('cites the handbook page, with its modified date and the day it was read', () => {
        expect(BLS_APRN_DUTIES_URL).toMatch(/^https:\/\/www\.bls\.gov\/ooh\//);
        expect(html).toContain(`href="${BLS_APRN_DUTIES_URL}"`);
        const all = text(html);
        expect(all).toContain(`last modified ${longDate(DUTIES_PAGE_MODIFIED)}, read ${longDate(DUTIES_READ_ON)}`);
        expect(DUTIES_READ_ON >= DUTIES_PAGE_MODIFIED).toBe(true);
    });

    it('links the scope of practice rules, since states set what an NP may do alone', () => {
        expect(section).toContain('href="/scope-of-practice"');
    });

    it('the Article JSON-LD carries the review day', () => {
        const article = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
            .map((match) => JSON.parse(match[1]) as Record<string, unknown>)
            .find((block) => block['@type'] === 'Article');
        expect(article?.dateModified).toBe('2026-12-04');
    });

    it('carries no dash as punctuation', () => {
        expect(text(section)).not.toMatch(/[–—]|\s-\s/);
    });
});

describe('/for-employers answers the recruiters question', () => {
    it('in the FAQPage JSON-LD and the visible FAQ, with a link to the employer directory', async () => {
        const html = renderToStaticMarkup(await employersPage.default());
        const faqPage = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
            .map((match) => JSON.parse(match[1]) as Record<string, unknown>)
            .find((block) => block['@type'] === 'FAQPage');
        const entities = (faqPage?.mainEntity ?? []) as Array<{ name: string; acceptedAnswer: { text: string } }>;
        const entry = entities.find((entity) => entity.name === RECRUITERS_FAQ.q);
        expect(entry?.acceptedAnswer.text).toBe(RECRUITERS_FAQ.a);
        expect(RECRUITERS_FAQ.q).toBe(`Are there recruiters for ${brand.niche.descriptor}s?`);

        // The visible questions come after their heading (sentence case since
        // the 2026-12-16 redesign), so this finds the question there and not
        // in the JSON-LD.
        const faqHeading = html.search(/Frequently asked questions/i);
        expect(faqHeading).toBeGreaterThan(-1);
        const summary = html.indexOf(RECRUITERS_FAQ.q, faqHeading);
        expect(summary).toBeGreaterThan(-1);
        const answer = html.slice(summary, html.indexOf('</details>', summary));
        expect(answer).toContain(`href="${RECRUITERS_FAQ.link.href}"`);
        expect(RECRUITERS_FAQ.link.href).toBe('/companies');
    }, COLD_IMPORT_TIMEOUT_MS);

    it('says the board is a job board, not a recruiter, and states no figure', () => {
        expect(RECRUITERS_FAQ.a).toMatch(/is not a recruiter: it is a job board/);
        expect(RECRUITERS_FAQ.a).not.toMatch(/\d/);
        expect(RECRUITERS_FAQ.a).not.toMatch(/[–—]|\s-\s/);
    });
});
