import { Prisma } from '@prisma/client';
import { FilterState } from '@/types/filters';
import { OFF_SPECIALTY_TITLE_MARKERS, NON_PROVIDER_TITLE_MARKERS, PSYCH_EMPLOYER_ALLOWLIST, DUAL_ROLE_PATTERNS } from '@/lib/utils/job-filter';
import {
    PSYCH_TITLE_SIGNALS,
    PSYCH_EMPLOYER_PATTERNS,
    NP_CREDENTIAL_SIGNALS,
    NEVER_LISTED_TITLE_MARKERS,
    NON_PSYCH_EMPLOYER_BLOCKLIST,
    NON_US_EMPLOYERS,
    ROLE_TITLE_REGEX,
    TITLE_CONTEXT_WORDS,
} from '@/config/niche/relevance';
import { CATEGORY_AXES, OTHER_BOARD_CATEGORY_SLUGS } from '@/lib/pseo/taxonomy-registry';
import { NON_NP_PROFESSION_CLASSES } from '@/lib/profession-classifier';
import { extractSearchQueryIntent, buildSearchConditionSet } from '@/lib/search-query-intent';
import { liveLinkWhere } from '@/lib/dead-link-threshold';
import { STATE_CODE_TO_NAME, toStateCode } from '@/lib/us-states';
import {
    CANONICAL_CATEGORY_SLUGS,
    withTagFallback,
    type CategoryTag,
} from '@/lib/pseo/category-tagger';
import {
    NEW_GRAD_EXCLUSIONS,
    NEW_GRAD_EXTRA_OR,
    NEW_GRAD_TITLE_OR,
    newGradWhereClause,
} from '@/lib/pseo/new-grad-clause';

// The new grad predicate lives in a leaf module so the category tagger can
// read it without an import cycle; re-exported under its historical name.
export { newGradWhereClause };

/**
 * "Posted Within" semantics (revised 2026-05-06).
 *
 *   24h  → ingested in last 24h AND original post ≤ 3 days old
 *           ("what's new on the board, capped so 30-day-old originals
 *            don't surface as fresh")
 *   3d / 7d / 30d → originalPostedAt ≥ now − window  (strict)
 *
 * NULL originalPostedAt is excluded from every window. The normalizer
 * defaults missing dates to `new Date()` at ingest, so this affects
 * only legacy rows (~0% of current inventory).
 */
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type PostedWithinWindow = '24h' | '3d' | '7d' | '30d';

export function freshnessClause(
  now: Date,
  window: PostedWithinWindow,
): Prisma.JobWhereInput {
  if (window === '24h') {
    return {
      AND: [
        { createdAt: { gte: new Date(now.getTime() - ONE_DAY_MS) } },
        { originalPostedAt: { gte: new Date(now.getTime() - THREE_DAYS_MS) } },
      ],
    };
  }

  const ms = postedWithinToMs(window);
  if (ms === null) return {};
  return { originalPostedAt: { gte: new Date(now.getTime() - ms) } };
}

export function postedWithinToMs(window: string): number | null {
  switch (window) {
    case '24h': return 24 * 60 * 60 * 1000;
    case '3d':  return 3 * 24 * 60 * 60 * 1000;
    case '7d':  return 7 * 24 * 60 * 60 * 1000;
    case '30d': return 30 * 24 * 60 * 60 * 1000;
    default:    return null;
  }
}

/**
 * Candidate-side experience buckets exposed by the "Your experience" filter.
 * Collapsed from the old {1,2,5,7,10} set: no job on the board states a minimum
 * above 5 years, so the 7+/10+ buckets were provably identical to 5+ (dead
 * options). The employer-facing post-job picker keeps its finer
 * EXPERIENCE_BUCKETS granularity (lib/experience-label.ts) — only the candidate
 * FILTER is coarsened so every option stays populated.
 */
export const EXPERIENCE_FILTER_BUCKETS = [1, 2, 5] as const;
export type ExperienceFilterBucket = (typeof EXPERIENCE_FILTER_BUCKETS)[number];

/**
 * When true, a job with no stated minimum (null minYearsExperience) qualifies
 * for every "I have N+ years" bucket. Correct while the column is largely
 * unpopulated (scripts/backfill-experience.ts hasn't run): excluding nulls
 * would empty the candidate bands. Flip to false — ONE line — once the column
 * is backfilled so the bands match only explicit requirements and counts
 * decrease with N. Read by BOTH buildWhereClause and the filter-counts route,
 * so the predicate and the badge counts can never diverge.
 */
export const EXPERIENCE_NULL_QUALIFIES = true;

/**
 * "I have N+ years" candidate-qualifies clause. A candidate with N years
 * qualifies for any job whose stated minimum is ≤ N, plus — while
 * EXPERIENCE_NULL_QUALIFIES — jobs that state no minimum at all.
 */
export function minYearsQualifyClause(n: number): Prisma.JobWhereInput {
  if (EXPERIENCE_NULL_QUALIFIES) {
    return {
      OR: [
        { minYearsExperience: { lte: n } },
        { minYearsExperience: null },
      ],
    };
  }
  return { minYearsExperience: { lte: n } };
}

/**
 * Display labels for category / specialty slugs. Labels DERIVE from the
 * slug (title case) so new taxonomy entries label themselves; overrides
 * cover only the slugs whose display form isn't plain title case. Niche
 * vocabulary stays in lib/pseo/taxonomy-registry.ts — no specialty list
 * is restated here.
 */
const CATEGORY_LABEL_OVERRIDES: Record<string, string> = {
    'adult-gerontology': 'Adult-Gerontology',
    'full-time': 'Full-Time',
    'lgbtq': 'LGBTQ+',
    'mid-career': 'Mid-Career',
    'part-time': 'Part-Time',
    'va': 'VA',
    'women-health': "Women's Health",
};

export function categoryFilterLabel(slug: string): string {
    const override = CATEGORY_LABEL_OVERRIDES[slug];
    if (override) return override;
    return slug
        .split('-')
        .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : word))
        .join(' ');
}

/**
 * /jobs Specialty filter — the clinical specialty axis from the taxonomy
 * registry, then the APRN roles this board lists (owner decision D52,
 * 2026-11-19, less nurse anesthesia since 2026-12-01: those postings are
 * listed on a board of their own, see NON_NP_PROFESSION_CLASSES), matched at
 * query time via the precomputed Job.categoryTags column (withTagFallback
 * keeps not-yet-backfilled rows visible through the ingest classifier's
 * legacy keyword OR). Option values ARE the registry slugs, so the filter
 * UI, the ?specialty= URL param, and the pSEO category pages can never
 * drift. The legacy 'Telehealth' / 'Travel' param values are NOT in this
 * list — they are work-type filters with a pre-registry URL contract,
 * handled separately in buildWhereClause.
 */
export interface SpecialtyFilterOption {
    /** URL param value — a taxonomy-registry specialty slug. */
    value: string;
    /** Human-readable checkbox / pill label. */
    label: string;
}

/**
 * Sidebar labels for the APRN roles, as the /jobs hub links them
 * (lib/pseo/hub-category-links.ts). Option labels only: categoryFilterLabel
 * keeps the plain form, because a job alert created from the filter uses it
 * as a title substring (app/jobs/JobsPageClient.tsx), which
 * "Nurse Midwifery (CNM)" would never match.
 */
const APRN_OPTION_LABELS: Readonly<Record<string, string>> = {
    'midwifery': 'Nurse Midwifery (CNM)',
    'clinical-nurse-specialist': 'Clinical Nurse Specialist (CNS)',
};

export const SPECIALTY_FILTER_OPTIONS: readonly SpecialtyFilterOption[] =
    [...CATEGORY_AXES.specialty, ...CATEGORY_AXES.aprn].filter((slug) => !OTHER_BOARD_CATEGORY_SLUGS.has(slug)).map((slug) => ({
        value: slug,
        label: APRN_OPTION_LABELS[slug] ?? categoryFilterLabel(slug),
    }));

