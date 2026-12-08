/**
 * Answer-first hubs (SEO, AEO and GEO round 2, 2026-12-03): /jobs/remote,
 * /jobs/telehealth and /jobs/part-time, which keep their own page files.
 *
 * Pinned over the real copy and builders (lib/pseo/hub-answers.ts,
 * lib/pseo/answer-first.ts, lib/pseo/category-faq-data.ts), no database:
 *   1. each hub's opening runs 40 to 60 words with no dash, no digit and no
 *      first person;
 *   2. the band headings are questions, each answered first by a short
 *      direct answer;
 *   3. the pay answer leads with the gated median when it publishes, says
 *      BLS publishes no remote, telehealth or part-time series, and labels
 *      the national median as all nurse practitioners;
 *   4. the at-a-glance rows: how listings qualify, counts at their floors,
 *      licensure cited to NCSBN on the two remote hubs, the labelled BLS row;
 *   5. the People Also Ask questions are in each page's one FAQ array, the
 *      DEA telehealth entry is still there once, and the part-time pay
 *      answer never repeats the national sentence;
 *   6. the pages render the copy in answer-first order and link the DEA
 *      guides where prescribing comes up (comment-blanked source reads,
 *      since a page component needs a database).
 */
import { describe, it, expect } from 'vitest';
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { COUNT_DISPLAY_FLOOR } from '@/lib/canonical-counts';
import {
    ANSWER_HUB_SLUGS,
    HUB_ANSWERS,
    NCSBN_COMPACT_SOURCE,
    buildHubGlance,
    buildPartTimeFaqs,
    type AnswerHubSlug,
} from '@/lib/pseo/hub-answers';
import { ANSWER_MAX_WORDS, ANSWER_MIN_WORDS, buildHubPayAnswer, countWords, sourcesFromRows } from '@/lib/pseo/answer-first';
import { NATIONAL_MEDIAN_SENTENCE } from '@/lib/pseo/listing-narrative';
import { emptyListingFacts, type ListingFacts } from '@/lib/pseo/listing-facts';
import { getCategoryFaqs } from '@/lib/pseo/category-faq-data';
import type { BenchmarkRow } from '@/components/tools/benchmark-model';
import { readCode } from '../helpers/source';

const EN_DASH = String.fromCharCode(0x2013);
const EM_DASH = String.fromCharCode(0x2014);
const dashFree = (text: string): boolean => !text.includes(EN_DASH) && !text.includes(EM_DASH) && !/\S - \S/.test(text);
const sentences = (text: string): number => (text.trim().match(/[.!?](?=\s|$)/g) ?? []).length;
const QUESTION = /^(What|How|Can|Is|Are|Do|Does)\b[^?]*\?$/;

const NP_PROSE = brand.niche.descriptor;
const BENCHMARK: BenchmarkRow = { scope: 'National', tier: 'median', median: 131_500, p25: null, p75: null, postings: 11, employers: 6 };
const facts = (overrides: Partial<ListingFacts> = {}): ListingFacts => ({ ...emptyListingFacts(new Date('2026-12-03T12:00:00Z')), ...overrides });

const PAGE: Record<AnswerHubSlug, string> = {
    remote: 'app/jobs/remote/page.tsx',
    telehealth: 'app/jobs/telehealth/page.tsx',
    'part-time': 'app/jobs/part-time/page.tsx',
};

// ─── 1 and 2. Openings and question headings ────────────────────────────────

