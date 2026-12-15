/**
 * Copy and data for /resources/dnp-vs-np.
 *
 * Same structure as the other definition guides, rendered by the same view
 * (app/resources/what-is-a-nurse-practitioner/guide-view.tsx).
 *
 * FIGURES. NP pay and the full practice count come from lib/stats-sources.ts.
 * The nurse anesthetist and nurse midwife medians are from the same May 2025
 * OEWS release (answer-facts.ts), read from the BLS public data API. BLS
 * publishes pay by occupation, never by degree, so the page says so and never
 * prints a "DNP salary" figure of its own. The AACN and NONPF statements the
 * what-is guide quotes are not repeated here: both sites refused automated
 * reads on ANSWER_FACTS_READ_ON, so nothing on this page rests on them.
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
import { PRIMARY_SOURCES } from '@/app/resources/what-is-a-nurse-practitioner/verified-facts';
import {
    ANSWER_FACTS_READ_ON,
    APRN_ROLE_MEDIANS,
    NPCB_EARLY_APPLICATION,
} from '@/app/resources/what-is-a-nurse-practitioner/answer-facts';

export const DNP_VS_NP_PATH = '/resources/dnp-vs-np';

/** First publication: Article.datePublished. */
export const PAGE_PUBLISHED = '2026-12-07';
/**
 * Last content change: Article.dateModified and the visible "Updated" date. Keep in step with lastmod.ts.
 * 2026-12-16: the title, description and quick answer lead with what a DNP is and what BLS reports about pay,
 * the two things the page's searches ("dnp", "what is a dnp", "dnp salary") ask.
 */
export const PAGE_MODIFIED = '2026-12-16';

const NP = brand.niche.short;
const NP_TITLE = brand.niche.long;
const NP_PROSE = brand.niche.descriptor;
const NP_SENTENCE = NP_PROSE.charAt(0).toUpperCase() + NP_PROSE.slice(1);

const NP_MEDIAN = STAT_SOURCES.npMedianWageBls.formatted;
const PAY_VINTAGE = monthYear(STAT_SOURCES.npMedianWageBls.asOf);
const FULL_PRACTICE = STAT_SOURCES.fullPracticeStates;
const CRNA_MEDIAN = APRN_ROLE_MEDIANS.nurseAnesthetists.formatted;
const CNM_MEDIAN = APRN_ROLE_MEDIANS.nurseMidwives.formatted;
const LAST_CHECKED = formatGuideDate(ANSWER_FACTS_READ_ON);

/**
 * What a DNP is comes first, then the license, then pay: the median it names is the NP median from
 * lib/stats-sources.ts, for every NP whatever the degree, never a DNP figure.
 */
const QUICK_ANSWER =
    `A DNP (Doctor of Nursing Practice) is a nursing doctorate; ${NP} is a licensed role. Both family ${NP} boards accept ` +
    "a master's, a post-graduate certificate or a DNP, and the state license is the same. BLS reports pay by " +
    `occupation, not degree, so no BLS figure isolates DNP salary; the ${NP} median was ${NP_MEDIAN} in ${PAY_VINTAGE}.`;

// ─── Sections ────────────────────────────────────────────────────────────────

const DIFFERENCE: GuideSection = {
    id: 'difference',
    heading: `What Is the Difference Between a DNP and an ${NP}?`,
    icon: 'compass',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `${NP} is a role a state licenses. The board of nursing licenses an advanced practice registered nurse in the ` +
                    'certified nurse practitioner role and at least one population focus, such as family or pediatrics. DNP is ' +
                    "an academic degree that a nursing school awards. The Consensus Model for APRN Regulation counts master's and " +
                    "doctoral programs, and post-master's and post-doctoral certificates, as education that can lead to APRN " +
                    'licensure.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                "So the degree and the role are not alternatives. An NP may hold a master's degree or a DNP, and both family NP " +
                    'certification boards accept either one. The NP is one of the four APRN roles in the Consensus Model; the ' +
                    'others are the certified registered nurse anesthetist, the certified nurse midwife and the clinical nurse ' +
                    'specialist, and each role has its own education and certification requirements.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'A DNP does not change the license or the scope of practice. The board licenses the role and population focus, ' +
                    `and state law sets what an ${NP} may do whatever the degree: AANP classifies ${FULL_PRACTICE.formatted} as ` +
                    'Full Practice. See the ',
                { text: 'Full Practice Authority guide', href: '/resources/fpa-guide' },
                ' for what that means, and ',
                { text: `${NP} vs RN`, href: '/resources/np-vs-rn' },
                ' for how the role builds on the registered nurse license.',
            ],
        },
    ],
};

