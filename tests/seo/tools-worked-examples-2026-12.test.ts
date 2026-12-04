/**
 * Rank #1 build B17 (2026-12-04): the tools pages answer without JavaScript,
 * and the llms files list every tool.
 *
 *   1. /tools/wrvu-calculator prints the CMS 2026 work RVUs for office visits
 *      (99202 to 99205, 99212 to 99215) in the server HTML, from the
 *      calculator's own table, with a worked example computed from it and the
 *      CMS file it was checked against. The calculator itself is mocked away
 *      here, so every assertion is about HTML a reader gets with no script.
 *   2. /tools/specialty-finder prints the NP tracks by population focus, the
 *      definition guide's own list, each linked to its jobs hub, beside the
 *      Consensus Model source the page cites.
 *   3. public/llms.txt and public/llms-full.txt list every tool in the tools
 *      registry.
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CMS_PFS_WRVU_SOURCE, CMS_WRVU_TABLE } from '@/components/tools/clinical-coding-models';
import { POPULATION_FOCUS_TRACKS } from '@/app/resources/what-is-a-nurse-practitioner/content';
import { TOOLS } from '@/app/tools/tools-registry';
import WrvuCalculatorPage from '@/app/tools/wrvu-calculator/page';
import SpecialtyFinderPage from '@/app/tools/specialty-finder/page';
import { CONSENSUS_MODEL_URL } from '@/app/tools/specialty-finder/specialty-finder-copy';

// The interactive parts run in the browser; the server HTML is what is tested.
vi.mock('@/components/tools/WrvuCalculatorClient', () => ({ default: () => null }));
vi.mock('@/components/tools/SpecialtyFinderQuiz', () => ({ default: () => null }));

const ROOT = process.cwd();

const decode = (html: string): string =>
    html
        .replace(/&quot;/g, '"')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&amp;/g, '&');

const text = (html: string): string =>
    decode(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();

/** Inline text of a fragment, with no padding where tags meet text. */
const inline = (html: string): string => decode(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

/**
 * The work RVUs read from CMS's CY 2026 national relative value file,
 * October release (RVU26D), on 2026-12-04. Pinned here so a change to the
 * calculator's table has to be a deliberate one, made against a new file.
 */
const CMS_2026_OFFICE_VISIT_WRVU: Readonly<Record<string, number>> = {
    '99202': 0.93,
    '99203': 1.6,
    '99204': 2.6,
    '99205': 3.5,
    '99212': 0.7,
    '99213': 1.3,
    '99214': 1.92,
    '99215': 2.8,
};

describe('/tools/wrvu-calculator: office visit work RVUs in the server HTML', () => {
    const html = renderToStaticMarkup(React.createElement(WrvuCalculatorPage));
    const start = html.indexOf('id="office-visit-wrvus"');
    const section = html.slice(start, html.indexOf('</section>', start));

    it('renders the section with no script, under its own heading', () => {
        expect(start).toBeGreaterThan(-1);
        expect(section).toMatch(/<h2[^>]*>CMS 2026 work RVUs for office visits<\/h2>/);
    });

    it('prints one row per office visit code, each with the CMS 2026 value', () => {
        const rows = [...section.matchAll(/<tr data-cpt="(\d{5})"[^>]*>([\s\S]*?)<\/tr>/g)].map((match) => ({
            cpt: match[1],
            cells: [...match[2].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((cell) => inline(cell[1])),
        }));
        expect(rows.map((row) => row.cpt)).toEqual(Object.keys(CMS_2026_OFFICE_VISIT_WRVU));
        for (const row of rows) {
            const value = CMS_2026_OFFICE_VISIT_WRVU[row.cpt];
            expect(CMS_WRVU_TABLE.find((code) => code.cpt === row.cpt)?.wrvu, row.cpt).toBe(value);
            expect(row.cells[0]).toBe(row.cpt);
            expect(['New', 'Established']).toContain(row.cells[1]);
            expect(['Straightforward', 'Low', 'Moderate', 'High']).toContain(row.cells[2]);
            expect(row.cells[3], row.cpt).toBe(value.toFixed(2));
        }
    });

    it('works its example from the same table, and the arithmetic holds', () => {
        const example = text(section).match(
            /(\d+) established patient visits coded (\d{5}) and (\d+) coded (\d{5}) counts \d+ times ([\d.]+) plus \d+ times ([\d.]+), or ([\d.]+) work RVUs\. Had those \d+ visits been coded \d{5}, they would count ([\d.]+), ([\d.]+) fewer\./,
        );
        expect(example, 'the worked example is missing').toBeTruthy();
        const [, lowVisits, lowCpt, modVisits, modCpt, lowValue, modValue, total, ifLow, fewer] = example!;
        expect(Number(lowValue)).toBe(CMS_2026_OFFICE_VISIT_WRVU[lowCpt]);
        expect(Number(modValue)).toBe(CMS_2026_OFFICE_VISIT_WRVU[modCpt]);
        const expectedTotal = Number(lowVisits) * Number(lowValue) + Number(modVisits) * Number(modValue);
        expect(total).toBe(expectedTotal.toFixed(2));
        expect(ifLow).toBe((Number(modVisits) * Number(lowValue)).toFixed(2));
        expect(fewer).toBe((Number(modVisits) * (Number(modValue) - Number(lowValue))).toFixed(2));
    });

    it('cites the CMS relative value file, with its release and check dates', () => {
        expect(CMS_PFS_WRVU_SOURCE.url).toMatch(/^https:\/\/www\.cms\.gov\/.*rvu26d$/);
        expect(section).toContain(`href="${CMS_PFS_WRVU_SOURCE.url}"`);
        expect(text(section)).toContain('released August 26, 2026, checked December 4, 2026');
    });

    it('carries no dash as punctuation', () => {
        expect(text(section)).not.toMatch(/[–—]|\s-\s/);
    });
});

describe('/tools/specialty-finder: the NP tracks by population focus', () => {
    const html = renderToStaticMarkup(React.createElement(SpecialtyFinderPage));
    const start = html.indexOf('id="population-foci"');
    const list = html.slice(start, html.indexOf('</ul>', start));

    it('lists every track the definition guide lists, each linked to its jobs hub', () => {
        expect(start).toBeGreaterThan(-1);
        expect(POPULATION_FOCUS_TRACKS.length).toBeGreaterThanOrEqual(7);
        const items = [...list.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((match) => match[1]);
        expect(items).toHaveLength(POPULATION_FOCUS_TRACKS.length);
        POPULATION_FOCUS_TRACKS.forEach((track, index) => {
            expect(inline(items[index])).toContain(`${track.abbreviation}, ${track.name}. ${track.focus}.`);
            expect(items[index]).toContain(`href="${track.link.href}"`);
            expect(track.link.href).toMatch(/^\/jobs\/[a-z-]+$/);
        });
    });

    it('sits beside the Consensus Model source the page cites', () => {
        expect(html).toContain(`href="${CONSENSUS_MODEL_URL}"`);
        expect(text(list)).toMatch(/Consensus Model/);
    });
});

describe('the llms files list every tool', () => {
    it.each(['public/llms.txt', 'public/llms-full.txt'])('%s', (file) => {
        const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
        expect(TOOLS.length).toBeGreaterThanOrEqual(20);
        const missing = TOOLS.map((tool) => tool.path).filter((toolPath) => !src.includes(`- ${toolPath}: `));
        expect(missing).toEqual([]);
    });
});
