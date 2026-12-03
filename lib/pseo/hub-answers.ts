/**
 * lib/pseo/hub-answers.ts
 *
 * Answer-first copy for the three work-arrangement hubs that keep their
 * own page files (app/jobs/remote, app/jobs/telehealth, app/jobs/part-time;
 * SEO, AEO and GEO round 2, 2026-12-03): the opening answer under the
 * hero, the question headings of the bands that already cover each topic
 * with the sentence that answers each directly, the at-a-glance rows, and
 * the part-time page's FAQ array (one array for the visible answers and
 * the FAQPage JSON-LD).
 *
 * Truth rules:
 *   - "Fully remote" and "telehealth on a fully remote role" are the
 *     pages' own bucket predicates (lib/pseo/landing-where.ts).
 *   - Licensure wording follows the licensure checker: APRN licenses are
 *     issued state by state, and the Nurse Licensure Compact covers the RN
 *     license, not the APRN license (NCSBN, linked).
 *   - Pay: the page's gated posted median, or the cited BLS median labelled
 *     as all nurse practitioners. BLS publishes no remote, telehealth or
 *     part-time series, and the answers say so.
 *   - Controlled-substance prescribing by telehealth is covered by the two
 *     DEA guides the telehealth page links; nothing here restates their
 *     dates or registrations.
 * Pinned by tests/seo/answer-first-hubs.test.ts.
 */
import { brand } from '@/config/brand';
import { indefiniteArticle } from '@/lib/display-text';
import type { ListingFacts } from './listing-facts';
import { NATIONAL_MEDIAN_SENTENCE } from './listing-narrative';
import {
  LISTINGS_SOURCE,
  blsMedianRow,
  openPositionsRow,
  postedMedianRow,
  type GlanceRow,
  type SourceLink,
} from './answer-first';

export type AnswerHubSlug = 'remote' | 'telehealth' | 'part-time';

export const ANSWER_HUB_SLUGS: readonly AnswerHubSlug[] = ['remote', 'telehealth', 'part-time'];

interface HubQuestion {
  question: string;
  /** The sentence printed directly under the question. */
  answer: string;
}

export interface HubAnswerCopy {
  /** 40 to 60 words, shown directly under the hero. */
  answer: string;
  /** The benefits band's question and its direct answer. */
  overview: HubQuestion;
  /** The before-you-apply band's question and its direct answer. */
  howTo: HubQuestion;
  /** The pay band's question; buildHubPayAnswer answers it from the page's facts. */
  payQuestion: string;
  /** The kind of role BLS does not publish pay for separately ("remote"). */
  paySeries: string;
  /** How a listing qualifies for the page: its bucket, in words. */
  qualifies: string;
  /** Whether the at-a-glance table carries the licensure row. */
  licensureRow: boolean;
}

const NP = brand.niche.short;
const NP_PROSE = brand.niche.descriptor;
/** "a nurse practitioner". */
const A_NP_PROSE = `${indefiniteArticle(NP_PROSE)} ${NP_PROSE}`;
/** "an NP". */
const A_NP = `${indefiniteArticle(NP)} ${NP}`;

/** The licensure checker's wording, shortened: the compact covers the RN license only. */
const COMPACT_CLAUSE = 'the Nurse Licensure Compact covers the RN license, not the APRN license';

export const HUB_ANSWERS: Readonly<Record<AnswerHubSlug, HubAnswerCopy>> = {
  remote: {
    answer: `Remote ${NP_PROSE} jobs let you work from home, seeing patients by video or handling utilization review and case management. Every listing on this page is fully remote. You still need an APRN license in each state where your patients are located, because ${COMPACT_CLAUSE}.`,
    overview: {
      question: `What does a remote ${NP_PROSE} do?`,
      answer: `A remote ${NP_PROSE} sees patients over video, or handles utilization review and case management, from a home office with a secure connection, on the hours each listing states.`,
    },
    howTo: {
      question: `How can you work from home as ${A_NP_PROSE}?`,
      answer: 'Hold an active APRN license in each state where your patients are located, set up a private, HIPAA-compliant workspace with a reliable connection, and apply to listings that name the states and the platform the employer uses.',
    },
    payQuestion: `How much do remote ${NP_PROSE}s make?`,
    paySeries: 'remote',
    qualifies: 'Fully remote, with no hybrid or on-site days',
    licensureRow: true,
  },
  telehealth: {
    answer: `Telehealth ${NP_PROSE}s deliver care through video visits, phone consultations, and asynchronous care, and every listing on this page is a fully remote virtual care role. To treat a patient, you need an active APRN license in the state where that patient is located, because licensure is issued state by state.`,
    overview: {
      question: `What does a telehealth ${NP_PROSE} do?`,
      answer: `A telehealth ${NP_PROSE} sees patients through HIPAA-compliant video visits and phone consultations, handles follow-ups and refills remotely, and works from home with a reliable connection and a private space.`,
    },
    howTo: {
      question: `How do you get into telehealth as ${A_NP}?`,
      answer: 'Hold an active APRN license in each state where your patients are located, set up a HIPAA-compliant workspace with a backup connection, and ask each employer about its platform, e-prescribing, and telehealth training.',
    },
    payQuestion: `How much does ${A_NP} make doing telehealth?`,
    paySeries: 'telehealth',
    qualifies: 'Telehealth care on a fully remote role',
    licensureRow: true,
  },
  'part-time': {
    answer: `Part-time ${NP_PROSE} jobs offer a reduced, fixed weekly schedule, such as set clinic days, half-day clinics, or weekend coverage, in outpatient clinics, telehealth panels, hospitals, and other settings. Pay may be quoted per hour, benefits vary with the hours a role guarantees, and shift-by-shift PRN roles are listed separately under per diem.`,
    overview: {
      question: `Can ${A_NP_PROSE} work part-time?`,
      answer: 'Yes. Employers post part-time roles with fixed days, half-day clinics, or weekend coverage, and each listing states the schedule it expects.',
    },
    howTo: {
      question: `What do you need for a part-time ${NP} job?`,
      answer: 'The same credentials as a full-time role in the same specialty: active national certification in your population focus and an APRN license in the state where you practice, plus DEA registration when the role includes prescribing controlled substances.',
    },
    payQuestion: `How much do part-time ${NP_PROSE}s make?`,
    paySeries: 'part-time',
    qualifies: 'Part-time job type, as the employer states it',
    licensureRow: false,
  },
};