const MSN_VS_DNP: GuideSection = {
    id: 'msn-vs-dnp',
    heading: `MSN vs DNP for ${NP_TITLE}s`,
    icon: 'listChecks',
    blocks: [
        {
            kind: 'table',
            caption:
                "Master's or post-graduate certificate and Doctor of Nursing Practice compared by degree level, APRN education, " +
                'certification, application timing, clinical hours, state license, entry-level education and pay data',
            columns: ['Compared', "Master's (MSN) or post-graduate certificate", 'Doctor of Nursing Practice (DNP)'],
            rows: [
                {
                    label: 'Degree level',
                    cells: [
                        ["A master's degree, or a certificate completed after a master's or doctoral degree."],
                        ['A doctoral degree in nursing.'],
                    ],
                },
                {
                    label: 'Counts as APRN education',
                    cells: [['Yes, in the Consensus Model.'], ['Yes, in the Consensus Model.']],
                },
                {
                    label: `Family ${NP} certification`,
                    cells: [
                        ['Accepted by both ANCC and AANPCB, from an accredited program.'],
                        ['Accepted by both ANCC and AANPCB, from an accredited program.'],
                    ],
                },
                {
                    label: 'When you may apply to AANPCB',
                    cells: [
                        [`Up to ${NPCB_EARLY_APPLICATION.masterOrCertificateMonths} months before you complete the program.`],
                        [`Up to ${NPCB_EARLY_APPLICATION.dnpMonths} months before you complete the program.`],
                    ],
                },
                {
                    label: 'Clinical hours for the family exams',
                    cells: [['At least 500 faculty-supervised hours.'], ['At least 500 faculty-supervised hours.']],
                },
                {
                    label: 'State license',
                    cells: [
                        [`The APRN license in the ${NP} role and population focus.`],
                        [`The same APRN license in the ${NP} role and population focus.`],
                    ],
                },
                {
                    label: 'What BLS says about education',
                    cells: [
                        ["A master's degree is the typical entry-level education BLS lists for NPs."],
                        ["Some APRNs complete a DNP or a PhD, though a master's is the most common entry-level degree."],
                    ],
                },
                {
                    label: 'Pay data',
                    cells: [['BLS reports pay by occupation, not by degree.'], ['BLS reports pay by occupation, not by degree.']],
                },
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'Whichever degree you choose, check three things in the program: its accreditation (ANCC accepts programs ' +
                    'accredited by CCNE, ACEN or NLN CNEA), its population focus (education, certification and licensure must ' +
                    'match), and the clinical hours your exam requires. Our guide on ',
                { text: 'how to evaluate NP programs', href: '/blog/how-to-evaluate-np-programs' },
                ' covers the rest.',
            ],
        },
    ],
};

const SALARY: GuideSection = {
    id: 'dnp-salary',
    heading: 'DNP Salary: What BLS Reports',
    icon: 'wallet',
    blocks: [
        {
            kind: 'stats',
            items: [
                { value: NP_MEDIAN, label: `${NP_SENTENCE} median annual wage` },
                { value: CNM_MEDIAN, label: 'Nurse midwife median annual wage' },
                { value: CRNA_MEDIAN, label: 'Nurse anesthetist median annual wage' },
            ],
            caption: [`BLS Occupational Employment and Wage Statistics, ${PAY_VINTAGE}, national estimates by occupation.`],
        },
        {
            kind: 'paragraph',
            content: [
                'BLS publishes no wage figure for the DNP itself. It surveys pay by occupation, so a nurse practitioner with a ' +
                    `DNP is counted with every other ${NP}, whatever the degree. The figures above are the national medians for ` +
                    'three APRN occupations BLS publishes, and each covers every setting, specialty and level of experience.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                `For ${NP} pay by state and setting, see the `,
                { text: `${NP} salary guide`, href: '/salary-guide' },
                ', and before you accept an offer, our ',
                { text: 'salary negotiation guide', href: '/blog/np-salary-negotiation-guide' },
                '.',
            ],
        },
    ],
};