const SPECIALTY_FILTER_SLUG_SET: ReadonlySet<string> = new Set<string>(SPECIALTY_FILTER_OPTIONS.map((opt) => opt.value));

function isCanonicalCategorySlug(slug: string): slug is CategoryTag {
    return (CANONICAL_CATEGORY_SLUGS as readonly string[]).includes(slug);
}

/**
 * "Senior <credential>" / "Lead <credential>" title clauses for the
 * senior and mid-career matchers, derived from the niche pack's
 * credential vocabulary (ROLE_TITLE_REGEX short tokens + the long-form
 * TITLE_CONTEXT_WORDS) so seniority matching works for EVERY NP/APRN
 * credential the board serves — "Senior FNP", "Lead CRNA",
 * "Senior AGACNP" — instead of a single specialty's abbreviation.
 */
const SHORT_CREDENTIAL_ALTERNATION = ROLE_TITLE_REGEX.source.match(/\(\?:([a-z|]+)\)/);
const SENIOR_LEAD_CREDENTIAL_TERMS: readonly string[] = Array.from(
    new Set(
        [
            ...(SHORT_CREDENTIAL_ALTERNATION ? SHORT_CREDENTIAL_ALTERNATION[1].split('|') : []),
            ...TITLE_CONTEXT_WORDS.map((word) => word.trim()),
        ].filter((word) => word.length > 1),
    ),
);

const SENIOR_LEAD_TITLE_CLAUSES: Prisma.JobWhereInput[] = ['senior', 'lead'].flatMap(
    (prefix) =>
        SENIOR_LEAD_CREDENTIAL_TERMS.map(
            (credential): Prisma.JobWhereInput => ({
                title: { contains: `${prefix} ${credential}`, mode: 'insensitive' },
            }),
        ),
);

/**
 * LEGACY category keyword registry (title sweeps). Since the indexing audit
 * (CQ-14, fixSoon 11) no category page and no ?category= query reads it:
 * every one counts the category's one predicate, categoryPredicate in
 * lib/pseo/category-tagger.ts (see landingBucketWhere in
 * lib/pseo/landing-where.ts). What still reads these entries:
 * buildCategoryWhereClause (the /about counts until they move to
 * landingBucketWhere), the job alerts service's new grad branch and the
 * scripts/audit tools. The new grad lists are the live ones, owned by
 * lib/pseo/new-grad-clause.ts.
 *
 * Keys are taxonomy-registry slugs (lib/pseo/taxonomy-registry.ts).
 */
// Per-slug structured-flag OR clauses that augment the keyword regex.
export const CATEGORY_EXTRA_OR: Record<string, Prisma.JobWhereInput[]> = {
  // newGradFriendly flag OR the 0-yr "New grad accepted" bucket (min=0). The
  // latter is the same signal the JobCard chip shows for min=0, so the filter,
  // the ?category=new-grad path, and the /jobs/new-grad pSEO page all agree
  // (lib/pseo/new-grad-clause.ts owns the list).
  'new-grad': NEW_GRAD_EXTRA_OR,
};

