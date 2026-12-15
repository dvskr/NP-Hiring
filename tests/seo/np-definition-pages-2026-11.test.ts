/**
 * The two definition guides shipped 2026-11-23:
 *   /resources/what-is-a-nurse-practitioner  ("what is a nurse practitioner", "np meaning", "dnp vs np")
 *   /resources/np-vs-pa                      ("np vs pa", "nurse practitioner vs physician assistant")
 *
 * Every check reads the rendered page or the data it renders, never the
 * source text's shape:
 *   1. metadata fits the SERP: title page part <= 48 (the root layout adds
 *      " | NP Hiring"), description <= 155, self canonical, the /api/og card
 *   2. the quick answer is the first thing under the H1 and runs 40 to 60 words
 *   3. the FAQPage JSON-LD is the visible FAQ, question for question
 *   4. Article and BreadcrumbList JSON-LD carry the organization and the page date
 *   5. no copy carries an em dash, an en dash, a spaced hyphen, "best" or "#1"
 *   6. every number the copy prints comes from lib/stats-sources.ts or from a
 *      figure registered with a source the page lists
 *   7. every internal link resolves to a route under app/ (a blog link to its post)
 *   8. NP figures follow lib/stats-sources.ts (a changed figure reaches the copy)
 *   9. the hand-verified figures share the stats-sources vintage and add up
 *  10. the new files add no reference-niche copy
 *  11. the salary build additions (2026-11-25): the NP vs PA state pay table
 *      matches the BLS state module row for row, its counts match the rows,
 *      the RN median is the same release as the NP median, and the new FAQs
 *      are there
 *  12. the answer pages (2026-12-07): /resources/np-vs-rn, /resources/dnp-vs-np,
 *      /resources/np-license-by-state and /resources/np-certification-renewal
 *      pass every check above, and each pins what it is for: the NP vs RN state
 *      table matches the BLS rows, the DNP page prints no pay figure of its
 *      own, the license hub lists every state guide and board from the
 *      registry, and every renewal figure cites its own board
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Metadata } from 'next';
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { PSYCH_SPECIALTY_SLUG } from '@/lib/pseo/taxonomy-registry';
import { editorialSchemaFields } from '@/components/EditorialByline';
import * as whatIsRoute from '@/app/resources/what-is-a-nurse-practitioner/page';
import * as npVsPaRoute from '@/app/resources/np-vs-pa/page';
import * as npVsDoctorRoute from '@/app/resources/np-vs-doctor/page';
import * as npVsRnRoute from '@/app/resources/np-vs-rn/page';
import * as dnpVsNpRoute from '@/app/resources/dnp-vs-np/page';
import * as npLicenseByStateRoute from '@/app/resources/np-license-by-state/page';
import * as npCertificationRenewalRoute from '@/app/resources/np-certification-renewal/page';
import { WHAT_IS_A_NURSE_PRACTITIONER } from '@/app/resources/what-is-a-nurse-practitioner/content';
import { NP_VS_PA } from '@/app/resources/np-vs-pa/content';
import { NP_VS_DOCTOR } from '@/app/resources/np-vs-doctor/content';
import { NP_VS_RN } from '@/app/resources/np-vs-rn/content';
import { DNP_VS_NP } from '@/app/resources/dnp-vs-np/content';
import { NP_LICENSE_BY_STATE } from '@/app/resources/np-license-by-state/content';
import { NP_CERTIFICATION_RENEWAL } from '@/app/resources/np-certification-renewal/content';
import {
    ANSWER_FACTS_READ_ON,
    ANSWER_SOURCES,
    APRN_ROLE_MEDIANS,
    NLC_JURISDICTIONS,
    RN_STATE_API_CROSSCHECK,
} from '@/app/resources/what-is-a-nurse-practitioner/answer-facts';
import { LICENSE_GUIDE_SLUG_REGEX } from '@/config/niche/content-map';
import { LICENSE_GUIDE_STATES, NLC_ROSTER_VERIFIED_AT, getLicenseGuideState, nlcTableLabel } from '@/lib/blog-license-guides';
import { getAuthorityLabel, getStatesByAuthority } from '@/lib/state-practice-authority';
import * as npJobBoardsRoute from '@/app/resources/nurse-practitioner-job-boards/page';
import { NP_JOB_BOARDS } from '@/app/resources/nurse-practitioner-job-boards/content';
import {
    formatGuideDate,
    monthYear,
    plainText,
    serializeJsonLd,
    SITE_ORGANIZATION,
    type GuideContent,
} from '@/app/resources/what-is-a-nurse-practitioner/guide-model';
import { BLS_PROJECTIONS, FACTS_CHECKED_ON, PA_MEDIAN_WAGE, PHYSICIAN_FACTS, PRIMARY_SOURCES } from '@/app/resources/what-is-a-nurse-practitioner/verified-facts';
import {
    BLS_NATIONAL,
    BLS_NATIONAL_SOURCE_URL,
    BLS_OEWS_AS_OF,
    BLS_OEWS_READ_ON,
    BLS_PA_STATE_WAGES,
    BLS_RN_STATE_WAGES,
    BLS_STATE_SOURCE_URL,
    BLS_STATE_WAGES,
    formatBlsDollars,
} from '@/lib/salary-guide-bls-states';
import { scanNicheCopyDebt } from '../regressions/brand-leak-scan';

const ROOT = process.cwd();
const APP_DIR = path.join(ROOT, 'app');
/** First publication. */
const PUBLISHED = '2026-11-23';
/** The salary build's additions (2026-11-25): the NP vs PA state pay table, the NP vs RN section, four FAQs. */
const MODIFIED = '2026-11-25';
const GUIDE_DIRS = [
    'app/resources/what-is-a-nurse-practitioner/',
    'app/resources/np-vs-pa/',
    'app/resources/np-vs-doctor/',
    'app/resources/np-vs-rn/',
    'app/resources/dnp-vs-np/',
    'app/resources/np-license-by-state/',
    'app/resources/np-certification-renewal/',
    'app/resources/nurse-practitioner-job-boards/',
];
/** The four answer pages of 2026-12-07: each published and last changed that day. */
const ANSWER_PAGE_DATES = { published: '2026-12-07', modified: '2026-12-07' } as const;
/** The answer pages the top five refresh retitled: published 2026-12-07, last changed 2026-12-16. */
const REFRESHED_ANSWER_PAGE_DATES = { published: '2026-12-07', modified: '2026-12-16' } as const;

