/**
 * /scope-of-practice answer first (2026-12-03): the first text under the H1
 * is a 40 to 60 word answer whose counts are counted from the practice
 * authority dataset, an at-a-glance table counts the jurisdictions per AANP
 * tier and per compact status from the same rows, the section headings ask
 * the questions people search, and the People Also Ask question "Can an NP
 * prescribe in a different state?" joins the one FAQ array that feeds both
 * the visible FAQ and the FAQPage JSON-LD.
 *
 * Top five refresh (2026-12-16): the title leads with "NP Scope of Practice
 * by State" and carries the full practice count from lib/stats-sources.ts,
 * with no year; the opening's second sentence names what the other two tiers
 * limit, by AANP's own examples; the review date moved to the refresh day.
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { brand } from '@/config/brand';
import {
    SOP_LAST_REVIEWED,
    SOP_OPENING_WORDS,
    buildSopFaqs,
    buildSopGlanceRows,
    buildSopOpening,
} from '@/components/ScopeOfPracticeData';
import { STATE_PRACTICE_AUTHORITY, getStatesByAuthority } from '@/lib/state-practice-authority';
import { LICENSE_GUIDE_NLC_ENACTED_PENDING, LICENSE_GUIDE_NLC_NON_MEMBERS } from '@/lib/blog-license-guides';
import { getAanpMapVintage } from '@/lib/full-practice-states';
import { STAT_SOURCES } from '@/lib/stats-sources';
import ScopeOfPracticePage, { metadata } from '@/app/scope-of-practice/page';

const NP = brand.niche.short;
const DASHES = /[–—]| - /;
const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Counted here from the dataset, independently of the builders. */
const DC = 'District of Columbia';
const FULL_STATES = getStatesByAuthority('full').filter((name) => name !== DC).length;
const DC_FULL = STATE_PRACTICE_AUTHORITY[DC]?.authority === 'full';
const REDUCED = getStatesByAuthority('reduced').length;
const RESTRICTED = getStatesByAuthority('restricted').length;
const JURISDICTIONS = Object.keys(STATE_PRACTICE_AUTHORITY);
const PENDING = JURISDICTIONS.filter((name) => LICENSE_GUIDE_NLC_ENACTED_PENDING.has(name)).length;
const NON_MEMBERS = JURISDICTIONS.filter((name) => LICENSE_GUIDE_NLC_NON_MEMBERS.has(name) && !LICENSE_GUIDE_NLC_ENACTED_PENDING.has(name)).length;
const MEMBERS = JURISDICTIONS.length - PENDING - NON_MEMBERS;

describe('the opening', () => {
    const opening = buildSopOpening();

    it('is 40 to 60 words in house style', () => {
        expect(words(opening)).toBeGreaterThanOrEqual(SOP_OPENING_WORDS.min);
        expect(words(opening)).toBeLessThanOrEqual(SOP_OPENING_WORDS.max);
        expect(opening).not.toMatch(DASHES);
        expect(opening).not.toMatch(/\b(we|our|us)\b/i);
    });

    it('states every count as the dataset counts it, with the map vintage', () => {
        const full = DC_FULL ? `${FULL_STATES} states plus the District of Columbia` : `${FULL_STATES} states`;
        expect(opening.startsWith(`AANP classifies ${full} as Full Practice for ${NP}s, ${REDUCED} states as Reduced Practice and ${RESTRICTED} as Restricted Practice (map updated ${getAanpMapVintage()}).`)).toBe(true);
        expect(FULL_STATES + (DC_FULL ? 1 : 0) + REDUCED + RESTRICTED).toBe(JURISDICTIONS.length);
    });

    it('top five refresh: names what the other tiers limit, by example, never as a rule for every state', () => {
        // The searches about restrictions and supervision by state get their
        // answer in the opening, in AANP's own examples and hedged as examples.
        expect(opening).toContain('the other tiers limit practice, for example through collaborative agreements or supervision.');
        expect(opening).toContain('in many states after a transition period');
        expect(opening).not.toMatch(/physician|require[sd]?\b|must\b|career[- ]long/i);
    });
});

