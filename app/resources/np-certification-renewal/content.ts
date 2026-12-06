/**
 * Copy and data for /resources/np-certification-renewal.
 *
 * Same structure as the other definition guides, rendered by the same view
 * (app/resources/what-is-a-nurse-practitioner/guide-view.tsx).
 *
 * FIGURES. Every renewal rule was read on ANSWER_FACTS_READ_ON from the
 * certifying body's own page or handbook (answer-facts.ts) and is printed the
 * way that body states it. Only boards whose rules could be read are compared:
 * ANCC, AANPCB (operating as NPCB) and NCC. PNCB refused automated reads that
 * day, and the AACN certification renewal page renders by script, so the page
 * names neither board's rules; it sends those readers to the board on their
 * certificate instead.
 */
import { brand } from '@/config/brand';
import {
    formatGuideDate,
    type FaqItem,
    type GuideContent,
    type GuideSection,
    type SourceLink,
    type VerifiedFigure,
} from '@/app/resources/what-is-a-nurse-practitioner/guide-model';
import { PRIMARY_SOURCES } from '@/app/resources/what-is-a-nurse-practitioner/verified-facts';
import {
    ANCC_RENEWAL,
    ANSWER_FACTS_READ_ON,
    ANSWER_SOURCES,
    NCC_MAINTENANCE,
    NPCB_RENEWAL,
} from '@/app/resources/what-is-a-nurse-practitioner/answer-facts';

export const NP_CERTIFICATION_RENEWAL_PATH = '/resources/np-certification-renewal';

/** First publication: Article.datePublished. */
export const PAGE_PUBLISHED = '2026-12-07';
/** Last content change: Article.dateModified and the visible "Updated" date. Keep in step with lastmod.ts. */
export const PAGE_MODIFIED = '2026-12-07';

const NP = brand.niche.short;
const NP_PROSE = brand.niche.descriptor;
const LAST_CHECKED = formatGuideDate(ANSWER_FACTS_READ_ON);

const A = ANCC_RENEWAL;
const N = NPCB_RENEWAL;
/** ANCC and NPCB both print the cycle as a numeral; the copy spells it. */
const FIVE = 'five';
/** NCC's processing time for a maintenance application, from its maintenance information page. */
const NCC_PROCESSING_WEEKS = 'four';

const QUICK_ANSWER =
    `ANCC and AANPCB both renew ${NP} certification every ${FIVE} years. ANCC asks for ${A.ceHours} continuing education ` +
    `hours, ${A.pharmacologyHours} of them in pharmacology, plus one professional development category; AANPCB asks for ` +
    `${N.ceHours} CE hours, including ${N.pharmacologyHours} in pharmacology, and ${N.practiceHours} ${NP} practice hours, ` +
    `or a retake of the exam. NCC certifications run on a ${NCC_MAINTENANCE.cycleYears}-year cycle.`;

// ─── Sections ────────────────────────────────────────────────────────────────

const HOW_IT_WORKS: GuideSection = {
    id: 'how-renewal-works',
    heading: `How Does ${NP} Certification Renewal Work?`,
    icon: 'award',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `National certification and the state license are separate credentials, and an ${NP} keeps both. The Consensus ` +
                    'Model for APRN Regulation defines an APRN as a nurse who maintains continued competence through ' +
                    'recertification in the role and population, and BLS notes that most states require national certification ' +
                    'to become licensed and use an APRN title.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'Each certifying body sets its own cycle and rules, so follow the board named on your certificate. For how the ' +
                    'state license works beside it, see ',
                { text: `${NP} license requirements by state`, href: '/resources/np-license-by-state' },
                '.',
            ],
        },
    ],
};

