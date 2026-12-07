/**
 * Copy and data for /resources/np-license-by-state.
 *
 * Same structure as the other definition guides, rendered by the same view
 * (app/resources/what-is-a-nurse-practitioner/guide-view.tsx). It is the hub
 * for the state license guide series (/blog/np-license-<state>): one table row
 * per jurisdiction, read from the guide registry in lib/blog-license-guides.ts,
 * so a board name, a board link or a compact status changes here when it
 * changes there.
 *
 * FIGURES. The Full Practice count comes from lib/stats-sources.ts and the two
 * other practice environment counts from lib/state-practice-authority.ts, the
 * dataset that count must agree with. The compact column carries the registry's
 * NCSBN roster check (NLC_ROSTER_VERIFIED_AT); every other fact was read from its
 * source on ANSWER_FACTS_READ_ON (answer-facts.ts). The page quotes no fee,
 * renewal cycle or processing time: those live in each state guide, beside the
 * source and the date each was checked.
 */
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { getAuthorityLabel, getStatesByAuthority } from '@/lib/state-practice-authority';
import { LICENSE_GUIDE_STATES, NLC_ROSTER_VERIFIED_AT, nlcTableLabel } from '@/lib/blog-license-guides';
import {
    formatGuideDate,
    type FaqItem,
    type GuideContent,
    type GuideSection,
    type SourceLink,
    type VerifiedFigure,
} from '@/app/resources/what-is-a-nurse-practitioner/guide-model';
import { PRIMARY_SOURCES } from '@/app/resources/what-is-a-nurse-practitioner/verified-facts';
import { ANSWER_FACTS_READ_ON, ANSWER_SOURCES, NLC_JURISDICTIONS } from '@/app/resources/what-is-a-nurse-practitioner/answer-facts';

export const NP_LICENSE_BY_STATE_PATH = '/resources/np-license-by-state';

/** First publication: Article.datePublished. */
export const PAGE_PUBLISHED = '2026-12-07';
/** Last content change: Article.dateModified and the visible "Updated" date. Keep in step with lastmod.ts. */
export const PAGE_MODIFIED = '2026-12-07';

const NP = brand.niche.short;
const NP_PROSE = brand.niche.descriptor;

const FULL_PRACTICE = STAT_SOURCES.fullPracticeStates;
const REDUCED_COUNT = String(getStatesByAuthority('reduced').length);
const RESTRICTED_COUNT = String(getStatesByAuthority('restricted').length);
const LAST_CHECKED = formatGuideDate(ANSWER_FACTS_READ_ON);
const ROSTER_CHECKED = formatGuideDate(NLC_ROSTER_VERIFIED_AT);
/** The states beside DC in the guide registry. */
const STATE_COUNT = String(LICENSE_GUIDE_STATES.length - 1);

const QUICK_ANSWER =
    `An ${NP} license is a state APRN license in the ${NP_PROSE} role and a population focus. In general you need an ` +
    `active RN license, an accredited graduate ${NP} program, a national certification exam and the board of nursing's ` +
    'APRN license in each state where you practice; the nurse compact does not cover it.';

// ─── Sections ────────────────────────────────────────────────────────────────

const WHAT_IT_IS: GuideSection = {
    id: 'what-is-an-np-license',
    heading: `What Is an ${NP} License?`,
    icon: 'shield',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `${NP}s hold two licenses: a registered nurse license and an advanced practice registered nurse (APRN) license. ` +
                    'Under the Consensus Model for APRN Regulation, boards of nursing license APRNs in one of four roles, ' +
                    'certified nurse practitioner among them, within at least one of six population foci, and only when the ' +
                    "nurse's education and national certification match that role and focus.",
            ],
        },
        {
            kind: 'terms',
            items: [
                {
                    term: 'Licensure',
                    detail: ['The state APRN license, issued by the board of nursing in the role and population focus.'],
                },
                {
                    term: 'Accreditation',
                    detail: ['The graduate program must be accredited, and so must the certification program.'],
                },
                {
                    term: 'Certification',
                    detail: ['A national exam that tests the APRN core, the role and the population focus.'],
                },
                {
                    term: 'Education',
                    detail: [
                        "A graduate degree or post-graduate certificate with courses in advanced physiology and pathophysiology, " +
                            'health assessment and pharmacology.',
                    ],
                },
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'Those four elements are the model\'s LACE. NPs are licensed at the role and population focus level, not at the ' +
                    'specialty level, so a specialty such as oncology or palliative care adds depth to practice but is not a license of its own. ' +
                    'For how the role differs from the RN license it builds on, see ',
                { text: `${NP} vs RN`, href: '/resources/np-vs-rn' },
                '.',
            ],
        },
    ],
};

