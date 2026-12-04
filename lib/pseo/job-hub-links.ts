/**
 * lib/pseo/job-hub-links.ts
 *
 * The hub links a job page carries beyond its place and work-mode links
 * (rank audit 2026-12-04 B2): the job's specialty landing, that specialty's
 * salary page and, for a part-time job, the part-time landing. Job pages earn
 * nearly all of the board's clicks and until now linked none of these, so the
 * hubs that carry the head terms received no link from them.
 *
 * A link is offered only while its target indexes: the landing must be in the
 * indexable-landing set (lib/pseo/landing-verdicts.ts), the salary page in the
 * indexable salary-specialty list (lib/salary-guide-specialty.ts). A verdict
 * set that could not be read (null) offers no link. Pure.
 */
import { CATEGORY_AXES, OTHER_BOARD_CATEGORY_SLUGS } from './taxonomy-registry';
import { hubCategoryAnchor } from './hub-category-links';
import { jobTypeValueCategory } from './category-structural';

export interface JobHubLink {
  href: string;
  label: string;
}

const SPECIALTY_SLUGS: ReadonlySet<string> = new Set<string>([...CATEGORY_AXES.specialty, ...CATEGORY_AXES.aprn]);

/** The job's specialty tags, in tag order, leaving out roles another board lists. */
export function jobSpecialtyTags(categoryTags: readonly string[] | null | undefined): string[] {
  return (categoryTags ?? []).filter((tag) => SPECIALTY_SLUGS.has(tag) && !OTHER_BOARD_CATEGORY_SLUGS.has(tag));
}

export interface JobHubLinkInput {
  categoryTags: readonly string[] | null | undefined;
  /** The page's resolved primary employment type. */
  jobType: string | null | undefined;
  /** Indexable category landings, or null when the verdicts could not be read. */
  indexableLandings: ReadonlySet<string> | null;
  /** Indexable specialty salary pages. */
  indexableSalarySpecialties: readonly string[];
}

/** Specialty landing, its salary page, then the part-time landing, in that order. */
export function selectJobHubLinks(input: JobHubLinkInput): JobHubLink[] {
  const { indexableLandings } = input;
  if (!indexableLandings) return [];
  const links: JobHubLink[] = [];
  const specialty = jobSpecialtyTags(input.categoryTags).find((tag) => indexableLandings.has(tag));
  if (specialty) {
    links.push({ href: `/jobs/${specialty}`, label: hubCategoryAnchor(specialty) });
    if (input.indexableSalarySpecialties.includes(specialty)) {
      const noun = hubCategoryAnchor(specialty).replace(/ jobs$/, '');
      links.push({ href: `/salary-guide/specialty/${specialty}`, label: `${noun} salary` });
    }
  }
  if (jobTypeValueCategory(input.jobType) === 'part-time' && indexableLandings.has('part-time')) {
    links.push({ href: '/jobs/part-time', label: hubCategoryAnchor('part-time') });
  }
  return links;
}

