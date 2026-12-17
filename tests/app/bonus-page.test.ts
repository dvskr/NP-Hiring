/**
 * /bonus is the short address a guide prints for its readers
 * (app/bonus/page.tsx). It gathers what the site already has for them: the
 * dated 2027 rule articles, job alerts by email, a few tools, the guides
 * store and the buyer's library.
 *
 * Three rules hold it in place:
 *   1. It is reached from a guide, not from search: noindex with links
 *      followed, in no sitemap, and not disallowed in robots.txt (a crawler
 *      can only obey a noindex it may fetch).
 *   2. Every title, date and blurb is read from the place that owns it, and
 *      every link lands on a page that exists.
 *   3. It promises nothing the site does not have: no download, sheet or
 *      form to fill in, no price, no offer.
 */
import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/link', () => ({
    default: ({ href, children, ...rest }: { href: string; children?: unknown }) =>
        createElement('a', { href, ...rest }, children as never),
}));

import BonusPage, { metadata } from '@/app/bonus/page';
import { BONUS_ARTICLE_SLUGS, BONUS_COPY, BONUS_TOOL_PATHS } from '@/app/bonus/bonus-content';
import { TOOLS } from '@/app/tools/tools-registry';
import { getMdxPost } from '@/lib/blog-mdx-posts';
import { deaRuleBannerShowsOn } from '@/lib/dea-rule-banner';
import { readCode, sourceFilesUnder } from '../helpers/source';

const ROOT = process.cwd();
const html = renderToStaticMarkup(createElement(BonusPage));
/** The page as a reader sees it: tags dropped, entities decoded. */
const text = html
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
const hrefs = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((match) => match[1]);

describe('/bonus stays out of search', () => {
    it('is noindex with its links followed', () => {
        expect(metadata.robots).toEqual({ index: false, follow: true });
    });

    it('names no canonical address, so the noindex is the only signal', () => {
        expect(metadata.alternates).toBeUndefined();
    });

    it('is in no sitemap', () => {
        const sitemapSources = ['app/sitemap.ts', ...sourceFilesUnder(['app/api/sitemaps'])];
        expect(sitemapSources.length).toBeGreaterThan(3);
        for (const file of sitemapSources) {
            expect(readCode(file), file).not.toMatch(/\/bonus\b/);
        }
    });

    it('is not disallowed in robots.txt, so a crawler can read the noindex', () => {
        expect(readCode('app/robots.ts')).not.toMatch(/\/bonus\b/);
        expect(readCode('lib/crawler-policy.ts')).not.toMatch(/\/bonus\b/);
    });

    it('starts right under the header, and carries no DEA strip of its own', () => {
        const bare = readCode('components/MainContent.tsx').match(/const BARE_ROUTES = \[([^\]]*)\]/);
        expect(bare?.[1]).toContain("'/bonus'");
        expect(deaRuleBannerShowsOn('/bonus')).toBe(false);
    });
});