const COMPARE: GuideSection = {
    id: 'compare',
    heading: 'ANCC vs AANPCB vs NCC Renewal Requirements',
    icon: 'listChecks',
    blocks: [
        {
            kind: 'table',
            caption:
                'Nurse practitioner certification renewal at ANCC, AANPCB (NPCB) and NCC compared by credentials, cycle, ' +
                'continuing education, practice hours, license and timing',
            columns: ['Compared', 'ANCC', 'AANPCB (NPCB)', 'NCC'],
            rows: [
                {
                    label: `${NP} credentials`,
                    cells: [
                        [`ANCC ${NP} certifications, such as FNP-BC.`],
                        ['Certifications from its NP exams, among them family, adult-gerontology primary care and emergency.'],
                        ["NNP-BC (neonatal) and WHNP-BC (women's health)."],
                    ],
                },
                {
                    label: 'Renewal cycle',
                    cells: [[`Every ${FIVE} years.`], [`Every ${FIVE} years.`], [`Every ${NCC_MAINTENANCE.cycleYears} years.`]],
                },
                {
                    label: 'Continuing education',
                    cells: [
                        [`${A.ceHours} contact hours, ${A.pharmacologyHours} of them in pharmacology for ${NP}s.`],
                        [`At least ${N.ceHours} contact hours, including at least ${N.pharmacologyHours} in pharmacology.`],
                        ['Set by your education plan, which follows a continuing competency assessment at the start of the cycle.'],
                    ],
                },
                {
                    label: 'Practice hours',
                    cells: [
                        [`Optional: ${A.practiceHours} practice hours is one way to meet the professional development requirement.`],
                        [`At least ${N.practiceHours} hours in your ${NP} role during the ${FIVE}-year period.`],
                        ['Not among the core requirements, which are a current license, the assessment and the CE your plan sets.'],
                    ],
                },
                {
                    label: 'Other requirement or route',
                    cells: [
                        [`One professional development category in full; from ${A.handbook2027From}, one pathway instead.`],
                        ['Renewal by exam instead of CE and practice hours, except for the retired adult and gerontological NP exams.'],
                        ['The continuing competency assessment at the start of each cycle.'],
                    ],
                },
                {
                    label: 'License',
                    cells: [
                        ['A current, active RN license.'],
                        ['A current, active U.S. professional nursing license.'],
                        ['A current, active, unencumbered RN or APRN license in the US or Canada.'],
                    ],
                },
                {
                    label: 'When to apply',
                    cells: [
                        ['Up to one year before the certification expires.'],
                        ['Up to one year before the certification expires.'],
                        [`On the NCC website by the due date; processing can take up to ${NCC_PROCESSING_WEEKS} weeks.`],
                    ],
                },
            ],
        },
    ],
};

const ANCC: GuideSection = {
    id: 'ancc',
    heading: 'ANCC Renewal Requirements',
    icon: 'book',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `ANCC renews every ${FIVE} years, and all activities must fall within the current certification period. You ` +
                    'need a current, active RN license and a renewal application submitted before the certification expires, ' +
                    'up to one year early. Which handbook applies depends on when you apply.',
            ],
        },
        {
            kind: 'terms',
            items: [
                {
                    term: `Applying before ${A.handbook2027From}`,
                    detail: [
                        `${A.ceHours} continuing education contact hours, with ${A.pharmacologyHours} hours of pharmacology for ` +
                            `${NP}s, plus one of the ${A.currentCategories} professional development categories in full: more ` +
                            'continuing education, academic credits, presentations, an evidence-based practice or quality ' +
                            `improvement project, preceptor hours, professional service, ${A.practiceHours} practice hours, or ` +
                            'retaking the exam.',
                    ],
                },
                {
                    term: `Applying on or after ${A.handbook2027From}`,
                    detail: [
                        `The same ${A.ceHours} hours with ${A.pharmacologyHours} in pharmacology, plus one activity from one of ` +
                            `${A.pathways2027} pathways: another ${A.ceHours} hours of continuing education; practice, as ` +
                            `${A.practiceHours} practice hours, ${A.preceptorHours2027} preceptor hours or ${A.preceptorHours2027} ` +
                            'volunteer service hours; or scholarship, as a project, presentation, publication or research.',
                    ],
                },
            ],
        },
    ],
};