describe.each(ANSWER_HUB_SLUGS)('%s: the opening and the question headings', (slug) => {
    const copy = HUB_ANSWERS[slug];

    it(`the opening runs ${ANSWER_MIN_WORDS} to ${ANSWER_MAX_WORDS} words`, () => {
        const words = countWords(copy.answer);
        expect(words, `${slug}: ${words} words`).toBeGreaterThanOrEqual(ANSWER_MIN_WORDS);
        expect(words, `${slug}: ${words} words`).toBeLessThanOrEqual(ANSWER_MAX_WORDS);
    });

    it('carries no dash, no digit, no first person and no market claim', () => {
        for (const text of [copy.answer, copy.overview.answer, copy.howTo.answer, copy.qualifies]) {
            expect(dashFree(text), text).toBe(true);
            expect(text).not.toMatch(/\d/);
            expect(text).not.toMatch(/\b(?:I|we|our|us)\b/);
            expect(text).not.toMatch(/\b(?:in (?:high )?demand|highest|fastest|best|every state|most employers)\b/i);
        }
    });

    it('every band heading is a question with a short direct answer', () => {
        for (const question of [copy.overview.question, copy.howTo.question, copy.payQuestion]) {
            expect(question, slug).toMatch(QUESTION);
        }
        for (const answer of [copy.overview.answer, copy.howTo.answer]) {
            expect(sentences(answer), answer).toBeGreaterThanOrEqual(1);
            expect(sentences(answer), answer).toBeLessThanOrEqual(2);
            expect(countWords(answer), answer).toBeLessThanOrEqual(45);
        }
    });
});

it('the hubs answer the People Also Ask and Search Console questions they were given', () => {
    expect(HUB_ANSWERS.remote.howTo.question).toBe(`How can you work from home as a ${NP_PROSE}?`);
    expect(HUB_ANSWERS.telehealth.howTo.question).toBe(`How do you get into telehealth as an ${brand.niche.short}?`);
    expect(HUB_ANSWERS.telehealth.payQuestion).toBe(`How much does an ${brand.niche.short} make doing telehealth?`);
    expect(HUB_ANSWERS['part-time'].overview.question).toBe(`Can a ${NP_PROSE} work part-time?`);
    expect(HUB_ANSWERS['part-time'].overview.answer).toMatch(/^Yes\./);
    expect(HUB_ANSWERS['part-time'].answer).toContain('weekend coverage');
    expect(HUB_ANSWERS.remote.answer).toContain('work from home');
});

it('licensure is stated the way the licensure checker states it', () => {
    for (const slug of ['remote', 'telehealth'] as const) {
        expect(HUB_ANSWERS[slug].answer).toMatch(/APRN license in (?:each state|the state) where/);
    }
    expect(HUB_ANSWERS.remote.answer).toContain('the Nurse Licensure Compact covers the RN license, not the APRN license');
});

// ─── 3. The pay answer ───────────────────────────────────────────────────────

describe.each(ANSWER_HUB_SLUGS)('%s: the pay answer', (slug) => {
    const copy = HUB_ANSWERS[slug];
    const noun = `${slug} ${brand.niche.short}`;

    it('below the gate: no separate BLS series, and the national median labelled as all NPs', () => {
        const text = buildHubPayAnswer({ noun, series: copy.paySeries, benchmark: null });
        expect(text.startsWith(`BLS does not publish ${copy.paySeries} pay separately, and the national median annual wage for all ${NP_PROSE}s is ${STAT_SOURCES.npMedianWageBls.formatted} (BLS OEWS, `)).toBe(true);
        expect(text).toMatch(/\(BLS OEWS, [A-Z][a-z]+ \d{4}\)\.$/);
        expect(text.match(/\$[\d,]+K?/g)).toEqual([STAT_SOURCES.npMedianWageBls.formatted]);
    });

    it('past the gate: the posted median leads', () => {
        const text = buildHubPayAnswer({ noun, series: copy.paySeries, benchmark: BENCHMARK });
        expect(text.startsWith(`${noun.charAt(0).toUpperCase()}${noun.slice(1)} listings on ${brand.name} that state an annual salary post a median of $132K, across 6 employers.`)).toBe(true);
        expect(text).toContain(`BLS does not publish ${copy.paySeries} pay separately`);
        expect((text.match(/\$[\d,]+K?/g) ?? []).sort()).toEqual(['$132,300', '$132K'].sort());
    });
});

// ─── 4. At a glance ──────────────────────────────────────────────────────────