interface GuideCase {
    readonly name: string;
    readonly guide: GuideContent;
    readonly route: { default: () => React.ReactElement; metadata: Metadata; revalidate: number | false };
    readonly requiredLinks: readonly string[];
    /** Article.datePublished and dateModified; the first two guides share the 2026-11 dates. */
    readonly dates?: { readonly published: string; readonly modified: string };
    /** The read dates the sources note must name, when they are not the 2026-11 pair. */
    readonly noteDays?: readonly string[];
}

const CASES: readonly GuideCase[] = [
    {
        name: 'what-is-a-nurse-practitioner',
        guide: WHAT_IS_A_NURSE_PRACTITIONER,
        route: whatIsRoute,
        requiredLinks: [
            '/resources/np-vs-pa',
            '/blog/how-to-become-a-nurse-practitioner',
            '/blog/fnp-certification-aanp-vs-ancc',
            '/blog/what-is-an-aprn',
            '/scope-of-practice',
            '/resources/fpa-guide',
            '/jobs/family-practice',
            '/jobs/adult-gerontology',
            '/jobs/acute-care',
            '/jobs/pediatric',
            '/jobs/psychiatric-mental-health',
            '/jobs/women-health',
            '/jobs/neonatal',
            '/jobs/remote',
            '/jobs/telehealth',
            '/jobs/hospital',
            '/jobs/primary-care',
            '/salary-guide',
            '/jobs',
        ],
    },
    {
        name: 'np-vs-pa',
        guide: NP_VS_PA,
        route: npVsPaRoute,
        requiredLinks: ['/resources/what-is-a-nurse-practitioner', '/scope-of-practice', '/jobs'],
    },
    {
        name: 'np-vs-doctor',
        guide: NP_VS_DOCTOR,
        route: npVsDoctorRoute,
        requiredLinks: ['/resources/what-is-a-nurse-practitioner', '/resources/np-vs-pa', '/scope-of-practice', '/resources/fpa-guide', '/salary-guide', '/jobs'],
        dates: { published: '2026-12-04', modified: '2026-12-04' },
    },
    {
        name: 'np-vs-rn',
        guide: NP_VS_RN,
        route: npVsRnRoute,
        requiredLinks: [
            '/resources/what-is-a-nurse-practitioner',
            '/resources/dnp-vs-np',
            '/resources/np-license-by-state',
            '/resources/np-certification-renewal',
            '/blog/aprn-compact-states',
            '/scope-of-practice',
            '/salary-guide',
            '/jobs',
        ],
        dates: REFRESHED_ANSWER_PAGE_DATES,
        noteDays: [BLS_OEWS_READ_ON, ANSWER_FACTS_READ_ON],
    },
    {
        name: 'dnp-vs-np',
        guide: DNP_VS_NP,
        route: dnpVsNpRoute,
        requiredLinks: [
            '/resources/np-vs-rn',
            '/resources/np-vs-doctor',
            '/resources/np-license-by-state',
            '/resources/np-certification-renewal',
            '/resources/fpa-guide',
            '/salary-guide',
        ],
        dates: REFRESHED_ANSWER_PAGE_DATES,
        noteDays: [ANSWER_FACTS_READ_ON],
    },
    {
        name: 'np-license-by-state',
        guide: NP_LICENSE_BY_STATE,
        route: npLicenseByStateRoute,
        requiredLinks: [
            '/resources/np-vs-rn',
            '/resources/dnp-vs-np',
            '/resources/np-certification-renewal',
            '/blog/aprn-compact-states',
            '/scope-of-practice',
        ],
        dates: ANSWER_PAGE_DATES,
        noteDays: [ANSWER_FACTS_READ_ON, NLC_ROSTER_VERIFIED_AT],
    },
    {
        name: 'np-certification-renewal',
        guide: NP_CERTIFICATION_RENEWAL,
        route: npCertificationRenewalRoute,
        requiredLinks: ['/resources/np-license-by-state', '/blog/np-certification-overview', '/blog/np-ceu-requirements-by-state'],
        dates: ANSWER_PAGE_DATES,
        noteDays: [ANSWER_FACTS_READ_ON],
    },
    {
        name: 'nurse-practitioner-job-boards',
        guide: NP_JOB_BOARDS,
        route: npJobBoardsRoute,
        requiredLinks: ['/jobs', '/salary-guide', '/job-alerts', '/compare/np-hiring-vs-indeed', '/compare/np-hiring-vs-aanp-jobcenter', '/compare/np-hiring-vs-enp-network', '/pricing'],
        dates: { published: '2026-12-04', modified: '2026-12-04' },
    },
];

/** The answer pages, for the checks only they carry: the four published on 2026-12-07, refreshed or not. */
const ANSWER_CASES = CASES.filter((item) => item.dates?.published === ANSWER_PAGE_DATES.published);

// ─── Helpers ─────────────────────────────────────────────────────────────────

const render = (route: GuideCase['route']): string => renderToStaticMarkup(React.createElement(route.default));

const decode = (html: string): string =>
    html
        .replace(/&quot;/g, '"')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&');

/** The text a reader sees: scripts and styles dropped, tags to spaces, entities decoded. */
const visibleText = (html: string): string =>
    decode(
        html
            .replace(/<script[\s\S]*?<\/script>/g, ' ')
            .replace(/<style[\s\S]*?<\/style>/g, ' ')
            .replace(/<[^>]+>/g, ' '),
    )
        .replace(/\s+/g, ' ')
        .trim();

/** Inline text of a fragment, with no padding where tags meet text. */
const inlineText = (html: string): string => decode(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

const jsonLdBlocks = (html: string): Array<Record<string, unknown>> =>
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
        (match) => JSON.parse(match[1]) as Record<string, unknown>,
    );

const ldOfType = (html: string, type: string): Record<string, unknown> => {
    const found = jsonLdBlocks(html).filter((block) => block['@type'] === type);
    expect(found, `${type} JSON-LD blocks`).toHaveLength(1);
    return found[0];
};

/** Keys whose values are addresses or switches, not copy. */
const NON_COPY_KEYS = new Set(['href', 'url', 'sourceUrl', 'path', 'id', 'icon', 'heroTone', 'heroIcon', 'kind', 'datePublished', 'dateModified', 'figures']);

/** Every copy string in a guide's data: what the page, its metadata and its JSON-LD print. */
function copyStrings(value: unknown, key = ''): string[] {
    if (NON_COPY_KEYS.has(key)) return [];
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.flatMap((item) => copyStrings(item));
    if (value && typeof value === 'object') {
        return Object.entries(value).flatMap(([childKey, child]) => copyStrings(child, childKey));
    }
    return [];
}

