/**
 * Copy and data for /resources/np-vs-doctor.
 *
 * Same structure as the other two definition guides, rendered by the same
 * view (app/resources/what-is-a-nurse-practitioner/guide-view.tsx).
 *
 * FIGURES. NP pay, NP growth and the full practice count come from
 * lib/stats-sources.ts. NP employment is from the BLS Employment Projections
 * table the growth rate comes from (verified-facts.ts). Every physician
 * figure is printed as the BLS Occupational Outlook Handbook prints it, read
 * on PHYSICIAN_FACTS_READ_ON, and the physician median is from the same May
 * 2025 OEWS release as the NP median, so the pay rows compare like for like.
 * Nothing here says one role gives better care than the other: the page
 * compares training, licensure, practice authority, pay and outlook, which
 * the sources print.
 */
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import {
    formatGuideDate,
    monthYear,
    type FaqItem,
    type GuideContent,
    type GuideSection,
    type SourceLink,
    type VerifiedFigure,
} from '@/app/resources/what-is-a-nurse-practitioner/guide-model';
import {
    BLS_PROJECTIONS,
    FACTS_CHECKED_ON,
    PHYSICIAN_FACTS,
    PHYSICIAN_FACTS_READ_ON,
    PRIMARY_SOURCES,
} from '@/app/resources/what-is-a-nurse-practitioner/verified-facts';

export const NP_VS_DOCTOR_PATH = '/resources/np-vs-doctor';

/** First publication: Article.datePublished. */
export const PAGE_PUBLISHED = '2026-12-04';
/** Last content change: Article.dateModified and the visible "Updated" date. Keep in step with lastmod.ts. */
export const PAGE_MODIFIED = '2026-12-04';

const NP = brand.niche.short;
const NP_TITLE = brand.niche.long;
const NP_PROSE = brand.niche.descriptor;
const NP_SENTENCE = NP_PROSE.charAt(0).toUpperCase() + NP_PROSE.slice(1);

const NP_MEDIAN = STAT_SOURCES.npMedianWageBls.formatted;
const PAY_VINTAGE = monthYear(STAT_SOURCES.npMedianWageBls.asOf);
const PHYSICIAN_PAY_VINTAGE = monthYear(PHYSICIAN_FACTS.medianWageAsOf);
const NP_GROWTH = STAT_SOURCES.blsGrowth2035.formatted;
const FULL_PRACTICE = STAT_SOURCES.fullPracticeStates;
const NP_JOBS = BLS_PROJECTIONS.nursePractitioners;
const CYCLE = BLS_PROJECTIONS.cycle;
const MD = PHYSICIAN_FACTS;

const QUICK_ANSWER =
    `${NP_SENTENCE}s (${NP}s) are registered nurses with graduate nursing education in a population focus. Physicians ` +
    'hold an MD or DO and complete medical school and a residency. Both diagnose, treat and prescribe, and state law ' +
    `sets each one's practice authority: AANP classifies ${FULL_PRACTICE.formatted} as Full Practice for ${NP}s.`;

// ─── Sections ────────────────────────────────────────────────────────────────

