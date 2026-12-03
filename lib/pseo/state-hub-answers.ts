/**
 * lib/pseo/state-hub-answers.ts
 *
 * The answer-first layer of the 51 /jobs/state/[state] hubs (SEO, AEO and
 * GEO pass, 2026-12-03): the 40 to 60 word opening under the H1, the
 * question headings and the direct answer that opens each one, the
 * "at a glance" facts table, the People Also Ask entries the hub FAQ adds,
 * and the sources and dates lines. Pure: no database, no request state.
 *
 * TRUTH RULES (the same contract as lib/pseo/listing-narrative.ts):
 *   1. Live counts come from ListingFacts, the canonical facts loader. No
 *      count is typed here, and the page renders nothing at 0 jobs (it
 *      404s), so every count sentence agrees in number from 1 up.
 *   2. Wages come from the BLS OEWS state module
 *      (lib/salary-guide-bls-states.ts): always the "median annual wage"
 *      with its BLS vintage beside it. Never "average", never "earn", never
 *      the stored mean. Posted pay is the gated benchmark the facts carry,
 *      or the engine's publishing rule when no median is published.
 *   3. Practice: the AANP tier is named and attributed to AANP and answers
 *      nothing about one state. What a state requires is its own `details`
 *      string, published verbatim, with the license guide's verdict on the
 *      physician question where one exists (LICENSE_GUIDE_PHYSICIAN_VERDICTS).
 *   4. Compact status reads the license guide's NLC sets through
 *      PracticeEnvironment.nlcStatus; the table label is nlcTableLabel's.
 *   5. Demand: only the national BLS projection (STAT_SOURCES.blsGrowth2035),
 *      labelled national, and the live count on this board. No state level
 *      demand claim, and the projection's period is read from its source.
 *   6. The District of Columbia is a jurisdiction, never a state
 *      (tests/regressions/dc-jurisdiction-wording.test.ts).
 *   7. Copy: no dashes, no first person, niche nouns from brand.niche.
 */
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { formatCount, indefiniteArticle, joinWithAnd, wasWere } from '@/lib/display-text';
import {
  BLS_NATIONAL,
  BLS_NATIONAL_SOURCE_URL,
  BLS_OEWS_REFERENCE_PERIOD,
  BLS_STATE_SOURCE_LABEL,
  BLS_STATE_SOURCE_URL,
  compareWithNationalMedian,
  formatBlsDollars,
  type BlsStateWage,
} from '@/lib/salary-guide-bls-states';
import {
  LICENSE_GUIDE_PHYSICIAN_VERDICTS,
  NLC_LIVE_ROSTER_URL,
  nlcTableLabel,
} from '@/lib/blog-license-guides';
import { getAanpMapVintage } from '@/lib/full-practice-states';
import { BENCHMARK_MIN_EMPLOYERS } from '@/components/tools/benchmark-model';
import { NLC_VERIFIED_LABEL, nlcSentence, type PracticeEnvironment } from './practice-environment';
import { RECENCY_MIN_POSTINGS_HUB, type ListingFacts, type RecencyFacts } from './listing-facts';
import {
  HUB_REFRESH_NOTE,
  buildBlsStateWageSentence,
  formatK,
  formatUtcDate,
  type FaqEntry,
} from './listing-narrative';

const NP = brand.niche.short;
const NP_PROSE = brand.niche.descriptor;
const NP_PROSE_PLURAL = `${NP_PROSE}s`;

const FPA = STAT_SOURCES.fullPracticeStates;
const GROWTH = STAT_SOURCES.blsGrowth2035;
/** "2025 to 2035", read from the cited source string so no vintage is typed here. */
const GROWTH_PERIOD = /\((\d{4} to \d{4})\)/.exec(GROWTH.source)?.[1] ?? null;

/** The answer-first opening's word budget (common rules, answer-first item 1). */
export const OPENING_MIN_WORDS = 40;
export const OPENING_MAX_WORDS = 60;

/** The facts the answers read: the hub's own ListingFacts, never a second query. */
export type StateHubFacts = Pick<
  ListingFacts,
  'total' | 'distinctEmployers' | 'cities' | 'recency' | 'benchmark' | 'computedAt'
>;

export interface StateHubAnswerInput {
  stateName: string;
  /** STATE_CODES code; "DC" makes the noun "jurisdiction". */
  stateCode: string;
  facts: StateHubFacts;
  /** getPracticeEnvironment(stateName): AANP tier, details, compact status, board. */
  env: PracticeEnvironment | null;
  /** blsStateWage(stateName): the state's BLS OEWS row. */
  bls: BlsStateWage | null;
}