const STEPS: GuideSection = {
    id: 'how-to-get-licensed',
    heading: `How Do You Get an ${NP} License?`,
    icon: 'listChecks',
    blocks: [
        {
            kind: 'steps',
            items: [
                {
                    title: 'Hold an active RN license',
                    detail: [
                        'Graduate from a recognized nursing program, meet the state board of nursing\'s requirements and pass the ' +
                            'NCLEX exam for registered nurses, the steps NCSBN lists for entering the profession.',
                    ],
                },
                {
                    title: `Complete an accredited graduate ${NP} program`,
                    detail: [
                        "A master's, post-graduate certificate or Doctor of Nursing Practice in the nurse practitioner role and a " +
                            'population focus. Both family NP certification boards accept all of these; ',
                        { text: `DNP vs ${NP}`, href: '/resources/dnp-vs-np' },
                        ' compares them.',
                    ],
                },
                {
                    title: 'Pass the national certification exam',
                    detail: [
                        'BLS notes that most states require national certification to become licensed and use an APRN title. ' +
                            'The exam must match the program\'s role and population focus; ',
                        { text: 'the certification overview', href: '/blog/np-certification-overview' },
                        ' maps each exam to its board.',
                    ],
                },
                {
                    title: 'Apply to the board of nursing',
                    detail: [
                        'Apply in the state where you will practice, and in every other state where your patients are. The state ' +
                            'guides below link each board and, where a board publishes them, quote its fee, renewal cycle and ' +
                            'continuing education rule beside the date each was checked.',
                    ],
                },
                {
                    title: 'Keep both credentials current',
                    detail: [
                        'Renew the state license on the board\'s cycle and the national certification on the certifying ' +
                            'body\'s: every five years at ANCC and at NPCB. ',
                        { text: `${NP} certification renewal`, href: '/resources/np-certification-renewal' },
                        ' sets out each board\'s rules.',
                    ],
                },
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'For prescribing controlled substances, see ',
                { text: 'whether nurse practitioners can prescribe controlled substances', href: '/blog/can-nurse-practitioners-prescribe-controlled-substances' },
                '.',
            ],
        },
    ],
};

const STATE_LINES: GuideSection = {
    id: 'more-than-one-state',
    heading: 'Practicing in More Than One State',
    icon: 'mapPin',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `The Nurse Licensure Compact lets an RN who lives in a member state apply for one multistate RN license, and ` +
                    `NCSBN lists ${NLC_JURISDICTIONS.count} jurisdictions in it: the states the table below marks as members ` +
                    `or as enacted with implementation pending, plus ${NLC_JURISDICTIONS.territories.join(' and ')}. ` +
                    'It covers RN and LPN/VN licenses only: an APRN ' +
                    "must hold an individual APRN license in each state of APRN practice, and the compact's FAQ notes that " +
                    'nurses must be licensed in the state where the patient is located when care is provided.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'A separate APRN Compact would give advanced practice nurses one multistate license with the ability to ' +
                    'practice in all compact states. For its progress, see ',
                { text: 'APRN compact states', href: '/blog/aprn-compact-states' },
                ". NCSBN's Nursys database holds licensure and disciplinary information for RNs and LPN/VNs contributed by " +
                    'the states; for an APRN license, start with the state board linked below.',
            ],
        },
    ],
};