describe.each(ANSWER_HUB_SLUGS)('%s: the at-a-glance rows', (slug) => {
    const thin = buildHubGlance({ slug, facts: facts({ total: COUNT_DISPLAY_FLOOR - 1, distinctEmployers: 1 }) });
    const full = buildHubGlance({ slug, facts: facts({ total: 240, distinctEmployers: 3, benchmark: BENCHMARK }) });

    it('opens with how listings qualify and keeps counts behind their floors', () => {
        expect(thin[0]).toMatchObject({ label: 'How listings qualify', value: HUB_ANSWERS[slug].qualifies });
        expect(thin.map((row) => row.label)).not.toContain('Open positions');
        expect(thin.map((row) => row.label)).not.toContain('Median posted pay');
        // 240 positions print; 3 employers sit below the floor, so their clause is omitted.
        expect(full.find((row) => row.label === 'Open positions')?.value).toBe('240 open positions');
        expect(full.find((row) => row.label === 'Median posted pay')?.value).toBe('$132K a year, across 6 employers that state an annual salary');
    });

    it('cites licensure to NCSBN on the remote hubs only, and labels the BLS row', () => {
        const licensure = full.find((row) => row.label === 'Licensure');
        if (slug === 'part-time') {
            expect(licensure).toBeUndefined();
        } else {
            expect(licensure?.sources).toEqual([NCSBN_COMPACT_SOURCE]);
            expect(licensure?.value).toContain('not the APRN license');
        }
        const bls = full.find((row) => row.label === `National median wage, all ${brand.niche.short}s`);
        expect(bls?.value).toContain(STAT_SOURCES.npMedianWageBls.formatted);
        expect(bls?.sources[0].href).toBe(STAT_SOURCES.npMedianWageBls.sourceUrl);
    });

    it('every row names a source and the sources line lists each once', () => {
        for (const row of full) expect(row.sources.length, row.label).toBeGreaterThan(0);
        const line = sourcesFromRows(full);
        expect(new Set(line.map((s) => s.label)).size).toBe(line.length);
        expect(line.map((s) => s.label)).toContain(STAT_SOURCES.npMedianWageBls.source);
        expect(line.map((s) => s.label)).toContain(`${brand.name} listings`);
    });
});

// ─── 5. FAQ arrays ───────────────────────────────────────────────────────────

describe('the hubs\' FAQ arrays carry the People Also Ask questions', () => {
    it('remote: working from home and pay, with the DEA entry kept once', () => {
        const faqs = getCategoryFaqs({ category: 'remote', totalJobs: 40 });
        const questions = faqs.map((f) => f.question);
        expect(questions).toContain(`How can you work from home as a ${NP_PROSE}?`);
        expect(questions).toContain(`How much do remote ${NP_PROSE}s make?`);
        expect(faqs.find((f) => f.question.startsWith('How much do remote'))!.answer).toContain('BLS does not publish remote pay separately.');
        expect(faqs.filter((f) => /telehealth rules apply/i.test(f.question))).toHaveLength(1);
        expect(new Set(questions).size).toBe(questions.length);
    });

    it('telehealth: getting in and pay, with the DEA entry kept once', () => {
        const faqs = getCategoryFaqs({ category: 'telehealth', totalJobs: 40 });
        const questions = faqs.map((f) => f.question);
        expect(questions).toContain(`How do you get into telehealth as an ${brand.niche.short}?`);
        expect(questions).toContain(`How much does an ${brand.niche.short} make doing telehealth?`);
        const getIn = faqs.find((f) => f.question.startsWith('How do you get into telehealth'))!;
        expect(getIn.answer).toContain('APRN license in each state where your patients are located');
        expect(faqs.find((f) => f.question.includes('doing telehealth'))!.answer).toContain('BLS does not publish telehealth pay separately.');
        expect(faqs.filter((f) => /telehealth rules apply/i.test(f.question))).toHaveLength(1);
        expect(new Set(questions).size).toBe(questions.length);
    });

    it('part-time: one array with the two People Also Ask questions and the pay answer', () => {
        const below = 'Across 3 listings, 2 state an annual salary. ' + NATIONAL_MEDIAN_SENTENCE;
        for (const paySentence of [null, 'Across 6 employers that state an annual salary in their listings, the median posted pay is $132K.', below]) {
            const faqs = buildPartTimeFaqs({ paySentence });
            const questions = faqs.map((f) => f.q);
            expect(questions).toContain(`Can a ${NP_PROSE} work part-time?`);
            expect(questions).toContain(`How can a ${NP_PROSE} make money on the side?`);
            expect(new Set(questions).size).toBe(questions.length);
            const pay = faqs.find((f) => f.q === `How much do part-time ${NP_PROSE}s make?`)!;
            expect(pay.a).toContain('BLS does not publish part-time pay separately');
            // The national sentence appears exactly once in every branch.
            expect(pay.a.split(NATIONAL_MEDIAN_SENTENCE)).toHaveLength(2);
            for (const faq of faqs) {
                expect(dashFree(faq.q) && dashFree(faq.a), faq.q).toBe(true);
                expect(faq.q).toMatch(/\?$/);
            }
        }
    });
});