/** Every href in a guide's data. */
function dataHrefs(value: unknown): string[] {
    if (Array.isArray(value)) return value.flatMap(dataHrefs);
    if (value && typeof value === 'object') {
        return Object.entries(value).flatMap(([key, child]) =>
            key === 'href' && typeof child === 'string' ? [child] : dataHrefs(child),
        );
    }
    return [];
}

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const NUMBER_WORD = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi;

const numberTokens = (text: string): string[] => (text.match(NUMBER) ?? []).map((token) => token.replace(/,/g, ''));
const numberWords = (text: string): string[] => (text.match(NUMBER_WORD) ?? []).map((word) => word.toLowerCase());

/** Numbers the copy may print: stats-sources figures and vintages, registered figures, the page date. */
function allowedNumbers(guide: GuideContent): { tokens: Set<string>; words: Set<string> } {
    const stats = Object.values(STAT_SOURCES).flatMap((stat) => [stat.formatted, stat.value, stat.source, stat.asOf, monthYear(stat.asOf)]);
    const dates = [guide.datePublished, guide.dateModified, formatGuideDate(guide.dateModified)];
    const figures = guide.figures.map((figure) => figure.text);
    return {
        tokens: new Set([...stats, ...dates, ...figures].flatMap(numberTokens)),
        words: new Set(figures.flatMap(numberWords)),
    };
}

const PAGE_FILES = ['page.tsx', 'page.ts', 'page.jsx', 'page.js', 'page.mdx'];

/** True when an internal path resolves to a page under app/, a dynamic segment standing in for any value. */
function routeExists(pathname: string): boolean {
    const segments = pathname.split('/').filter(Boolean);
    let dir = APP_DIR;
    for (const segment of segments) {
        const literal = path.join(dir, segment);
        if (fs.existsSync(literal) && fs.statSync(literal).isDirectory()) {
            dir = literal;
            continue;
        }
        const dynamic = fs.readdirSync(dir, { withFileTypes: true }).find((entry) => entry.isDirectory() && /^\[.+\]$/.test(entry.name));
        if (!dynamic) return false;
        dir = path.join(dir, dynamic.name);
    }
    if (!PAGE_FILES.some((file) => fs.existsSync(path.join(dir, file)))) return false;
    // A blog link must also name a post the site serves from code: an MDX
    // post, or a state license guide the guide registry generates.
    if (segments[0] === 'blog' && segments.length === 2) {
        const licenseGuide = segments[1].match(LICENSE_GUIDE_SLUG_REGEX);
        if (licenseGuide) return getLicenseGuideState(licenseGuide[1]) !== null;
        return fs.existsSync(path.join(ROOT, 'content', 'blog', `${segments[1]}.mdx`));
    }
    return true;
}

// ─── 1. Metadata ─────────────────────────────────────────────────────────────

describe.each(CASES)('$name: metadata', ({ guide, route }) => {
    const { metadata } = route;

    it('the title page part fits in 48 characters, so the full title fits in 60', () => {
        expect(typeof metadata.title).toBe('string');
        const title = metadata.title as string;
        expect(title).toBe(guide.title);
        expect(title.length).toBeLessThanOrEqual(48);
        expect(`${title} | ${brand.name}`.length).toBeLessThanOrEqual(60);
        expect(title).not.toContain(brand.name);
    });

    it('the description fits in 155 characters', () => {
        expect(metadata.description).toBe(guide.description);
        expect((metadata.description ?? '').length).toBeLessThanOrEqual(155);
        expect((metadata.description ?? '').length).toBeGreaterThan(70);
    });

    it('the canonical is the page itself on the brand domain', () => {
        expect(metadata.alternates?.canonical).toBe(`${brand.baseUrl}${guide.path}`);
        expect(metadata.openGraph?.url).toBe(`${brand.baseUrl}${guide.path}`);
    });

    it('the share image is the board\'s own /api/og page card', () => {
        const images = metadata.openGraph?.images as Array<{ url: string; width: number; height: number }>;
        expect(images).toHaveLength(1);
        const card = new URL(images[0].url);
        expect(card.origin).toBe(brand.baseUrl);
        expect(card.pathname).toBe('/api/og');
        expect(card.searchParams.get('type')).toBe('page');
        expect(card.searchParams.get('title')).toBe(guide.ogTitle);
        expect([images[0].width, images[0].height]).toEqual([1200, 630]);
    });

    it('renders statically: a static revalidate and a page that takes no props', () => {
        expect(route.revalidate).toBe(false);
        expect(route.default.length).toBe(0);
    });
});

// ─── 2 to 4. The rendered page and its structured data ──────────────────────