const STATE_TABLE: GuideSection = {
    id: 'license-by-state',
    heading: `${NP} License Guides for All ${STATE_COUNT} States and DC`,
    icon: 'layers',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `AANP classifies ${FULL_PRACTICE.formatted} as Full Practice, ${REDUCED_COUNT} states as Reduced Practice and ` +
                    `${RESTRICTED_COUNT} as Restricted Practice. The classification is AANP's summary of how state law limits ` +
                    `${NP} practice; each state guide quotes the state's own rule. The compact column is the RN license only, as ` +
                    `NCSBN's roster read on ${ROSTER_CHECKED}.`,
            ],
        },
        {
            kind: 'table',
            caption:
                'Board of nursing, AANP practice environment, RN compact status and the license guide for each state and DC',
            columns: ['State', 'Board of nursing', 'AANP practice environment', 'RN compact status', 'License guide'],
            rows: LICENSE_GUIDE_STATES.map((s) => ({
                label: s.name,
                cells: [
                    [{ text: s.boardName, href: s.boardUrl }],
                    [getAuthorityLabel(s.authority)],
                    [nlcTableLabel(s.nlcStatus)],
                    [{ text: `${s.name} ${NP} license guide`, href: `/blog/${s.slug}` }],
                ],
            })),
        },
        {
            kind: 'paragraph',
            content: [
                "For each state's practice rule in full, any transition period and the pay and jobs there, use the ",
                { text: 'scope of practice explorer', href: '/scope-of-practice' },
                '.',
            ],
        },
    ],
};

// ─── FAQ ─────────────────────────────────────────────────────────────────────

/** One array for the visible FAQ and the FAQPage markup (guide-model.ts), so the two cannot drift. */
const FAQS: readonly FaqItem[] = [
    {
        question: `Do ${NP_PROSE}s need a separate license?`,
        answer: [
            `Yes. An ${NP} holds an RN license and a state APRN license in the ${NP} role and a population focus. In general ` +
                'that takes an accredited graduate program and a national certification exam, and most states require national ' +
                'certification to license an APRN and allow the title.',
        ],
    },
    {
        question: `Is an ${NP} license valid in every state?`,
        answer: [
            'No. The board of nursing in each state licenses the NPs who practice there. The Nurse Licensure Compact covers RN ' +
                `and LPN/VN licenses only, so an ${NP} needs an individual APRN license in each state of APRN practice.`,
        ],
    },
    {
        question: `What is the difference between an APRN license and an ${NP} license?`,
        answer: [
            'APRN is the title the Consensus Model gives four roles, and certified nurse practitioner is one of them, beside ' +
                'nurse anesthetist, nurse midwife and clinical nurse specialist. Boards license an APRN in one of those roles and ' +
                'at least one population focus.',
        ],
    },
    {
        question: `Can you get an ${NP} license without national certification?`,
        answer: [
            'In most states, no. BLS notes that most states require national certification to become licensed and use an ' +
                'APRN title, and the Consensus Model asks boards to require a national certification exam that matches the ' +
                'education.',
        ],
    },
    {
        question: `How do I check an ${NP}'s license?`,
        answer: [
            'Start with the state board of nursing, linked for every state in the table above. NCSBN\'s Nursys database holds ' +
                'licensure and disciplinary information for RNs and LPN/VNs contributed by the states.',
        ],
    },
    {
        question: `How long does an ${NP} license last?`,
        answer: [
            'Each board sets its own renewal cycle, so check it in the state guide or with the board. National certification ' +
                'renews separately, every five years at ANCC and at NPCB.',
        ],
    },
];

// ─── Sources and figures ─────────────────────────────────────────────────────

const SOURCES: readonly SourceLink[] = [
    {
        ...PRIMARY_SOURCES.consensusModel,
        note: 'the four APRN roles, the six population foci, LACE and how boards license APRNs',
    },
    { ...PRIMARY_SOURCES.blsOohNp, note: 'the general APRN licensing steps and the national certification most states require' },
    { ...ANSWER_SOURCES.nclexFactSheet, note: 'the steps to RN licensure, including the NCLEX' },
    {
        ...ANSWER_SOURCES.nlcHome,
        note: `the jurisdictions in the Nurse Licensure Compact, and the roster behind the compact column (read ${ROSTER_CHECKED})`,
    },
    { ...ANSWER_SOURCES.nlcFaq, note: 'the compact covers RN and LPN/VN licenses only; Nursys' },
    { ...ANSWER_SOURCES.aprnCompact, note: 'what the APRN Compact would do' },
    { ...PRIMARY_SOURCES.anccFnp, note: 'the degree types the family exam accepts and the five-year renewal' },
    { ...PRIMARY_SOURCES.aanpcb, note: 'renewal every five years' },
    { label: FULL_PRACTICE.source, url: FULL_PRACTICE.sourceUrl, note: `practice environment classifications, ${FULL_PRACTICE.asOf}` },
];

