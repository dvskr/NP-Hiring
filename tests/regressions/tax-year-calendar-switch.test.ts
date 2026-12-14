/**
 * 2027 content refresh (2026-12-14): the federal tax model holds one table
 * per tax year and picks the year by date (components/tools/federal-tax-model.ts,
 * taxModelYearFor): 2026 through December 31, 2026, 2027 from January 1, 2027.
 *
 * The model's own figures and the date rule are pinned in
 * p2-tools-calculators-models.test.ts. This file pins the pages: every page
 * that names the tax year, or computes with it, decides the year per render
 * and hands that one year to its calculator, so nothing switches early and
 * nothing is left behind.
 *
 * Every page is imported ONCE, at module load, under the real clock, and
 * rendered with the clock pinned on each side of the switch. A page that
 * chose the year in a module-scope constant would print the same year on both
 * sides, so these renders fail on it.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { brand } from '@/config/brand';
import TakeHomeCalculator from '@/components/tools/TakeHomeCalculator';
import TakeHomeCalculatorPage, {
    generateMetadata as takeHomeMetadata,
    revalidate as takeHomeRevalidate,
} from '@/app/tools/1099-vs-w2-calculator/page';
import TravelStipendCalculatorPage, { revalidate as travelRevalidate } from '@/app/tools/travel-stipend-calculator/page';
import LoanRepaymentCalculatorPage, { revalidate as loanRevalidate } from '@/app/tools/loan-repayment-calculator/page';

/** The last day the 2026 tables are in force, and the first day of the 2027 ones (noon Eastern is 17:00 UTC). */
const LAST_DAY_OF_2026 = new Date('2026-12-31T17:00:00.000Z');
const FIRST_DAY_OF_2027 = new Date('2027-01-01T17:00:00.000Z');
const SIDES = [
    { label: 'December 31, 2026', now: LAST_DAY_OF_2026, year: 2026, other: 2027, reviewed: 'July 29, 2026' },
    { label: 'January 1, 2027', now: FIRST_DAY_OF_2027, year: 2027, other: 2026, reviewed: 'December 14, 2026' },
] as const;

const html = (element: React.ReactElement): string => renderToStaticMarkup(element);