/** Whitespace separated words, the unit the opening's budget counts. */
export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function jurisdictionNoun(stateCode: string): 'state' | 'jurisdiction' {
  return stateCode === 'DC' ? 'jurisdiction' : 'state';
}

// ─── Questions ───────────────────────────────────────────────────────────────

export interface StateHubQuestions {
  pay: string;
  practice: string;
  license: string;
  demand: string;
}

/**
 * The question headings, phrased as people search them (Search Console
 * queries and People Also Ask for the state hubs, 2026-12-02).
 */
export function stateHubQuestions(stateName: string): StateHubQuestions {
  return {
    pay: `How much do ${NP_PROSE_PLURAL} make in ${stateName}?`,
    practice: `Can ${NP_PROSE_PLURAL} practice independently in ${stateName}?`,
    license: `How do you get ${indefiniteArticle(NP_PROSE)} ${NP_PROSE} license in ${stateName}?`,
    demand: `Are ${NP_PROSE_PLURAL} in demand in ${stateName}?`,
  };
}

/** The facts table heading. */
export function stateHubGlanceHeading(stateName: string): string {
  return `${stateName} ${NP} jobs at a glance`;
}

// ─── Opening ─────────────────────────────────────────────────────────────────

/** "NP Hiring lists 65 open nurse practitioner jobs in California" (or "no open ... jobs"). */
function listsClause(stateName: string, total: number): string {
  return total >= 1
    ? `${brand.name} lists ${formatCount(total, `open ${NP_PROSE} job`)} in ${stateName}`
    : `${brand.name} lists no open ${NP_PROSE} jobs in ${stateName}`;
}

/** " from 30 employers", only beside a count it describes. */
function employersClause(facts: StateHubFacts): string {
  return facts.total >= 1 && facts.distinctEmployers >= 1
    ? ` from ${formatCount(facts.distinctEmployers, 'employer')}`
    : '';
}

interface InventoryDetail {
  employers: boolean;
  cities: boolean;
}

function inventorySentence(input: StateHubAnswerInput, detail: InventoryDetail): string {
  const { stateName, facts } = input;
  if (facts.total < 1) return `${listsClause(stateName, 0)}.`;
  const employers = detail.employers ? employersClause(facts) : '';
  // The two cities with the most open roles; one city named alone could read
  // as "every role is there" while remote roles carry no city at all.
  const leaders = facts.cities.slice(0, 2).map((city) => city.name);
  const cities = detail.cities && leaders.length === 2 ? `, led by ${joinWithAnd(leaders)}` : '';
  return `${listsClause(stateName, facts.total)}${employers}${cities}.`;
}

/** "AANP classifies Texas as a restricted practice state." The tier only, attributed; null off the dataset. */
export function aanpClassificationSentence(input: Pick<StateHubAnswerInput, 'stateName' | 'stateCode' | 'env'>): string | null {
  const { stateName, stateCode, env } = input;
  return env ? `AANP classifies ${stateName} as a ${env.authorityShort} ${jurisdictionNoun(stateCode)}.` : null;
}

/** The state's BLS median annual wage, dated; the national median when BLS published none. */
function blsOpeningSentence(stateName: string, bls: BlsStateWage | null): string {
  if (bls && bls.annualMedian.value !== null) {
    return `The BLS median annual wage for ${NP_PROSE_PLURAL} in ${stateName} was ${formatBlsDollars(bls.annualMedian)} in ${BLS_OEWS_REFERENCE_PERIOD}.`;
  }
  return `BLS published no ${stateName} median for ${NP_PROSE_PLURAL} in ${BLS_OEWS_REFERENCE_PERIOD}; the national median annual wage was ${formatBlsDollars(BLS_NATIONAL.np.annualMedian)}.`;
}

/**
 * The first text under the H1: a 40 to 60 word answer to "nurse
 * practitioner jobs in {state}" built from data only. The live count (with
 * its employers and the two leading cities), AANP's tier for the state, the
 * state's BLS median annual wage with its vintage, and how often the counts
 * refresh. Candidates run from the fullest to the leanest and the first
 * that fits the budget wins, so a long jurisdiction name or long city names
 * drop the city clause rather than overrun 60 words.
 */