const LICENSE: GuideSection = {
    id: 'license',
    heading: `From Degree to ${NP} License`,
    icon: 'shield',
    blocks: [
        {
            kind: 'steps',
            items: [
                {
                    title: 'Finish an accredited graduate program',
                    detail: [
                        "A master's, post-graduate certificate or DNP in the nurse practitioner role and a population focus, with " +
                            'graduate courses in advanced physiology and pathophysiology, health assessment and pharmacology.',
                    ],
                },
                {
                    title: 'Pass the national certification exam',
                    detail: [
                        'The exam must match the role and population focus of the program. ',
                        { text: `${NP} certification renewal`, href: '/resources/np-certification-renewal' },
                        ' explains how each board keeps the credential current.',
                    ],
                },
                {
                    title: 'Apply for the state APRN license',
                    detail: [
                        'The board of nursing licenses the role and population focus, and only when education and certification ' +
                            'match. See ',
                        { text: `${NP} license requirements by state`, href: '/resources/np-license-by-state' },
                        '.',
                    ],
                },
            ],
        },
    ],
};

// ─── FAQ ─────────────────────────────────────────────────────────────────────

/** One array for the visible FAQ and the FAQPage markup (guide-model.ts), so the two cannot drift. */
const FAQS: readonly FaqItem[] = [
    {
        question: `Is a DNP the same as an ${NP}?`,
        answer: [
            `No. ${NP} is a licensed role and DNP is a degree. An ${NP} can hold a master's, a post-graduate certificate or a ` +
                `DNP, and a DNP graduate practices as an ${NP} only after national certification and a state APRN license in the ` +
                `${NP} role.`,
        ],
    },
    {
        question: `Do you need a DNP to be a ${NP_PROSE}?`,
        answer: [
            `No. Both family ${NP} certification boards accept a master's, a post-graduate certificate or a DNP from an ` +
                `accredited program, and BLS lists a master's degree as the typical entry-level education for ${NP}s.`,
        ],
    },
    {
        question: 'How much does a DNP make?',
        answer: [
            `BLS does not publish pay by degree. In ${PAY_VINTAGE} the national median annual wage was ${NP_MEDIAN} for ` +
                `${NP_PROSE}s, ${CNM_MEDIAN} for nurse midwives and ${CRNA_MEDIAN} for nurse anesthetists, whatever degree ` +
                'each holds. Each median covers every specialty, setting and level of experience.',
        ],
    },
    {
        question: 'Is a DNP a doctor?',
        answer: [
            'A DNP is a doctoral degree in nursing, so a DNP holder has a doctorate, but not a medical degree. Our ',
            { text: `${NP} vs doctor guide`, href: '/resources/np-vs-doctor' },
            ' compares the paths.',
        ],
    },
    {
        question: 'What is the difference between an MSN and a DNP?',
        answer: [
            "Both are graduate nursing degrees that can prepare you for NP certification. The MSN is a master's and the DNP a " +
                'doctorate; the certification exam, the 500 clinical hour minimum for the family exams and the state license ' +
                'are the same for both.',
        ],
    },
    {
        question: `Does a DNP change an ${NP}'s scope of practice?`,
        answer: [
            'No. The board of nursing licenses the role and population focus, and state law sets the scope whatever the ' +
                `degree. AANP classifies ${FULL_PRACTICE.formatted} as Full Practice; the `,
            { text: 'scope of practice explorer', href: '/scope-of-practice' },
            ' shows each state.',
        ],
    },
];

// ─── Sources and figures ─────────────────────────────────────────────────────

const SOURCES: readonly SourceLink[] = [
    {
        ...PRIMARY_SOURCES.consensusModel,
        note: 'the four APRN roles, the education that leads to licensure, and licensure by role and population focus',
    },
    { ...PRIMARY_SOURCES.anccFnp, note: 'the degree types, program accreditation and clinical hours for family NP certification' },
    { ...PRIMARY_SOURCES.aanpcbFnpHandbook, note: 'the degree types, clinical hours and how early each degree may apply' },
    { ...PRIMARY_SOURCES.blsOohNp, note: "typical entry-level education, the DNP or PhD some APRNs complete, and APRN licensing" },
    { label: STAT_SOURCES.npMedianWageBls.source, url: STAT_SOURCES.npMedianWageBls.sourceUrl, note: `the ${NP} median wage` },
    {
        label: 'BLS public data API, OEWS national annual median wage for nurse midwives',
        url: APRN_ROLE_MEDIANS.nurseMidwives.sourceUrl,
        note: `the nurse midwife median wage, ${PAY_VINTAGE}`,
    },
    {
        label: 'BLS public data API, OEWS national annual median wage for nurse anesthetists',
        url: APRN_ROLE_MEDIANS.nurseAnesthetists.sourceUrl,
        note: `the nurse anesthetist median wage, ${PAY_VINTAGE}`,
    },
    { label: FULL_PRACTICE.source, url: FULL_PRACTICE.sourceUrl, note: `practice environment classifications, ${FULL_PRACTICE.asOf}` },
];