describe('the title and description', () => {
    const title = (metadata.title as { absolute: string }).absolute;

    it('lead with the searched phrase and carry the stats-sources count, with no year', () => {
        expect(title.startsWith(`${NP} Scope of Practice by State: `)).toBe(true);
        expect(title).toContain(`${STAT_SOURCES.fullPracticeStates.value} Full Practice States`);
        expect(title).not.toMatch(/\b20\d\d\b/);
        expect(title.length).toBeLessThanOrEqual(60);
        expect(String(metadata.description)).toContain(`AANP classifies ${STAT_SOURCES.fullPracticeStates.formatted} as Full Practice for ${NP}s, ${REDUCED} as Reduced and ${RESTRICTED} as Restricted.`);
        expect(String(metadata.description).length).toBeLessThanOrEqual(155);
    });

    it('the Article headline is the title', () => {
        const html = renderToStaticMarkup(React.createElement(ScopeOfPracticePage));
        const article = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
            .map((match) => JSON.parse(match[1].replace(/\\u003c/g, '<').replace(/\\u003e/g, '>')))
            .find((graph) => graph['@type'] === 'Article');
        expect(article.headline).toBe(title);
    });
});

describe('the at-a-glance table', () => {
    it('counts the tiers and the compact statuses from the rows', () => {
        const rows = new Map(buildSopGlanceRows().map((row) => [row.label, row.value]));
        expect(rows.get('Full Practice (AANP)')).toBe(DC_FULL ? `${FULL_STATES} states plus the District of Columbia` : `${FULL_STATES} states`);
        expect(rows.get('Reduced Practice (AANP)')).toBe(`${REDUCED} states`);
        expect(rows.get('Restricted Practice (AANP)')).toBe(`${RESTRICTED} states`);
        const compact = rows.get('Nurse Licensure Compact (NCSBN)') ?? '';
        expect(compact.startsWith(`${MEMBERS} members, `)).toBe(true);
        expect(compact).toContain(`${PENDING} ${PENDING === 1 ? 'jurisdiction' : 'jurisdictions'} enacted with implementation pending`);
        expect(compact).toContain(`${NON_MEMBERS} ${NON_MEMBERS === 1 ? 'jurisdiction' : 'jurisdictions'} not members`);
    });
});

describe('the rendered page', () => {
    const html = renderToStaticMarkup(React.createElement(ScopeOfPracticePage));

    it('puts the opening first under the H1', () => {
        const afterH1 = html.slice(html.indexOf('</h1>') + '</h1>'.length);
        expect(afterH1.trimStart().startsWith('<p data-answer-first="scope-of-practice"')).toBe(true);
        expect(afterH1).toContain(buildSopOpening().replace(/'/g, '&#x27;'));
    });

    it('asks its section headings as questions', () => {
        const h2s = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((match) => match[1].replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").trim());
        expect(h2s).toEqual(expect.arrayContaining([
            'Which states have full practice authority?',
            'What do full, reduced and restricted practice mean?',
            `What is the ${NP} scope of practice in each state?`,
            `Can an ${NP} practice or prescribe in another state?`,
            `What does each state require of ${NP}s?`,
        ]));
    });

    it('renders the at-a-glance table and its sources', () => {
        expect(html).toContain(`${NP} practice authority at a glance`);
        for (const row of buildSopGlanceRows()) expect(html).toContain(`>${row.label}</th>`);
        expect(html).toContain('Sources: AANP State Practice Environment map, updated');
    });

    it('answers the People Also Ask question in the visible FAQ and the FAQPage JSON-LD alike', () => {
        const faq = buildSopFaqs().find((entry) => entry.question === `Can an ${NP} practice or prescribe in another state?`);
        expect(faq).toBeDefined();
        expect(faq!.answer.startsWith("Only with that state's own APRN license.")).toBe(true);
        expect(faq!.answer).not.toMatch(DASHES);
        const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
            .map((match) => JSON.parse(match[1].replace(/\\u003c/g, '<').replace(/\\u003e/g, '>')))
            .find((graph) => graph['@type'] === 'FAQPage');
        expect(ld.mainEntity.map((q: { name: string }) => q.name)).toContain(faq!.question);
    });

    it('shows the review date it carries in Article.dateModified', () => {
        expect(SOP_LAST_REVIEWED).toBe('2026-12-16');
        expect(html).toContain('Last reviewed: December 16, 2026');
        expect(html).toContain('"dateModified":"2026-12-16"');
    });
});