const TRAINING: GuideSection = {
    id: 'training',
    heading: `How Do ${NP} and Physician Training Differ?`,
    icon: 'graduation',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `An ${NP} is first a registered nurse, then completes a graduate ${NP} program (a master's degree, a ` +
                    'post-graduate certificate or a Doctor of Nursing Practice) in one population focus, such as family or ' +
                    `pediatrics. A physician completes a medical degree: BLS says medical school takes ${MD.medicalSchoolYears} ` +
                    `years, followed by ${MD.residencyYears} years of internship and residency, depending on the specialty.`,
            ],
        },
        {
            kind: 'table',
            caption:
                'Nurse practitioner and physician compared by education, entry-level degree, residency, license and the ' +
                'certification each one holds',
            columns: ['Compared', `${NP_SENTENCE} (${NP})`, 'Physician (MD or DO)'],
            rows: [
                {
                    label: 'Path',
                    cells: [
                        [`A registered nurse license, then a graduate ${NP} program in a population focus`],
                        ["A bachelor's degree, then medical school"],
                    ],
                },
                {
                    label: 'Typical entry-level degree (BLS)',
                    cells: [["Master's degree"], ['Doctoral or professional degree']],
                },
                {
                    label: 'Medical school',
                    cells: [['Not part of the path'], [`${MD.medicalSchoolYears} years`]],
                },
                {
                    label: 'Residency',
                    cells: [
                        ['No residency is required; the graduate program includes faculty-supervised clinical hours'],
                        [
                            `${MD.residencyYears} years of internship and residency, depending on the specialty, and a fellowship of ` +
                                `${MD.fellowshipYears} years for some`,
                        ],
                    ],
                },
                {
                    label: 'Clinical hours before certification',
                    cells: [
                        ['At least 500 faculty-supervised clinical hours to sit either family NP exam, from ANCC or AANPCB'],
                        ['Set by the residency or fellowship program'],
                    ],
                },
                {
                    label: 'Focus',
                    cells: [
                        ['One population focus, such as family, adult-gerontology, pediatrics or neonatal care'],
                        ['A specialty chosen through residency, such as family medicine, internal medicine or surgery'],
                    ],
                },
            ],
        },
        {
            kind: 'paragraph',
            content: [
                `Program length for ${NP}s is set by each school. For the full path, read `,
                { text: `what a ${NP_PROSE} is`, href: '/resources/what-is-a-nurse-practitioner' },
                ' and ',
                { text: `how to become a ${NP_PROSE}`, href: '/blog/how-to-become-a-nurse-practitioner' },
                '.',
            ],
        },
    ],
};