export function buildStateHubOpening(input: StateHubAnswerInput): string {
  const tail = [
    aanpClassificationSentence(input),
    blsOpeningSentence(input.stateName, input.bls),
    HUB_REFRESH_NOTE,
  ].filter((sentence): sentence is string => sentence !== null);
  const details: readonly InventoryDetail[] = [
    { employers: true, cities: true },
    { employers: true, cities: false },
    { employers: false, cities: false },
  ];
  const candidates = details.map((detail) => [inventorySentence(input, detail), ...tail].join(' '));
  return candidates.find((text) => countWords(text) <= OPENING_MAX_WORDS) ?? candidates[candidates.length - 1];
}

// ─── Pay ─────────────────────────────────────────────────────────────────────

export interface StateHubPayAnswer {
  /** The direct answer: the BLS state median annual wage and its 10th to 90th percentile range, dated. */
  lead: string;
  /** The state median against the national median, from the same survey; null when either is missing. */
  comparison: string | null;
  /** The posted pay on this board: the gated median, or the rule that publishes one. */
  postedPay: string;
}

/**
 * The site's posted pay rule for the state, in the salary engine's terms
 * (components/tools/benchmark-model.ts): a median once BENCHMARK_MIN_EMPLOYERS
 * employers list an annual range, each counted once. Above the gate it is
 * the published median with its employer count; below it the rule alone,
 * claiming no reason, because the cap and the quarantine also withhold.
 */
export function buildStateHubPostedPaySentence(input: Pick<StateHubAnswerInput, 'stateName' | 'facts'>): string {
  const { stateName, facts } = input;
  const row = facts.benchmark;
  if (row) {
    return `On ${brand.name}, the median posted salary for ${NP} roles in ${stateName} is ${formatK(row.median)}, across ${formatCount(row.employers, 'employer')} that list annual pay, each counted once.`;
  }
  return `${brand.name} publishes a median of posted pay for ${stateName} once at least ${BENCHMARK_MIN_EMPLOYERS} employers list an annual pay range for ${indefiniteArticle(NP)} ${NP} role, each counted once.`;
}

export function buildStateHubPayAnswer(input: StateHubAnswerInput): StateHubPayAnswer {
  const { stateName, bls } = input;
  const lead = (bls ? buildBlsStateWageSentence(bls) : null)
    ?? `BLS published no ${stateName} median annual wage for ${NP_PROSE_PLURAL} in ${BLS_OEWS_REFERENCE_PERIOD}; the national median was ${formatBlsDollars(BLS_NATIONAL.np.annualMedian)}.`;
  const comparison = bls ? compareWithNationalMedian(bls) : null;
  return {
    lead,
    comparison: comparison ? `That is ${comparison}, from the same survey.` : null,
    postedPay: buildStateHubPostedPaySentence(input),
  };
}

// ─── Practice ────────────────────────────────────────────────────────────────

export interface StateHubPracticeAnswer {
  /** The first sentence of the state's details: the direct answer, verbatim. */
  lead: string;
  /** The rest of the details, verbatim; null when the details are one sentence. */
  rest: string | null;
  /** The license guide's answer to the physician question, asked as a question; null without a verdict. */
  verdict: string | null;
}

/**
 * The text up to the first full stop followed by whitespace and a capital,
 * and the rest. "Washington, D.C. grants" stays whole: no space follows the
 * inner stops and a lowercase word follows the last. The two parts rejoin
 * with one space to the original (pinned for all 51 details strings).
 */
export function splitFirstSentence(text: string): [string, string | null] {
  const match = /\.\s+(?=[A-Z])/.exec(text);
  if (!match) return [text, null];
  const end = match.index + 1;
  const rest = text.slice(end).trim();
  return [text.slice(0, end), rest || null];
}

/**
 * "Can nurse practitioners practice independently in {state}?" The state's
 * own details answer it, never the tier: AANP's full practice tier holds
 * states with a transition period and the lower tiers hold states with a
 * route out of the agreement. The verdict restates the details (its basis
 * phrases are drift-guarded by the license guide test).
 */
export function buildStateHubPracticeAnswer(env: PracticeEnvironment | null): StateHubPracticeAnswer | null {
  if (!env) return null;
  const [lead, rest] = splitFirstSentence(env.details);
  const verdict = Object.prototype.hasOwnProperty.call(LICENSE_GUIDE_PHYSICIAN_VERDICTS, env.stateName)
    ? LICENSE_GUIDE_PHYSICIAN_VERDICTS[env.stateName].verdict
    : null;
  return {
    lead,
    rest,
    verdict: verdict ? `Do ${NP}s need a collaborating or supervising physician in ${env.stateName}? ${verdict}` : null,
  };
}