export const CATEGORY_FILTERS: Record<string, Prisma.JobWhereInput[]> = {
  'community-health': [
    { title: { contains: 'community health', mode: 'insensitive' } },
    { title: { contains: 'community mental health', mode: 'insensitive' } },
    { title: { contains: 'community clinic', mode: 'insensitive' } },
    { title: { contains: 'community psychiatry', mode: 'insensitive' } },
    { title: { contains: 'community based', mode: 'insensitive' } },
    { title: { contains: 'FQHC', mode: 'insensitive' } },
    { title: { contains: 'public health', mode: 'insensitive' } },
  ],
  'correctional': [
    { title: { contains: 'correctional', mode: 'insensitive' } },
    { title: { contains: 'corrections', mode: 'insensitive' } },
    { title: { contains: 'prison', mode: 'insensitive' } },
    { title: { contains: 'forensic', mode: 'insensitive' } },
    { title: { contains: 'jail', mode: 'insensitive' } },
    { title: { contains: 'detention', mode: 'insensitive' } },
    { title: { contains: 'incarcerat', mode: 'insensitive' } },
  ],
  // Bare `fellowship` / `residency` removed 2026-05-15 — they matched
  // post-grad APP fellowships requiring 3-5 yrs prior NP experience.
  // The `program` suffix is required so NP residency / fellowship
  // training programs are caught while post-grad fellowships aren't
  // (lib/pseo/new-grad-clause.ts owns the list).
  'new-grad': NEW_GRAD_TITLE_OR,
  'outpatient': [
    { title: { contains: 'outpatient', mode: 'insensitive' } },
    { title: { contains: 'out-patient', mode: 'insensitive' } },
    { title: { contains: 'private practice', mode: 'insensitive' } },
    { title: { contains: 'community mental health', mode: 'insensitive' } },
  ],
  'telehealth': [
    { title: { contains: 'telehealth', mode: 'insensitive' } },
    { title: { contains: 'telemedicine', mode: 'insensitive' } },
    { title: { contains: 'telepsychiatry', mode: 'insensitive' } },
    { title: { contains: 'virtual', mode: 'insensitive' } },
  ],
  'contract': [
    { title: { contains: 'contract', mode: 'insensitive' } },
    { title: { contains: 'temp-to-perm', mode: 'insensitive' } },
    { title: { contains: 'temporary', mode: 'insensitive' } },
  ],
  'entry-level': [
    { title: { contains: 'entry level', mode: 'insensitive' } },
    { title: { contains: 'entry-level', mode: 'insensitive' } },
    { title: { contains: 'new grad', mode: 'insensitive' } },
    { title: { contains: 'new graduate', mode: 'insensitive' } },
  ],
  'full-time': [
    { title: { contains: 'full-time', mode: 'insensitive' } },
    { title: { contains: 'full time', mode: 'insensitive' } },
    { title: { contains: 'FT ', mode: 'insensitive' } },
    { title: { contains: 'permanent', mode: 'insensitive' } },
  ],
  'geriatric': [
    { title: { contains: 'geriatric', mode: 'insensitive' } },
    { title: { contains: 'geropsych', mode: 'insensitive' } },
    { title: { contains: 'elderly', mode: 'insensitive' } },
    { title: { contains: 'senior living', mode: 'insensitive' } },
    { title: { contains: 'nursing home', mode: 'insensitive' } },
  ],
  'hospital': [
    { title: { contains: 'hospital', mode: 'insensitive' } },
    { title: { contains: 'acute care', mode: 'insensitive' } },
    { title: { contains: 'acute psych', mode: 'insensitive' } },
  ],
  'lgbtq': [
    { title: { contains: 'LGBTQ', mode: 'insensitive' } },
    { title: { contains: 'transgender', mode: 'insensitive' } },
    { title: { contains: 'gender-affirming', mode: 'insensitive' } },
    { title: { contains: 'gender affirming', mode: 'insensitive' } },
    { title: { contains: 'gender identity', mode: 'insensitive' } },
    { title: { contains: 'affirming care', mode: 'insensitive' } },
  ],
  'locum-tenens': [
    { title: { contains: 'locum', mode: 'insensitive' } },
    { title: { contains: 'locums', mode: 'insensitive' } },
    { title: { contains: 'temporary assignment', mode: 'insensitive' } },
  ],
  'mid-career': [
    { title: { contains: 'experienced', mode: 'insensitive' } },
    { title: { contains: 'supervisor', mode: 'insensitive' } },
    { title: { contains: 'program director', mode: 'insensitive' } },
    { title: { contains: 'clinical director', mode: 'insensitive' } },
    { title: { contains: 'lead clinician', mode: 'insensitive' } },
    { title: { contains: 'senior NP', mode: 'insensitive' } },
    // Senior/lead forms for every NP/APRN credential in the niche pack —
    // replaces two hardcoded single-credential literals that only matched
    // the donor board's specialty abbreviation.
    ...SENIOR_LEAD_TITLE_CLAUSES,
  ],
  'part-time': [
    { title: { contains: 'part-time', mode: 'insensitive' } },
    { title: { contains: 'part time', mode: 'insensitive' } },
    { title: { contains: 'PRN', mode: 'insensitive' } },
  ],
  'per-diem': [
    { title: { contains: 'per diem', mode: 'insensitive' } },
    { title: { contains: 'per-diem', mode: 'insensitive' } },
  ],
  'private-practice': [
    { title: { contains: 'private practice', mode: 'insensitive' } },
    { title: { contains: 'group practice', mode: 'insensitive' } },
    { title: { contains: 'solo practice', mode: 'insensitive' } },
    { title: { contains: 'independent practice', mode: 'insensitive' } },
  ],
  'senior': [
    // Title-based leadership / senior-IC keywords only. Salary-OR and the
    // bare "years of experience" description match were removed 2026-05-14
    // because they swept in ~45% of the board. The structured
    // `minYearsExperience >= 5` clause below replaces those signals.
    // Senior/lead-IC forms for every NP/APRN credential in the niche pack
    // ("Senior FNP", "Lead CRNA", …) — replaces the donor board's
    // single-credential literals so seniority matching works across the
    // whole taxonomy.
    { title: { contains: 'senior NP', mode: 'insensitive' } },
    ...SENIOR_LEAD_TITLE_CLAUSES,
    { title: { contains: 'clinical lead', mode: 'insensitive' } },
    { title: { contains: 'clinical leader', mode: 'insensitive' } },
    { title: { contains: 'NP supervisor', mode: 'insensitive' } },
    { title: { contains: 'APRN supervisor', mode: 'insensitive' } },
    { title: { contains: 'nurse practitioner supervisor', mode: 'insensitive' } },
    { title: { contains: 'medical director', mode: 'insensitive' } },
    { title: { contains: 'clinical director', mode: 'insensitive' } },
    { title: { contains: 'program director', mode: 'insensitive' } },
    { title: { contains: 'clinic director', mode: 'insensitive' } },
    { title: { contains: 'vice president', mode: 'insensitive' } },
    // Structured experience: 5+ years required
    { minYearsExperience: { gte: 5 } },
  ],
  'travel': [
    // Scoped to explicit travel terms only. The previous regex matched
    // `locum` and bare `assignment`, which made /jobs/travel a strict
    // superset of /jobs/locum-tenens (100% overlap). Travel-nursing
    // postings reliably include the word "travel".
    { title: { contains: 'travel', mode: 'insensitive' } },
    { title: { contains: 'traveling', mode: 'insensitive' } },
    { title: { contains: 'travel assignment', mode: 'insensitive' } },
  ],
  '1099': [
    { title: { contains: '1099', mode: 'insensitive' } },
    { title: { contains: 'independent contractor', mode: 'insensitive' } },
    { title: { contains: 'independent practice', mode: 'insensitive' } },
    { description: { contains: '1099', mode: 'insensitive' } },
  ],
  'inpatient': [
    { title: { contains: 'inpatient', mode: 'insensitive' } },
    { title: { contains: 'in-patient', mode: 'insensitive' } },
    { title: { contains: 'acute care', mode: 'insensitive' } },
    { title: { contains: 'hospital', mode: 'insensitive' } },
  ],
  // Veterans Affairs employment. The previous `contains: 'VA '` matched
  // employer names like "Nova Medical" (substring "va "). Removed; we
  // require explicit "Veterans" / "VHA" / "Department of Veterans"
  // tokens that don't collide with state abbreviations or generic names.
  'va': [
    { employer: { contains: 'Veterans Affairs', mode: 'insensitive' } },
    { employer: { contains: 'Department of Veterans', mode: 'insensitive' } },
    { employer: { contains: 'VHA', mode: 'insensitive' } },
    { employer: { startsWith: 'VA ', mode: 'insensitive' } },
    { title: { contains: 'Veterans Affairs', mode: 'insensitive' } },
    { title: { contains: 'VA Medical Center', mode: 'insensitive' } },
  ],
  // Veterans-population focus. Dropped `contains: 'VA '` — it matched
  // "VA License" (Virginia state-license requirement, not veterans).
  'veterans': [
    { title: { contains: 'veteran', mode: 'insensitive' } },
    { title: { contains: 'military', mode: 'insensitive' } },
    { title: { contains: 'VHA', mode: 'insensitive' } },
    { title: { contains: 'combat', mode: 'insensitive' } },
    { title: { contains: 'PTSD', mode: 'insensitive' } },
  ],
  'remote': [
    // Remote uses isRemote boolean, not title-based — see CATEGORY_SPECIAL_FILTERS
  ],
};

/**
 * Category Exclusion Registry
 * Negative filters to remove false positives from category results.
 * Each entry is a list of conditions — any matching job is EXCLUDED.
 */
export const CATEGORY_EXCLUSIONS: Record<string, Prisma.JobWhereInput[]> = {
  'new-grad': NEW_GRAD_EXCLUSIONS,
  'part-time': [
    // PRN sometimes appears alongside Full-Time in dual-listing titles
    // like "Part or Full Time" / "FT/PRN". Use the structured jobType
    // column as a tie-breaker: if the employer normalized the row to
    // Full-Time, it doesn't belong on /jobs/part-time.
    { jobType: { equals: 'Full-Time', mode: 'insensitive' } },
  ],
  'senior': [
    // Exclude non-clinical / non-provider leadership roles
    { title: { contains: 'Nursing Director', mode: 'insensitive' } },
    { title: { contains: 'HR Director', mode: 'insensitive' } },
    { title: { contains: 'IT Director', mode: 'insensitive' } },
    { title: { contains: 'Finance Director', mode: 'insensitive' } },
    { title: { contains: 'Rise Director', mode: 'insensitive' } },
    { title: { contains: 'Non-Supervisory', mode: 'insensitive' } },
    // Exclude pure psychiatrist roles (no NP/Nurse mention)
    {
      AND: [
        { title: { contains: 'Psychiatrist', mode: 'insensitive' } },
        { NOT: { title: { contains: 'Nurse', mode: 'insensitive' } } },
        { NOT: { title: { contains: 'PMHNP', mode: 'insensitive' } } },
        { NOT: { title: { contains: 'APRN', mode: 'insensitive' } } },
        { NOT: { title: { contains: ' NP', mode: 'insensitive' } } },
      ],
    },
  ],
  'outpatient': [
    // Exclude MD Psychiatrist roles that don't mention NP/Nurse/PMHNP/APRN
    {
      AND: [
        { title: { contains: 'Psychiatrist', mode: 'insensitive' } },
        { NOT: { title: { contains: 'Nurse', mode: 'insensitive' } } },
        { NOT: { title: { contains: 'Practitioner', mode: 'insensitive' } } },
        { NOT: { title: { contains: 'PMHNP', mode: 'insensitive' } } },
        { NOT: { title: { contains: 'APRN', mode: 'insensitive' } } },
        { NOT: { title: { contains: ' NP', mode: 'insensitive' } } },
      ],
    },
  ],
};

/**
 * Global Exclusions — applied to EVERY query site-wide.
 * Removes jobs that should never appear on the board (roles that are not
 * NP/APRN positions at all — see config/niche/relevance.ts).
 */
// Query-time vocabularies (PSYCH_TITLE_SIGNALS, NP_CREDENTIAL_SIGNALS,
// NON_PSYCH_EMPLOYER_BLOCKLIST) live in config/niche/relevance.ts alongside
// the ingest gate's keyword data — one pack per niche, two gates in lockstep.
//
// Psychiatric signal in the EMPLOYER name: the pack's employer-name patterns
// plus the known-psych allowlist whose names carry no psych keyword
// (e.g. Lyra Health, Talkiatry).
const PSYCH_EMPLOYER_SIGNALS = [
  ...PSYCH_EMPLOYER_PATTERNS,
  ...PSYCH_EMPLOYER_ALLOWLIST,
];

