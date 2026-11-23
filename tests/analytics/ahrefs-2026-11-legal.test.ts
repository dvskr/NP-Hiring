/**
 * Ahrefs Web Analytics is disclosed where the other analytics providers are:
 * a row on the sub-processors page under its legal entity (Ahrefs Pte. Ltd.,
 * Singapore, per Ahrefs' privacy policy and DPA), an entry in the privacy
 * policy's list of service providers, the cookie banner's Analytics category,
 * the Do Not Sell page and the security page. Each describes the component as
 * it runs (tests/analytics/ahrefs-2026-11-tag.test.ts): loaded only while
 * analytics is allowed, which is on by default where no banner is shown, never
 * with GPC or DNT, no cookies, nothing from an account page or a private link.
 * The three dated pages print the day PAGE_CONTENT_DATES carries for them.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PrivacyPage from '@/app/privacy/page';
import SecurityPage from '@/app/security/page';
import SubProcessorsPage, { SUB_PROCESSORS } from '@/app/sub-processors/page';
import DoNotSellPage from '@/app/do-not-sell/page';
import { PAGE_CONTENT_DATES } from '@/app/api/sitemaps/lastmod';

/** A dash used as punctuation: an em or en dash, or a spaced hyphen. */
const DASH_PUNCTUATION = /[\u2013\u2014]| - /;

/** The day the Ahrefs copy shipped: no page that carries it may be dated earlier. */
const AHREFS_COPY_DAY = '2026-11-23';

const privacy = renderToStaticMarkup(createElement(PrivacyPage));
const security = renderToStaticMarkup(createElement(SecurityPage));
const subProcessors = renderToStaticMarkup(createElement(SubProcessorsPage));

const ahrefsRows = SUB_PROCESSORS.filter((sp) => sp.name.includes('Ahrefs'));
const row = ahrefsRows[0];

describe('sub-processors page', () => {
    it('lists Ahrefs once, under its legal entity, beside Google Analytics', () => {
        expect(ahrefsRows).toHaveLength(1);
        expect(row.name).toBe('Ahrefs Pte. Ltd. (Ahrefs Web Analytics)');
        expect(row.location).toContain('Singapore');
        expect(row.dpa).toBe('https://ahrefs.com/legal/data-processing-addendum');
        expect(row.privacyUrl).toBe('https://ahrefs.com/legal/privacy-policy');
        expect(subProcessors).toContain('Ahrefs Pte. Ltd. (Ahrefs Web Analytics)');
        const google = SUB_PROCESSORS.findIndex((sp) => sp.name.includes('Google Analytics'));
        expect(SUB_PROCESSORS.indexOf(row)).toBe(google + 1);
    });

    it('describes website analytics with no cookies, under the analytics choice, and nothing private', () => {
        expect(row.purpose).toContain('Website analytics with no cookies');
        expect(row.dataShared).toContain('Loaded only while analytics is allowed, never with a GPC or DNT signal.');
        expect(row.dataShared).toContain('Nothing is sent from account, sign-in or employer pages, from a page whose address holds a private link');
        expect(row.dataShared).toContain('no cookies or persistent identifiers');
    });

    it('claims no Standard Contractual Clauses beyond what Ahrefs offers once they are signed', () => {
        expect(row.transferMechanism).toContain('once signed');
    });

    it('uses no dash as punctuation', () => {
        for (const text of [row.name, row.purpose, row.dataShared, row.location, row.transferMechanism]) {
            expect(text).not.toMatch(DASH_PUNCTUATION);
        }
    });
});

describe('privacy policy', () => {
    const start = privacy.indexOf('<strong>Ahrefs Web Analytics:</strong>');
    const entry = privacy.slice(start, privacy.indexOf('</li>', start));

    it('names Ahrefs Web Analytics and its provider among the service providers, after Google Analytics', () => {
        expect(start).toBeGreaterThan(privacy.indexOf('<strong>Google Analytics 4:</strong>'));
        expect(entry).toContain('provided by Ahrefs Pte. Ltd. (Singapore)');
    });

    it('says when it loads, including by default where no banner is shown', () => {
        expect(entry).toContain('It loads only while analytics is allowed');
        expect(entry).toContain('once you accept analytics where a cookie banner is shown, and by default elsewhere until you turn analytics off under Cookie Settings');
        expect(entry).toContain('It never loads when your browser sends a Global Privacy Control or Do Not Track signal');
    });

    it('says what it does not do or receive', () => {
        expect(entry).toContain('It sets no cookies and uses no persistent identifier');
        expect(entry).toContain('It receives nothing from your account, sign-in or employer pages, from a search or location you type, or from a page whose address holds a private link');
    });

    it('uses no dash as punctuation', () => {
        expect(entry).not.toMatch(DASH_PUNCTUATION);
    });
});

describe('the other places analytics providers are named', () => {
    it('the cookie banner names it in the Analytics category', () => {
        const banner = fs.readFileSync(path.join(process.cwd(), 'components/CookieConsent.tsx'), 'utf8');
        const analytics = banner.match(/title="Analytics"\s+description="([^"]*)"/);
        expect(analytics?.[1]).toContain('(Google Analytics, Ahrefs Web Analytics, Vercel Speed Insights.)');
    });

    it('the Do Not Sell page counts it among the analytics that may be "sharing"', () => {
        const doNotSell = renderToStaticMarkup(createElement(DoNotSellPage));
        expect(doNotSell).toContain('Loading third-party analytics (Google Analytics, Ahrefs Web Analytics, Vercel Speed Insights) may meet the broader CPRA definition');
    });

    it('the security page says it waits for analytics consent, as Speed Insights does', () => {
        expect(security).toContain('Vercel Speed Insights and Ahrefs Web Analytics wait for the same consent.');
    });
});

describe('the dated legal pages', () => {
    const longDay = (day: string) =>
        new Date(`${day}T00:00:00.000Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

    it.each([
        ['/privacy', privacy, longDay],
        ['/sub-processors', subProcessors, (day: string) => day],
        ['/security', security, (day: string) => day],
    ] as const)('%s prints the day PAGE_CONTENT_DATES carries, no earlier than the Ahrefs copy', (pagePath, markup, format) => {
        const day = PAGE_CONTENT_DATES[pagePath];
        expect(day >= AHREFS_COPY_DAY, `${pagePath} is dated ${day}`).toBe(true);
        expect(markup).toContain(`Last updated: ${format(day)}`);
    });
});