// ─── Licensure ───────────────────────────────────────────────────────────────

export interface StateHubLicenseAnswer {
  /** The direct answer; the page links the board name inside it. */
  lead: string;
  /** The compact sentence (the RN layer beneath the APRN license). */
  compact: string | null;
}

/**
 * "How do you get a nurse practitioner license in {state}?" The same
 * requirements the license guide's FAQ lists for every state, with the
 * certification hedge it uses, and the board that takes the application.
 */
export function buildStateHubLicenseAnswer(env: PracticeEnvironment | null): StateHubLicenseAnswer | null {
  if (!env) return null;
  return {
    lead: `To get ${indefiniteArticle(NP)} ${NP} license in ${env.stateName}, apply to the ${env.boardName} for APRN licensure with an active RN license, an MSN or DNP from an accredited ${NP_PROSE} program and national certification where the board requires it.`,
    compact: nlcSentence(env.stateName),
  };
}

// ─── Demand ──────────────────────────────────────────────────────────────────

export interface StateHubDemandAnswer {
  /** The direct answer: the live count here and the national BLS projection, labelled national. */
  lead: string;
  /** That the projection is national, with its source, and how recent the open roles are. */
  detail: string;
  /** The projection's citation as `detail` prints it, for the page to link. */
  source: StateHubSourceLink;
}

/** "12 of the 65 open California roles were posted in the last 30 days." Null below the hub recency floor. */
function demandRecencySentence(stateName: string, recency: RecencyFacts): string | null {
  if (recency.total < RECENCY_MIN_POSTINGS_HUB || !recency.newestPostedAt) return null;
  const roles = `the ${recency.total} open ${stateName} roles`;
  if (recency.last30 === 0) return `None of ${roles} were posted in the last 30 days.`;
  return `${recency.last30} of ${roles} ${wasWere(recency.last30)} posted in the last 30 days.`;
}

/**
 * "Are nurse practitioners in demand in {state}?" Only what the data
 * supports: the open roles on this board and the national BLS projection,
 * named national. BLS publishes no state projection here, so the answer
 * makes no state level claim either way.
 */
export function buildStateHubDemandAnswer(input: Pick<StateHubAnswerInput, 'stateName' | 'facts'>): StateHubDemandAnswer {
  const { stateName, facts } = input;
  const period = GROWTH_PERIOD ? ` from ${GROWTH_PERIOD}` : '';
  const lead = `${listsClause(stateName, facts.total)}${employersClause(facts)}, and BLS projects employment of ${NP_PROSE_PLURAL} nationally to grow ${GROWTH.formatted}${period}.`;
  const detail = [
    `That projection covers the whole country, not ${stateName} alone (${GROWTH.source}).`,
    demandRecencySentence(stateName, facts.recency),
  ].filter((sentence): sentence is string => sentence !== null).join(' ');
  return { lead, detail, source: { label: GROWTH.source, href: GROWTH.sourceUrl } };
}

// ─── At a glance ─────────────────────────────────────────────────────────────

export type StateHubGlanceKey =
  | 'openings'
  | 'employers'
  | 'postedMedian'
  | 'blsMedian'
  | 'practice'
  | 'compact'
  | 'board';

export interface StateHubGlanceRow {
  key: StateHubGlanceKey;
  label: string;
  value: string;
  /** The value links here (the board's NCSBN directory page), else null. */
  valueHref: string | null;
  source: string;
  sourceHref: string | null;
}

/**
 * The facts table. A row renders only when its data exist for the state:
 * live counts from 1 up, the posted median only above the gate, the BLS row
 * only when BLS published a median, the practice rows only on the dataset.
 */
