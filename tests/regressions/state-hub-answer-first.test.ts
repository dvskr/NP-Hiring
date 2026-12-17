/**
 * The answer-first layer of the 51 /jobs/state/[state] hubs (SEO, AEO and
 * GEO pass, 2026-12-03), pinned over every jurisdiction with mocked facts
 * and no database:
 *   1. the opening under the H1 is 40 to 60 words for every jurisdiction and
 *      every inventory shape (0, 1 and 2 jobs, a typical hub, a very large
 *      one with long city names), names AANP's tier only and attributed, and
 *      carries no number that is not in the mocked facts or the modules;
 *   2. the headings are questions and each answer reads the data: the BLS
 *      state row, the state's own practice details and verdict (never the
 *      tier alone), the board, and for demand only the live count and the
 *      national BLS projection, named national;
 *   3. the facts table renders only the rows whose data exist, each value
 *      from the facts or a module (compact status from the license guide's
 *      NLC sets), and the dates are labelled for what they are;
 *   4. the People Also Ask entries join the hub's one FAQ array;
 *   5. the page wires all of it: the hero deck is the opening, every
 *      question H2 is followed directly by its answer paragraph, the table
 *      renders, and the FAQPage graph carries the new questions.
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/pseo/listing-facts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/pseo/listing-facts')>()),
  getListingFacts: vi.fn(),
}));

vi.mock('@/lib/pseo/practice-environment', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/pseo/practice-environment')>()),
  isLicenseGuideLive: vi.fn(async () => true),
}));

vi.mock('@/lib/salary-analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/salary-analytics')>()),
  getPublishableSalaryGuideStates: vi.fn(async () => new Set<string>()),
}));

vi.mock('@/app/jobs/locations/[state]/directory', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/app/jobs/locations/[state]/directory')>()),
  getStatesWithCityDirectory: vi.fn(async () => new Map()),
}));

import { prisma } from '@/lib/prisma';
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { STATE_CODES } from '@/lib/pseo/setting-state-config';
import { STATE_PRACTICE_AUTHORITY, getAuthorityLabel } from '@/lib/state-practice-authority';
import { getPracticeEnvironment, nlcSentence, NLC_VERIFIED_LABEL } from '@/lib/pseo/practice-environment';
import {
  LICENSE_GUIDE_NLC_ENACTED_PENDING,
  LICENSE_GUIDE_NLC_NON_MEMBERS,
  LICENSE_GUIDE_PHYSICIAN_VERDICTS,
} from '@/lib/blog-license-guides';
import {
  BLS_NATIONAL,
  BLS_OEWS_REFERENCE_PERIOD,
  BLS_STATE_SOURCE_LABEL,
  blsStateWage,
  compareWithNationalMedian,
  formatBlsDollars,
} from '@/lib/salary-guide-bls-states';
import { getAanpMapVintage } from '@/lib/full-practice-states';
import { BENCHMARK_MIN_EMPLOYERS, type BenchmarkRow } from '@/components/tools/benchmark-model';
import { emptyListingFacts, getListingFacts, type ListingFacts } from '@/lib/pseo/listing-facts';
import { buildBlsStateWageSentence, formatK, formatUtcDate, HUB_REFRESH_NOTE } from '@/lib/pseo/listing-narrative';
import {
  OPENING_MAX_WORDS,
  OPENING_MIN_WORDS,
  buildStateHubDatesLine,
  buildStateHubDemandAnswer,
  buildStateHubGlanceRows,
  buildStateHubLicenseAnswer,
  buildStateHubOpening,
  buildStateHubPaaFaqs,
  buildStateHubPayAnswer,
  buildStateHubPracticeAnswer,
  buildStateHubSources,
  countWords,
  splitFirstSentence,
  stateHubGlanceHeading,
  stateHubQuestions,
  type StateHubAnswerInput,
} from '@/lib/pseo/state-hub-answers';
import CategoryHero from '@/components/CategoryHero';
import StateHubGlance from '@/app/jobs/state/[state]/StateHubGlance';
import StateJobsPage from '@/app/jobs/state/[state]/page';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = prisma as any;

const JURISDICTIONS = Object.keys(STATE_CODES);
const DC = 'District of Columbia';
const NP = brand.niche.short;
const NP_PROSE = brand.niche.descriptor;

/** En dash and em dash, built from code points so this file carries neither byte. */
const DASHES = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`);
/** A spaced hyphen used as a dash in prose. */
const SPACED_HYPHEN = / - /;
/** The tier printed as a bare fact, or the dataset's rule-bearing name for it (authority-tier-copy section 5). */
const BARE_TIER = /Authority|\bis an? (full|reduced|restricted) practice (state|jurisdiction)\b/i;
/** Wording that states a practice rule; the opening names the tier and states none. */
const RULE_WORDING = /physician|supervis|collaborat|agreement|oversight|career-long|required\b/i;
/** Every number a sentence prints, as printed ("$168,520", "41%", "65"). */
const NUMBER = /\$?\d[\d,]*(?:\.\d+)?%?K?/g;
const QUESTION = /^(How|Can|Are|Do|Does|What|Which|Is|Where|Who)\b[^?]*\?$/;

const numbersIn = (text: string): string[] => (text.match(NUMBER) ?? []).map((n) => n.replace(/,+$/, ''));
const numbersOf = (...texts: ReadonlyArray<string | null | undefined>): string[] => texts.flatMap((t) => (t ? numbersIn(t) : []));

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const NOW = new Date('2026-12-03T06:00:00Z');
const NEWEST = new Date('2026-12-01T00:00:00Z');

const BENCH_FULL: BenchmarkRow = { scope: 'mock', tier: 'full', median: 150_000, p25: 131_000, p75: 172_500, postings: 40, employers: 14 };
const BENCH_MEDIAN: BenchmarkRow = { scope: 'mock', tier: 'median', median: 141_500, p25: null, p75: null, postings: 9, employers: 6 };

type VariantName = 'zero' | 'one' | 'two' | 'typical' | 'large';

/** The inventory shapes every jurisdiction is built over. City names carry no digits. */
function factsFor(variant: VariantName, stateCode: string): ListingFacts {
  const base = emptyListingFacts(NOW);
  switch (variant) {
    case 'zero':
      return base;
    case 'one':
      return {
        ...base, total: 1, distinctEmployers: 1, distinctPostings: 1,
        cities: [{ name: 'Riverton', stateCode, count: 1 }],
        recency: { total: 1, datedCount: 1, last7: 0, last30: 1, newestPostedAt: NEWEST },
      };
    case 'two':
      return {
        ...base, total: 2, distinctEmployers: 2, distinctPostings: 2,
        cities: [{ name: 'Riverton', stateCode, count: 1 }, { name: 'Lakeview', stateCode, count: 1 }],
        recency: { total: 2, datedCount: 2, last7: 1, last30: 2, newestPostedAt: NEWEST },
      };
    case 'typical':
      return {
        ...base, total: 65, distinctEmployers: 30, distinctPostings: 63,
        cities: [{ name: 'Fairview', stateCode, count: 12 }, { name: 'Greenville', stateCode, count: 9 }, { name: 'Oak Ridge', stateCode, count: 4 }],
        recency: { total: 65, datedCount: 60, last7: 6, last30: 21, newestPostedAt: NEWEST },
        salaryDisclosedCount: 30, salaryDisclosedEmployers: 14, benchmark: BENCH_FULL,
      };
    case 'large':
      return {
        ...base, total: 1234, distinctEmployers: 456, distinctPostings: 1200,
        cities: [{ name: 'Lake Havasu City', stateCode, count: 300 }, { name: 'Rancho Santa Margarita', stateCode, count: 200 }],
        recency: { total: 1234, datedCount: 1200, last7: 0, last30: 0, newestPostedAt: new Date('2026-10-01T00:00:00Z') },
        salaryDisclosedCount: 90, salaryDisclosedEmployers: 6, benchmark: BENCH_MEDIAN,
      };
  }
}

const VARIANTS: readonly VariantName[] = ['zero', 'one', 'two', 'typical', 'large'];

function inputFor(stateName: string, variant: VariantName): StateHubAnswerInput {
  const stateCode = STATE_CODES[stateName];
  return {
    stateName,
    stateCode,
    facts: factsFor(variant, stateCode),
    env: getPracticeEnvironment(stateName),
    bls: blsStateWage(stateName),
  };
}

const nounOf = (stateName: string): string => (stateName === DC ? 'jurisdiction' : 'state');

// ─── 1. The opening ───────────────────────────────────────────────────────────

describe('1. the opening under the H1', () => {
  it('covers all 51 jurisdictions, each with a practice environment and a published BLS median', () => {
    expect(JURISDICTIONS).toHaveLength(51);
    expect(JURISDICTIONS).toContain(DC);
    for (const stateName of JURISDICTIONS) {
      expect(getPracticeEnvironment(stateName), stateName).not.toBeNull();
      expect(blsStateWage(stateName)?.annualMedian.value, stateName).toBeGreaterThan(0);
    }
  });

  it.each(JURISDICTIONS)('%s: 40 to 60 words over every inventory shape, data only', (stateName) => {
    for (const variant of VARIANTS) {
      const input = inputFor(stateName, variant);
      const opening = buildStateHubOpening(input);
      const label = `${stateName} ${variant}: ${opening}`;
      const words = countWords(opening);
      expect(words, label).toBeGreaterThanOrEqual(OPENING_MIN_WORDS);
      expect(words, label).toBeLessThanOrEqual(OPENING_MAX_WORDS);
      expect(opening, label).not.toMatch(DASHES);
      expect(opening, label).not.toMatch(SPACED_HYPHEN);
      expect(opening, label).not.toMatch(/\baverage\b|\bearn/i);
      expect(opening, label).not.toMatch(/\b(I|we|our|us)\b/);

      // The live count first, in number, then AANP's tier only, then the BLS row.
      const { facts, env, bls } = input;
      expect(opening.startsWith(`${brand.name} lists `), label).toBe(true);
      expect(opening, label).toContain(
        facts.total === 0 ? `lists no open ${NP_PROSE} jobs in ${stateName}.` : `lists ${facts.total} open ${NP_PROSE} ${facts.total === 1 ? 'job' : 'jobs'} in ${stateName}`,
      );
      expect(opening, label).toContain(`AANP classifies ${stateName} as a ${env!.authorityShort} ${nounOf(stateName)}.`);
      expect(opening, label).not.toMatch(BARE_TIER);
      expect(opening, label).not.toMatch(RULE_WORDING);
      expect(opening, label).toContain(`The BLS median annual wage for ${NP_PROSE}s in ${stateName} was ${formatBlsDollars(bls!.annualMedian)} in ${BLS_OEWS_REFERENCE_PERIOD}.`);
      expect(opening.endsWith(HUB_REFRESH_NOTE), label).toBe(true);

      // Every number is the mocked count, the mocked employer count, the BLS
      // median or the BLS vintage; nothing else.
      const allowed = new Set([String(facts.total), String(facts.distinctEmployers), formatBlsDollars(bls!.annualMedian), ...numbersIn(BLS_OEWS_REFERENCE_PERIOD)]);
      for (const n of numbersIn(opening)) expect(allowed, `${label} prints ${n}`).toContain(n);
    }
  });

  it('keeps the employers and the two leading cities when they fit, and drops the cities first when they do not', () => {
    const typical = buildStateHubOpening(inputFor('Ohio', 'typical'));
    expect(typical).toContain(`${brand.name} lists 65 open ${NP_PROSE} jobs in Ohio from 30 employers, led by Fairview and Greenville.`);
    // A three word jurisdiction name and two three word city names run past
    // 60 words with the city clause, so it goes and the employers stay.
    const long = buildStateHubOpening(inputFor(DC, 'large'));
    expect(long).toContain(`lists 1234 open ${NP_PROSE} jobs in ${DC} from 456 employers.`);
    expect(long).not.toContain('led by');
    // One city is never named alone: remote roles carry no city.
    expect(buildStateHubOpening(inputFor('Ohio', 'one'))).toContain('lists 1 open nurse practitioner job in Ohio from 1 employer.');
  });

  it('calls the District of Columbia a jurisdiction and never a state', () => {
    for (const variant of VARIANTS) {
      const opening = buildStateHubOpening(inputFor(DC, variant));
      expect(opening).toContain(`AANP classifies ${DC} as a full practice jurisdiction.`);
      expect(opening).not.toMatch(/\bstate\b/i);
    }
  });
});

// ─── 2. Question headings and their answers ───────────────────────────────────

describe('2. question headings and direct answers', () => {
  it.each(JURISDICTIONS)('%s: every heading is a question about the jurisdiction', (stateName) => {
    const questions = stateHubQuestions(stateName);
    expect(Object.keys(questions).sort()).toEqual(['demand', 'license', 'pay', 'practice']);
    for (const question of Object.values(questions)) {
      expect(question, question).toMatch(QUESTION);
      expect(question).toContain(stateName);
      expect(question).not.toMatch(DASHES);
      expect(question).not.toMatch(/authority|average|\bearn/i);
    }
    expect(stateHubGlanceHeading(stateName)).toBe(`${stateName} ${NP} jobs at a glance`);
  });

  it('asks what people search, in their words', () => {
    expect(stateHubQuestions('California')).toEqual({
      pay: `How much do ${NP_PROSE}s make in California?`,
      practice: `Can ${NP_PROSE}s practice independently in California?`,
      license: `How do you get a ${NP_PROSE} license in California?`,
      demand: `Are ${NP_PROSE}s in demand in California?`,
    });
  });

  it.each(JURISDICTIONS)('%s: pay answers with the BLS state row first, then the posted pay rule', (stateName) => {
    for (const variant of VARIANTS) {
      const input = inputFor(stateName, variant);
      const bls = input.bls!;
      const pay = buildStateHubPayAnswer(input);
      const label = `${stateName} ${variant}`;
      // The direct answer is the BLS module's own sentence, dated, one sentence.
      expect(pay.lead).toBe(buildBlsStateWageSentence(bls));
      expect(pay.lead).toContain(formatBlsDollars(bls.annualMedian));
      expect(pay.lead).toContain(BLS_OEWS_REFERENCE_PERIOD);
      expect(pay.lead.match(/\.\s/g), label).toBeNull();
      expect(pay.comparison).toBe(`That is ${compareWithNationalMedian(bls)}, from the same survey.`);
      // Posted pay: the gated median above the gate, the rule (no figure) below.
      const row = input.facts.benchmark;
      if (row) {
        expect(pay.postedPay, label).toContain(`is ${formatK(row.median)}, across ${row.employers} employers that list annual pay, each counted once.`);
      } else {
        expect(pay.postedPay, label).toContain(`once at least ${BENCHMARK_MIN_EMPLOYERS} employers list an annual pay range`);
        expect(pay.postedPay, label).not.toContain('$');
      }
      const text = [pay.lead, pay.comparison, pay.postedPay].join(' ');
      expect(text, label).not.toMatch(DASHES);
      expect(text, label).not.toMatch(/\baverage\b|\bearn|\bmean\b/i);
      const allowed = new Set([
        ...numbersOf(formatBlsDollars(bls.annualMedian), formatBlsDollars(bls.annualP10), formatBlsDollars(bls.annualP90)),
        // The names of the module's two percentile fields (annualP10, annualP90).
        '10', '90',
        ...numbersOf(compareWithNationalMedian(bls), BLS_OEWS_REFERENCE_PERIOD, String(BENCHMARK_MIN_EMPLOYERS)),
        ...(row ? [formatK(row.median), String(row.employers)] : []),
      ]);
      for (const n of numbersIn(text)) expect(allowed, `${label} prints ${n}`).toContain(n);
    }
  });

  it.each(JURISDICTIONS)('%s: practice answers with the state\'s own rule and verdict, never the tier alone', (stateName) => {
    const env = getPracticeEnvironment(stateName)!;
    const answer = buildStateHubPracticeAnswer(env)!;
    const details = STATE_PRACTICE_AUTHORITY[stateName].details;
    // The details, verbatim, split after their first sentence.
    expect(answer.rest ? `${answer.lead} ${answer.rest}` : answer.lead).toBe(details);
    expect(answer.lead.endsWith('.')).toBe(true);
    expect(answer.lead).not.toMatch(/^AANP\b/);
    expect(answer.lead.length).toBeGreaterThan(20);
    const verdict = LICENSE_GUIDE_PHYSICIAN_VERDICTS[stateName]?.verdict ?? null;
    expect(answer.verdict).toBe(verdict ? `Do ${NP}s need a collaborating or supervising physician in ${stateName}? ${verdict}` : null);
    for (const text of [answer.lead, answer.rest, answer.verdict]) {
      if (text) expect(text).not.toMatch(DASHES);
    }
  });

  it('splits only at a real sentence end ("Washington, D.C. grants" stays whole)', () => {
    expect(splitFirstSentence(STATE_PRACTICE_AUTHORITY[DC].details)).toEqual([STATE_PRACTICE_AUTHORITY[DC].details, null]);
    expect(splitFirstSentence('One. Two three. Four.')).toEqual(['One.', 'Two three. Four.']);
  });

  it.each(JURISDICTIONS)('%s: licensing answers with the board and the compact sentence', (stateName) => {
    const env = getPracticeEnvironment(stateName)!;
    const answer = buildStateHubLicenseAnswer(env)!;
    expect(answer.lead).toContain(`license in ${stateName}, apply to the ${env.boardName} for APRN licensure`);
    expect(answer.lead).toContain('national certification where the board requires it');
    expect(answer.compact).toBe(nlcSentence(stateName));
    expect(`${answer.lead} ${answer.compact}`).not.toMatch(DASHES);
  });

  it.each(JURISDICTIONS)('%s: demand states the live count and the national projection only', (stateName) => {
    for (const variant of VARIANTS) {
      const input = inputFor(stateName, variant);
      const demand = buildStateHubDemandAnswer(input);
      const label = `${stateName} ${variant}`;
      const text = `${demand.lead} ${demand.detail}`;
      expect(demand.lead, label).toContain(`nationally to grow ${STAT_SOURCES.blsGrowth2035.formatted}`);
      expect(demand.detail, label).toContain(`That projection covers the whole country, not ${stateName} alone (${STAT_SOURCES.blsGrowth2035.source}).`);
      expect(demand.source).toEqual({ label: STAT_SOURCES.blsGrowth2035.source, href: STAT_SOURCES.blsGrowth2035.sourceUrl });
      // No state level demand claim, no superlative.
      expect(text, label).not.toMatch(/\b(high|strong|growing|great|huge|rising) demand\b|\bin demand\b|shortage|fastest|highest|most\b/i);
      expect(text, label).not.toMatch(DASHES);
      const { facts } = input;
      const allowed = new Set([
        String(facts.total), String(facts.distinctEmployers), String(facts.recency.total), String(facts.recency.last30),
        // The window the recency field counts (RecencyFacts.last30).
        '30',
        ...numbersOf(STAT_SOURCES.blsGrowth2035.formatted, STAT_SOURCES.blsGrowth2035.source),
      ]);
      for (const n of numbersIn(text)) expect(allowed, `${label} prints ${n}`).toContain(n);
    }
  });
});

// ─── 3. The facts table, sources and dates ─────────────────────────────────────

describe('3. the at a glance table', () => {
  it.each(JURISDICTIONS)('%s: rows only where data exist, every value from the facts or a module', (stateName) => {
    for (const variant of VARIANTS) {
      const input = inputFor(stateName, variant);
      const rows = buildStateHubGlanceRows(input);
      const byKey = new Map(rows.map((row) => [row.key, row]));
      const { facts, env, bls } = input;
      const label = `${stateName} ${variant}`;

      expect(byKey.get('openings')?.value, label).toBe(facts.total >= 1 ? String(facts.total) : undefined);
      expect(byKey.get('employers')?.value, label).toBe(facts.total >= 1 ? String(facts.distinctEmployers) : undefined);
      expect(byKey.get('postedMedian')?.value, label).toBe(facts.benchmark ? formatK(facts.benchmark.median) : undefined);
      expect(byKey.get('blsMedian')?.value, label).toBe(formatBlsDollars(bls!.annualMedian));
      expect(byKey.get('blsMedian')?.source, label).toBe(BLS_STATE_SOURCE_LABEL);
      expect(byKey.get('practice')?.value, label).toBe(getAuthorityLabel(STATE_PRACTICE_AUTHORITY[stateName].authority));
      expect(byKey.get('practice')?.source, label).toBe(`${STAT_SOURCES.fullPracticeStates.source}, ${getAanpMapVintage()}`);
      // Compact status reads the license guide's NLC sets, never a typed list.
      const compact = LICENSE_GUIDE_NLC_ENACTED_PENDING.has(stateName)
        ? 'Enacted, implementation pending'
        : LICENSE_GUIDE_NLC_NON_MEMBERS.has(stateName) ? 'Not a member' : 'Member';
      expect(byKey.get('compact')?.value, label).toBe(compact);
      expect(byKey.get('compact')?.source, label).toBe(`NCSBN roster, verified ${NLC_VERIFIED_LABEL}`);
      expect(byKey.get('board')?.value, label).toBe(env!.boardName);
      expect(byKey.get('board')?.valueHref, label).toBe(env!.boardUrl);
      expect(env!.boardUrl).toMatch(/^https:\/\/www\.ncsbn\.org\//);

      for (const row of rows) {
        expect(`${row.label} ${row.value} ${row.source}`, label).not.toMatch(DASHES);
        for (const href of [row.valueHref, row.sourceHref]) if (href) expect(href).toMatch(/^https:\/\//);
      }
    }
  });

  it('links only the sources the answers cite, and labels each date for what it is', () => {
    const input = inputFor('California', 'typical');
    const sources = buildStateHubSources(input);
    expect(sources.map((s) => s.label)).toEqual([
      `BLS OEWS ${BLS_OEWS_REFERENCE_PERIOD} state estimates`,
      `BLS OEWS ${BLS_OEWS_REFERENCE_PERIOD} national estimates`,
      STAT_SOURCES.blsGrowth2035.source,
      STAT_SOURCES.fullPracticeStates.source,
      'NCSBN Nurse Licensure Compact roster',
      `NCSBN board directory (${input.env!.boardName})`,
    ]);
    for (const source of sources) expect(source.href).toMatch(/^https:\/\//);

    const dates = buildStateHubDatesLine(input);
    // The recount is the facts loader's own timestamp, named a recount.
    expect(dates).toContain(`Job counts recounted from active postings on ${formatUtcDate(NOW)}.`);
    expect(dates).toContain(`BLS wage data as of ${BLS_OEWS_REFERENCE_PERIOD}.`);
    expect(dates).toContain(`AANP practice classification as of ${getAanpMapVintage()}`);
    expect(dates).toContain(`verified against the NCSBN roster on ${NLC_VERIFIED_LABEL}.`);
    expect(dates).not.toMatch(/reviewed|updated today|updated daily/i);
    expect(dates).not.toMatch(DASHES);
  });
});

// ─── 4. FAQ additions ──────────────────────────────────────────────────────────

describe('4. People Also Ask entries for the one FAQ array', () => {
  it.each(JURISDICTIONS)('%s: pay and demand, answered by the section builders', (stateName) => {
    const input = inputFor(stateName, 'typical');
    const questions = stateHubQuestions(stateName);
    const pay = buildStateHubPayAnswer(input);
    const demand = buildStateHubDemandAnswer(input);
    expect(buildStateHubPaaFaqs(input)).toEqual([
      { question: questions.pay, answer: `${pay.lead} ${pay.comparison}` },
      { question: questions.demand, answer: `${demand.lead} ${demand.detail}` },
    ]);
    for (const faq of buildStateHubPaaFaqs(input)) {
      expect(faq.answer).not.toMatch(DASHES);
      expect(faq.answer).not.toMatch(/\baverage\b/i);
    }
  });
});

// ─── 5. The page wires it ─────────────────────────────────────────────────────

/** Every element in the tree that `match` accepts, with the element sibling after it. */
function collect(
  node: unknown,
  match: (el: React.ReactElement) => boolean,
  out: Array<{ el: React.ReactElement; next: React.ReactElement | null }> = [],
): Array<{ el: React.ReactElement; next: React.ReactElement | null }> {
  if (Array.isArray(node)) {
    const elements = node.flat(Infinity).filter((child): child is React.ReactElement => React.isValidElement(child));
    elements.forEach((el, i) => {
      if (match(el)) out.push({ el, next: elements[i + 1] ?? null });
      collect((el.props as { children?: unknown }).children, match, out);
    });
    return out;
  }
  if (!React.isValidElement(node)) return out;
  if (match(node)) out.push({ el: node, next: null });
  collect((node.props as { children?: unknown }).children, match, out);
  return out;
}

/** The literal text an element's children spell out. */
function textOf(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (!React.isValidElement(node)) return '';
  return textOf((node.props as { children?: unknown }).children);
}

const CA_FACTS: ListingFacts = {
  ...factsFor('typical', 'CA'),
  topEmployers: [
    { name: 'Harbor Health', count: 8, companyPath: null },
    { name: 'Valley Clinics', count: 6, companyPath: null },
    { name: 'Coastal Care', count: 4, companyPath: null },
  ],
  cities: [{ name: 'Los Angeles', stateCode: 'CA', count: 20 }, { name: 'San Diego', stateCode: 'CA', count: 12 }],
  states: [{ name: 'California', count: 65 }],
  workMode: { total: 65, remote: 10, hybrid: 5, onsite: 50 },
};

async function renderHub(slug: string, facts: ListingFacts) {
  vi.mocked(getListingFacts).mockResolvedValue(facts);
  return StateJobsPage({ params: Promise.resolve({ state: slug }), searchParams: Promise.resolve({}) });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => { });
  db.job.findMany.mockResolvedValue([]);
  db.job.groupBy.mockResolvedValue([]);
  db.job.count.mockResolvedValue(0);
  db.pseoStats = { findMany: vi.fn(async () => []), findUnique: vi.fn(async () => null) };
});

describe('5. /jobs/state/[state] renders the answer-first layer', () => {
  it.each([
    ['california', 'California', CA_FACTS],
    ['district-of-columbia', DC, { ...factsFor('two', 'DC'), topEmployers: [{ name: 'Capital Clinic', count: 1, companyPath: null }, { name: 'River Health', count: 1, companyPath: null }] }],
  ] as const)('%s', async (slug, stateName, facts) => {
    const tree = await renderHub(slug, facts as ListingFacts);
    const input: StateHubAnswerInput = {
      stateName, stateCode: STATE_CODES[stateName], facts: facts as ListingFacts,
      env: getPracticeEnvironment(stateName), bls: blsStateWage(stateName),
    };

    // The hero deck, the first paragraph under the H1, is the opening.
    const hero = collect(tree, (el) => el.type === CategoryHero);
    expect(hero).toHaveLength(1);
    const deck = (hero[0].el.props as { description: string }).description;
    expect(deck).toBe(buildStateHubOpening(input));
    expect(countWords(deck)).toBeGreaterThanOrEqual(OPENING_MIN_WORDS);
    expect(countWords(deck)).toBeLessThanOrEqual(OPENING_MAX_WORDS);

    // Every question H2 is followed directly by its answer paragraph.
    const questions = stateHubQuestions(stateName);
    const h2s = collect(tree, (el) => el.type === 'h2');
    const answerAfter = (question: string): string => {
      const hit = h2s.find(({ el }) => textOf(el) === question);
      expect(hit, `no H2 "${question}"`).toBeDefined();
      expect(hit!.next?.type, `"${question}" is not followed by a paragraph`).toBe('p');
      return textOf(hit!.next);
    };
    // 2026-12-17: the owner took the pay, practice and demand question cards off the hub, so those three
    // questions are no longer H2s on the page. The pay and demand answers stay in the questions list (checked
    // below against the one array), and the license question keeps its H2 and its answer.
    const headings = h2s.map(({ el }) => textOf(el));
    for (const gone of [questions.pay, questions.practice, questions.demand]) expect(headings).not.toContain(gone);
    const license = buildStateHubLicenseAnswer(input.env)!;
    expect(answerAfter(questions.license)).toBe(`${license.lead} ${license.compact}`);
    // The retired band title gave way to the question; the tier chip went with the practice card.
    expect(headings).not.toContain(`Practicing in ${stateName}`);
    expect(collect(tree, (el) => el.type === 'span').map(({ el }) => textOf(el)))
      .not.toContain(`AANP classification: ${getAuthorityLabel(STATE_PRACTICE_AUTHORITY[stateName].authority)}`);

    // The facts table renders with its heading, its rows and the dates.
    const glance = collect(tree, (el) => el.type === StateHubGlance);
    expect(glance).toHaveLength(1);
    const props = glance[0].el.props as React.ComponentProps<typeof StateHubGlance>;
    expect(props.rows).toEqual(buildStateHubGlanceRows(input));
    expect(props.datesLine).toBe(buildStateHubDatesLine(input));
    const html = renderToStaticMarkup(React.createElement(StateHubGlance, props));
    expect(html).toContain(`<h2 id="at-a-glance" class="font-lora"`);
    expect(html).toContain(stateHubGlanceHeading(stateName));
    for (const row of props.rows) expect(html).toContain(row.label);
    expect(html).toContain(`href="${input.env!.boardUrl}"`);
    expect(html).not.toMatch(DASHES);

    // The People Also Ask entries are in the one array: the accordion and
    // the FAQPage graph carry the same questions and answers.
    const paa = buildStateHubPaaFaqs(input);
    const visible = collect(tree, (el) => el.type === 'p' && (el.props as { className?: string }).className === 'faq-answer')
      .map(({ el }) => textOf(el));
    const graphScript = collect(tree, (el) => el.type === 'script'
      && String((el.props as { dangerouslySetInnerHTML?: { __html: string } }).dangerouslySetInnerHTML?.__html ?? '').includes('"FAQPage"'));
    expect(graphScript).toHaveLength(1);
    const graph = JSON.parse((graphScript[0].el.props as { dangerouslySetInnerHTML: { __html: string } }).dangerouslySetInnerHTML.__html) as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };
    for (const faq of paa) {
      expect(visible).toContain(faq.answer);
      expect(graph.mainEntity).toContainEqual({ '@type': 'Question', name: faq.question, acceptedAnswer: { '@type': 'Answer', text: faq.answer } });
    }
    expect(graph.mainEntity).toHaveLength(visible.length);
  });
});

describe('BLS national figures used by the comparison are the module\'s own', () => {
  it('names the national median from the same release', () => {
    expect(compareWithNationalMedian(blsStateWage('California')!)).toContain(formatBlsDollars(BLS_NATIONAL.np.annualMedian));
  });
});