/** Every figure the copy prints that is not read from lib/stats-sources.ts. */
const FIGURES: readonly VerifiedFigure[] = [
    { text: CNM_MEDIAN, claim: `nurse midwife national median annual wage, ${PAY_VINTAGE}`, sourceUrl: APRN_ROLE_MEDIANS.nurseMidwives.sourceUrl },
    { text: CRNA_MEDIAN, claim: `nurse anesthetist national median annual wage, ${PAY_VINTAGE}`, sourceUrl: APRN_ROLE_MEDIANS.nurseAnesthetists.sourceUrl },
    { text: 'four', claim: 'APRN roles in the Consensus Model', sourceUrl: PRIMARY_SOURCES.consensusModel.url },
    { text: 'three', claim: 'APRN occupations whose medians the salary section prints', sourceUrl: PRIMARY_SOURCES.blsOohNp.url },
    { text: '500', claim: 'minimum faculty-supervised clinical hours for the ANCC family exam', sourceUrl: PRIMARY_SOURCES.anccFnp.url },
    { text: '500', claim: 'minimum faculty-supervised direct patient care hours for the AANPCB family exam', sourceUrl: PRIMARY_SOURCES.aanpcbFnpHandbook.url },
    {
        text: NPCB_EARLY_APPLICATION.masterOrCertificateMonths,
        claim: 'months before completion an MSN or post-graduate certificate student may apply to AANPCB',
        sourceUrl: PRIMARY_SOURCES.aanpcbFnpHandbook.url,
    },
    { text: NPCB_EARLY_APPLICATION.dnpMonths, claim: 'months before completion a DNP student may apply to AANPCB', sourceUrl: PRIMARY_SOURCES.aanpcbFnpHandbook.url },
    { text: LAST_CHECKED, claim: 'day the facts on this page were read from their sources', sourceUrl: PRIMARY_SOURCES.consensusModel.url },
];

export const DNP_VS_NP: GuideContent = {
    path: DNP_VS_NP_PATH,
    datePublished: PAGE_PUBLISHED,
    dateModified: PAGE_MODIFIED,
    title: `What Is a DNP? DNP vs ${NP} Degree, Role and Salary`,
    description:
        `A DNP (Doctor of Nursing Practice) is a nursing doctorate and ${NP} a licensed role. BLS reports pay by ` +
        `occupation, not degree: ${NP} median ${NP_MEDIAN} (${PAY_VINTAGE}).`,
    keywords: ['dnp vs np', 'dnp salary', 'msn vs dnp', 'dnp vs msn', 'do you need a dnp to be a nurse practitioner', 'is a dnp a doctor'],
    h1: `DNP vs ${NP}: Doctor of Nursing Practice vs ${NP_TITLE}`,
    crumb: `DNP vs ${NP}`,
    ogTitle: `DNP vs ${NP}: Doctor of Nursing Practice vs ${NP_TITLE}`,
    quickAnswer: QUICK_ANSWER,
    heroTone: 'pinkBlue',
    heroIcon: 'graduation',
    sections: [DIFFERENCE, MSN_VS_DNP, SALARY, LICENSE],
    faqHeading: 'Frequently Asked Questions',
    faqs: FAQS,
    sources: SOURCES,
    sourcesNote:
        `${brand.name} checked every fact and figure on this page against these sources on ${LAST_CHECKED}. Education, ` +
        'certification and licensure rules change, so confirm them with the program, the certifying body and the state ' +
        'board of nursing before you act on them.',
    figures: FIGURES,
    related: [
        {
            href: '/resources/what-is-a-nurse-practitioner',
            title: `What is a ${NP_PROSE}?`,
            description: 'The NP role, the path to practice, certification boards, specialties and pay.',
        },
        {
            href: '/resources/np-vs-rn',
            title: `${NP} vs RN`,
            description: 'How the NP license, education, scope and pay compare with the registered nurse role.',
        },
        {
            href: '/resources/np-vs-doctor',
            title: `${NP_TITLE} vs doctor`,
            description: 'How NP and physician training, licensure, practice authority and pay compare.',
        },
        {
            href: '/blog/how-to-become-a-nurse-practitioner',
            title: 'How to become a nurse practitioner',
            description: 'The steps from an RN license to certification and a state APRN license.',
        },
    ],
    cta: {
        heading: `Find ${NP} Jobs`,
        primary: { text: `Browse ${NP} Jobs`, href: '/jobs' },
        secondary: { text: 'View Salary Guide', href: '/salary-guide' },
    },
};