/** Every figure the copy prints that is not read from lib/stats-sources.ts. */
const FIGURES: readonly VerifiedFigure[] = [
    { text: 'two', claim: 'licenses an NP holds: an RN license and an APRN license', sourceUrl: PRIMARY_SOURCES.blsOohNp.url },
    { text: 'four', claim: 'APRN roles in the Consensus Model', sourceUrl: PRIMARY_SOURCES.consensusModel.url },
    { text: 'six', claim: 'population foci in the Consensus Model', sourceUrl: PRIMARY_SOURCES.consensusModel.url },
    { text: 'four', claim: 'elements of LACE: licensure, accreditation, certification and education', sourceUrl: PRIMARY_SOURCES.consensusModel.url },
    { text: 'five', claim: 'years between ANCC renewals', sourceUrl: PRIMARY_SOURCES.anccFnp.url },
    { text: 'five', claim: 'years between NPCB renewals', sourceUrl: PRIMARY_SOURCES.aanpcb.url },
    { text: NLC_JURISDICTIONS.count, claim: 'jurisdictions NCSBN lists in the Nurse Licensure Compact', sourceUrl: NLC_JURISDICTIONS.sourceUrl },
    { text: REDUCED_COUNT, claim: 'states AANP classifies as Reduced Practice', sourceUrl: FULL_PRACTICE.sourceUrl },
    { text: RESTRICTED_COUNT, claim: 'states AANP classifies as Restricted Practice', sourceUrl: FULL_PRACTICE.sourceUrl },
    { text: STATE_COUNT, claim: 'states in the license guide series, beside DC', sourceUrl: FULL_PRACTICE.sourceUrl },
    { text: ROSTER_CHECKED, claim: 'day the compact roster behind the compact column was read', sourceUrl: ANSWER_SOURCES.nlcHome.url },
    { text: LAST_CHECKED, claim: 'day the other facts on this page were read from their sources', sourceUrl: PRIMARY_SOURCES.consensusModel.url },
];

export const NP_LICENSE_BY_STATE: GuideContent = {
    path: NP_LICENSE_BY_STATE_PATH,
    datePublished: PAGE_PUBLISHED,
    dateModified: PAGE_MODIFIED,
    title: `${NP} License by State: APRN License Requirements`,
    description:
        `What an ${NP} (APRN) license requires, how it differs from the RN license and the nurse compact, and every ` +
        "state's board of nursing and license guide.",
    keywords: [
        'np license',
        'aprn license',
        'nurse practitioner license',
        'np license requirements by state',
        'aprn license requirements',
        'nurse practitioner license by state',
    ],
    h1: `${NP} and APRN License Requirements by State`,
    crumb: `${NP} License by State`,
    ogTitle: `${NP} and APRN License Requirements by State`,
    quickAnswer: QUICK_ANSWER,
    heroTone: 'pink',
    heroIcon: 'shield',
    sections: [WHAT_IT_IS, STEPS, STATE_LINES, STATE_TABLE],
    faqHeading: 'Frequently Asked Questions',
    faqs: FAQS,
    sources: SOURCES,
    sourcesNote:
        `${brand.name} checked the facts on this page against these sources on ${LAST_CHECKED}; the compact column is the ` +
        `NCSBN roster as read on ${ROSTER_CHECKED}. Boards change their requirements, so confirm each one with the state ` +
        'board of nursing before you apply.',
    figures: FIGURES,
    related: [
        {
            href: '/scope-of-practice',
            title: 'Scope of practice by state',
            description: "Each state's practice authority rule for NPs, with board of nursing links.",
        },
        {
            href: '/resources/np-vs-rn',
            title: `${NP} vs RN`,
            description: 'How the NP license, education, scope and pay compare with the registered nurse role.',
        },
        {
            href: '/blog/aprn-compact-states',
            title: 'APRN compact states',
            description: 'Which states have enacted the APRN Compact, and what it would change.',
        },
        {
            href: '/resources/np-certification-renewal',
            title: `${NP} certification renewal`,
            description: 'How ANCC, NPCB and NCC renew NP certification, side by side.',
        },
    ],
    cta: {
        heading: `Find ${NP} Jobs`,
        primary: { text: `Browse ${NP} Jobs`, href: '/jobs' },
        secondary: { text: 'Check Licensure Requirements', href: '/tools/licensure-checker' },
    },
};