export function buildStateHubGlanceRows(input: StateHubAnswerInput): StateHubGlanceRow[] {
  const { facts, env, bls } = input;
  const listings = `Active ${brand.name} postings`;
  const rows: Array<StateHubGlanceRow | null> = [
    facts.total >= 1
      ? { key: 'openings', label: `Open ${NP} jobs`, value: String(facts.total), valueHref: null, source: listings, sourceHref: null }
      : null,
    facts.total >= 1 && facts.distinctEmployers >= 1
      ? { key: 'employers', label: 'Employers hiring', value: String(facts.distinctEmployers), valueHref: null, source: listings, sourceHref: null }
      : null,
    facts.benchmark
      ? {
        key: 'postedMedian',
        label: `Median posted pay on ${brand.name}`,
        value: formatK(facts.benchmark.median),
        valueHref: null,
        source: `${formatCount(facts.benchmark.employers, 'employer')} that list annual pay, each counted once`,
        sourceHref: null,
      }
      : null,
    bls && bls.annualMedian.value !== null
      ? { key: 'blsMedian', label: 'BLS median annual wage', value: formatBlsDollars(bls.annualMedian), valueHref: null, source: BLS_STATE_SOURCE_LABEL, sourceHref: BLS_STATE_SOURCE_URL }
      : null,
    env
      ? { key: 'practice', label: 'AANP practice environment', value: env.authorityLabel, valueHref: null, source: `${FPA.source}, ${getAanpMapVintage()}`, sourceHref: FPA.sourceUrl }
      : null,
    env
      ? { key: 'compact', label: 'Nurse Licensure Compact', value: nlcTableLabel(env.nlcStatus), valueHref: null, source: `NCSBN roster, verified ${NLC_VERIFIED_LABEL}`, sourceHref: NLC_LIVE_ROSTER_URL }
      : null,
    env
      ? { key: 'board', label: 'Licensing board', value: env.boardName, valueHref: env.boardUrl, source: 'NCSBN board directory', sourceHref: null }
      : null,
  ];
  return rows.filter((row): row is StateHubGlanceRow => row !== null);
}

// ─── Sources and dates ───────────────────────────────────────────────────────

export interface StateHubSourceLink {
  label: string;
  href: string;
}

/** Only the sources the hub's answers actually cite. */
export function buildStateHubSources(input: Pick<StateHubAnswerInput, 'env' | 'bls'>): StateHubSourceLink[] {
  const { env, bls } = input;
  const links: Array<StateHubSourceLink | null> = [
    bls ? { label: `BLS OEWS ${BLS_OEWS_REFERENCE_PERIOD} state estimates`, href: BLS_STATE_SOURCE_URL } : null,
    { label: `BLS OEWS ${BLS_OEWS_REFERENCE_PERIOD} national estimates`, href: BLS_NATIONAL_SOURCE_URL },
    { label: GROWTH.source, href: GROWTH.sourceUrl },
    env ? { label: FPA.source, href: FPA.sourceUrl } : null,
    env ? { label: 'NCSBN Nurse Licensure Compact roster', href: NLC_LIVE_ROSTER_URL } : null,
    env ? { label: `NCSBN board directory (${env.boardName})`, href: env.boardUrl } : null,
  ];
  return links.filter((link): link is StateHubSourceLink => link !== null);
}

/**
 * The visible dates, each labelled for what it is: the recount of the live
 * listings (the facts loader's own timestamp, not an editorial review), the
 * BLS reference period, the AANP map's update and the NCSBN roster check.
 */
export function buildStateHubDatesLine(input: Pick<StateHubAnswerInput, 'facts' | 'env'>): string {
  const { facts, env } = input;
  return [
    `Job counts recounted from active postings on ${formatUtcDate(facts.computedAt)}.`,
    `BLS wage data as of ${BLS_OEWS_REFERENCE_PERIOD}.`,
    env
      ? `AANP practice classification as of ${getAanpMapVintage()}; compact status verified against the NCSBN roster on ${NLC_VERIFIED_LABEL}.`
      : null,
  ].filter((sentence): sentence is string => sentence !== null).join(' ');
}

// ─── FAQ additions ───────────────────────────────────────────────────────────

/**
 * The People Also Ask questions the hub FAQ adds (pay and demand), answered
 * from the same builders as their question sections, so the section, the
 * accordion and the FAQPage JSON-LD never disagree. The pay answer is the
 * BLS answer alone: posted pay already has its own entry in buildHubFaqs
 * ("What is the median NP salary in {state}?"), and repeating it here would
 * print the same sentence twice in one accordion. The practice and
 * licensing questions also have entries there, so they are not repeated.
 */
export function buildStateHubPaaFaqs(input: StateHubAnswerInput): FaqEntry[] {
  const questions = stateHubQuestions(input.stateName);
  const pay = buildStateHubPayAnswer(input);
  const demand = buildStateHubDemandAnswer(input);
  return [
    { question: questions.pay, answer: [pay.lead, pay.comparison].filter(Boolean).join(' ') },
    { question: questions.demand, answer: `${demand.lead} ${demand.detail}` },
  ];
}
