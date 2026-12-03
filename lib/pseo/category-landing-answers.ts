/**
 * lib/pseo/category-landing-answers.ts
 *
 * Answer-first builders for the category landing template
 * (lib/pseo/category-landing-template.tsx), pure so every category can be
 * pinned without a database (tests/seo/answer-first-category-landings.test.ts):
 *   - the opening answer, with the role token replaced by the role the H1
 *     prints;
 *   - the question headings of the role, certification and pay sections,
 *     each with the sentence that answers it directly;
 *   - the at-a-glance rows and the sources they cite.
 *
 * Truth rules: the copy comes from lib/pseo/category-landing-content.ts and
 * restates only that entry; counts and the posted median come from the
 * page's own ListingFacts; the only cited figure is the BLS all-NP median,
 * labelled as such and never shown on the APRN axis, whose roles are not
 * NP roles (CQ-06). A pay question is asked only where a figure can
 * answer it.
 */
import { indefiniteArticle } from '@/lib/display-text';
import type { BenchmarkRow } from '@/components/tools/benchmark-model';
import type { ListingFacts } from './listing-facts';
import { getCategoryAxis } from './category-axis-guide';
import { labelSentence } from './category-metadata';
import {
  ROLE_TOKEN,
  type CategoryLandingContent,
  type CertifyingBody,
} from './category-landing-content';
import {
  blsMedianRow,
  openPositionsRow,
  postedMedianRow,
  postedMedianSentence,
  type GlanceRow,
  type SourceLink,
} from './answer-first';

/** Each certifying body's own site, linked from the at-a-glance table and the sources line. */
export const CERTIFYING_BODY_SOURCES: Readonly<Record<CertifyingBody, SourceLink>> = {
  AANPCB: { label: 'AANPCB', href: 'https://www.aanpcert.org/' },
  ANCC: { label: 'ANCC', href: 'https://www.nursingworld.org/our-certifications/' },
  AACN: { label: 'AACN', href: 'https://www.aacn.org/' },
  PNCB: { label: 'PNCB', href: 'https://www.pncb.org/' },
  NCC: { label: 'NCC', href: 'https://www.nccwebsite.org/' },
  NBCRNA: { label: 'NBCRNA', href: 'https://www.nbcrna.com/' },
  AMCB: { label: 'AMCB', href: 'https://www.amcbmidwife.org/' },
};

/** True when the page may print the BLS all-NP median: never on the APRN axis. */
export function receivesNationalNpMedian(slug: string): boolean {
  return getCategoryAxis(slug) !== 'aprn';
}

/**
 * The role name as it reads mid-sentence: "Family Nurse Practitioner
 * (FNP)" becomes "family nurse practitioner (FNP)". Title Case words are
 * lowered and acronyms keep their case.
 */
export function roleSentence(role: string): string {
  return role.replace(/\b[A-Z][a-z’']*[a-z]\b/g, (word) => word.toLowerCase());
}

/** The opening answer as the page prints it: the role token replaced by the role. */
export function renderLandingAnswer(content: Pick<CategoryLandingContent, 'answer'>, role: string): string {
  return content.answer.split(ROLE_TOKEN).join(roleSentence(role));
}

export interface QuestionSection {
  question: string;
  /** The sentence printed directly under the question. */
  answer: string;
}

export interface LandingQuestionSections {
  /** The role section: its first intro paragraph answers, the rest is detail. */
  role: QuestionSection & { detail: string[] };
  certification: QuestionSection;
  /**
   * The pay section. `asked` is false only on the APRN axis below the
   * publishing gate, where no figure answers the question and the heading
   * stays "{role} salary". `lead` is the posted-median sentence when the
   * gate passed; otherwise the salary narrative's own first sentence (the
   * labelled all-NP median) is the answer.
   */
  pay: { heading: string; asked: boolean; lead: string | null };
}

export function buildLandingQuestions(input: {
  slug: string;
  role: string;
  label: string;
  content: CategoryLandingContent;
  benchmark: BenchmarkRow | null;
}): LandingQuestionSections {
  const { slug, role, label, content, benchmark } = input;
  const subject = `${indefiniteArticle(role)} ${roleSentence(role)}`;
  const [lead, ...detail] = content.intro;
  const payQuestion = `How much does ${subject} make?`;
  const pay = benchmark
    ? { heading: payQuestion, asked: true, lead: postedMedianSentence(labelSentence(label), benchmark) }
    : receivesNationalNpMedian(slug)
      ? { heading: payQuestion, asked: true, lead: null }
      : { heading: `${role} salary`, asked: false, lead: null };
  return {
    role: { question: content.roleQuestion ?? `What does ${subject} do?`, answer: lead, detail },
    certification: { question: `What certification does ${subject} need?`, answer: content.certificationAnswer },
    pay,
  };
}

/** The role section's anchor, the source the settings row points at. */
export function roleSectionId(slug: string): string {
  return `about-${slug}`;
}

/**
 * The at-a-glance rows: certification and settings from the entry, then
 * the data rows that pass their own gates (open positions at the display
 * floor, the posted median at the publishing gate, the BLS all-NP median
 * off the APRN axis).
 */
export function buildLandingGlance(input: {
  slug: string;
  content: CategoryLandingContent;
  facts: Pick<ListingFacts, 'total' | 'distinctEmployers' | 'benchmark'>;
}): GlanceRow[] {
  const { slug, content, facts } = input;
  const rows: Array<GlanceRow | null> = [
    {
      label: 'Certification',
      value: content.glance.certification,
      sources: content.glance.bodies.map((body) => CERTIFYING_BODY_SOURCES[body]),
    },
    {
      label: 'Typical settings',
      value: content.glance.settings,
      sources: [{ label: 'Role overview on this page', href: `#${roleSectionId(slug)}` }],
    },
    openPositionsRow(facts),
    postedMedianRow(facts.benchmark),
    receivesNationalNpMedian(slug) ? blsMedianRow() : null,
  ];
  return rows.filter((row): row is GlanceRow => row !== null);
}