// NP-signal rescue for the provider-class / role-class exclusions below.
// Deliberately NARROWER than PSYCH_TITLE_SIGNALS: it must not contain the
// bare 'cnm' substring ('Clinical Nurse Manager – CNM' would rescue itself)
// or employer-name patterns (a podiatrist AT a health system is still a
// podiatrist).
const NP_TITLE_RESCUE_SIGNALS = [
  'Practitioner', 'PMHNP', 'APRN', 'ARNP', ' NP', 'NP-C', 'CRNA', 'Midwife',
  // Dual-role titles where no space precedes 'NP': '(NP/PA-C)', '(PA/NP)'.
  '/NP', 'NP/',
];

/**
 * Practitioner nouns (never the field: 'Obstetrician' not 'Obstetrics',
 * 'Pediatrician' not 'Pediatric') that name an MD/DO specialist role, plus
 * 'Pharmacist' (the classifier's other_clinical class). Multi-character
 * substrings only; none occurs inside an NP title word.
 */
export const PHYSICIAN_SPECIALTY_TITLE_MARKERS: readonly string[] = [
  'Obstetrician', 'Gynecologist', 'Anesthesiologist', 'Radiologist', 'Surgeon',
  'Cardiologist', 'Pediatrician', 'Neurologist', 'Oncologist', 'Dermatologist',
  'Gastroenterologist', 'Pulmonologist', 'Nephrologist', 'Urologist',
  'Endocrinologist', 'Rheumatologist', 'Pathologist', 'Intensivist',
  'Nocturnist', 'Internist', 'Ophthalmologist', 'Hematologist', 'Pharmacist',
];

export const GLOBAL_EXCLUSIONS: Prisma.JobWhereInput[] = [
  // ── Profession-class gate (live-review fix #1, the durable exclusion) ──
  // Rows the classifier has marked as a non-NP profession are excluded from
  // every published listing surface. The explicit `not: null` conjunct
  // guarantees NULL (unclassified) rows PASS — pre-backfill inventory keeps
  // its current behavior until scripts/backfill-profession-class.ts has
  // classified it. Title-pattern clauses below cover the already-published
  // NULL rows in the meantime.
  {
    AND: [
      { professionClass: { not: null } },
      { professionClass: { in: [...NON_NP_PROFESSION_CLASSES] } },
    ],
  },
  // ── Provider-class title veto for pre-backfill NULL rows (review 1a/1c/1d) ──
  // Rows ingested before the classifier existed have professionClass = NULL
  // and pass the gate above, so the known leaked provider classes are hidden
  // by TITLE until scripts/backfill-profession-class.ts stamps them: the 6
  // published Podiatrist rows, the Ascend '(PA),' posting, 'Clinical Nurse
  // Manager – CNM', 'Clinical Educator', 'Nurse Manager - Homeless Services'.
  // Prisma `contains` cannot express word boundaries, so only unambiguous
  // multi-character tokens appear here (bare 'DPM'/'PA' word-forms are the
  // classifier's job). NP_TITLE_RESCUE_SIGNALS narrowly exempts dual-role
  // titles ('Psychologist or PMHNP', 'Nurse Practitioner Educator').
  {
    AND: [
      {
        OR: [
          'Podiatrist', 'Podiatric', 'Dentist', 'Optometrist', 'Chiropractor',
          'Psychologist', 'Educator', 'Nurse Manager', '(PA)', 'PA-C',
        ].map((m): Prisma.JobWhereInput => ({ title: { contains: m, mode: 'insensitive' } })),
      },
      {
        NOT: {
          OR: NP_TITLE_RESCUE_SIGNALS.map((w): Prisma.JobWhereInput => ({ title: { contains: w, mode: 'insensitive' } })),
        },
      },
    ],
  },
  // ── Physician-specialty title veto for unclassified rows (P10 jobs #3) ──
  // The classifier's physician rule keys on psychiatrist / physician / MD
  // tokens, so specialty-named physician posts ('Obstetrician/Gynecologist-
  // Hospitalist', 'Anesthesiologist', 'Radiologist') reach a NULL
  // professionClass and passed every clause here. Scoped to NULL rows: a
  // classified row is governed by the class gate above. Rescued by the same
  // NP signals as the provider-class veto plus 'Nurse' and 'Advanced
  // Practice' ('Nurse Practitioner, OB/GYN Hospitalist' stays listed).
  {
    AND: [
      { professionClass: null },
      {
        OR: PHYSICIAN_SPECIALTY_TITLE_MARKERS.map((m): Prisma.JobWhereInput => ({ title: { contains: m, mode: 'insensitive' } })),
      },
      {
        NOT: {
          OR: [...NP_TITLE_RESCUE_SIGNALS, 'Nurse', 'Advanced Practice'].map(
            (w): Prisma.JobWhereInput => ({ title: { contains: w, mode: 'insensitive' } }),
          ),
        },
      },
    ],
  },
  // Exclude pure MD Psychiatrist roles (no NP/Nurse/PMHNP/APRN mention)
  {
    AND: [
      { title: { contains: 'Psychiatrist', mode: 'insensitive' } },
      { NOT: { title: { contains: 'Nurse', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'Practitioner', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'PMHNP', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'APRN', mode: 'insensitive' } } },
      { NOT: { title: { contains: ' NP', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'ARNP', mode: 'insensitive' } } },
    ],
  },
  // Exclude pure Physician roles
  {
    AND: [
      { title: { contains: 'Physician', mode: 'insensitive' } },
      { NOT: { title: { contains: 'Nurse', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'Practitioner', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'PMHNP', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'APRN', mode: 'insensitive' } } },
      { NOT: { title: { contains: ' NP', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'APP', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'Collaborat', mode: 'insensitive' } } },
      // 'Physician Assistant or ACNP' / 'Physician Assistant or FNP-C': the
      // NP half is an abbreviation none of the tokens above match.
      { NOT: { title: { contains: 'ACNP', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'FNP', mode: 'insensitive' } } },
      { NOT: { title: { contains: '/NP', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'NP/', mode: 'insensitive' } } },
    ],
  },
  // Exclude pure MD/DO roles
  {
    AND: [
      { title: { contains: 'MD/DO', mode: 'insensitive' } },
      { NOT: { title: { contains: ' NP', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'Nurse', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'PMHNP', mode: 'insensitive' } } },
      { NOT: { title: { contains: 'APRN', mode: 'insensitive' } } },
    ],
  },
  // Exclude OFF-SPECIALTY NP/PA roles that leak from aggregators — Family NP,
  // primary care, hospice, women's health, oncology, etc. A job is excluded
  // when its TITLE names another specialty AND there is no psychiatric signal
  // in the title or employer name. Description is deliberately NOT consulted:
  // a primary-care JD (e.g. One Medical) that lists "behavioral health" once
  // among its services must still be excluded. This mirrors the off-specialty
  // veto in lib/utils/job-filter.ts (the ingest gate) at query time, so
  // already-ingested rows are hidden site-wide without a data mutation.
  {
    AND: [
      { OR: OFF_SPECIALTY_TITLE_MARKERS.map((m): Prisma.JobWhereInput => ({ title: { contains: m, mode: 'insensitive' } })) },
      {
        NOT: {
          OR: [
            ...PSYCH_TITLE_SIGNALS.map((w): Prisma.JobWhereInput => ({ title: { contains: w, mode: 'insensitive' } })),
            ...PSYCH_EMPLOYER_SIGNALS.map((w): Prisma.JobWhereInput => ({ employer: { contains: w, mode: 'insensitive' } })),
          ],
        },
      },
    ],
  },
  // Exclude BARE dual-role "Nurse Practitioner or Physician Assistant" titles
  // (no specialty, no psych word) with no psychiatric signal in the title or
  // employer. These are primary-care / hospice staffing posts (One Medical,
  // Ennoble Care). Psych NP-or-PA roles ARE wanted, but they carry a psych word
  // in the title or a psych employer and so are rescued by the NOT clause.
  {
    AND: [
      { OR: DUAL_ROLE_PATTERNS.map((m): Prisma.JobWhereInput => ({ title: { contains: m, mode: 'insensitive' } })) },
      {
        NOT: {
          OR: [
            ...PSYCH_TITLE_SIGNALS.map((w): Prisma.JobWhereInput => ({ title: { contains: w, mode: 'insensitive' } })),
            ...PSYCH_EMPLOYER_SIGNALS.map((w): Prisma.JobWhereInput => ({ employer: { contains: w, mode: 'insensitive' } })),
          ],
        },
      },
    ],
  },
  // Exclude non-provider / non-NP roles (recruiter, psychometrist, growth/
  // patient-access, epileptologist) — not PMHNP postings even when the JD
  // mentions psychiatry. Guarded so a title carrying a real NP/PA credential
  // is never excluded.
  {
    AND: [
      { OR: NON_PROVIDER_TITLE_MARKERS.map((m): Prisma.JobWhereInput => ({ title: { contains: m, mode: 'insensitive' } })) },
      {
        NOT: {
          OR: NP_CREDENTIAL_SIGNALS.map((w): Prisma.JobWhereInput => ({ title: { contains: w, mode: 'insensitive' } })),
        },
      },
    ],
  },
  // Exclude generic NP titles from confirmed non-psych employers, unless the
  // specific posting's title carries a psych signal.
  {
    AND: [
      { OR: NON_PSYCH_EMPLOYER_BLOCKLIST.map((e): Prisma.JobWhereInput => ({ employer: { contains: e, mode: 'insensitive' } })) },
      {
        NOT: {
          OR: PSYCH_TITLE_SIGNALS.map((w): Prisma.JobWhereInput => ({ title: { contains: w, mode: 'insensitive' } })),
        },
      },
    ],
  },
  // Exclude titles that are never this board's job whatever credential they
  // carry, and employers outside the United States a feed places in an
  // American town (config/niche/relevance.ts). No rescue.
  {
    OR: [
      ...NEVER_LISTED_TITLE_MARKERS.map((m): Prisma.JobWhereInput => ({ title: { contains: m, mode: 'insensitive' } })),
      ...NON_US_EMPLOYERS.map((e): Prisma.JobWhereInput => ({ employer: { contains: e, mode: 'insensitive' } })),
    ],
  },
];