const NPCB: GuideSection = {
    id: 'aanpcb',
    heading: 'AANPCB (NPCB) Recertification Requirements',
    icon: 'book',
    blocks: [
        {
            kind: 'checklist',
            items: [
                [`At least ${N.ceHours} contact hours of continuing education, including at least ${N.pharmacologyHours} pharmacology hours.`],
                [`At least ${N.practiceHours} practice hours in your ${NP} role during the current ${FIVE}-year certification period.`],
                ['A current, active U.S. professional nursing license.'],
                ['An application up to one year before the certification expires.'],
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'Instead of CE and practice hours you may renew by exam, except for the adult and gerontological NP ' +
                    `certifications, whose exams are retired. Precepting advanced practice students counts too: up to ` +
                    `${N.preceptedHoursCap} precepted hours, applied toward at most ${N.ceFromPreceptingCap} non-pharmacology CE ` +
                    'hours.',
            ],
        },
    ],
};

const NCC: GuideSection = {
    id: 'ncc',
    heading: 'NCC Maintenance for NNP-BC and WHNP-BC',
    icon: 'book',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `NCC certifications are valid for ${NCC_MAINTENANCE.cycleYears} years. At the start of each cycle you take a ` +
                    'continuing competency assessment, and the education plan it produces sets the CE you need. You enter that CE ' +
                    'during the cycle and submit the maintenance application by the due date, with a current, active, ' +
                    'unencumbered RN or APRN license on file.',
            ],
        },
    ],
};

const OTHER_BOARDS: GuideSection = {
    id: 'other-boards',
    heading: 'Other Boards and a Lapsed Certification',
    icon: 'shield',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                'If your certificate is from another board, such as a pediatric or acute care board, its own renewal rules ' +
                    'apply. ',
                { text: 'The certification overview', href: '/blog/np-certification-overview' },
                ' shows which board issues which credential.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'Renew before the expiration date. ANCC warns that for APRNs an expired certification may affect eligibility to ' +
                    'practice, depending on the state\'s licensure requirements, and AANPCB says that a certificant whose ' +
                    'certification has expired may not use the NP-C credential. Our ',
                { text: 'CE requirements by state', href: '/blog/np-ceu-requirements-by-state' },
                ' guide covers the continuing education boards of nursing ask for at license renewal.',
            ],
        },
    ],
};

// ─── FAQ ─────────────────────────────────────────────────────────────────────

/** One array for the visible FAQ and the FAQPage markup (guide-model.ts), so the two cannot drift. */
const FAQS: readonly FaqItem[] = [
    {
        question: `How often do ${NP_PROSE}s renew certification?`,
        answer: [
            `Every ${FIVE} years at ANCC and AANPCB (NPCB), and every ${NCC_MAINTENANCE.cycleYears} years at NCC, which ` +
                "certifies neonatal and women's health NPs. The state license renews on its own cycle, set by the board of " +
                'nursing.',
        ],
    },
    {
        question: 'What are the ANCC renewal requirements for NPs?',
        answer: [
            `${A.ceHours} continuing education contact hours within the ${FIVE}-year period, ${A.pharmacologyHours} of them in ` +
                'pharmacology, plus one professional development category in full (one pathway for applications from ' +
                `${A.handbook2027From}), a current RN license and an application before the certification expires.`,
        ],
    },
    {
        question: 'What are the AANPCB recertification requirements?',
        answer: [
            `${N.ceHours} CE contact hours including ${N.pharmacologyHours} in pharmacology, ${N.practiceHours} practice hours in ` +
                `your ${NP} role during the ${FIVE}-year period and a current U.S. nursing license, or renewal by retaking the ` +
                'exam, except for the retired adult and gerontological NP exams.',
        ],
    },
    {
        question: `Can I renew ${NP} certification by exam?`,
        answer: [
            'At AANPCB (NPCB), yes, except for the retired adult and gerontological NP exams. At ANCC, retaking the exam is one of ' +
                `the ${A.currentCategories} professional development categories for renewals before ${A.handbook2027From}; the ` +
                '2027 handbook lists continuing education, practice and scholarship pathways instead.',
        ],
    },
    {
        question: `Do precepting hours count toward ${NP} recertification?`,
        answer: [
            `Yes at both. AANPCB counts up to ${N.preceptedHoursCap} precepted hours toward at most ${N.ceFromPreceptingCap} ` +
                `non-pharmacology CE hours, and ANCC counts preceptor hours as a professional development option ` +
                `(${A.preceptorHours2027} hours under the 2027 handbook).`,
        ],
    },
    {
        question: `What happens if my ${NP} certification expires?`,
        answer: [
            'ANCC warns that for APRNs an expired certification may affect eligibility to practice, depending on state ' +
                'licensure requirements, and AANPCB says an expired certificant may not use the NP-C credential. Most states ' +
                'require national certification for the APRN license, so renew before the expiration date.',
        ],
    },
];

