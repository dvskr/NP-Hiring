/**
 * Answer-first copy for /tools/specialty-finder: the opening under the H1,
 * the lead questions that render as H2s (and join the page's FAQPage schema
 * through FAQS), and the table of the specialties the quiz covers.
 *
 * TRUTH RULES (the route's own, applied to this file)
 *  - Every count is read from the quiz model: the question count from
 *    QUIZ_QUESTIONS and the specialty count from SPECIALTY_PROFILES. No
 *    count is typed here.
 *  - The table shows the quiz's own profiles (patients, acuity, setting) and
 *    says so: they are editorial descriptions, not survey data.
 *  - No certifying body is named. Certification requirements stay on the
 *    pages that carry the sourced ones (the specialty pages and the
 *    certification overview); the certification answer routes there.
 *  - The one outside fact, that education, certification and licensure align
 *    on a role and a population focus, is the APRN Consensus Model's, cited
 *    to NCSBN (CONSENSUS_MODEL_URL).
 *  - SPECIALTY_FINDER_COPY_UPDATED is the day this copy last changed: an
 *    editorial literal, never the clock.
 *
 * Plain data and pure functions, imported by the route and its tests.
 */
import { brand } from '@/config/brand';
import {
    QUIZ_QUESTIONS,
    QUIZ_QUESTION_COUNT,
    SPECIALTY_PROFILES,
    rankSpecialties,
    type QuizDimension,
} from '@/components/tools/specialty-quiz-model';

const NP = brand.niche.short;

/**
 * The day this page's copy last changed (an editorial date, not a build date).
 * 2026-12-04: the tracks by population focus under the certification answer.
 */
export const SPECIALTY_FINDER_COPY_UPDATED = '2026-12-04';

/** NCSBN's Consensus Model for APRN Regulation, the primary source the certification answer cites. */
export const CONSENSUS_MODEL_URL =
    'https://www.ncsbn.org/public-files/Consensus_Model_for_APRN_Regulation_July_2008.pdf';

/** "December 3, 2026" from an ISO day, read in UTC so the day never shifts. */
export function formatCopyDate(iso: string): string {
    return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
    });
}

/** "a, b, and c" */
function joinList(items: readonly string[]): string {
    if (items.length <= 2) return items.join(' and ');
    return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/**
 * The 40 to 60 word answer under the H1: what the quiz does, how many
 * questions it asks and how many specialties it ranks, both read from the
 * model.
 */
export function quizOpening(): string {
    const dimensions = joinList(QUIZ_QUESTIONS.map((question) => question.dimension.toLowerCase()));
    return (
        `This free ${NP} specialty quiz asks ${QUIZ_QUESTION_COUNT} questions, one each on ${dimensions}. ` +
        `It ranks ${SPECIALTY_PROFILES.length} ${NP} and advanced practice specialties by how many of your answers ` +
        `each one matches and shows which answers matched. It is a preference sort, not an aptitude test.`
    );
}

export interface LeadQuestion {
    q: string;
    a: string;
}

/** The question whose section carries the coverage table. */
export const QUIZ_WORKS_QUESTION = `How does the ${NP} specialty quiz work?`;

/** The question whose section links the pages that name the certifying bodies. */
export const CERTIFICATION_QUESTION = `Which certification goes with each ${NP} specialty?`;

/**
 * Rendered open, each as an H2 with its answer directly under it, and listed
 * first in FAQS so the FAQPage schema reads the same words.
 */
export const LEAD_QUESTIONS: readonly LeadQuestion[] = [
    {
        q: `Which ${brand.niche.descriptor} specialty is right for me?`,
        a: `The one whose everyday work matches what you want. The dimensions that separate specialties are the ones this quiz asks about: which patients you want, how sick they should be, whether you want a clinic, a hospital, or a screen, how much you want to decide, how procedural the day is, whether you keep your patients, and what your week looks like. Then check the two things a quiz cannot know: the population-focused certification you hold or would pursue, and what your state allows.`,
    },
    {
        q: QUIZ_WORKS_QUESTION,
        a: `It counts matches. Each of the ${QUIZ_QUESTION_COUNT} questions covers one part of the work, and every specialty earns one point for each answer that fits how it is usually practiced; the ranking is that count over the questions you answered. Nothing is weighted, pay plays no part, and every result card shows which answers matched and which did not.`,
    },
    {
        q: CERTIFICATION_QUESTION,
        a: `Certification follows the population focus your graduate program prepared you for, not the specialty on a job title. Under the APRN Consensus Model, education, certification, and licensure align on a role and a population focus, such as family, adult-gerontology, pediatrics, neonatal, or women's health, and a specialty such as oncology or palliative care is practiced on one of those. The separate advanced practice roles in the table have their own programs and certifying boards, and each specialty's page lists its certification requirements.`,
    },
];

export interface CoverageRow {
    slug: string;
    /** The label the quiz's result cards use. */
    label: string;
    /** The specialty's page: open roles and its certification requirements. */
    jobsPath: string;
    /** Who the profile's patients are, from the population options it matches. */
    patients: string;
    /** How sick, from the acuity options it matches (the label before its colon). */
    acuity: string;
    /** Where the work usually happens, from the setting options it matches. */
    setting: string;
    /** An NP specialty, or a separate advanced practice role with its own credential. */
    role: string;
}

/** The option value that means "no preference": it describes no patients, so the table skips it. */
const NO_PREFERENCE = 'any';

function optionLabels(dimension: QuizDimension, values: readonly string[]): string[] {
    const question = QUIZ_QUESTIONS.find((candidate) => candidate.id === dimension);
    if (!question) return [];
    return question.options
        .filter((option) => values.includes(option.value) && option.value !== NO_PREFERENCE)
        .map((option) => option.label);
}

/**
 * One row per specialty the quiz ranks, in the quiz's own order, built from
 * the same profiles and labels the result cards use.
 */
export function specialtyCoverageRows(): readonly CoverageRow[] {
    const matches = new Map(rankSpecialties({}).map((match) => [match.slug, match]));
    return SPECIALTY_PROFILES.map((profile) => {
        const match = matches.get(profile.slug);
        return {
            slug: profile.slug,
            label: match?.label ?? profile.slug,
            jobsPath: match?.jobsPath ?? `/jobs/${profile.slug}`,
            patients: optionLabels('population', profile.affinities.population).join('; '),
            acuity: optionLabels('acuity', profile.affinities.acuity)
                .map((label) => label.split(':')[0])
                .join(', '),
            setting: optionLabels('setting', profile.affinities.setting).join('; '),
            role: match?.distinctRoleNote ? 'Separate advanced practice role' : `${NP} specialty`,
        };
    });
}
