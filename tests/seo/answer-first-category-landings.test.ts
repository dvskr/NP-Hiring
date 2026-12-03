/**
 * Answer-first category landings (SEO, AEO and GEO round 2, 2026-12-03).
 *
 * Every check runs over the real content and builders for EVERY
 * template-driven category, never one sample, and needs no database:
 *   1. the opening answer renders 40 to 60 words, carries no dash, no digit
 *      and no unreplaced role token, and names the role the H1 prints;
 *   2. it restates only its own entry: each certifying body and credential
 *      it (or the certification answer, or the at-a-glance row) names is in
 *      the entry's requirements, and the row's bodies are the ones it names;
 *   3. the role, certification and pay headings are questions, each
 *      followed by a one-sentence direct answer; the pay question is asked
 *      only where a figure answers it, and the APRN axis never gets the NP
 *      median;
 *   4. the at-a-glance rows: open positions only at the display floor, the
 *      posted median only past the gate, the BLS median labelled all-NP and
 *      absent on the APRN axis, every row with a source, the sources line
 *      listing each external source once;
 *   5. the review date is a real editorial literal, not after today;
 *   6. the People Also Ask additions to the FAQ arrays, with no
 *      specialty-level demand claim;
 *   7. the components print what the builders return, and the template
 *      renders them in answer-first order.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { COUNT_DISPLAY_FLOOR } from '@/lib/canonical-counts';
import { CATEGORY_AXES } from '@/lib/pseo/taxonomy-registry';
import {
    CATEGORY_LANDING_CONTENT,
    LANDING_NP_MEDIAN_SENTENCE,
    ROLE_TOKEN,
    type CategoryLandingContent,
} from '@/lib/pseo/category-landing-content';
import { NEW_CATEGORY_COPY, landingRole } from '@/lib/pseo/category-landing-template';
import {
    CERTIFYING_BODY_SOURCES,
    buildLandingGlance,
    buildLandingQuestions,
    renderLandingAnswer,
    roleSentence,
} from '@/lib/pseo/category-landing-answers';
import {
    ANSWER_FIRST_REVIEWED,
    ANSWER_MAX_WORDS,
    ANSWER_MIN_WORDS,
    countWords,
    formatReviewedDate,
    sourcesFromRows,
} from '@/lib/pseo/answer-first';
import { emptyListingFacts, type ListingFacts } from '@/lib/pseo/listing-facts';
import { getCategoryFaqs, type CategorySlug } from '@/lib/pseo/category-faq-data';
import type { BenchmarkRow } from '@/components/tools/benchmark-model';
import { AnswerFirst, AtAGlance } from '@/components/seo/pseo';
import { readCode } from '../helpers/source';

const ROOT = process.cwd();

/** Every app/jobs/<slug> wrapper over the shared template. */
const TEMPLATE_SLUGS = fs.readdirSync(path.join(ROOT, 'app', 'jobs'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((slug) => {
        const page = path.join(ROOT, 'app', 'jobs', slug, 'page.tsx');
        return fs.existsSync(page) && fs.readFileSync(page, 'utf8').includes('category-landing-template');
    })
    .sort();

const ENTRIES = Object.entries(CATEGORY_LANDING_CONTENT) as Array<[string, CategoryLandingContent]>;
const APRN = new Set<string>(CATEGORY_AXES.aprn);

// Dash characters spelled by code point, so this file carries neither.
const EN_DASH = String.fromCharCode(0x2013);
const EM_DASH = String.fromCharCode(0x2014);

function dashFree(text: string): boolean {
    return !text.includes(EN_DASH) && !text.includes(EM_DASH) && !/\S - \S/.test(text);
}

/** Sentence-ending stops: a full stop, question or exclamation mark before a space or the end. */
function sentenceCount(text: string): number {
    return (text.trim().match(/[.!?](?=\s|$)/g) ?? []).length;
}

const QUESTION = /^(What|How|Can|Is|Are|Do|Does|Who|Where|When|Why)\b[^?]*\?$/;

/** Certifying bodies, accreditors and credentials the editorial names. */
const CERT_TERMS = [
    'AANPCB', 'ANCC', 'AACN', 'PNCB', 'NCC', 'National Certification Corporation', 'NBCRNA', 'AMCB',
    'ONCC', 'ONCB', 'HPCC', 'COA', 'ACME', 'FNP-C', 'FNP-BC', 'AGPCNP-BC', 'AGNP-C', 'AGACNP-BC',
    'ACNPC-AG', 'CPNP-PC', 'CPNP-AC', 'NNP-BC', 'WHNP-BC', 'ENP-C', 'AOCNP', 'DCNP', 'ONP-C',
    'ACHPN', 'CANS', 'AGCNS-BC', 'ACCNS',
];

function namedTerms(text: string): string[] {
    return CERT_TERMS.filter((term) => new RegExp(`(?<![\\w-])${term.replace(/[-]/g, '\\-')}(?![\\w-])`).test(text));
}

function facts(overrides: Partial<ListingFacts> = {}): ListingFacts {
    return { ...emptyListingFacts(new Date('2026-12-03T12:00:00Z')), ...overrides };
}

const BENCHMARK: BenchmarkRow = { scope: 'National', tier: 'full', median: 128_000, p25: 112_000, p75: 141_000, postings: 30, employers: 12 };
const ROLE = (slug: string) => landingRole(slug);

// ─── 0. Coverage ─────────────────────────────────────────────────────────────

describe('coverage: every template landing has answer-first content', () => {
    it('finds the template wrappers', () => {
        expect(TEMPLATE_SLUGS.length).toBeGreaterThanOrEqual(20);
    });

    it.each(TEMPLATE_SLUGS)('%s has an entry, so its fallback (render nothing) never shows', (slug) => {
        expect(CATEGORY_LANDING_CONTENT[slug], slug).toBeDefined();
        expect(NEW_CATEGORY_COPY[slug]?.role, `${slug} role`).toBeTruthy();
    });
});

// ─── 1. The opening answer ───────────────────────────────────────────────────

describe.each(ENTRIES)('%s: the opening answer', (slug, content) => {
    const rendered = renderLandingAnswer(content, ROLE(slug));

    it(`runs ${ANSWER_MIN_WORDS} to ${ANSWER_MAX_WORDS} words once rendered`, () => {
        const words = countWords(rendered);
        expect(words, `${slug}: ${words} words`).toBeGreaterThanOrEqual(ANSWER_MIN_WORDS);
        expect(words, `${slug}: ${words} words`).toBeLessThanOrEqual(ANSWER_MAX_WORDS);
    });

    it('carries no dash, no digit and no unreplaced role token', () => {
        expect(dashFree(rendered), rendered).toBe(true);
        expect(rendered).not.toMatch(/\d/);
        expect(rendered).not.toContain(ROLE_TOKEN);
        expect(rendered).not.toMatch(/\b(?:I|we|our|us)\b/);
    });

    it('makes no market claim', () => {
        expect(rendered).not.toMatch(/\b(?:in (?:high )?demand|highest|fastest|best|every state|most employers|shortage)\b/i);
    });

    it('restates only certifying bodies and credentials its requirements name', () => {
        const requirements = content.requirements.join('\n');
        const named = [rendered, content.certificationAnswer, content.glance.certification].flatMap(namedTerms);
        for (const term of named) expect(requirements, `${slug}: ${term}`).toContain(term);
    });

    it('lists exactly the bodies its certification row names', () => {
        const rowBodies = (Object.keys(CERTIFYING_BODY_SOURCES) as Array<keyof typeof CERTIFYING_BODY_SOURCES>)
            .filter((body) => namedTerms(content.glance.certification).includes(body));
        expect([...content.glance.bodies].sort()).toEqual(rowBodies.sort());
        expect(content.glance.bodies.length).toBeGreaterThan(0);
    });

    it('the certification answer and the glance rows carry no figure or dash', () => {
        for (const text of [content.certificationAnswer, content.glance.certification, content.glance.settings]) {
            expect(text).not.toMatch(/\d/);
            expect(dashFree(text), text).toBe(true);
        }
    });
});

it('the behavioral-health entry names its role through the token, and the H1 role reaches the page', () => {
    const tokenised = ENTRIES.filter(([, content]) => content.answer.includes(ROLE_TOKEN));
    for (const [slug, content] of tokenised) {
        expect(renderLandingAnswer(content, ROLE(slug))).toContain(roleSentence(ROLE(slug)));
    }
});

it('roleSentence lowers Title Case words and keeps acronyms', () => {
    expect(roleSentence('Family Nurse Practitioner (FNP)')).toBe('family nurse practitioner (FNP)');
    expect(roleSentence("Women's Health Nurse Practitioner (WHNP)")).toBe("women's health nurse practitioner (WHNP)");
    expect(roleSentence('Adult-Gerontology Nurse Practitioner (AGNP)')).toBe('adult-gerontology nurse practitioner (AGNP)');
    expect(roleSentence('Certified Registered Nurse Anesthetist (CRNA)')).toBe('certified registered nurse anesthetist (CRNA)');
});

// ─── 3. Question headings ────────────────────────────────────────────────────

describe.each(ENTRIES)('%s: question headings and direct answers', (slug, content) => {
    const role = ROLE(slug);
    const label = NEW_CATEGORY_COPY[slug]?.label ?? slug;
    const below = buildLandingQuestions({ slug, role, label, content, benchmark: null });
    const above = buildLandingQuestions({ slug, role, label, content, benchmark: BENCHMARK });

    it('the role and certification headings are questions with a one-sentence answer', () => {
        for (const section of [below.role, below.certification]) {
            expect(section.question, slug).toMatch(QUESTION);
            expect(sentenceCount(section.answer), `${slug}: ${section.answer}`).toBe(1);
            expect(dashFree(section.answer)).toBe(true);
        }
        expect(below.role.answer).toBe(content.intro[0]);
        expect(below.role.detail).toEqual(content.intro.slice(1));
    });

    it('the pay question is asked only where a figure answers it', () => {
        expect(above.pay.asked).toBe(true);
        expect(above.pay.heading).toMatch(QUESTION);
        expect(above.pay.lead).toContain('$128K');
        expect(above.pay.lead).toContain('12 employers');
        if (APRN.has(slug)) {
            // No NP median for a role that is not an NP: below the gate there is no figure to ask about.
            expect(below.pay.asked).toBe(false);
            expect(below.pay.heading).not.toContain('?');
            expect(content.salaryNarrative.startsWith(LANDING_NP_MEDIAN_SENTENCE)).toBe(false);
        } else {
            // The narrative's first sentence, the labelled all-NP median, answers it.
            expect(below.pay.asked).toBe(true);
            expect(below.pay.heading).toMatch(QUESTION);
            expect(below.pay.lead).toBeNull();
            expect(content.salaryNarrative.startsWith(LANDING_NP_MEDIAN_SENTENCE)).toBe(true);
        }
    });
});

it('the National median sentence is labelled as all nurse practitioners and cites BLS', () => {
    expect(LANDING_NP_MEDIAN_SENTENCE).toContain('all nurse practitioners');
    expect(LANDING_NP_MEDIAN_SENTENCE).toContain(STAT_SOURCES.npMedianWageBls.formatted);
    expect(LANDING_NP_MEDIAN_SENTENCE).toContain(STAT_SOURCES.npMedianWageBls.source);
});

it('the PAA role questions belong to the categories whose intro answers them', () => {
    const asked = Object.fromEntries(ENTRIES.filter(([, c]) => c.roleQuestion).map(([slug, c]) => [slug, c.roleQuestion]));
    expect(asked).toEqual({
        'family-practice': 'What can you do with a family nurse practitioner degree?',
        'women-health': 'What can you do with a WHNP certification?',
        'acute-care': 'What can you do with an acute care nurse practitioner degree?',
        emergency: 'What can a nurse practitioner do in the ER?',
    });
});

// ─── 4. At a glance ──────────────────────────────────────────────────────────

describe.each(ENTRIES)('%s: the at-a-glance rows', (slug, content) => {
    const thin = buildLandingGlance({ slug, content, facts: facts({ total: COUNT_DISPLAY_FLOOR - 1, distinctEmployers: 2 }) });
    const full = buildLandingGlance({ slug, content, facts: facts({ total: 120, distinctEmployers: 40, benchmark: BENCHMARK }) });

    it('starts with certification and settings from the entry', () => {
        expect(thin[0]).toMatchObject({ label: 'Certification', value: content.glance.certification });
        expect(thin[1]).toMatchObject({ label: 'Typical settings', value: content.glance.settings });
        expect(thin[1].sources[0].href).toBe(`#about-${slug}`);
    });

    it('prints a live count only at the display floor and the posted median only past the gate', () => {
        expect(thin.map((row) => row.label)).not.toContain('Open positions');
        expect(thin.map((row) => row.label)).not.toContain('Median posted pay');
        expect(full.find((row) => row.label === 'Open positions')?.value).toBe('120 open positions from 40 employers');
        expect(full.find((row) => row.label === 'Median posted pay')?.value).toBe('$128K a year, across 12 employers that state an annual salary');
    });

    it('labels the BLS median as all NPs and never shows it on the APRN axis', () => {
        const bls = full.find((row) => row.sources.some((s) => s.href === STAT_SOURCES.npMedianWageBls.sourceUrl));
        if (APRN.has(slug)) {
            expect(bls).toBeUndefined();
            expect(JSON.stringify(full)).not.toContain(STAT_SOURCES.npMedianWageBls.formatted);
        } else {
            expect(bls?.label).toBe(`National median wage, all ${brand.niche.short}s`);
            expect(bls?.value).toContain(STAT_SOURCES.npMedianWageBls.formatted);
        }
    });

    it('every row names a source; the sources line lists each external source once', () => {
        for (const row of full) expect(row.sources.length, row.label).toBeGreaterThan(0);
        const line = sourcesFromRows(full);
        expect(new Set(line.map((s) => s.label)).size).toBe(line.length);
        expect(line.some((s) => s.href?.startsWith('#'))).toBe(false);
        for (const body of content.glance.bodies) {
            expect(line).toContainEqual(CERTIFYING_BODY_SOURCES[body]);
        }
        for (const source of line) {
            if (source.href) expect(source.href).toMatch(/^https:\/\//);
        }
    });
});

// ─── 5. The review date ──────────────────────────────────────────────────────

it('the review date is a real UTC day and not after today', () => {
    expect(ANSWER_FIRST_REVIEWED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const day = new Date(`${ANSWER_FIRST_REVIEWED}T00:00:00Z`);
    expect(Number.isNaN(day.getTime())).toBe(false);
    expect(ANSWER_FIRST_REVIEWED <= new Date().toISOString().slice(0, 10)).toBe(true);
});

// ─── 6. People Also Ask in the FAQ arrays ────────────────────────────────────

describe('People Also Ask additions to the category FAQ arrays', () => {
    const faqs = (category: CategorySlug, totalJobs = 7) => getCategoryFaqs({ category, totalJobs });
    const find = (category: CategorySlug, pattern: RegExp) => faqs(category).find((f) => pattern.test(f.question));

    it('pediatric and dermatology answer the demand question with national data and the live count', () => {
        for (const [category, noun] of [['pediatric', 'pediatric'], ['dermatology', 'dermatology']] as const) {
            const item = find(category, /^Is there a demand for/);
            expect(item, category).toBeDefined();
            expect(item!.answer).toContain('BLS does not publish a separate employment projection');
            expect(item!.answer).toContain(`Across all ${brand.niche.descriptor}s`);
            expect(item!.answer).toContain(STAT_SOURCES.blsGrowth2035.formatted);
            expect(item!.answer).toContain(STAT_SOURCES.blsGrowth2035.source);
            expect(item!.answer).toContain(`currently lists 7 ${noun} positions`);
            expect(item!.answer).not.toMatch(/\b(?:in (?:high )?demand|shortage)\b/i);
        }
    });

    it('dermatology answers "Can an NP work in dermatology?" from its editorial', () => {
        const item = find('dermatology', /work in dermatology\?$/);
        expect(item?.question).toBe(`Can ${brand.niche.short === 'NP' ? 'an' : 'a'} ${brand.niche.short} work in dermatology?`);
        expect(item!.answer).toMatch(/^Yes\./);
        expect(item!.answer).toContain('AANPCB or ANCC');
    });

    it("women's health compares FNP and WHNP scope without ranking them", () => {
        const item = find('women-health', /FNP or a WHNP/);
        expect(item).toBeDefined();
        expect(item!.answer).toMatch(/^Neither is better in general/);
        for (const term of ['FNP-C', 'FNP-BC', 'WHNP-BC', 'National Certification Corporation']) expect(item!.answer).toContain(term);
    });

    it('travel answers the pay and demand questions without a travel-specific figure', () => {
        const pay = find('travel', /^How much do travel/);
        expect(pay!.answer).toContain('BLS does not publish travel assignment pay separately.');
        const demand = find('travel', /^Are travel .* in demand\?$/);
        expect(demand!.answer).toContain('BLS does not publish a separate employment projection for travel assignments.');
    });

    it('every array keeps unique questions and the new-landing arrays stay at six or fewer', () => {
        for (const category of ['pediatric', 'dermatology', 'women-health', 'travel'] as CategorySlug[]) {
            const questions = faqs(category).map((f) => f.question);
            expect(new Set(questions).size, category).toBe(questions.length);
            expect(questions.length, category).toBeLessThanOrEqual(6);
        }
    });
});

// ─── 7. Components and template wiring ───────────────────────────────────────

describe('the components print what the builders return', () => {
    const [slug, content] = ENTRIES.find(([s]) => s === 'family-practice')!;

    it('AnswerFirst prints the answer and an honest, labelled date line', () => {
        const answer = renderLandingAnswer(content, ROLE(slug));
        const dated = facts({ total: 9, recency: { total: 9, datedCount: 9, last7: 2, last30: 5, newestPostedAt: new Date('2026-12-01T15:00:00Z') } });
        const html = renderToStaticMarkup(React.createElement(AnswerFirst, { answer, facts: dated, reviewedLabel: 'Role overview reviewed' }));
        expect(html).toContain(answer);
        expect(html).toContain(`Role overview reviewed <time dateTime="${ANSWER_FIRST_REVIEWED}">${formatReviewedDate()}</time>`);
        expect(formatReviewedDate('2026-12-03')).toBe('December 3, 2026');
        expect(html).toContain('the newest was posted on <time dateTime="2026-12-01">December 1, 2026</time>');
        expect(html).not.toMatch(/updated (?:today|daily)/i);
        const undated = renderToStaticMarkup(React.createElement(AnswerFirst, { answer, facts: facts() }));
        expect(undated).toContain('Listings come from active postings.');
    });

    it('AtAGlance prints every row with its source and the sources line', () => {
        const rows = buildLandingGlance({ slug, content, facts: facts({ total: 120, distinctEmployers: 40, benchmark: BENCHMARK }) });
        const html = renderToStaticMarkup(React.createElement(AtAGlance, { id: 'glance-test', title: 'Family Practice NP jobs at a glance', rows, background: '#fff' }));
        for (const row of rows) {
            expect(html).toContain(row.label);
            expect(html).toContain(row.value.replace(/&/g, '&amp;'));
        }
        expect(html).toContain('Sources:');
        expect(html).toContain(`href="${STAT_SOURCES.npMedianWageBls.sourceUrl}"`);
        expect(html).toContain('href="https://www.aanpcert.org/"');
        expect(renderToStaticMarkup(React.createElement(AtAGlance, { id: 'x', title: 'x', rows: [], background: '#fff' }))).toBe('');
    });
});

describe('lib/pseo/category-landing-template.tsx renders answer-first order', () => {
    const code = readCode('lib/pseo/category-landing-template.tsx');

    it('the answer sits between the hero and the listings, and the glance band after the listings', () => {
        const answerAt = code.indexOf('<AnswerFirst answer={answer}');
        const listingsAt = code.indexOf('id="listings"');
        const glanceAt = code.indexOf('<AtAGlance');
        expect(answerAt).toBeGreaterThan(code.indexOf('<CategoryHero'));
        expect(answerAt).toBeGreaterThan(code.lastIndexOf('{heroDescription}'));
        expect(answerAt).toBeLessThan(listingsAt);
        expect(glanceAt).toBeGreaterThan(listingsAt);
    });

    it('the editorial headings print the builders\' questions and answers', () => {
        for (const expr of ['{questions.role.question}', '{questions.role.answer}', '{questions.certification.question}', '{questions.certification.answer}', '{questions.pay.heading}', '{questions.pay.lead}']) {
            expect(code).toContain(expr);
        }
        expect(code).not.toContain('role at a glance');
        expect(code).not.toContain('Requirements &amp; certification');
        expect(code).not.toMatch(/Why \{label\}\?/);
    });
});