// ─── Sources and figures ─────────────────────────────────────────────────────

const SOURCES: readonly SourceLink[] = [
    { ...PRIMARY_SOURCES.anccRenewals, note: 'the renewal cycle, license, timing and the effect of an expired certification' },
    { ...ANSWER_SOURCES.anccRenewalHandbook, note: 'CE and pharmacology hours and the professional development categories' },
    { ...ANSWER_SOURCES.anccRenewalHandbook2027, note: 'the requirements and pathways for applications from its effective date' },
    { ...PRIMARY_SOURCES.anccFnp, note: 'the FNP-BC credential and its length' },
    { ...PRIMARY_SOURCES.aanpcb, note: 'the exams AANPCB offers and renewal by CE and practice hours or by exam' },
    { ...PRIMARY_SOURCES.aanpcbFaq, note: 'CE, pharmacology and practice hours, the license, renewal by exam, precepting and timing' },
    { ...PRIMARY_SOURCES.aanpcbFnpHandbook, note: 'the certification period and use of the NP-C credential' },
    { ...ANSWER_SOURCES.nccMaintain, note: 'the length of NCC certifications and the NP credentials NCC maintains' },
    { ...ANSWER_SOURCES.nccCoreMaintenance, note: 'the license, the continuing competency assessment and the education plan' },
    { ...PRIMARY_SOURCES.consensusModel, note: 'continued competence through recertification in the APRN definition' },
    { ...PRIMARY_SOURCES.blsOohNp, note: 'most states require national certification for APRN licensure' },
];

/** Every figure the copy prints. */
const FIGURES: readonly VerifiedFigure[] = [
    { text: FIVE, claim: 'years between ANCC renewals', sourceUrl: PRIMARY_SOURCES.anccRenewals.url },
    { text: FIVE, claim: 'years in an AANPCB certification period', sourceUrl: PRIMARY_SOURCES.aanpcbFaq.url },
    { text: NCC_MAINTENANCE.cycleYears, claim: 'years an NCC certification is valid', sourceUrl: ANSWER_SOURCES.nccMaintain.url },
    { text: A.ceHours, claim: 'ANCC continuing education contact hours', sourceUrl: ANSWER_SOURCES.anccRenewalHandbook.url },
    { text: A.pharmacologyHours, claim: 'ANCC pharmacology hours for NPs within the CE hours', sourceUrl: ANSWER_SOURCES.anccRenewalHandbook.url },
    { text: A.practiceHours, claim: 'ANCC practice hours option', sourceUrl: ANSWER_SOURCES.anccRenewalHandbook.url },
    { text: A.currentCategories, claim: 'ANCC professional development categories before the 2027 handbook', sourceUrl: ANSWER_SOURCES.anccRenewalHandbook.url },
    { text: A.pathways2027, claim: 'ANCC professional development pathways in the 2027 handbook', sourceUrl: ANSWER_SOURCES.anccRenewalHandbook2027.url },
    { text: A.preceptorHours2027, claim: 'ANCC preceptor or volunteer hours option in the 2027 handbook', sourceUrl: ANSWER_SOURCES.anccRenewalHandbook2027.url },
    { text: A.handbook2027From, claim: 'date from which the 2027 ANCC handbook applies', sourceUrl: ANSWER_SOURCES.anccRenewalHandbook2027.url },
    { text: N.ceHours, claim: 'AANPCB minimum CE contact hours', sourceUrl: PRIMARY_SOURCES.aanpcbFaq.url },
    { text: N.pharmacologyHours, claim: 'AANPCB minimum pharmacology hours', sourceUrl: PRIMARY_SOURCES.aanpcbFaq.url },
    { text: N.practiceHours, claim: 'AANPCB minimum practice hours', sourceUrl: PRIMARY_SOURCES.aanpcbFaq.url },
    { text: N.preceptedHoursCap, claim: 'AANPCB maximum precepted hours counted', sourceUrl: PRIMARY_SOURCES.aanpcbFaq.url },
    { text: N.ceFromPreceptingCap, claim: 'AANPCB maximum non-pharmacology CE hours from precepting', sourceUrl: PRIMARY_SOURCES.aanpcbFaq.url },
    { text: NCC_PROCESSING_WEEKS, claim: 'weeks an NCC maintenance application can take to process', sourceUrl: ANSWER_SOURCES.nccMaintain.url },
    { text: LAST_CHECKED, claim: 'day the rules on this page were read from their sources', sourceUrl: PRIMARY_SOURCES.anccRenewals.url },
];