/** The visible text of rendered HTML: no scripts or styles, tags dropped, entities decoded. */
function visibleText(markup: string): string {
    return markup
        .replace(/<script[\s\S]*?<\/script>/g, ' ')
        .replace(/<style[\s\S]*?<\/style>/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ');
}

/** The JSON-LD blocks of rendered HTML, parsed. */
function jsonLdBlocks(markup: string): Array<Record<string, unknown>> {
    return [...markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
        (match) => JSON.parse(match[1]) as Record<string, unknown>,
    );
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('1099 vs W-2 calculator: one tax year per render, chosen by date', () => {
    it('re-renders hourly, so the switch needs no deploy', () => {
        expect(takeHomeRevalidate).toBe(3600);
    });

    it.each(SIDES)('on $label every line that names a tax year says $year', ({ now, year, other, reviewed }) => {
        vi.setSystemTime(now);
        const markup = html(React.createElement(TakeHomeCalculatorPage));
        const text = visibleText(markup);

        // Hero, the calculator's own label and its footnote, the method note, the FAQ.
        expect(text).toContain(`Free Tool · Tax Year ${year}`);
        expect(text).toContain(`Tax Year ${year} · Federal Model`);
        expect(text).toContain(`Federal only, tax year ${year}.`);
        expect(text).toContain(`Federal tax only, tax year ${year}:`);
        expect(text).toContain(`published federal rates for tax year ${year}`);
        expect(text).not.toMatch(new RegExp(`tax year ${other}`, 'i'));

        // Sources and review date belong to the same year's tables.
        expect(text).toContain(`IRS: ${year} inflation-adjusted brackets and standard deduction`);
        expect(text).toContain(`Social Security Administration: ${year} contribution and benefit base`);
        expect(text).not.toContain(`IRS: ${other} inflation-adjusted`);
        expect(text).toContain(reviewed);
    });

    it.each(SIDES)('on $label the JSON-LD says $year where it names a tax year', ({ now, year, other }) => {
        vi.setSystemTime(now);
        const blocks = jsonLdBlocks(html(React.createElement(TakeHomeCalculatorPage)));
        const app = blocks.find((block) => block['@type'] === 'WebApplication');
        expect(String(app?.description)).toContain(`Federal only, tax year ${year}.`);
        const faq = JSON.stringify(blocks.find((block) => block['@type'] === 'FAQPage'));
        expect(faq).toContain(`tax year ${year}`);
        expect(faq).not.toContain(`tax year ${other}`);
    });

    it.each(SIDES)('on $label the meta description says $year, built per request', ({ now, year }) => {
        vi.setSystemTime(now);
        const metadata = takeHomeMetadata();
        expect(metadata.description).toMatch(new RegExp(`Federal only, tax year ${year}\\.$`));
        expect(metadata.openGraph?.description).toBe(metadata.description);
        expect(String(metadata.description).length).toBeLessThanOrEqual(160);
        expect(metadata.alternates?.canonical).toBe(`${brand.baseUrl}/tools/1099-vs-w2-calculator`);
    });

    it('the calculator labels and computes with the year it is handed, whatever the clock says', () => {
        // A visitor's clock already in 2027 while the page still serves its 2026 render.
        vi.setSystemTime(FIRST_DAY_OF_2027);
        const with2026 = html(React.createElement(TakeHomeCalculator, { taxYear: 2026 }));
        const with2027 = html(React.createElement(TakeHomeCalculator, { taxYear: 2027 }));
        expect(visibleText(with2026)).toContain('Tax Year 2026 · Federal Model');
        expect(visibleText(with2026)).not.toMatch(/tax year 2027/i);
        expect(visibleText(with2027)).toContain('Tax Year 2027 · Federal Model');
        // With the year labels set aside, the figures still differ: each uses its own tables.
        const figures = (markup: string) => visibleText(markup).replace(/tax year 202[67]/gi, 'tax year N');
        expect(figures(with2026)).not.toBe(figures(with2027));
    });

    it('the page hands the calculator the year it printed: its figures are that year\'s', () => {
        vi.setSystemTime(LAST_DAY_OF_2026);
        const pageIn2026 = visibleText(html(React.createElement(TakeHomeCalculatorPage)));
        const calculatorIn2026 = visibleText(html(React.createElement(TakeHomeCalculator, { taxYear: 2026 })));
        expect(pageIn2026).toContain(calculatorIn2026.trim());

        vi.setSystemTime(FIRST_DAY_OF_2027);
        const pageIn2027 = visibleText(html(React.createElement(TakeHomeCalculatorPage)));
        const calculatorIn2027 = visibleText(html(React.createElement(TakeHomeCalculator, { taxYear: 2027 })));
        expect(pageIn2027).toContain(calculatorIn2027.trim());
        expect(pageIn2027).not.toContain(calculatorIn2026.trim());
    });
});

describe('travel stipend calculator: the method note names the tax year the calculator uses', () => {
    it('re-renders at least daily', () => {
        expect(travelRevalidate).toBeLessThanOrEqual(86400);
    });

    it.each(SIDES)('on $label it says TY$year', ({ now, year, other }) => {
        vi.setSystemTime(now);
        const text = visibleText(html(React.createElement(TravelStipendCalculatorPage)));
        expect(text).toContain(`statutory TY${year} federal brackets and standard deductions`);
        expect(text).not.toContain(`TY${other}`);
    });

    it('its figures move with the year', () => {
        vi.setSystemTime(LAST_DAY_OF_2026);
        const in2026 = visibleText(html(React.createElement(TravelStipendCalculatorPage)));
        vi.setSystemTime(FIRST_DAY_OF_2027);
        const in2027 = visibleText(html(React.createElement(TravelStipendCalculatorPage)));
        expect(in2026.replace(/TY2026/g, 'TYN')).not.toBe(in2027.replace(/TY2027/g, 'TYN'));
    });
});

describe('loan repayment calculator: computes with the tax year in force, and prints none', () => {
    it('re-renders at least daily', () => {
        expect(loanRevalidate).toBeLessThanOrEqual(86400);
    });

    it('renders on both sides of the switch, with different federal tax figures', () => {
        vi.setSystemTime(LAST_DAY_OF_2026);
        const in2026 = visibleText(html(React.createElement(LoanRepaymentCalculatorPage)));
        vi.setSystemTime(FIRST_DAY_OF_2027);
        const in2027 = visibleText(html(React.createElement(LoanRepaymentCalculatorPage)));
        expect(in2026.length).toBeGreaterThan(500);
        expect(in2027.length).toBeGreaterThan(500);
        expect(in2026).not.toMatch(/tax year 202\d|TY202\d/i);
        expect(in2026).not.toBe(in2027);
    });
});