/**
 * LEGACY: a category clause from the keyword registry above.
 * Applies: CATEGORY_FILTERS + CATEGORY_EXCLUSIONS + GLOBAL_EXCLUSIONS.
 * Category pages and ?category= no longer use it (they count
 * landingBucketWhere, lib/pseo/landing-where.ts); new code must not either.
 *
 * @param slug  Category slug (e.g. '1099', 'addiction')
 * @param extra Additional Prisma conditions merged at the top level
 *              (e.g. { isRemote: { not: true } } for inpatient)
 */
export function buildCategoryWhereClause(
  slug: string,
  extra: Prisma.JobWhereInput = {},
): Prisma.JobWhereInput {
  const andConditions: Prisma.JobWhereInput[] = [];

  // Category filter (OR conditions from registry, plus any structured
  // extras for this slug — CATEGORY_EXTRA_OR is module-scoped and shared
  // with buildWhereClause's ?category= branch).
  const baseOr = CATEGORY_FILTERS[slug] ?? [];
  const extraOr = CATEGORY_EXTRA_OR[slug] ?? [];
  if (baseOr.length || extraOr.length) {
    andConditions.push({ OR: [...baseOr, ...extraOr] });
  }

  // Category-specific exclusions
  if (CATEGORY_EXCLUSIONS[slug]) {
    CATEGORY_EXCLUSIONS[slug].forEach(exclusion => {
      andConditions.push({ NOT: exclusion });
    });
  }

  // Global exclusions (removes out-of-scope non-NP roles)
  GLOBAL_EXCLUSIONS.forEach(exclusion => {
    andConditions.push({ NOT: exclusion });
  });
  // Dead links answer 410 on their own URL, so no listing shows them.
  andConditions.push(liveLinkWhere());

  return {
    isPublished: true,
    ...extra,
    // After `extra`, so no caller can drop it: a free copy of a confirmed
    // employer's live paid post redirects to that post (lib/paid-post-twins.ts).
    shadowedByJobId: null,
    AND: andConditions,
  };
}

/*
 * "Open to new grads" (newGradWhereClause) lives in lib/pseo/new-grad-clause.ts
 * and is re-exported above: buildWhereClause, the filter-counts route, the
 * /jobs/new-grad landing and its state and city pages all read that one
 * clause, so the filter predicate and the badge count can never diverge.
 */

/* ─── Employer type (direct hire vs staffing agency) — teardown A6 ──────────
 *
 * Company-level, HUMAN-set classification (Company.recruitmentType, written
 * only by PATCH /api/admin/companies/:id). NULL = no human has classified the
 * company yet, and the filter must treat that as its own honest third bucket —
 * filtering to "Direct employers" must never imply unclassified companies are
 * agencies, so the facet UI exposes the unclassified count instead of silently
 * hiding that inventory (components/jobs/LinkedInFilters.tsx).
 *
 * `unclassified` is a valid QUERY value (it powers the honest facet count and
 * keeps deep links expressible) but is not one of the two stored enum values —
 * the DB can never hold it.
 */
export const RECRUITMENT_TYPE_VALUES = ['direct_hire', 'staffing_agency'] as const;
export type RecruitmentTypeValue = (typeof RECRUITMENT_TYPE_VALUES)[number];
export type RecruitmentTypeParam = RecruitmentTypeValue | 'unclassified';

/** Candidate-facing labels. Deliberately neutral — neither value is a quality
 *  judgment, and the copy must never imply one (a staffing agency is a fact
 *  about who the hiring organization is, not a warning). Shared by the /jobs
 *  facet, the JobCard badge, and the company-profile badge so the three
 *  surfaces can never drift. */
export const RECRUITMENT_TYPE_LABELS: Record<RecruitmentTypeValue, string> = {
    direct_hire: 'Direct employer',
    staffing_agency: 'Staffing agency',
};

export function parseRecruitmentTypeParam(raw: string | null): RecruitmentTypeParam | null {
    if (raw === 'direct_hire' || raw === 'staffing_agency' || raw === 'unclassified') return raw;
    return null;
}

/**
 * Prisma clause for one employer-type bucket. The two classified buckets
 * require a linked Company row carrying that exact enum value; `unclassified`
 * is everything else — a job with no Company link at all OR a Company no human
 * has classified. The three buckets partition the board exactly, so
 * direct + staffing + unclassified always sums to the unfiltered total and the
 * facet arithmetic stays honest.
 */
export function recruitmentTypeClause(value: RecruitmentTypeParam): Prisma.JobWhereInput {
    if (value === 'unclassified') {
        return {
            OR: [
                { company: { is: null } },
                { company: { is: { recruitmentType: null } } },
            ],
        };
    }
    return { company: { is: { recruitmentType: value } } };
}

/**
 * FilterState + the employer-type param. An EXTENSION type rather than an edit
 * to types/filters.ts: the field is optional, so every existing call site that
 * builds a plain FilterState still typechecks, and the two functions below
 * accept both shapes.
 */
export type RecruitmentFilterState = FilterState & {
    recruitmentType?: RecruitmentTypeParam | null;
};