describe.each(CASES)('$name: the rendered page', ({ guide, route, dates, name, noteDays }) => {
    const html = render(route);

    it('has one H1, and the quick answer is the first thing under it', () => {
        expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
        const afterH1 = html.slice(html.indexOf('</h1>') + '</h1>'.length);
        expect(visibleText(afterH1).startsWith(guide.quickAnswer)).toBe(true);
    });

    it('the quick answer runs 40 to 60 words', () => {
        const words = guide.quickAnswer.trim().split(/\s+/).length;
        expect(words).toBeGreaterThanOrEqual(40);
        expect(words).toBeLessThanOrEqual(60);
    });

    it('the FAQPage JSON-LD is the visible FAQ, question for question', () => {
        const data = guide.faqs.map((faq) => ({ question: faq.question, answer: plainText(faq.answer) }));
        const faqPage = ldOfType(html, 'FAQPage');
        const marked = (faqPage.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>).map((entity) => ({
            question: entity.name,
            answer: entity.acceptedAnswer.text,
        }));
        const questions = [...html.matchAll(/<h3[^>]*data-faq-question[^>]*>([\s\S]*?)<\/h3>/g)].map((match) => inlineText(match[1]));
        const answers = [...html.matchAll(/<p[^>]*data-faq-answer[^>]*>([\s\S]*?)<\/p>/g)].map((match) => inlineText(match[1]));
        const visible = questions.map((question, index) => ({ question, answer: answers[index] }));

        // Salary build 2026-11: up to 9, for the questions readers ask beside
        // the core ones (NP vs PA: 9, what-is: 8).
        expect(data.length).toBeGreaterThanOrEqual(5);
        expect(data.length).toBeLessThanOrEqual(9);
        expect(marked).toEqual(data);
        expect(visible).toEqual(data);
    });

    it('the Article JSON-LD names the organization and carries the page date', () => {
        const article = ldOfType(html, 'Article');
        const organization = {
            '@type': 'Organization',
            '@id': `${brand.baseUrl}/#organization`,
            name: brand.name,
            url: brand.baseUrl,
        };
        expect(SITE_ORGANIZATION).toEqual(organization);
        expect(article.publisher).toEqual(organization);
        // The Organization until a real author is configured (brand.editorial.author).
        expect(article.author).toEqual(editorialSchemaFields().author ?? organization);
        expect(article.headline).toBe(guide.title);
        expect(article.description).toBe(guide.description);
        expect(article.datePublished).toBe(dates?.published ?? PUBLISHED);
        expect(article.dateModified).toBe(dates?.modified ?? MODIFIED);
        expect(guide.datePublished <= guide.dateModified).toBe(true);
        expect(article.mainEntityOfPage).toEqual({ '@type': 'WebPage', '@id': `${brand.baseUrl}${guide.path}` });
    });

    it('shows the update date the Article JSON-LD carries', () => {
        expect(html).toContain(`Updated <time datetime="${guide.dateModified}">${formatGuideDate(guide.dateModified)}</time>`.replace('datetime', html.includes('dateTime=') ? 'dateTime' : 'datetime'));
    });

    it('the sources note names the day each kind of figure was checked', () => {
        // The BLS wages were read when the generator ran, everything else on
        // FACTS_CHECKED_ON: the note must not claim one date for both.
        // np-vs-doctor prints no state wage table, so it has no state file read date.
        // The answer pages name their own read dates (noteDays).
        if (noteDays) {
            for (const day of noteDays) expect(guide.sourcesNote).toContain(formatGuideDate(day));
            return;
        }
        if (name !== 'np-vs-doctor' && name !== 'nurse-practitioner-job-boards') expect(guide.sourcesNote).toContain(formatGuideDate(BLS_OEWS_READ_ON));
        if (name !== 'nurse-practitioner-job-boards') expect(guide.sourcesNote).toContain(formatGuideDate(FACTS_CHECKED_ON));
    });

    it('the BreadcrumbList ends at the page', () => {
        const crumbs = ldOfType(html, 'BreadcrumbList').itemListElement as Array<{ name: string; item: string; position: number }>;
        expect(crumbs.map((crumb) => crumb.item)).toEqual([brand.baseUrl, `${brand.baseUrl}/resources`, `${brand.baseUrl}${guide.path}`]);
        expect(crumbs.map((crumb) => crumb.position)).toEqual([1, 2, 3]);
        expect(crumbs[2].name).toBe(guide.crumb);
    });

    it('no JSON-LD block carries a raw angle bracket', () => {
        for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
            expect(match[1]).not.toMatch(/[<>]/);
        }
    });
});

describe('the JSON-LD serializer', () => {
    it('escapes < and > so a value can never close the script element', () => {
        const serialized = serializeJsonLd({ text: '</script><img src=x>' });
        expect(serialized).not.toMatch(/[<>]/);
        expect(JSON.parse(serialized)).toEqual({ text: '</script><img src=x>' });
    });
});

// ─── 5. Copy rules ───────────────────────────────────────────────────────────