/** NCSBN's compact site, the same link the licensure checker cites. */
export const NCSBN_COMPACT_SOURCE: SourceLink = {
  label: 'NCSBN Nurse Licensure Compact',
  href: 'https://www.nursecompact.com/',
};

/** The licensure row: state-by-state APRN licensure, cited to NCSBN. */
function licensureRow(): GlanceRow {
  return {
    label: 'Licensure',
    value: `An APRN license in each state where your patients are located; ${COMPACT_CLAUSE}`,
    sources: [NCSBN_COMPACT_SOURCE],
  };
}

/**
 * A hub's at-a-glance rows: how a listing qualifies, then the data rows
 * that pass their own gates, the licensure row on the remote hubs, and the
 * cited BLS median labelled as all nurse practitioners.
 */
export function buildHubGlance(input: {
  slug: AnswerHubSlug;
  facts: Pick<ListingFacts, 'total' | 'distinctEmployers' | 'benchmark'>;
}): GlanceRow[] {
  const { slug, facts } = input;
  const copy = HUB_ANSWERS[slug];
  const rows: Array<GlanceRow | null> = [
    { label: 'How listings qualify', value: copy.qualifies, sources: [LISTINGS_SOURCE] },
    openPositionsRow(facts),
    copy.licensureRow ? licensureRow() : null,
    postedMedianRow(facts.benchmark),
    blsMedianRow(),
  ];
  return rows.filter((row): row is GlanceRow => row !== null);
}

/** One part-time FAQ entry, the shape the page renders and serializes. */
export interface HubFaq {
  q: string;
  a: string;
}

/**
 * The part-time page's FAQ array: the visible answers and the FAQPage
 * JSON-LD read this one array. `paySentence` is the page's
 * postedPaySentence (the gated median, or the below-gate count with the
 * cited median), or null when no listing states a salary.
 */
export function buildPartTimeFaqs(input: { paySentence: string | null }): HubFaq[] {
  const lead = input.paySentence ?? NATIONAL_MEDIAN_SENTENCE;
  const national = lead.includes(NATIONAL_MEDIAN_SENTENCE) ? '' : ` ${NATIONAL_MEDIAN_SENTENCE}`;
  return [
    {
      q: `Can ${A_NP_PROSE} work part-time?`,
      a: `Yes. Employers post part-time ${NP} roles with a reduced, fixed weekly schedule, such as set clinic days, half-day clinics, or weekend coverage, and each listing on this page states the schedule it expects. Confirm the guaranteed hours and the benefits threshold before you accept.`,
    },
    {
      q: `How many hours do part-time ${NP}s work?`,
      a: 'Hours are set listing by listing. Some employers describe a fixed number of days each week, others half day clinics or weekend coverage. Open a listing on this page to see the schedule the employer expects, and confirm it before you accept.',
    },
    {
      q: `How much do part-time ${NP_PROSE}s make?`,
      a: `${lead}${national} BLS does not publish part-time pay separately, and part-time pay is often quoted per hour rather than per year, so compare offers on the same basis.`,
    },
    {
      q: `Do part-time ${NP}s get benefits?`,
      a: 'Benefits vary by employer and by the hours a role guarantees. Some part-time positions carry prorated health insurance, paid time off and a CME allowance, while shift based roles trade benefits for a higher hourly rate. Ask what the listing includes before you accept.',
    },
    {
      q: `How can ${A_NP_PROSE} make money on the side?`,
      a: `Many ${NP}s hold a part-time role beside a primary job, pick up per diem shifts, or add a part-time telehealth panel, and some combine several part-time positions across settings. Confirm that any non-compete clause allows it, and check that each employer's malpractice coverage extends to the work you do for them.`,
    },
    {
      q: 'Is part-time work a good option for new graduates?',
      a: 'Part-time work can suit new graduates who want gradual clinical exposure, but many employers prefer candidates who can commit to consistent days. A first role that names mentorship and supervision in the listing usually builds skills faster.',
    },
  ];
}