/**
 * 'Remote' alias for the /jobs location box (P6 #2). The box's copy offers
 * "State or 'Remote'"; a remote intent typed as a LOCATION maps to the
 * isRemote boolean — the same structured signal the Work Mode facet uses —
 * instead of string-matching the state columns, which returned zero results
 * by construction (no job has state = 'Remote'). Case-insensitive and
 * whitespace-tolerant so "remote" / " REMOTE " work too.
 */
export function isRemoteLocationAlias(location: string): boolean {
    return location.trim().toLowerCase() === 'remote';
}

/* ─── Facet clauses ──────────────────────────────────────────────────────────
 *
 * The sidebar facets whose option badges are counted by
 * /api/jobs/filter-counts. Each builder is the ONE place its predicate is
 * written: buildWhereClause composes them, and the counts route evaluates the
 * very same clause objects, so a badge count and the filter it previews can
 * never diverge. A builder returns null when its facet is inactive.
 */
export type FacetKey =
  | 'workMode'
  | 'jobType'
  | 'salary'
  | 'postedWithin'
  | 'specialty'
  | 'experienceLevel'
  | 'newGrad'
  | 'minYears'
  | 'recruitmentType';

export const FACET_KEYS: readonly FacetKey[] = [
  'workMode', 'jobType', 'salary', 'postedWithin',
  'specialty', 'experienceLevel', 'newGrad', 'minYears', 'recruitmentType',
];

export function workModeClause(workMode: readonly string[]): Prisma.JobWhereInput | null {
  const conditions: Prisma.JobWhereInput[] = [];
  if (workMode.includes('remote')) conditions.push({ isRemote: true });
  if (workMode.includes('hybrid')) conditions.push({ isHybrid: true });
  if (workMode.includes('onsite')) conditions.push({ isRemote: false, isHybrid: false });
  return conditions.length > 0 ? { OR: conditions } : null;
}

/**
 * The job type rows of the /jobs sidebar and the stored types each one
 * selects: a "PRN" posting is per diem work, and a locum posting has a row of
 * its own. Every stored type of a listed posting is read by one row, so no
 * posting is reachable by none (2026-12-01: locum and PRN postings were). A
 * posting whose source names no type is under 'Other', which the sidebar
 * calls "Not stated".
 */
export const JOB_TYPE_ROWS: ReadonlyArray<{ readonly label: string; readonly reads: readonly string[] }> = [
  { label: 'Full-Time', reads: ['Full-Time'] },
  { label: 'Part-Time', reads: ['Part-Time'] },
  { label: 'Contract', reads: ['Contract'] },
  { label: 'Per Diem', reads: ['Per Diem', 'PRN'] },
  { label: 'Locum Tenens', reads: ['Locum Tenens'] },
];

/** The stored types a requested job type selects: its row's, or itself (a link made before the rows were). */
function jobTypeReads(requested: string): readonly string[] {
  return JOB_TYPE_ROWS.find((row) => row.label === requested)?.reads ?? [requested];
}

export function jobTypeClause(jobType: readonly string[]): Prisma.JobWhereInput | null {
  if (jobType.length === 0) return null;
  const hasOther = jobType.includes('Other');
  const namedTypes = jobType.filter((t) => t !== 'Other').flatMap(jobTypeReads);
  if (hasOther && namedTypes.length > 0) {
    // Match named types OR NULL
    return { OR: [{ jobType: { in: namedTypes } }, { jobType: null }] };
  }
  if (hasOther) return { jobType: null };
  return { jobType: { in: namedTypes } };
}

/**
 * The place typed into the /jobs location box, in every shape its copy
 * promises: "Remote" (with a place after it, "Remote, Texas", it is both), a
 * state ("Texas", "TX" or "Washington DC"), a city ("Austin"), and a city with
 * its state ("Austin, TX", "Austin TX" or "Austin, Texas"). A city is
 * matched whole and never as a part of a longer name: a contains match is
 * what counted "Kansas City, MO" under Kansas, the reason the box answered
 * states alone until 2026-12-01. null for a blank box.
 */
export function locationClause(location: string): Prisma.JobWhereInput | null {
  const trimmed = location.slice(0, MAX_LOCATION_LENGTH).trim();
  if (!trimmed) return null;

  // "Remote", and the "Remote, US" / "Remote (USA)" / "Remote, Texas" forms
  // people paste: the flag, plus any place after it. A country is not a place
  // in our columns. Trimmed with a loop, not one regular expression, so a long
  // ?location= cannot hold a request.
  if (REMOTE_PREFIX.test(trimmed)) {
    const rest = trimEdgeChars(trimmed.slice('remote'.length), REMOTE_LEADING, REMOTE_TRAILING);
    const place = !rest || REMOTE_COUNTRY_SUFFIX.test(rest) ? null : locationClause(rest);
    return place ? { AND: [{ isRemote: true }, place] } : { isRemote: true };
  }

  const [cityPart, statePart] = trimmed.split(',').map((part) => part.trim());
  if (cityPart && statePart) return cityStateClause(cityPart, statePart);

  const wholeText: Prisma.JobWhereInput = {
    OR: [
      { state: { equals: trimmed, mode: 'insensitive' } },
      { stateCode: { equals: trimmed, mode: 'insensitive' } },
      { city: { equals: trimmed, mode: 'insensitive' } },
    ],
  };

  // The whole box names a state by an alias the columns do not hold
  // ("Washington DC", "Calif"): match its code too.
  const wholeCode = toStateCode(trimmed);
  if (wholeCode) {
    return [wholeCode, STATE_CODE_TO_NAME[wholeCode]].some((held) => held.toLowerCase() === trimmed.toLowerCase())
      ? wholeText
      : { OR: [...(wholeText.OR as Prisma.JobWhereInput[]), { stateCode: { equals: wholeCode, mode: 'insensitive' } }] };
  }

  // "Austin TX" / "Charlotte North Carolina": a trailing state without the
  // comma. Read as city and state, with the whole-text match kept beside it.
  const words = trimmed.split(/\s+/);
  for (let take = Math.min(3, words.length - 1); take >= 1; take -= 1) {
    const stateText = words.slice(-take).join(' ');
    if (!toStateCode(stateText)) continue;
    return { OR: [cityStateClause(words.slice(0, -take).join(' '), stateText), wholeText] };
  }

  return wholeText;
}

/** Country words that may follow "Remote" and add nothing to it. */
const REMOTE_COUNTRY_SUFFIX = /^(us|usa|u\.s\.?(a\.?)?|united states( of america)?|nationwide|anywhere)$/i;

/** A location box value longer than this is not a place; the rest is ignored. */
export const MAX_LOCATION_LENGTH = 100;

const REMOTE_PREFIX = /^remote\b/i;
/** Separators that may sit between "Remote" and a place: "Remote, TX", "Remote (US)", "Remote - Texas". */
const REMOTE_LEADING = /[\s,;:()/-]/;
/** Closing punctuation after the place: "Remote (US)", "Remote, US." */
const REMOTE_TRAILING = /[\s).]/;

/** `text` without the leading and trailing characters the two one-character patterns match. Linear time. */
function trimEdgeChars(text: string, leading: RegExp, trailing: RegExp): string {
  let start = 0;
  let end = text.length;
  while (start < end && leading.test(text[start])) start += 1;
  while (end > start && trailing.test(text[end - 1])) end -= 1;
  return text.slice(start, end).trim();
}

/**
 * City AND state, the state matched by what was typed or by its resolved
 * code, so "Austin, TX", "Austin, Texas" and "Austin TX" agree.
 */
function cityStateClause(city: string, stateText: string): Prisma.JobWhereInput {
  return {
    city: { equals: city, mode: 'insensitive' },
    OR: [
      { state: { equals: stateText, mode: 'insensitive' } },
      { stateCode: { equals: toStateCode(stateText) ?? stateText, mode: 'insensitive' } },
    ],
  };
}