const FORBIDDEN_COPY: ReadonlyArray<[RegExp, string]> = [
    [/—/, 'em dash'],
    [/–/, 'en dash'],
    [/ - /, 'spaced hyphen'],
    [/\bbest\b/i, 'the word "best"'],
    [/#1\b/, '"#1"'],
];

describe.each(CASES)('$name: copy rules', ({ guide, route }) => {
    it('no copy string carries an em dash, an en dash, a spaced hyphen, "best" or "#1"', () => {
        const texts = [...copyStrings(guide), visibleText(render(route))];
        const hits = texts.flatMap((text) =>
            FORBIDDEN_COPY.filter(([pattern]) => pattern.test(text)).map(([, rule]) => `${rule}: ${text.slice(0, 120)}`),
        );
        expect(hits).toEqual([]);
    });
});

// ─── 6. Numbers ──────────────────────────────────────────────────────────────

describe.each(CASES)('$name: every number has a source', ({ guide, route }) => {
    const sourceUrls = new Set(guide.sources.map((source) => source.url));
    const copy = copyStrings(guide);

    it('every number the copy prints comes from lib/stats-sources.ts or a registered figure', () => {
        const { tokens, words } = allowedNumbers(guide);
        const texts = [...copy, visibleText(render(route))];
        const unsourced = texts.flatMap((text) => [
            ...numberTokens(text).filter((token) => !tokens.has(token)).map((token) => `${token} in: ${text.slice(0, 100)}`),
            ...numberWords(text).filter((word) => !words.has(word)).map((word) => `"${word}" in: ${text.slice(0, 100)}`),
        ]);
        expect(unsourced).toEqual([]);
    });

    it('every registered figure cites a source the page lists, and the copy prints it', () => {
        for (const figure of guide.figures) {
            expect(sourceUrls.has(figure.sourceUrl), `${figure.text}: ${figure.sourceUrl} is not in the sources list`).toBe(true);
            expect(copy.some((text) => text.includes(figure.text)), `${figure.text} (${figure.claim}) is registered but never printed`).toBe(true);
        }
    });

    it('every stats-sources figure the page cites lists its source', () => {
        for (const stat of Object.values(STAT_SOURCES)) {
            if (copy.some((text) => text.includes(stat.formatted))) {
                expect(sourceUrls.has(stat.sourceUrl), `${stat.formatted}: ${stat.sourceUrl}`).toBe(true);
            }
        }
    });

    it('every source is an https URL, listed once', () => {
        expect(sourceUrls.size).toBe(guide.sources.length);
        for (const url of sourceUrls) expect(new URL(url).protocol).toBe('https:');
    });
});

// ─── 7. Links ────────────────────────────────────────────────────────────────

describe.each(CASES)('$name: links', ({ guide, route, requiredLinks }) => {
    const html = render(route);
    const renderedHrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => decode(match[1]));
    const internal = [...new Set([...dataHrefs(guide), ...renderedHrefs])].filter((href) => href.startsWith('/') && !href.startsWith('//'));

    it('every internal href resolves to a route under app/', () => {
        const broken = internal.filter((href) => !routeExists(href.split(/[?#]/)[0]));
        expect(broken).toEqual([]);
    });

    it('every in-page anchor points at an element on the page', () => {
        const anchors = [...new Set([...dataHrefs(guide), ...renderedHrefs].filter((href) => href.startsWith('#')))];
        for (const anchor of anchors) expect(html, anchor).toContain(`id="${anchor.slice(1)}"`);
    });

    it('links the pages and hubs it is meant to', () => {
        for (const href of requiredLinks) expect(internal, href).toContain(href);
    });
});

describe('what-is-a-nurse-practitioner: the population foci', () => {
    const html = render(whatIsRoute);

    it('derives the behavioral health track from the taxonomy registry', () => {
        expect(PSYCH_SPECIALTY_SLUG).toBe('psychiatric-mental-health');
        expect(html).toContain('>PMHNP</p>');
        expect(html).toContain('Psychiatric Mental Health Nurse Practitioner');
        expect(html).toContain('href="/jobs/psychiatric-mental-health"');
        expect(visibleText(html)).toContain('psychiatric mental health (PMHNP-BC)');
    });

    it('covers the sub-questions readers ask, each in its own H2', () => {
        const headings = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((match) => inlineText(match[1]));
        for (const topic of [/Stand For/, /Do\?$/, /vs Physician vs Physician Assistant/, /vs Registered Nurse$/, /Become/, /Certify/, /Practice Authority/, /Population Foci/, /Make\?/, /Job Outlook/, /Work\?/, /^DNP vs NP/, /Frequently Asked Questions/, /^Sources$/]) {
            expect(headings.some((heading) => topic.test(heading)), String(topic)).toBe(true);
        }
    });
});

describe('np-vs-pa: the side by side table', () => {
    it('compares the rows readers ask about', () => {
        const table = NP_VS_PA.sections.flatMap((section) => section.blocks).find((block) => block.kind === 'table');
        expect(table?.kind).toBe('table');
        const labels = table && table.kind === 'table' ? table.rows.map((row) => row.label) : [];
        for (const label of [/^Education model$/, /^Degree and program length$/, /^Clinical hours$/, /^Certifying body and exam$/, /^Recertification$/, /^Practice authority$/, /^Specialty flexibility$/, /^Median pay/, /^Projected growth/]) {
            expect(labels.some((row) => label.test(row)), String(label)).toBe(true);
        }
    });
});

describe('np-vs-pa: the state pay table (salary build 2026-11)', () => {
    const NP = brand.niche.short;
    const stateTable = NP_VS_PA.sections
        .flatMap((section) => section.blocks)
        .find((block) => block.kind === 'table' && block.columns[0] === 'State');
    const rows = stateTable && stateTable.kind === 'table' ? stateTable.rows : [];

    it('lists the 50 states and DC once each, with both BLS medians as BLS printed them', () => {
        expect(rows).toHaveLength(51);
        expect(new Set(rows.map((row) => row.label))).toEqual(new Set(Object.keys(BLS_STATE_WAGES)));
        for (const row of rows) {
            const [np, pa, higher] = row.cells.map(plainText);
            const npFigure = BLS_STATE_WAGES[row.label].annualMedian;
            const paFigure = BLS_PA_STATE_WAGES[row.label].annualMedian;
            expect(np, row.label).toBe(formatBlsDollars(npFigure));
            expect(pa, row.label).toBe(formatBlsDollars(paFigure));
            const diff = (paFigure.value as number) - (npFigure.value as number);
            const gap = `$${Math.abs(diff).toLocaleString('en-US')}`;
            expect(higher, row.label).toBe(diff > 0 ? `PA by ${gap}` : diff < 0 ? `${NP} by ${gap}` : 'Equal');
        }
    });

    it('the counts the copy prints are the counts of the rows', () => {
        const npAhead = rows.filter((row) => plainText(row.cells[2]).startsWith(`${NP} by`)).length;
        const paAhead = rows.filter((row) => plainText(row.cells[2]).startsWith('PA by')).length;
        expect(npAhead + paAhead).toBeGreaterThan(0);
        const text = copyStrings(NP_VS_PA).join('\n');
        expect(text).toContain(
            paAhead >= npAhead
                ? `The PA median is higher in ${paAhead} of them and the ${NP} median in ${npAhead}`
                : `The ${NP} median is higher in ${npAhead} of them and the PA median in ${paAhead}`,
        );
        expect(text).toContain(`the ${NP} median is higher in ${npAhead} of the 50 states and DC`);
    });

    it('cites the BLS state file, and links the salary guide state table', () => {
        expect(NP_VS_PA.sources.map((source) => source.url)).toContain(BLS_STATE_SOURCE_URL);
        expect(dataHrefs(NP_VS_PA)).toContain('/salary-guide#salary-by-state');
    });

    it('answers the questions readers ask about the two roles', () => {
        const questions = NP_VS_PA.faqs.map((faq) => faq.question);
        for (const question of [`Is a PA higher than an ${NP}?`, `What can an ${NP} do that a PA cannot?`, `Is an ${NP} or PA closer to a doctor?`]) {
            expect(questions).toContain(question);
        }
    });
});

describe('what-is-a-nurse-practitioner: NP vs RN (salary build 2026-11)', () => {
    it('prints the BLS national RN median, from the same release as the NP median, as a registered figure', () => {
        expect(BLS_OEWS_AS_OF).toBe(STAT_SOURCES.npMedianWageBls.asOf);
        const rn = formatBlsDollars(BLS_NATIONAL.rn.annualMedian);
        expect(copyStrings(WHAT_IS_A_NURSE_PRACTITIONER).join('\n')).toContain(rn);
        expect(WHAT_IS_A_NURSE_PRACTITIONER.figures.find((figure) => figure.text === rn)?.sourceUrl).toBe(BLS_NATIONAL_SOURCE_URL);
    });

    it('answers whether an RN is higher than an NP, with a no', () => {
        const faq = WHAT_IS_A_NURSE_PRACTITIONER.faqs.find((item) => item.question === `Is an RN higher than a ${brand.niche.descriptor}?`);
        expect(faq, 'the RN FAQ must exist').toBeTruthy();
        expect(plainText(faq?.answer ?? [])).toMatch(/^No\. /);
    });
});

// ─── 8. NP figures follow lib/stats-sources.ts ───────────────────────────────

describe('NP figures are read from lib/stats-sources.ts, never typed', () => {
    it('a changed stats-sources figure reaches both pages, and the old one is gone', async () => {
        const real = STAT_SOURCES;
        const sentinels = {
            median: '$901,001',
            p10: '$901,002',
            p90: '$901,003',
            growth: '97%',
            fullPractice: '49 states + DC',
        };
        vi.resetModules();
        vi.doMock('@/lib/stats-sources', async (importOriginal) => {
            const actual = await importOriginal<typeof import('@/lib/stats-sources')>();
            const stats = actual.STAT_SOURCES;
            return {
                ...actual,
                STAT_SOURCES: {
                    ...stats,
                    npMedianWageBls: { ...stats.npMedianWageBls, formatted: sentinels.median },
                    salaryPercentile10: { ...stats.salaryPercentile10, formatted: sentinels.p10 },
                    salaryPercentile90: { ...stats.salaryPercentile90, formatted: sentinels.p90 },
                    blsGrowth2035: { ...stats.blsGrowth2035, formatted: sentinels.growth },
                    fullPracticeStates: { ...stats.fullPracticeStates, formatted: sentinels.fullPractice },
                },
            };
        });
        try {
            const whatIs = (await import('@/app/resources/what-is-a-nurse-practitioner/content')).WHAT_IS_A_NURSE_PRACTITIONER;
            const vsPa = (await import('@/app/resources/np-vs-pa/content')).NP_VS_PA;
            const vsRn = (await import('@/app/resources/np-vs-rn/content')).NP_VS_RN;
            const dnp = (await import('@/app/resources/dnp-vs-np/content')).DNP_VS_NP;
            const expectations: Array<[GuideContent, string[], string[]]> = [
                [
                    whatIs,
                    [sentinels.median, sentinels.p10, sentinels.p90, sentinels.growth, sentinels.fullPractice],
                    [real.npMedianWageBls.formatted, real.salaryPercentile10.formatted, real.salaryPercentile90.formatted, real.blsGrowth2035.formatted, real.fullPracticeStates.formatted],
                ],
                [
                    vsPa,
                    [sentinels.median, sentinels.growth, sentinels.fullPractice],
                    [real.npMedianWageBls.formatted, real.blsGrowth2035.formatted, real.fullPracticeStates.formatted],
                ],
                [
                    vsRn,
                    [sentinels.median, sentinels.growth, sentinels.fullPractice],
                    [real.npMedianWageBls.formatted, real.blsGrowth2035.formatted, real.fullPracticeStates.formatted],
                ],
                [dnp, [sentinels.median, sentinels.fullPractice], [real.npMedianWageBls.formatted, real.fullPracticeStates.formatted]],
            ];
            for (const [guide, present, absent] of expectations) {
                const text = copyStrings(guide).join('\n');
                for (const value of present) expect(text, `${guide.path} should print ${value}`).toContain(value);
                for (const value of absent) expect(text, `${guide.path} still prints ${value}`).not.toContain(value);
            }
        } finally {
            vi.doUnmock('@/lib/stats-sources');
            vi.resetModules();
        }
    });
});

// ─── 9. Hand-verified figures ────────────────────────────────────────────────

describe('hand-verified figures share the stats-sources vintage', () => {
    it('PA pay is from the same OEWS release as the NP median', () => {
        expect(PA_MEDIAN_WAGE.asOf).toBe(STAT_SOURCES.npMedianWageBls.asOf);
    });

    it('employment counts are from the same projections table and cycle as the NP growth rate', () => {
        expect(BLS_PROJECTIONS.sourceUrl).toBe(STAT_SOURCES.blsGrowth2035.sourceUrl);
        expect(STAT_SOURCES.blsGrowth2035.source).toContain(`${BLS_PROJECTIONS.cycle.from} to ${BLS_PROJECTIONS.cycle.to}`);
    });

    it('the projections add up, and the NP counts reproduce the stats-sources growth rate', () => {
        const n = (value: string): number => Number(value.replace(/[^\d.]/g, ''));
        const np = BLS_PROJECTIONS.nursePractitioners;
        const pa = BLS_PROJECTIONS.physicianAssistants;
        expect(n(np.jobsProjected) - n(np.jobsBase)).toBe(n(np.change));
        expect(Math.round(((n(np.jobsProjected) - n(np.jobsBase)) / n(np.jobsBase)) * 100)).toBe(Number(STAT_SOURCES.blsGrowth2035.value));
        expect(Math.round(((n(pa.jobsProjected) - n(pa.jobsBase)) / n(pa.jobsBase)) * 100)).toBe(n(pa.growth));
    });
});

// ─── 10. Niche copy ──────────────────────────────────────────────────────────

describe('the guides add no reference-niche copy', () => {
    it('no file under either guide is in the niche-copy scan', () => {
        const flagged = Object.keys(scanNicheCopyDebt({ root: ROOT })).filter((file) => GUIDE_DIRS.some((dir) => file.startsWith(dir)));
        expect(flagged).toEqual([]);
    });
});

describe('np-vs-doctor: the physician figures', () => {
    const copy = JSON.stringify(NP_VS_DOCTOR);

    it('prints the physician median exactly as BLS prints it, beside the NP median of the same release', () => {
        expect(PHYSICIAN_FACTS.medianWageAsOf).toBe(STAT_SOURCES.npMedianWageBls.asOf);
        expect(copy).toContain(PHYSICIAN_FACTS.medianWage);
        expect(copy).toContain(STAT_SOURCES.npMedianWageBls.formatted);
    });

    it('cites the BLS physicians page for every physician figure', () => {
        const urls = NP_VS_DOCTOR.sources.map((source) => source.url);
        expect(urls).toContain(PRIMARY_SOURCES.blsOohPhysicians.url);
        const physicianFigures = NP_VS_DOCTOR.figures.filter((figure) => figure.sourceUrl === PRIMARY_SOURCES.blsOohPhysicians.url);
        expect(physicianFigures.map((figure) => figure.text)).toEqual(
            expect.arrayContaining([PHYSICIAN_FACTS.medianWage, PHYSICIAN_FACTS.jobs2025, PHYSICIAN_FACTS.growth]),
        );
    });

    it('answers the People Also Ask question in its own words', () => {
        const questions = NP_VS_DOCTOR.faqs.map((faq) => faq.question);
        expect(questions).toContain('What is the difference between a nurse practitioner and a doctor?');
    });

    it('never says average or earn', () => {
        expect(copy).not.toMatch(/\b(average|earn|earns|earned|earning)\b/i);
    });
});

// ─── 12. The answer pages (2026-12-07) ───────────────────────────────────────

describe.each(ANSWER_CASES)('$name: pay wording', ({ guide, route }) => {
    it('never says average or earn', () => {
        const texts = [JSON.stringify(guide), visibleText(render(route))];
        for (const text of texts) expect(text).not.toMatch(/\b(average|earn|earns|earned|earning)\b/i);
    });
});

describe('np-vs-rn: the state pay table', () => {
    const NP = brand.niche.short;
    const stateTable = NP_VS_RN.sections
        .flatMap((section) => section.blocks)
        .find((block) => block.kind === 'table' && block.columns[0] === 'State');
    const rows = stateTable && stateTable.kind === 'table' ? stateTable.rows : [];
    const text = copyStrings(NP_VS_RN).join('\n');

    it('lists the 50 states and DC once each, with both BLS medians as BLS printed them', () => {
        expect(rows).toHaveLength(51);
        expect(new Set(rows.map((row) => row.label))).toEqual(new Set(Object.keys(BLS_STATE_WAGES)));
        for (const row of rows) {
            const [np, rn, difference] = row.cells.map(plainText);
            const npFigure = BLS_STATE_WAGES[row.label].annualMedian;
            const rnFigure = BLS_RN_STATE_WAGES[row.label].annualMedian;
            expect(np, row.label).toBe(formatBlsDollars(npFigure));
            expect(rn, row.label).toBe(formatBlsDollars(rnFigure));
            const diff = (npFigure.value as number) - (rnFigure.value as number);
            const gap = `$${Math.abs(diff).toLocaleString('en-US')}`;
            expect(difference, row.label).toBe(diff > 0 ? `${NP} higher by ${gap}` : diff < 0 ? `RN higher by ${gap}` : 'Equal');
        }
    });

    it('the counts and the states the copy names are the ones the rows give', () => {
        const npAhead = rows.filter((row) => plainText(row.cells[2]).startsWith(`${NP} higher`)).length;
        const rnAhead = rows.filter((row) => plainText(row.cells[2]).startsWith('RN higher')).map((row) => row.label);
        expect(npAhead).toBeGreaterThan(0);
        expect(text).toContain(`The ${NP} median is higher in ${npAhead} of the ${rows.length}`);
        // The pay FAQ names every state and DC where the NP median does not lead, with its last column.
        const notAhead = rows.filter((row) => !plainText(row.cells[2]).startsWith(`${NP} higher`));
        const exceptions = notAhead.map((row) => `${row.label} (${plainText(row.cells[2])})`).join(', ');
        expect(text).toContain(`the ${NP} median is higher in every state and DC${exceptions ? ` except ${exceptions}` : ''};`);
        // Every state where the RN median leads is named, with its gap, and no other.
        const named = [...text.matchAll(/the RN median is higher in ([^.;]*)/g)].flatMap((match) =>
            [...match[1].matchAll(/([A-Z][A-Za-z ]+?) \(\$[\d,]+\)/g)].map((state) => state[1]),
        );
        expect(new Set(named)).toEqual(new Set(rnAhead));
    });

    it('prints the national RN median from the same release as the NP median, and their gap', () => {
        expect(BLS_OEWS_AS_OF).toBe(STAT_SOURCES.npMedianWageBls.asOf);
        const rn = formatBlsDollars(BLS_NATIONAL.rn.annualMedian);
        const gap = `$${(Number(STAT_SOURCES.npMedianWageBls.value) - (BLS_NATIONAL.rn.annualMedian.value as number)).toLocaleString('en-US')}`;
        expect(text).toContain(rn);
        expect(text).toContain(`a gap of ${gap}`);
        expect(NP_VS_RN.figures.find((figure) => figure.text === rn)?.sourceUrl).toBe(BLS_NATIONAL_SOURCE_URL);
    });

    it('the RN re-read from the BLS API that the sources note claims is on record, for every RN row', () => {
        expect(RN_STATE_API_CROSSCHECK.mediansCompared).toBe(Object.keys(BLS_RN_STATE_WAGES).length);
        expect(RN_STATE_API_CROSSCHECK.mismatches).toBe(0);
        expect(RN_STATE_API_CROSSCHECK.record).toContain(RN_STATE_API_CROSSCHECK.readOn);
        expect(NP_VS_RN.sourcesNote).toContain(
            `state median from the BLS public data API on ${formatGuideDate(RN_STATE_API_CROSSCHECK.readOn)}`,
        );
    });

    it('answers the questions readers ask about the two roles', () => {
        const questions = NP_VS_RN.faqs.map((faq) => faq.question);
        for (const question of [`Is an ${NP} higher than an RN?`, `What does an ${NP} do that an RN does not?`, 'Does the nurse compact cover nurse practitioners?']) {
            expect(questions).toContain(question);
        }
    });

    it('top five refresh (2026-12-16): the bare search "np" reads what NP stands for first', () => {
        // Search Console shows this page for "np" alone, so the title spells
        // the abbreviation out, and the description and the quick answer
        // open with its meaning before the comparison.
        const meaning = `${NP} stands for ${brand.niche.descriptor}`;
        expect(NP_VS_RN.title.startsWith(`${NP} vs RN: `)).toBe(true);
        expect(NP_VS_RN.title).toContain(`${brand.niche.long} vs Registered Nurse`);
        expect(NP_VS_RN.description.startsWith(meaning)).toBe(true);
        expect(NP_VS_RN.quickAnswer.startsWith(`${meaning}.`)).toBe(true);
    });
});

describe('dnp-vs-np: pay by occupation, never by degree', () => {
    const text = copyStrings(DNP_VS_NP).join('\n');

    it('prints only the three BLS occupation medians as pay figures, all from the NP median release', () => {
        expect(APRN_ROLE_MEDIANS.asOf).toBe(STAT_SOURCES.npMedianWageBls.asOf);
        const dollarFigures = new Set(text.match(/\$[\d,]+/g) ?? []);
        expect(dollarFigures).toEqual(
            new Set([STAT_SOURCES.npMedianWageBls.formatted, APRN_ROLE_MEDIANS.nurseMidwives.formatted, APRN_ROLE_MEDIANS.nurseAnesthetists.formatted]),
        );
    });

    it('answers the salary question with what BLS publishes', () => {
        const faq = DNP_VS_NP.faqs.find((item) => item.question === 'How much does a DNP make?');
        expect(plainText(faq?.answer ?? [])).toMatch(/^BLS does not publish pay by degree\. /);
        expect(DNP_VS_NP.quickAnswer).toContain('no BLS figure isolates DNP salary');
    });

    it('top five refresh (2026-12-16): says what a DNP is first, and names no pay figure but the NP median', () => {
        // The searches are "dnp", "what is a dnp" and "dnp salary": the title
        // asks the first, the quick answer and description define the degree
        // first, and the one median they print is the NP median, which BLS
        // reports for the role whatever the degree.
        expect(DNP_VS_NP.title.startsWith('What Is a DNP? ')).toBe(true);
        for (const text of [DNP_VS_NP.quickAnswer, DNP_VS_NP.description]) {
            expect(text.startsWith('A DNP (Doctor of Nursing Practice) is a nursing doctorate')).toBe(true);
            expect(new Set(text.match(/\$[\d,]+/g) ?? [])).toEqual(new Set([STAT_SOURCES.npMedianWageBls.formatted]));
            expect(text).toContain(monthYear(STAT_SOURCES.npMedianWageBls.asOf));
        }
    });

    it('rests on no source that refused automated reads on the read date', () => {
        const hosts = DNP_VS_NP.sources.map((source) => new URL(source.url).hostname);
        for (const refused of ['www.aacnnursing.org', 'www.nonpf.org']) expect(hosts).not.toContain(refused);
    });
});

describe('np-license-by-state: the state guide table', () => {
    const table = NP_LICENSE_BY_STATE.sections
        .flatMap((section) => section.blocks)
        .find((block) => block.kind === 'table' && block.columns[0] === 'State');
    const rows = table && table.kind === 'table' ? table.rows : [];

    it('lists every jurisdiction in the guide registry once, with its board, tier, compact status and guide', () => {
        expect(rows.map((row) => row.label)).toEqual(LICENSE_GUIDE_STATES.map((s) => s.name));
        for (const [index, row] of rows.entries()) {
            const s = LICENSE_GUIDE_STATES[index];
            expect(row.cells[0]).toEqual([{ text: s.boardName, href: s.boardUrl }]);
            expect(plainText(row.cells[1])).toBe(getAuthorityLabel(s.authority));
            expect(plainText(row.cells[2])).toBe(nlcTableLabel(s.nlcStatus));
            expect(row.cells[3]).toEqual([{ text: `${s.name} ${brand.niche.short} license guide`, href: `/blog/${s.slug}` }]);
        }
    });

    it('the three practice environment counts it prints add up to every jurisdiction', () => {
        const text = copyStrings(NP_LICENSE_BY_STATE).join('\n');
        const reduced = getStatesByAuthority('reduced').length;
        const restricted = getStatesByAuthority('restricted').length;
        const full = getStatesByAuthority('full').length;
        expect(full + reduced + restricted).toBe(LICENSE_GUIDE_STATES.length);
        expect(text).toContain(`${STAT_SOURCES.fullPracticeStates.formatted} as Full Practice, ${reduced} states as Reduced Practice and ${restricted} as Restricted Practice`);
    });

    it('the compact count it prints is the members and pending states in the table plus the territories it names', () => {
        const text = copyStrings(NP_LICENSE_BY_STATE).join('\n');
        const inCompact = LICENSE_GUIDE_STATES.filter((s) => s.nlcStatus !== 'non-member').length;
        expect(String(inCompact + NLC_JURISDICTIONS.territories.length)).toBe(NLC_JURISDICTIONS.count);
        expect(text).toContain(`NCSBN lists ${NLC_JURISDICTIONS.count} jurisdictions in it`);
        expect(text).toContain(`plus ${NLC_JURISDICTIONS.territories.join(' and ')}.`);
    });

    it('quotes no fee: fees live in each state guide beside their source', () => {
        expect(copyStrings(NP_LICENSE_BY_STATE).join('\n')).not.toMatch(/\$\d/);
    });
});

describe('np-certification-renewal: every rule cites its own board', () => {
    const BOARD_HOSTS: ReadonlyArray<[RegExp, string]> = [
        [/\bANCC\b/, 'www.nursingworld.org'],
        [/\bAANPCB\b/, 'www.aanpcert.org'],
        [/\bNCC\b/, 'www.nccwebsite.org'],
    ];
    /** The one registered figure that is not a board rule: the day the page was read. */
    const READ_DATE = formatGuideDate(ANSWER_FACTS_READ_ON);

    it('each registered renewal figure names one board and points at that board', () => {
        const rules = NP_CERTIFICATION_RENEWAL.figures.filter((figure) => figure.text !== READ_DATE);
        expect(rules.length).toBe(NP_CERTIFICATION_RENEWAL.figures.length - 1);
        for (const figure of rules) {
            const boards = BOARD_HOSTS.filter(([pattern]) => pattern.test(figure.claim));
            expect(boards, figure.claim).toHaveLength(1);
            expect(new URL(figure.sourceUrl).hostname, figure.claim).toBe(boards[0][1]);
        }
    });

    it('cites both ANCC handbooks, so a reader on either side of the change date finds their rules', () => {
        const urls = NP_CERTIFICATION_RENEWAL.sources.map((source) => source.url);
        expect(urls).toContain(ANSWER_SOURCES.anccRenewalHandbook.url);
        expect(urls).toContain(ANSWER_SOURCES.anccRenewalHandbook2027.url);
    });
});

describe('nurse-practitioner-job-boards: every claim about another board is dated', () => {
    const table = NP_JOB_BOARDS.sections.flatMap((section) => section.blocks).find((block) => block.kind === 'table');
    const rows = table && table.kind === 'table' ? table.rows : [];

    it('lists the boards, ours first and disclosed', () => {
        expect(rows.map((row) => row.label)).toEqual([
            brand.name, 'AANP JobCenter', 'ENP Network', 'Indeed', 'LinkedIn', 'Health eCareers', 'DocCafe', 'PracticeMatch',
        ]);
        expect(plainText(NP_JOB_BOARDS.faqs[NP_JOB_BOARDS.faqs.length - 1].answer)).toContain(`${brand.name} publishes this comparison`);
    });

    it('every row names the day its own page was read in its last cell', () => {
        for (const row of rows.slice(1)) {
            const lastCell = plainText(row.cells[row.cells.length - 1]);
            expect(lastCell, row.label).toMatch(/(August 6|December 4|December 6), 2026/);
        }
    });

    it('a board whose page did not load carries no claim, only the not-read notice', () => {
        for (const row of rows.filter((r) => ['Health eCareers', 'DocCafe', 'PracticeMatch'].includes(r.label))) {
            for (const cell of row.cells.slice(0, 3)) expect(plainText(cell), row.label).toMatch(/^Not read for this page/);
        }
    });

    it('LinkedIn states only what its employer page said: no price, and no job seeker claim', () => {
        const row = rows.find((r) => r.label === 'LinkedIn');
        expect(row).toBeDefined();
        expect(plainText(row!.cells[1])).toMatch(/^Not read for this page/);
        expect(plainText(row!.cells[2])).toContain('No price is listed');
        expect(plainText(row!.cells[3])).toContain('December 6, 2026');
    });

    it('prices are the ones the sources printed', () => {
        const copy = JSON.stringify(NP_JOB_BOARDS);
        expect(copy).toContain('$399');
        expect(copy).toContain('$389');
        expect(copy).not.toMatch(/(average|earn|earns|earned|earning)/i);
    });
});