describe('/bonus lists what the site has', () => {
    it('opens on one H1 with no eyebrow above it, then a band for each of the four things', () => {
        expect(html.match(/<h1\b/g)).toHaveLength(1);
        expect(html).toContain(`<h1 id="bonus-heading" class="stk-h1 font-heading">${BONUS_COPY.title}</h1>`);
        expect(html.indexOf('class="stk-eyebrow"')).toBeGreaterThan(html.indexOf('<h1'));
        const headings = [...html.matchAll(/<h2 id="([^"]+)"[^>]*>([^<]+)<\/h2>/g)].map((match) => [match[1], match[2]]);
        expect(headings).toEqual([
            ['bonus-updates', BONUS_COPY.updates.title],
            ['bonus-alerts', BONUS_COPY.alerts.title],
            ['bonus-tools', BONUS_COPY.tools.title],
            ['bonus-guides', BONUS_COPY.guides.title],
        ]);
    });

    it('never puts two bands of the same ground next to each other', () => {
        const grounds = [...html.matchAll(/class="stk-stage stk-stage-(\w+)"/g)].map((match) => match[1]);
        expect(grounds).toHaveLength(5);
        grounds.slice(1).forEach((ground, index) => expect(ground, `band ${index + 2}`).not.toBe(grounds[index]));
    });

    it('lists each 2027 rule article by its own title, with the day of its last review', () => {
        const day = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
        expect(BONUS_ARTICLE_SLUGS.length).toBeGreaterThanOrEqual(2);
        for (const slug of BONUS_ARTICLE_SLUGS) {
            const post = getMdxPost(slug);
            expect(post, slug).not.toBeNull();
            expect(fs.existsSync(path.join(ROOT, 'content/blog', `${slug}.mdx`)), slug).toBe(true);
            expect(hrefs).toContain(`/blog/${slug}`);
            expect(text).toContain(post!.title);
            expect(post!.reviewed_at, slug).not.toBeNull();
            expect(text).toContain(`Reviewed ${day.format(new Date(post!.reviewed_at!))}`);
        }
        // The dates on the page today, so a change to either file shows up here.
        expect(text).toContain('Reviewed December 15, 2026');
        expect(text).toContain('Reviewed December 2, 2026');
    });

    it('lists job seeker tools only, worded as the registry words them, and counts the whole set', () => {
        expect(BONUS_TOOL_PATHS.length).toBeGreaterThanOrEqual(3);
        for (const toolPath of BONUS_TOOL_PATHS) {
            const tool = TOOLS.find((entry) => entry.path === toolPath);
            expect(tool, toolPath).toBeDefined();
            expect(tool!.audience, toolPath).toBe('seeker');
            expect(fs.existsSync(path.join(ROOT, 'app', toolPath, 'page.tsx')), toolPath).toBe(true);
            expect(hrefs).toContain(toolPath);
            expect(text).toContain(tool!.title);
            expect(text).toContain(tool!.blurb);
        }
        expect(hrefs).toContain('/tools');
        expect(text).toContain(`All ${TOOLS.length} free tools`);
    });

    it('links the plain job alert form, the guides store and the buyer library', () => {
        expect(hrefs).toContain('/job-alerts');
        expect(hrefs).toContain('/guides');
        expect(hrefs).toContain('/guides/library');
        expect(text).toContain(BONUS_COPY.alerts.action);
        expect(text).toContain(BONUS_COPY.guides.library.desc);
        for (const page of ['app/job-alerts/page.tsx', 'app/guides/page.tsx', 'app/guides/library/page.tsx', 'app/tools/page.tsx']) {
            expect(fs.existsSync(path.join(ROOT, page)), page).toBe(true);
        }
    });

    it('links only pages of this site, each one listed above', () => {
        const allowed = new Set<string>([
            '/job-alerts',
            '/guides',
            '/guides/library',
            '/tools',
            ...BONUS_ARTICLE_SLUGS.map((slug) => `/blog/${slug}`),
            ...BONUS_TOOL_PATHS,
        ]);
        expect(hrefs.length).toBe(allowed.size);
        for (const href of hrefs) expect(allowed.has(href), href).toBe(true);
    });
});

describe('/bonus promises nothing the site does not have', () => {
    // The page's own lines. Article descriptions and tool blurbs belong to
    // their own files and are held to their own tests.
    const ownLines = JSON.stringify(BONUS_COPY);

    it('offers no download, sheet or form to fill in', () => {
        for (const source of [ownLines, readCode('app/bonus/page.tsx'), String(metadata.description), String(metadata.title)]) {
            expect(source).not.toMatch(/spreadsheet|template|editable|worksheet|checklist|google sheet|excel|printable/i);
        }
    });

    it('names no price, discount, guarantee or refund', () => {
        expect(ownLines).not.toMatch(/\$\d|\d\s?%|discount|coupon|promo|guarantee|refund|money back/i);
        expect(text).not.toMatch(/discount|coupon|guarantee|refund|money back/i);
    });

    it('calls only the tools and the job alerts free', () => {
        const withFree = Object.entries(BONUS_COPY)
            .filter(([, value]) => /\bfree\b/i.test(JSON.stringify(value)))
            .map(([key]) => key);
        expect(withFree).toEqual(['alerts', 'tools']);
    });

    it('prints no reader quote, rating or review markup', () => {
        expect(html).not.toMatch(/application\/ld\+json|aggregateRating|itemprop|★|stars?\b/i);
        expect(html).not.toContain('<blockquote');
    });

    it('keeps the house style: no dash, no underline, no eyebrow above the H1', () => {
        expect(ownLines).not.toMatch(/[\u2013\u2014]| - /);
        expect(readCode('app/bonus/page.tsx')).not.toMatch(/underline/);
    });
});