// ─── 6. Page wiring ──────────────────────────────────────────────────────────

describe.each(ANSWER_HUB_SLUGS)('%s: the page renders answer-first order', (slug) => {
    const code = readCode(PAGE[slug]);

    it('reads its copy from the hub module', () => {
        const key = slug === 'part-time' ? "HUB_ANSWERS['part-time']" : `HUB_ANSWERS.${slug}`;
        expect(code).toContain(`const COPY = ${key};`);
    });

    it('prints the answer between the hero and the listings, and the glance band after them', () => {
        const heroAt = code.indexOf('<CategoryHero');
        const answerAt = code.indexOf('<AnswerFirst answer={COPY.answer}');
        const listingsAt = code.indexOf('id="listings"');
        const glanceAt = code.indexOf('<AtAGlance');
        expect(heroAt).toBeGreaterThan(-1);
        expect(answerAt).toBeGreaterThan(heroAt);
        expect(answerAt).toBeLessThan(listingsAt);
        expect(glanceAt).toBeGreaterThan(listingsAt);
    });

    it('titles its bands with the questions and prints each direct answer', () => {
        // The question heads keep a hyphenated word ("part-time") whole at its
        // hyphen (2026-12-08 night, C1-N4); the pay question titles a Band,
        // which does the same for every title.
        for (const expr of ['{keepHyphenatedWordsWhole(COPY.overview.question)}', '{COPY.overview.answer}', '{keepHyphenatedWordsWhole(COPY.howTo.question)}', '{COPY.howTo.answer}', 'title={COPY.payQuestion}', '{payAnswer}']) {
            expect(code).toContain(expr);
        }
    });
});

it('the telehealth and part-time pages link the DEA guides where prescribing comes up', () => {
    const telehealth = readCode(PAGE.telehealth);
    expect(telehealth).toContain('href="/blog/remote-telehealth-np-jobs-guide"');
    expect(telehealth).toContain('href="/blog/can-nurse-practitioners-prescribe-controlled-substances"');
    expect(readCode(PAGE['part-time'])).toContain('href="/blog/can-nurse-practitioners-prescribe-controlled-substances"');
    for (const slug of ['remote', 'telehealth'] as const) {
        const code = readCode(PAGE[slug]);
        expect(code).toContain('href="/tools/licensure-checker"');
        expect(code).toContain('href="/scope-of-practice"');
    }
});

it('the part-time page feeds its visible FAQ and its FAQPage JSON-LD from the one builder', () => {
    const code = readCode(PAGE['part-time']);
    expect(code).toContain('const faqs = buildPartTimeFaqs({ paySentence });');
    expect(code).toContain('{faqs.map((faq, idx) => (');
    expect(code).toContain('mainEntity: faqs.map(f => (');
});