const LICENSURE: GuideSection = {
    id: 'licensure',
    heading: `How Are ${NP}s and Physicians Licensed?`,
    icon: 'shield',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `An ${NP} passes a national certification exam in a population focus, from a board such as AANPCB or ANCC, ` +
                    'then applies to the state board of nursing for an APRN license. BLS notes that most states require national ' +
                    'certification to become licensed and use an APRN title.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'For physicians, BLS reports that all states require a license and that the requirements vary by state, ' +
                    'including passing standardized national exams. Each state licensing board sets the details.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                `Licensing for ${NP}s is state by state. Find your state's board and its guide to the APRN application, fees ` +
                    'and continuing education in ',
                { text: `${NP} license requirements by state`, href: '/resources/np-license-by-state' },
                '.',
            ],
        },
    ],
};

const AUTHORITY: GuideSection = {
    id: 'practice-authority',
    heading: `What Can an ${NP} Do Without a Doctor?`,
    icon: 'scale',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                'Both roles take histories, examine patients, order and interpret tests, diagnose illness and prescribe ' +
                    `medication. BLS says physicians "diagnose and treat injuries or illnesses and address health maintenance," and ` +
                    `that, although the scope of their duties varies by state, many ${NP_PROSE}s work independently, prescribe ` +
                    'medications and order laboratory tests.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                `The difference is who sets the limits. AANP classifies ${FULL_PRACTICE.formatted} as Full Practice for ${NP}s: ` +
                    `there, an ${NP} can evaluate patients, diagnose, order and interpret tests and prescribe under the state ` +
                    'board of nursing, although some of those states first require a transition period. Elsewhere state law ' +
                    `reduces or restricts at least one element of ${NP} practice, for example through a collaborative agreement ` +
                    'or physician supervision. A physician license does not depend on that kind of agreement.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                `Look up your state in the `,
                { text: 'scope of practice explorer', href: '/scope-of-practice' },
                ', read the ',
                { text: 'Full Practice Authority guide', href: '/resources/fpa-guide' },
                ', and confirm any rule with the state board.',
            ],
        },
    ],
};

const PAY: GuideSection = {
    id: 'pay',
    heading: `How Does ${NP} Pay Compare With Physician Pay?`,
    icon: 'wallet',
    blocks: [
        {
            kind: 'stats',
            items: [
                { value: MD.medianWage, label: 'Physicians and surgeons median annual wage' },
                { value: NP_MEDIAN, label: `${NP_SENTENCE} median annual wage` },
            ],
            caption: [`BLS Occupational Employment and Wage Statistics, ${PAY_VINTAGE}.`],
        },
        {
            kind: 'paragraph',
            content: [
                `BLS reports a median annual wage of ${MD.medianWage} for physicians and surgeons in ${PHYSICIAN_PAY_VINTAGE} ` +
                    `and ${NP_MEDIAN} for ${NP_PROSE}s in ${PAY_VINTAGE}. Each is a median across every specialty, setting and ` +
                    'experience level, and physician training years come before that pay begins, so the two medians are not a ' +
                    'measure of lifetime income. Compare an offer with the same specialty and region.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                `For ${NP} pay by state, specialty and setting, see the `,
                { text: `${NP} salary guide`, href: '/salary-guide' },
                '.',
            ],
        },
    ],
};

const OUTLOOK: GuideSection = {
    id: 'outlook',
    heading: `Job Outlook for ${NP}s and Physicians`,
    icon: 'trending',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `BLS projects ${NP_PROSE} employment to grow ${NP_GROWTH} from ${CYCLE.from} to ${CYCLE.to}, from ` +
                    `${NP_JOBS.jobsBase} jobs to ${NP_JOBS.jobsProjected}. For physicians and surgeons it reports ` +
                    `${MD.jobs2025} jobs in ${CYCLE.from} and projects growth of ${MD.growth} over the same period, a change ` +
                    `of ${MD.employmentChange} jobs.`,
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'These are national projections, not forecasts for a town or a specialty. Browse current ',
                { text: `${NP} jobs`, href: '/jobs' },
                ' to see who is hiring near you.',
            ],
        },
    ],
};

const DNP: GuideSection = {
    id: 'doctor-title',
    heading: `Is a ${NP_TITLE} With a DNP a Doctor?`,
    icon: 'book',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `${NP} is a licensed role, and DNP is a degree. An ${NP} who completes a Doctor of Nursing Practice holds a ` +
                    'nursing doctorate, which AACN describes as a terminal degree in nursing practice. It is not a medical ' +
                    'degree such as an MD or DO, and it does not change the license: the state board of nursing licenses the ' +
                    `${NP} role and population focus, and state law sets the scope of practice whatever the degree.`,
            ],
        },
        {
            kind: 'paragraph',
            content: [
                "For how a master's and a DNP compare for certification and licensure, and what BLS reports about DNP pay, see ",
                { text: `DNP vs ${NP}`, href: '/resources/dnp-vs-np' },
                '.',
            ],
        },
    ],
};

// ─── FAQ ─────────────────────────────────────────────────────────────────────

/** One array for the visible FAQ and the FAQPage markup, so the two cannot drift. */
const FAQS: readonly FaqItem[] = [
    {
        question: `What is the difference between a ${NP_PROSE} and a doctor?`,
        answer: [
            `${NP_SENTENCE}s are registered nurses who complete graduate nursing education in a population focus, then certify ` +
                `nationally and hold a state APRN license. Physicians complete medical school (${MD.medicalSchoolYears} years, ` +
                `per BLS) and a residency of ${MD.residencyYears} years, depending on the specialty. Both diagnose, treat and ` +
                'prescribe, and state law sets how much physician involvement an NP needs.',
        ],
    },
    {
        question: `Is a ${NP_PROSE} a doctor?`,
        answer: [
            `Not a physician. Physicians hold an MD or DO. An ${NP} may hold a Doctor of Nursing Practice (DNP), a nursing ` +
                'doctorate, but not a medical degree. Titles in a clinic are governed by state law and the employer, so ask ' +
                'the clinic how it introduces its clinicians.',
        ],
    },
    {
        question: `Can a ${NP_PROSE} do everything a doctor can?`,
        answer: [
            `No. Both diagnose, treat and prescribe, but their training differs, and an ${NP} practices within a population ` +
                `focus and the scope state law allows. AANP classifies ${FULL_PRACTICE.formatted} as Full Practice for ${NP}s; ` +
                'elsewhere an agreement or supervision may be required. Check the rule in the ',
            { text: 'scope of practice explorer', href: '/scope-of-practice' },
            ', and confirm it with the state board.',
        ],
    },
    {
        question: `Can a ${NP_PROSE} prescribe medication?`,
        answer: [
            `Yes. BLS says that, although the scope of their duties varies by state, many ${NP_PROSE}s work independently, ` +
                'prescribe medications and order laboratory tests. The limits, including for controlled substances, are set ' +
                'by each state, so confirm them with the state board of nursing.',
        ],
    },
    {
        question: `How many years of school does a ${NP_PROSE} need compared with a doctor?`,
        answer: [
            `BLS lists ${MD.medicalSchoolYears} years of medical school and ${MD.residencyYears} years of internship and ` +
                `residency for physicians, plus a fellowship of ${MD.fellowshipYears} years for some. For ${NP}s it lists a ` +
                "typical entry-level degree of a master's degree, after a registered nurse license, and each school sets its own " +
                'program length, so ask the program for its total.',
        ],
    },
    {
        question: `Do ${NP_PROSE}s or doctors make more money?`,
        answer: [
            `Physicians have the higher median. BLS reports ${MD.medianWage} for physicians and surgeons in ` +
                `${PHYSICIAN_PAY_VINTAGE} and ${NP_MEDIAN} for ${NP_PROSE}s in ${PAY_VINTAGE}. Each median covers every specialty ` +
                'and setting, and it leaves out the training years that come before a physician is paid that wage.',
        ],
    },
    {
        question: `Is a ${NP_PROSE} as good as a doctor?`,
        answer: [
            'This page compares training, licensure, authority and pay, which the sources print, and does not rank the ' +
                'quality of care. Both are licensed to diagnose and treat. Which clinician fits a visit depends on the ' +
                'condition and the practice, so ask the clinic about its team and when a physician is involved.',
        ],
    },
];

// ─── Sources and figures ─────────────────────────────────────────────────────

const SOURCES: readonly SourceLink[] = [
    {
        label: STAT_SOURCES.blsGrowth2035.source,
        url: STAT_SOURCES.blsGrowth2035.sourceUrl,
        note: 'NP employment at the start and end of the projection period and projected growth',
    },
    { label: STAT_SOURCES.npMedianWageBls.source, url: STAT_SOURCES.npMedianWageBls.sourceUrl, note: 'the NP median wage' },
    {
        ...PRIMARY_SOURCES.blsOohPhysicians,
        note: 'the physician median wage, jobs, growth, medical school and residency years, duties and licensure',
    },
    { ...PRIMARY_SOURCES.blsOohNp, note: 'NP duties, typical entry-level degree and licensure' },
    { ...PRIMARY_SOURCES.anccFnp, note: 'FNP-BC eligibility and the 500 clinical hours' },
    { ...PRIMARY_SOURCES.aanpcbFnpHandbook, note: 'FNP eligibility and the 500 clinical hours' },
    { ...PRIMARY_SOURCES.aacnDnp, note: 'what the DNP is' },
    { ...PRIMARY_SOURCES.consensusModel, note: 'the rule that NP education, certification and licensure match one population focus' },
    { label: FULL_PRACTICE.source, url: FULL_PRACTICE.sourceUrl, note: `practice environment classifications, ${FULL_PRACTICE.asOf}` },
];

const OOH = PRIMARY_SOURCES.blsOohPhysicians.url;

/** Every figure the copy prints that is not read from lib/stats-sources.ts. */
const FIGURES: readonly VerifiedFigure[] = [
    { text: MD.medianWage, claim: `physicians and surgeons median annual wage, ${PHYSICIAN_PAY_VINTAGE}`, sourceUrl: OOH },
    { text: MD.jobs2025, claim: `physician and surgeon employment in ${CYCLE.from}`, sourceUrl: OOH },
    { text: MD.growth, claim: 'projected physician and surgeon employment growth', sourceUrl: OOH },
    { text: MD.employmentChange, claim: 'projected change in physician and surgeon jobs', sourceUrl: OOH },
    { text: MD.medicalSchoolYears, claim: 'years of medical school', sourceUrl: OOH },
    { text: MD.residencyYears, claim: 'years of internship and residency, depending on the specialty', sourceUrl: OOH },
    { text: MD.fellowshipYears, claim: 'years of a fellowship, for some physicians', sourceUrl: OOH },
    { text: NP_JOBS.jobsBase, claim: `NP employment in ${CYCLE.from}`, sourceUrl: BLS_PROJECTIONS.sourceUrl },
    { text: NP_JOBS.jobsProjected, claim: `projected NP employment in ${CYCLE.to}`, sourceUrl: BLS_PROJECTIONS.sourceUrl },
    { text: '500', claim: 'minimum faculty-supervised clinical hours for the ANCC family exam', sourceUrl: PRIMARY_SOURCES.anccFnp.url },
    { text: '500', claim: 'minimum faculty-supervised direct patient care hours for the AANPCB family exam', sourceUrl: PRIMARY_SOURCES.aanpcbFnpHandbook.url },
    { text: 'two', claim: 'the two BLS medians the pay section compares, one per occupation', sourceUrl: OOH },
    { text: 'three', claim: 'practice environments AANP uses', sourceUrl: FULL_PRACTICE.sourceUrl },
    { text: formatGuideDate(FACTS_CHECKED_ON), claim: 'day the NP and shared figures were checked against their sources', sourceUrl: STAT_SOURCES.npMedianWageBls.sourceUrl },
    { text: formatGuideDate(PHYSICIAN_FACTS_READ_ON), claim: 'day the physician figures were read from the BLS Handbook', sourceUrl: OOH },
];

export const NP_VS_DOCTOR: GuideContent = {
    path: NP_VS_DOCTOR_PATH,
    datePublished: PAGE_PUBLISHED,
    dateModified: PAGE_MODIFIED,
    title: `${NP_TITLE} vs Doctor: Training and Scope`,
    description:
        `${NP_SENTENCE} vs doctor: how ${NP} and physician training, licensure, practice authority, pay and job ` +
        'outlook compare, with BLS figures.',
    keywords: [
        'nurse practitioner vs doctor',
        'np vs doctor',
        'difference between a nurse practitioner and a doctor',
        'is a nurse practitioner a doctor',
        'np vs md',
        'nurse practitioner vs physician',
    ],
    h1: `${NP_TITLE} vs Doctor`,
    crumb: `${NP} vs Doctor`,
    ogTitle: `${NP_TITLE} vs Doctor`,
    quickAnswer: QUICK_ANSWER,
    heroTone: 'pinkBlue',
    heroIcon: 'scale',
    sections: [TRAINING, LICENSURE, AUTHORITY, PAY, OUTLOOK, DNP],
    faqHeading: 'Frequently Asked Questions',
    faqs: FAQS,
    sources: SOURCES,
    sourcesNote:
        `${brand.name} read the physician figures from the BLS Occupational Outlook Handbook on ` +
        `${formatGuideDate(PHYSICIAN_FACTS_READ_ON)} and checked every other figure on this page against these sources on ` +
        `${formatGuideDate(FACTS_CHECKED_ON)}. Practice, certification and licensure rules change, so confirm them with the ` +
        'certifying body and the state licensing board before you act on them.',
    figures: FIGURES,
    related: [
        {
            href: '/resources/what-is-a-nurse-practitioner',
            title: `What is a ${NP_PROSE}?`,
            description: 'The NP role, the path to practice, certification boards, specialties and pay.',
        },
        {
            href: '/resources/np-vs-pa',
            title: `${NP} vs PA`,
            description: `How ${NP} and physician assistant education, certification, authority and pay compare.`,
        },
        {
            href: '/resources/np-vs-rn',
            title: `${NP} vs RN`,
            description: 'Nurse practitioner and registered nurse licenses, duties and pay, with both BLS medians by state.',
        },
        {
            href: '/resources/dnp-vs-np',
            title: `DNP vs ${NP}`,
            description: "How a master's and a DNP compare for certification and licensure, and what BLS reports about pay.",
        },
        {
            href: '/scope-of-practice',
            title: 'Scope of practice by state',
            description: "Each state's practice authority rule for NPs, with board of nursing links.",
        },
        {
            href: '/resources/fpa-guide',
            title: 'Full Practice Authority guide',
            description: 'What full practice authority means, and how the three AANP classifications differ.',
        },
    ],
    cta: {
        heading: `Find ${NP} Jobs`,
        primary: { text: `Browse ${NP} Jobs`, href: '/jobs' },
        secondary: { text: 'View Salary Guide', href: '/salary-guide' },
    },
};