export const NP_CERTIFICATION_RENEWAL: GuideContent = {
    path: NP_CERTIFICATION_RENEWAL_PATH,
    datePublished: PAGE_PUBLISHED,
    dateModified: PAGE_MODIFIED,
    title: `${NP} Certification Renewal: ANCC vs AANPCB Rules`,
    description:
        `How ANCC, AANPCB (NPCB) and NCC renew ${NP_PROSE} certification: the cycle, CE and pharmacology hours, practice ` +
        'hours and renewal by exam.',
    keywords: [
        'np certification renewal',
        'ancc renewal requirements',
        'aanp recertification',
        'ancc recertification',
        'fnp recertification',
        'nurse practitioner recertification',
    ],
    h1: `${NP} Certification Renewal Requirements: ANCC, AANPCB and NCC`,
    crumb: `${NP} Certification Renewal`,
    ogTitle: `${NP} Certification Renewal Requirements`,
    quickAnswer: QUICK_ANSWER,
    heroTone: 'pink',
    heroIcon: 'award',
    sections: [HOW_IT_WORKS, COMPARE, ANCC, NPCB, NCC, OTHER_BOARDS],
    faqHeading: 'Frequently Asked Questions',
    faqs: FAQS,
    sources: SOURCES,
    sourcesNote:
        `${brand.name} read every rule on this page from the certifying body's own page or handbook on ${LAST_CHECKED}. ` +
        'Boards revise renewal rules, so confirm yours in your account with the board that issued your certificate before ' +
        'you rely on them.',
    figures: FIGURES,
    related: [
        {
            href: '/resources/np-license-by-state',
            title: `${NP} license requirements by state`,
            description: "How APRN licensure works, with every state's board and license guide.",
        },
        {
            href: '/blog/np-certification-overview',
            title: `${NP} certification overview`,
            description: 'Which exam certifies which track, and which board issues each credential.',
        },
        {
            href: '/blog/np-ceu-requirements-by-state',
            title: `${NP} CE requirements by state`,
            description: 'Where each state publishes its continuing education rule for license renewal.',
        },
        {
            href: '/resources/what-is-a-nurse-practitioner',
            title: `What is a ${NP_PROSE}?`,
            description: 'The NP role, the path to practice, certification boards, specialties and pay.',
        },
    ],
    cta: {
        heading: `Find ${NP} Jobs`,
        primary: { text: `Browse ${NP} Jobs`, href: '/jobs' },
        secondary: { text: 'Open the Hours and Renewal Planner', href: '/tools/clinical-hours-tracker' },
    },
};