export function salaryClause(salaryMin: number | null): Prisma.JobWhereInput | null {
  if (!salaryMin) return null;
  return {
    OR: [
      { normalizedMinSalary: { gte: salaryMin } },
      { normalizedMaxSalary: { gte: salaryMin } },
    ],
  };
}

/** "Has any salary" — the salary facet's `any` badge. */
export function anySalaryClause(): Prisma.JobWhereInput {
  return {
    OR: [
      { normalizedMinSalary: { not: null } },
      { normalizedMaxSalary: { not: null } },
    ],
  };
}

export function postedWithinClause(postedWithin: string | null, now: Date): Prisma.JobWhereInput | null {
  if (!postedWithin || postedWithin === 'all') return null;
  if (postedWithinToMs(postedWithin) === null) return null;
  return freshnessClause(now, postedWithin as PostedWithinWindow);
}

/**
 * The 'Telehealth' work-type value: the telehealth category's one
 * predicate (the /jobs/telehealth landing's clause: a telehealth title on a
 * fully remote job), never a description keyword (CQ-05, fixSoon 11).
 */
export function telehealthSpecialtyClause(): Prisma.JobWhereInput {
  return withTagFallback('telehealth') as Prisma.JobWhereInput;
}

/**
 * The 'Travel' work-type value (its URL contract covers locum tenens too):
 * the travel OR the locum tenens category predicate, the clauses the
 * /jobs/travel and /jobs/locum-tenens landings list with.
 */
export function travelSpecialtyClause(): Prisma.JobWhereInput {
  return {
    OR: [
      withTagFallback('travel') as Prisma.JobWhereInput,
      withTagFallback('locum-tenens') as Prisma.JobWhereInput,
    ],
  };
}

// Specialty (OR within the section when multiple values are checked).
//   • Clinical specialties: UI values are the taxonomy registry's specialty
//     slugs, matched via the precomputed categoryTags column (withTagFallback
//     keeps not-yet-backfilled rows visible through the ingest classifier's
//     legacy keyword OR).
//   • Work-type values ('Telehealth' / 'Travel'): a URL contract that
//     predates the registry, now answered with the category predicates.
export function specialtyClause(specialty: readonly string[] | undefined): Prisma.JobWhereInput | null {
  if (!specialty || specialty.length === 0) return null;
  const conditions: Prisma.JobWhereInput[] = [];
  if (specialty.includes('Telehealth')) conditions.push(telehealthSpecialtyClause());
  if (specialty.includes('Travel')) conditions.push(travelSpecialtyClause());
  for (const selected of specialty) {
    if (SPECIALTY_FILTER_SLUG_SET.has(selected) && isCanonicalCategorySlug(selected)) {
      conditions.push(withTagFallback(selected) as Prisma.JobWhereInput);
    }
  }
  return conditions.length > 0 ? { OR: conditions } : null;
}

// Experience Level (from DB column — LEGACY, frozen 2026-05-13)
export function experienceLevelClause(experienceLevel: readonly string[] | undefined): Prisma.JobWhereInput | null {
  if (!experienceLevel || experienceLevel.length === 0) return null;
  return { experienceLevel: { in: [...experienceLevel] } };
}

/**
 * Every active facet's clause for a filter state, keyed by facet. Inactive
 * facets are absent. buildWhereClause(filters) is exactly
 * buildWhereClause(clearFacets(filters), { hasExplicitWorkMode }) ANDed with
 * these clauses — the identity the filter-counts route relies on.
 */
export function buildFacetClauses(
  filters: RecruitmentFilterState,
  now: Date = new Date(),
): Partial<Record<FacetKey, Prisma.JobWhereInput>> {
  const clauses: Partial<Record<FacetKey, Prisma.JobWhereInput>> = {};
  const set = (key: FacetKey, clause: Prisma.JobWhereInput | null) => {
    if (clause) clauses[key] = clause;
  };
  set('workMode', workModeClause(filters.workMode));
  set('jobType', jobTypeClause(filters.jobType));
  set('salary', salaryClause(filters.salaryMin));
  set('postedWithin', postedWithinClause(filters.postedWithin, now));
  set('specialty', specialtyClause(filters.specialty));
  set('experienceLevel', experienceLevelClause(filters.experienceLevel));
  set('newGrad', filters.newGradFriendly === true ? newGradWhereClause() : null);
  set(
    'minYears',
    typeof filters.minYearsExperience === 'number' && filters.minYearsExperience >= 0
      ? minYearsQualifyClause(filters.minYearsExperience)
      : null,
  );
  set('recruitmentType', filters.recruitmentType ? recruitmentTypeClause(filters.recruitmentType) : null);
  return clauses;
}

/** The filter state with every counted facet reset to inactive. */
export function clearFacets<T extends RecruitmentFilterState>(filters: T): T {
  return {
    ...filters,
    workMode: [],
    jobType: [],
    salaryMin: null,
    postedWithin: null,
    specialty: [],
    experienceLevel: [],
    newGradFriendly: null,
    minYearsExperience: null,
    recruitmentType: null,
  };
}

export interface BuildWhereOptions {
  /**
   * Override for the search MERGE RULE's "an explicit Work Mode facet is
   * checked" input (defaults to filters.workMode.length > 0). The counts
   * route passes the ORIGINAL state's value when it builds the facet-free
   * base, so the query's work-mode terms stay suppressed exactly when the
   * real filter would suppress them.
   */
  hasExplicitWorkMode?: boolean;
}

export function buildWhereClause(
  filters: RecruitmentFilterState,
  options: BuildWhereOptions = {},
): Prisma.JobWhereInput {
  const where: Prisma.JobWhereInput = {
    isPublished: true,
    // A free copy of a confirmed employer's live paid post redirects to that
    // post, so search never lists it (lib/paid-post-twins.ts).
    shadowedByJobId: null,
  };
  const now = new Date();
  const facets = buildFacetClauses(filters, now);

  const andConditions: Prisma.JobWhereInput[] = [];

  // Apply global exclusions (removes out-of-scope non-NP roles from all queries)
  GLOBAL_EXCLUSIONS.forEach(exclusion => {
    andConditions.push({ NOT: exclusion });
  });
  // A dead link (DEAD_LINK_MISS_THRESHOLD consecutive source misses) answers
  // 410 on its own URL, so search never lists it (EDGE-CRONS handoff 20).
  andConditions.push(liveLinkWhere());

  // Search — filter-first deterministic intent (live-review item #3, WP-3).
  //
  // The old block ANDed EVERY whitespace token as a required literal
  // substring: "remote nurse practitioner jobs in Texas" → 0 results
  // ("jobs"/"in" had to appear verbatim), bare "remote" matched 132
  // isRemote=false rows as text, and state codes never hit structurally.
  //
  // Now lib/search-query-intent.ts extracts STRUCTURAL tokens into hard
  // constraints — work-mode terms map to the same isRemote/isHybrid signals
  // the Work Mode facet uses, state names AND codes map to the same
  // stateCode/state equality the ?location branch uses — and stopwords
  // (jobs, position, np, the whole-niche "nurse practitioner" phrase) are
  // dropped. Only the residual meaningful tokens stay text search, ORed
  // across the text columns with AND across tokens as before.
  //
  // MERGE RULE: query-derived constraints yield to explicit filter params —
  // a checked Work Mode facet suppresses the query's work-mode terms, and a
  // location/stateCode param suppresses the query's state (explicit UI
  // filter wins on conflict; see lib/search-query-intent.ts header).
  if (filters.search && filters.search.trim()) {
    const intent = extractSearchQueryIntent(filters.search);
    const searchConditions = buildSearchConditionSet(intent, {
      hasExplicitWorkMode: options.hasExplicitWorkMode ?? filters.workMode.length > 0,
      hasExplicitLocation: Boolean(filters.location || filters.stateCode),
    });
    if (searchConditions.workMode) andConditions.push(searchConditions.workMode);
    if (searchConditions.state) andConditions.push(searchConditions.state);
    for (const textCondition of searchConditions.text) {
      andConditions.push(textCondition);
    }
  }

  // Category filter: the category's ONE predicate (categoryPredicate in
  // lib/pseo/category-tagger.ts, reached through withTagFallback), the very
  // clause /jobs/{category}, its state and city pages and the aggregate-pseo
  // verdicts count with (CQ-14, fixSoon 11). The legacy CATEGORY_FILTERS
  // title sweeps no longer decide any tagged slug; a retired or unknown
  // slug is ignored rather than matched oddly.
  if (filters.category && isCanonicalCategorySlug(filters.category)) {
    andConditions.push(withTagFallback(filters.category) as Prisma.JobWhereInput);
  }

  // Work Mode (OR within category), Job Type ("Other" = NULL), Salary, and
  // Posted Within (see `freshnessClause`) — facet builders above.
  if (facets.workMode) andConditions.push(facets.workMode);
  if (facets.jobType) andConditions.push(facets.jobType);
  if (facets.salary) andConditions.push(facets.salary);
  if (facets.postedWithin) andConditions.push(facets.postedWithin);

  // Location (locationClause): 'Remote', a state name or code, a city, or a
  // city with its state. A city `contains` match was DELIBERATELY removed and
  // must stay removed: it inflated Kansas counts via "Kansas City, MO" and
  // similar cross-state name collisions. A whole city name cannot.
  if (filters.location) {
    const location = locationClause(filters.location);
    if (location) andConditions.push(location);
  }

  // Precise city + state match (from metro/city page CTAs)
  if (filters.cityExact) {
    andConditions.push({
      city: { equals: filters.cityExact, mode: 'insensitive' },
    });
  }
  if (filters.stateCode) {
    andConditions.push({
      OR: [
        { stateCode: { equals: filters.stateCode, mode: 'insensitive' } },
        { state: { equals: filters.stateCode, mode: 'insensitive' } },
      ],
    });
  }

  // Specialty (see specialtyClause) and legacy Experience Level.
  if (facets.specialty) andConditions.push(facets.specialty);
  if (facets.experienceLevel) andConditions.push(facets.experienceLevel);

  // "Open to new grads" — unified with the /jobs/new-grad category
  // page so the checkbox and the pSEO page never disagree on what
  // counts as new-grad. A job matches if ANY of:
  //   (a) employer explicitly flagged newGradFriendly: true
  //   (b) title matches CATEGORY_FILTERS['new-grad'] keywords
  //       (new grad / entry level / fellowship / residency / training
  //        program / recent graduate)
  // ...AND none of CATEGORY_EXCLUSIONS['new-grad'] apply (director,
  // instructor, "no new grad", etc.).
  if (facets.newGrad) andConditions.push(facets.newGrad);

  // "Your experience" (candidate-qualifies). Clause shape + null handling live
  // in minYearsQualifyClause / EXPERIENCE_NULL_QUALIFIES so this predicate and
  // the filter-counts badges can never diverge.
  if (facets.minYears) andConditions.push(facets.minYears);

  // Employer
  if (filters.employer) {
    andConditions.push({
      employer: { equals: filters.employer, mode: 'insensitive' },
    });
  }

  // Employer type (direct hire / staffing agency / unclassified) — company-
  // level, admin-classified. See recruitmentTypeClause above for why the
  // three buckets partition the board exactly.
  if (facets.recruitmentType) andConditions.push(facets.recruitmentType);

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  return where;
}

// Parse URL search params to FilterState (plus the optional employer-type
// param — see RecruitmentFilterState above).
export function parseFiltersFromParams(searchParams: URLSearchParams): RecruitmentFilterState {
  const minYearsRaw = searchParams.get('minYears');
  const minYears = minYearsRaw !== null && /^\d+$/.test(minYearsRaw) ? Number(minYearsRaw) : null;
  return {
    search: searchParams.get('q') || '',
    workMode: searchParams.getAll('workMode'),
    jobType: searchParams.getAll('jobType'),
    specialty: searchParams.getAll('specialty'),
    experienceLevel: searchParams.getAll('experienceLevel'),
    newGradFriendly: searchParams.get('newGrad') === '1' ? true : null,
    minYearsExperience: minYears,
    salaryMin: searchParams.get('salaryMin') ? Number(searchParams.get('salaryMin')) : null,
    postedWithin: searchParams.get('postedWithin') || null,
    location: (searchParams.get('location') || '').slice(0, MAX_LOCATION_LENGTH) || null,
    cityExact: searchParams.get('cityExact') || null,
    stateCode: searchParams.get('stateCode') || null,
    employer: searchParams.get('employer') || null,
    category: searchParams.get('category') || null,
    recruitmentType: parseRecruitmentTypeParam(searchParams.get('recruitmentType')),
  };
}

// Convert FilterState to URL search params
export function filtersToParams(filters: RecruitmentFilterState): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.search) params.set('q', filters.search);
  filters.workMode.forEach((wm: string) => params.append('workMode', wm));
  filters.jobType.forEach((jt: string) => params.append('jobType', jt));
  if (filters.specialty) filters.specialty.forEach((s: string) => params.append('specialty', s));
  if (filters.experienceLevel) filters.experienceLevel.forEach((el: string) => params.append('experienceLevel', el));
  if (filters.newGradFriendly === true) params.set('newGrad', '1');
  if (typeof filters.minYearsExperience === 'number' && filters.minYearsExperience >= 0) {
    params.set('minYears', String(filters.minYearsExperience));
  }
  if (filters.salaryMin) params.set('salaryMin', String(filters.salaryMin));
  if (filters.postedWithin) params.set('postedWithin', filters.postedWithin);
  if (filters.location) params.set('location', filters.location);
  if (filters.cityExact) params.set('cityExact', filters.cityExact);
  if (filters.stateCode) params.set('stateCode', filters.stateCode);
  if (filters.employer) params.set('employer', filters.employer);
  if (filters.category) params.set('category', filters.category);
  if (filters.recruitmentType) params.set('recruitmentType', filters.recruitmentType);

  return params;
}

/**
 * Number of active filters in a FilterState — the SINGLE counting rule shared
 * by LinkedInFilters (sidebar "Clear all (N)" + pills row) and JobsPageClient
 * (mobile "Filters (N)" button + the create-alert affordance), so the two
 * surfaces can never again disagree about whether a filter is active (P6 #3:
 * they kept divergent inline sums — the sidebar omitted cityExact/stateCode/
 * employer, the page omitted specialty/category/recruitmentType and more).
 *
 * Counts EVERY field the URL contract can carry — including the deep-link-only
 * params (cityExact / stateCode / employer, set by city/metro/company CTAs)
 * that have no facet UI but still narrow results. Each predicate mirrors the
 * corresponding gate in buildWhereClause, so "counted as active" and
 * "narrows the query" stay the same statement.
 */
export function countActiveFilters(filters: RecruitmentFilterState): number {
  return (
    filters.workMode.length +
    filters.jobType.length +
    (filters.specialty?.length || 0) +
    (filters.experienceLevel?.length || 0) +
    (filters.newGradFriendly === true ? 1 : 0) +
    (typeof filters.minYearsExperience === 'number' && filters.minYearsExperience >= 0 ? 1 : 0) +
    (filters.search ? 1 : 0) +
    (filters.location ? 1 : 0) +
    (filters.cityExact ? 1 : 0) +
    (filters.stateCode ? 1 : 0) +
    (filters.employer ? 1 : 0) +
    (filters.salaryMin ? 1 : 0) +
    (filters.postedWithin ? 1 : 0) +
    (filters.category ? 1 : 0) +
    (filters.recruitmentType ? 1 : 0)
  );
}

