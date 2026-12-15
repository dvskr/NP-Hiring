/**
 * Copy and data for /resources/np-vs-rn.
 *
 * Same structure as the other definition guides, rendered by the same view
 * (app/resources/what-is-a-nurse-practitioner/guide-view.tsx).
 *
 * FIGURES. NP pay, NP growth and the full practice count come from
 * lib/stats-sources.ts; NP employment from verified-facts.ts. The RN medians are
 * the BLS OEWS rows of the same May 2025 release (lib/salary-guide-bls-states.ts),
 * so every pay cell compares like for like, and every RN fact was read from its
 * source on ANSWER_FACTS_READ_ON (answer-facts.ts). The page never says one role
 * is better: it compares the license, education, scope, pay and outlook the
 * sources print.
 */
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import {
    BLS_NATIONAL,
    BLS_NATIONAL_SOURCE_URL,
    BLS_OEWS_READ_ON,
    BLS_OEWS_REFERENCE_PERIOD,
    BLS_RN_STATE_WAGES,
    BLS_STATE_SOURCE_URL,
    BLS_STATE_WAGES,
    formatBlsDollars,
    formatBlsHourly,
    type BlsFigure,
} from '@/lib/salary-guide-bls-states';
import {
    formatGuideDate,
    monthYear,
    type FaqItem,
    type GuideContent,
    type GuideSection,
    type SourceLink,
    type VerifiedFigure,
} from '@/app/resources/what-is-a-nurse-practitioner/guide-model';
import { BLS_PROJECTIONS, PRIMARY_SOURCES } from '@/app/resources/what-is-a-nurse-practitioner/verified-facts';
import {
    ANSWER_FACTS_READ_ON,
    ANSWER_SOURCES,
    NLC_JURISDICTIONS,
    RN_FACTS,
    RN_STATE_API_CROSSCHECK,
} from '@/app/resources/what-is-a-nurse-practitioner/answer-facts';

export const NP_VS_RN_PATH = '/resources/np-vs-rn';

/** First publication: Article.datePublished. */
export const PAGE_PUBLISHED = '2026-12-07';
/**
 * Last content change: Article.dateModified and the visible "Updated" date. Keep in step with lastmod.ts.
 * 2026-12-16: the title, description and quick answer lead with what NP stands for, because Search Console
 * shows the page for the bare search "np".
 */
export const PAGE_MODIFIED = '2026-12-16';

const NP = brand.niche.short;
const NP_TITLE = brand.niche.long;
const NP_PROSE = brand.niche.descriptor;
const NP_SENTENCE = NP_PROSE.charAt(0).toUpperCase() + NP_PROSE.slice(1);

const NP_MEDIAN = STAT_SOURCES.npMedianWageBls.formatted;
const PAY_VINTAGE = monthYear(STAT_SOURCES.npMedianWageBls.asOf);
const NP_GROWTH = STAT_SOURCES.blsGrowth2035.formatted;
const FULL_PRACTICE = STAT_SOURCES.fullPracticeStates;
const NP_JOBS = BLS_PROJECTIONS.nursePractitioners;
const CYCLE = BLS_PROJECTIONS.cycle;

const RN_MEDIAN = formatBlsDollars(BLS_NATIONAL.rn.annualMedian);
const RN_HOURLY = formatBlsHourly(BLS_NATIONAL.rn.hourlyMedian);
const NP_HOURLY = formatBlsHourly(BLS_NATIONAL.np.hourlyMedian);

const dollars = (amount: number): string => `$${amount.toLocaleString('en-US')}`;

/** The national gap, computed from the two medians so the copy follows the figures. */
const NATIONAL_GAP = dollars(Number(STAT_SOURCES.npMedianWageBls.value) - (BLS_NATIONAL.rn.annualMedian.value ?? 0));

const LAST_CHECKED = formatGuideDate(ANSWER_FACTS_READ_ON);
const STATE_FILE_READ = formatGuideDate(BLS_OEWS_READ_ON);
/** The day the RN state medians were re-read from the BLS API (the record is RN_STATE_API_CROSSCHECK). */
const RN_API_READ = formatGuideDate(RN_STATE_API_CROSSCHECK.readOn);

/**
 * What the abbreviation means comes first: the page is shown for the bare search "np", so the first words under
 * the H1 answer it before the comparison. Every fact here is in the sections and sources below.
 */
const QUICK_ANSWER =
    `${NP} stands for ${NP_PROSE}. Every ${NP} is a registered nurse (RN) who has added a graduate ${NP} program, national ` +
    `certification in a population focus and a state APRN license, so ${NP}s can diagnose, order tests and prescribe ` +
    'within state law. An RN needs an approved nursing program, the NCLEX exam and a state RN license.';

// ─── Pay by state: BLS OEWS state estimates, same release ───────────────────

const NOT_PUBLISHED: BlsFigure = { value: null, raw: '', footnote: 'not-published' };

interface NpRnStateRow {
    readonly state: string;
    readonly np: BlsFigure;
    readonly rn: BlsFigure;
    /** NP median minus RN median in dollars; null when BLS published either one without a figure. */
    readonly npMinusRn: number | null;
}

/** NP (29-1171) and RN (29-1141) state medians for the 50 states and DC, in state name order. */
const STATE_ROWS: readonly NpRnStateRow[] = Object.values(BLS_STATE_WAGES)
    .sort((a, b) => a.state.localeCompare(b.state))
    .map((npRow) => {
        const np = npRow.annualMedian;
        const rn = BLS_RN_STATE_WAGES[npRow.state]?.annualMedian ?? NOT_PUBLISHED;
        return { state: npRow.state, np, rn, npMinusRn: np.value === null || rn.value === null ? null : np.value - rn.value };
    });

const COMPARED = STATE_ROWS.filter((row) => row.npMinusRn !== null);
const NP_AHEAD = COMPARED.filter((row) => (row.npMinusRn as number) > 0);
const RN_AHEAD = COMPARED.filter((row) => (row.npMinusRn as number) < 0);
const TIED = COMPARED.filter((row) => row.npMinusRn === 0);
/** The states and DC, as the BLS state file reports them. */
const STATE_COUNT = String(STATE_ROWS.length - 1);
/** The states and DC together: every row of the state table. */
const JURISDICTION_COUNT = String(STATE_ROWS.length);
const WIDEST = [...NP_AHEAD].sort((a, b) => (b.npMinusRn as number) - (a.npMinusRn as number))[0];
const NARROWEST = [...NP_AHEAD].sort((a, b) => (a.npMinusRn as number) - (b.npMinusRn as number))[0];

/** What the last column prints: which median is higher, and by how much. */
function differenceCell(row: NpRnStateRow): string {
    if (row.npMinusRn === null) return 'Not published by BLS';
    if (row.npMinusRn === 0) return 'Equal';
    return `${row.npMinusRn > 0 ? NP : 'RN'} higher by ${dollars(Math.abs(row.npMinusRn))}`;
}

/** The states and DC where the NP median does not lead (today Hawaii), for the pay FAQ. */
const NP_NOT_AHEAD = STATE_ROWS.filter((row) => !NP_AHEAD.includes(row));
/** "every state and DC except Hawaii (RN higher by $750)": each exception carries its last column. */
const NP_LEADS_WHERE =
    NP_NOT_AHEAD.length === 0
        ? 'every state and DC'
        : `every state and DC except ${NP_NOT_AHEAD.map((row) => `${row.state} (${differenceCell(row)})`).join(', ')}`;

/** "Hawaii ($750)": the states where the RN median is the higher one, with the gap. */
const RN_AHEAD_LIST = RN_AHEAD.map((row) => `${row.state} (${dollars(Math.abs(row.npMinusRn as number))})`).join(', ');

const STATE_SUMMARY =
    `BLS publishes both medians for the ${STATE_COUNT} states and DC. The ${NP} median is higher in ${NP_AHEAD.length} of the ${JURISDICTION_COUNT}` +
    (RN_AHEAD.length > 0 ? `, and the RN median is higher in ${RN_AHEAD_LIST}` : '') +
    (TIED.length > 0 ? `; ${TIED.length} are equal` : '') +
    '. ' +
    (WIDEST && NARROWEST
        ? `Where the ${NP} median leads, the gap is widest in ${WIDEST.state} (${dollars(WIDEST.npMinusRn as number)}) and ` +
          `narrowest in ${NARROWEST.state} (${dollars(NARROWEST.npMinusRn as number)}).`
        : '');

// ─── Sections ────────────────────────────────────────────────────────────────

const DIFFERENCES: GuideSection = {
    id: 'differences',
    heading: `How Are ${NP}s and RNs Different?`,
    icon: 'scale',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `Every ${NP} is a registered nurse first. The ${NP} role adds graduate education, national certification and a ` +
                    'second, advanced practice license. The Consensus Model for APRN Regulation describes advanced practice as ' +
                    'building on the competencies of registered nurses, with greater depth and breadth of knowledge, more ' +
                    'complex skills and interventions, and greater role autonomy.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'BLS describes registered nurses as providing and coordinating patient care and educating patients and the ' +
                    `public about health conditions. For ${NP}s, the Consensus Model adds the assessment, diagnosis and ` +
                    'management of patient problems, including prescribing, and BLS notes that in most states advanced practice ' +
                    'registered nurses can prescribe medications, order medical tests and diagnose health problems.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                `How independently an ${NP} practices depends on state law: AANP classifies ${FULL_PRACTICE.formatted} as Full ` +
                    'Practice, and the ',
                { text: 'scope of practice explorer', href: '/scope-of-practice' },
                ' shows the rule in each state. New to the role? Start with ',
                { text: `what a ${NP_PROSE} is`, href: '/resources/what-is-a-nurse-practitioner' },
                '.',
            ],
        },
    ],
};

const SIDE_BY_SIDE: GuideSection = {
    id: 'comparison',
    heading: `${NP} vs RN Side by Side`,
    icon: 'listChecks',
    blocks: [
        {
            kind: 'table',
            caption:
                'Nurse practitioner and registered nurse compared by license, education, licensing exam, core duties, ' +
                'licenses across state lines, pay, jobs and projected growth',
            columns: ['Compared', 'Registered nurse (RN)', `${NP_SENTENCE} (${NP})`],
            rows: [
                {
                    label: 'License',
                    cells: [
                        ['A state RN license from the board of nursing.'],
                        [`An RN license plus a state APRN license in the ${NP} role and a population focus.`],
                    ],
                },
                {
                    label: 'Education',
                    cells: [
                        [
                            `One of ${RN_FACTS.educationPaths} paths BLS lists: a bachelor's degree in nursing, an associate's ` +
                                'degree in nursing or a diploma from an approved nursing program.',
                        ],
                        [
                            "A master's, post-graduate certificate or Doctor of Nursing Practice (DNP) from an accredited NP " +
                                "program. BLS lists a master's degree as the typical entry-level education.",
                        ],
                    ],
                },
                {
                    label: 'Licensing exam',
                    cells: [
                        ['The NCLEX exam for registered nurses, from NCSBN.'],
                        ['A national certification exam in the population focus, such as the family exams from AANPCB and ANCC.'],
                    ],
                },
                {
                    label: 'Core duties',
                    cells: [
                        ['Provide and coordinate patient care, and educate patients and the public about health conditions.'],
                        ['Assess, diagnose and manage patient problems, order and interpret tests, and prescribe, within state law.'],
                    ],
                },
                {
                    label: 'Licenses across state lines',
                    cells: [
                        [`A multistate license in the Nurse Licensure Compact, which lists ${NLC_JURISDICTIONS.count} jurisdictions.`],
                        ['No multistate license: the compact covers RN and LPN/VN licenses only, so an APRN license is needed in each state.'],
                    ],
                },
                {
                    label: `Median pay (${PAY_VINTAGE})`,
                    cells: [[`${RN_MEDIAN} a year`], [`${NP_MEDIAN} a year`]],
                },
                {
                    label: `Jobs in ${CYCLE.from}`,
                    cells: [[RN_FACTS.jobs2025], [NP_JOBS.jobsBase]],
                },
                {
                    label: `Projected growth, ${CYCLE.from} to ${CYCLE.to}`,
                    cells: [[RN_FACTS.growth], [NP_GROWTH]],
                },
            ],
        },
    ],
};

const RN_TO_NP: GuideSection = {
    id: 'rn-to-np',
    heading: `How Do You Go From RN to ${NP}?`,
    icon: 'graduation',
    blocks: [
        {
            kind: 'steps',
            items: [
                {
                    title: 'Hold an active RN license',
                    detail: [
                        'BLS says applicants to advanced practice programs must first hold a registered nursing license, and ANCC ' +
                            'asks for a current, active RN license before it certifies a family NP.',
                    ],
                },
                {
                    title: `Complete an accredited graduate ${NP} program`,
                    detail: [
                        "Finish a master's, post-graduate certificate or DNP program in your population focus. It includes " +
                            'graduate courses in advanced physiology and pathophysiology, health assessment and pharmacology, and ' +
                            'both family NP exams require at least 500 faculty-supervised clinical hours. Compare the degrees in ',
                        { text: `DNP vs ${NP}`, href: '/resources/dnp-vs-np' },
                        '.',
                    ],
                },
                {
                    title: 'Pass the national certification exam',
                    detail: [
                        "Sit the exam that matches your program's role and population focus. Certification lasts five years at " +
                            'both family NP boards, and ',
                        { text: `${NP} certification renewal`, href: '/resources/np-certification-renewal' },
                        ' explains how each board renews it.',
                    ],
                },
                {
                    title: 'Apply for the state APRN license',
                    detail: [
                        'Boards of nursing license NPs by role and population focus, and only when education and certification ' +
                            'match. See ',
                        { text: `${NP} license requirements by state`, href: '/resources/np-license-by-state' },
                        ' for every board and state guide, and ',
                        { text: 'how to become a nurse practitioner', href: '/blog/how-to-become-a-nurse-practitioner' },
                        ' for programs and clinical placements.',
                    ],
                },
            ],
        },
    ],
};

const PAY: GuideSection = {
    id: 'pay',
    heading: `${NP} vs RN Pay (BLS, ${PAY_VINTAGE})`,
    icon: 'wallet',
    blocks: [
        {
            kind: 'stats',
            items: [
                { value: NP_MEDIAN, label: `${NP_SENTENCE} median annual wage` },
                { value: RN_MEDIAN, label: 'Registered nurse median annual wage' },
                { value: NP_HOURLY, label: `${NP_SENTENCE} median hourly wage` },
                { value: RN_HOURLY, label: 'Registered nurse median hourly wage' },
            ],
            caption: [`BLS Occupational Employment and Wage Statistics, ${PAY_VINTAGE}, national estimates.`],
        },
        {
            kind: 'paragraph',
            content: [
                `The ${NP} median is ${NATIONAL_GAP} a year above the RN median. Both are medians across every setting, ` +
                    'specialty and level of experience, and BLS reports pay by occupation, not by degree. For pay by state and ' +
                    'setting, see the ',
                { text: `${NP} salary guide`, href: '/salary-guide' },
                '.',
            ],
        },
    ],
};

const PAY_BY_STATE: GuideSection = {
    id: 'pay-by-state',
    heading: `${NP} vs RN Pay by State (BLS, ${BLS_OEWS_REFERENCE_PERIOD})`,
    icon: 'mapPin',
    blocks: [
        { kind: 'paragraph', content: [STATE_SUMMARY] },
        {
            kind: 'table',
            caption:
                'Median annual wage for nurse practitioners and registered nurses in each state and DC, from the BLS ' +
                `Occupational Employment and Wage Statistics state estimates for ${BLS_OEWS_REFERENCE_PERIOD}, and which median is higher`,
            columns: ['State', `${NP} median annual wage`, 'RN median annual wage', 'Difference'],
            rows: STATE_ROWS.map((row) => ({
                label: row.state,
                cells: [[formatBlsDollars(row.np)], [formatBlsDollars(row.rn)], [differenceCell(row)]],
            })),
        },
        {
            kind: 'paragraph',
            content: [
                `These are BLS state estimates from the same ${BLS_OEWS_REFERENCE_PERIOD} survey as the national medians above. ` +
                    "For each state's percentile range and the number of NPs employed, see the ",
                { text: `${NP} salary guide's state table`, href: '/salary-guide#salary-by-state' },
                '.',
            ],
        },
    ],
};

const LICENSES: GuideSection = {
    id: 'licenses',
    heading: 'RN and NP Licenses Across State Lines',
    icon: 'shield',
    blocks: [
        {
            kind: 'paragraph',
            content: [
                `An RN whose primary state of residence is a Nurse Licensure Compact state can apply for one multistate license and ` +
                    `practice in the other compact states; NCSBN lists ${NLC_JURISDICTIONS.count} jurisdictions in the compact. The compact covers RN ` +
                    `and LPN/VN licenses only, so an ${NP} must hold an individual APRN license in each state of APRN practice, ` +
                    'even with a multistate RN license.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'A separate APRN Compact would give advanced practice nurses one multistate license as well. For which states ' +
                    'have enacted it, see ',
                { text: 'APRN compact states', href: '/blog/aprn-compact-states' },
                ', and for each state\'s APRN license, ',
                { text: `${NP} license requirements by state`, href: '/resources/np-license-by-state' },
                '.',
            ],
        },
    ],
};

const OUTLOOK: GuideSection = {
    id: 'outlook',
    heading: `${NP} vs RN Jobs and Outlook`,
    icon: 'trending',
    blocks: [
        {
            kind: 'stats',
            items: [
                { value: RN_FACTS.jobs2025, label: `Registered nurse jobs in ${CYCLE.from}` },
                { value: NP_JOBS.jobsBase, label: `${NP_SENTENCE} jobs in ${CYCLE.from}` },
                { value: RN_FACTS.growth, label: `Projected RN growth, ${CYCLE.from} to ${CYCLE.to}` },
                { value: NP_GROWTH, label: `Projected ${NP} growth, ${CYCLE.from} to ${CYCLE.to}` },
            ],
            caption: [`BLS Employment Projections, ${CYCLE.from} to ${CYCLE.to}.`],
        },
        {
            kind: 'paragraph',
            content: [
                `BLS projects ${RN_FACTS.employmentChange} more registered nurse jobs and ${NP_JOBS.change} more ${NP} jobs ` +
                    `over the period. Registered nurses remain the far larger workforce, and ${NP}s the faster growing one. Browse `,
                { text: `${NP} jobs`, href: '/jobs' },
                ' by state and specialty.',
            ],
        },
    ],
};

// ─── FAQ ─────────────────────────────────────────────────────────────────────

/** One array for the visible FAQ and the FAQPage markup (guide-model.ts), so the two cannot drift. */
const FAQS: readonly FaqItem[] = [
    {
        question: `Is an ${NP} higher than an RN?`,
        answer: [
            `Yes, in education and scope. Every ${NP} holds an RN license and adds graduate education, national certification ` +
                'in a population focus and a state APRN license. The Consensus Model describes advanced practice as building on ' +
                'RN competencies with greater depth, complexity and role autonomy.',
        ],
    },
    {
        question: `What does an ${NP} do that an RN does not?`,
        answer: [
            `The APRN license adds the diagnosis and management of patient problems, ordering and interpreting tests, and ` +
                'prescribing. BLS notes that in most states advanced practice registered nurses can prescribe medications, ' +
                `order medical tests and diagnose health problems; how independently depends on the state, so check the `,
            { text: 'scope of practice explorer', href: '/scope-of-practice' },
            '.',
        ],
    },
    {
        question: `Do you have to be an RN to become an ${NP}?`,
        answer: [
            'Yes. BLS says applicants to advanced practice programs must first hold a registered nursing license, ANCC requires ' +
                'a current, active RN license for family NP certification, and in general an APRN needs an RN license, an ' +
                'accredited graduate program, a national certification exam and a state APRN license.',
        ],
    },
    {
        question: `How much more do ${NP}s make than RNs?`,
        answer: [
            `In the BLS ${PAY_VINTAGE} survey, the median annual wage was ${NP_MEDIAN} for ${NP_PROSE}s and ${RN_MEDIAN} for ` +
                `registered nurses, a gap of ${NATIONAL_GAP}. By state the ${NP} median is higher in ${NP_LEADS_WHERE}; the `,
            { text: 'state table', href: '#pay-by-state' },
            ' lists both medians for each one.',
        ],
    },
    {
        question: 'Does the nurse compact cover nurse practitioners?',
        answer: [
            'No. The Nurse Licensure Compact covers RN and LPN/VN licenses only. An APRN must hold an individual APRN license in ' +
                'each state of APRN practice, even with a multistate RN license. See ',
            { text: 'APRN compact states', href: '/blog/aprn-compact-states' },
            ' for the separate APRN Compact.',
        ],
    },
    {
        question: `How long does it take to go from RN to ${NP}?`,
        answer: [
            "It depends on the program. After the RN license comes a master's, post-graduate certificate or DNP program whose " +
                'length each school sets, then national certification and the state APRN license. Both family NP exams require ' +
                'at least 500 faculty-supervised clinical hours. See ',
            { text: 'how to become a nurse practitioner', href: '/blog/how-to-become-a-nurse-practitioner' },
            '.',
        ],
    },
    {
        question: `Are there more RNs or ${NP}s?`,
        answer: [
            `Far more RNs. BLS counts ${RN_FACTS.jobs2025} registered nurse jobs and ${NP_JOBS.jobsBase} ${NP_PROSE} jobs in ` +
                `${CYCLE.from}, and projects growth of ${RN_FACTS.growth} for RNs and ${NP_GROWTH} for ${NP}s from ${CYCLE.from} ` +
                `to ${CYCLE.to}.`,
        ],
    },
];

// ─── Sources and figures ─────────────────────────────────────────────────────

const SOURCES: readonly SourceLink[] = [
    { ...PRIMARY_SOURCES.blsOohRn, note: 'RN duties, the three education paths, licensure, jobs and projected growth' },
    { ...PRIMARY_SOURCES.blsOohNp, note: `${NP} duties, the RN license before graduate study, APRN licensing and typical education` },
    { label: STAT_SOURCES.npMedianWageBls.source, url: STAT_SOURCES.npMedianWageBls.sourceUrl, note: `the ${NP} median wage` },
    {
        label: `BLS Occupational Employment and Wage Statistics, national estimates, ${BLS_OEWS_REFERENCE_PERIOD}`,
        url: BLS_NATIONAL_SOURCE_URL,
        note: `the RN median annual wage and both median hourly wages`,
    },
    {
        label: `BLS Occupational Employment and Wage Statistics, state estimates, ${BLS_OEWS_REFERENCE_PERIOD}`,
        url: BLS_STATE_SOURCE_URL,
        note: `the ${NP} and RN median annual wages for each state and DC`,
    },
    {
        label: STAT_SOURCES.blsGrowth2035.source,
        url: STAT_SOURCES.blsGrowth2035.sourceUrl,
        note: `${NP} employment at the start of the projection period, the projected change and projected growth`,
    },
    { ...PRIMARY_SOURCES.consensusModel, note: 'how advanced practice builds on RN competencies, the APRN role and its licensure' },
    { ...ANSWER_SOURCES.nclexFactSheet, note: 'the steps to RN licensure, including the NCLEX' },
    { ...ANSWER_SOURCES.nlcHome, note: 'the jurisdictions in the Nurse Licensure Compact' },
    { ...ANSWER_SOURCES.nlcFaq, note: 'the compact covers RN and LPN/VN licenses only; an APRN license in each state of practice' },
    { ...PRIMARY_SOURCES.anccFnp, note: 'the RN license requirement, the degree types, clinical hours and the length of the credential' },
    { ...PRIMARY_SOURCES.aanpcbFnpHandbook, note: 'the degree types, clinical hours and the certification period' },
    { label: FULL_PRACTICE.source, url: FULL_PRACTICE.sourceUrl, note: `practice environment classifications, ${FULL_PRACTICE.asOf}` },
];

/** Every figure the copy prints that is not read from lib/stats-sources.ts. */
const FIGURES: readonly VerifiedFigure[] = [
    { text: RN_MEDIAN, claim: `registered nurse national median annual wage, ${BLS_OEWS_REFERENCE_PERIOD}`, sourceUrl: BLS_NATIONAL_SOURCE_URL },
    { text: RN_HOURLY, claim: `registered nurse national median hourly wage, ${BLS_OEWS_REFERENCE_PERIOD}`, sourceUrl: BLS_NATIONAL_SOURCE_URL },
    { text: NP_HOURLY, claim: `NP national median hourly wage, ${BLS_OEWS_REFERENCE_PERIOD}`, sourceUrl: BLS_NATIONAL_SOURCE_URL },
    { text: NATIONAL_GAP, claim: 'gap between the NP and RN national medians, computed from the two BLS figures', sourceUrl: BLS_NATIONAL_SOURCE_URL },
    { text: RN_FACTS.jobs2025, claim: `registered nurse jobs in ${CYCLE.from}`, sourceUrl: RN_FACTS.sourceUrl },
    { text: RN_FACTS.growth, claim: `projected registered nurse growth, ${CYCLE.from} to ${CYCLE.to}`, sourceUrl: RN_FACTS.sourceUrl },
    { text: RN_FACTS.employmentChange, claim: `projected change in registered nurse jobs, ${CYCLE.from} to ${CYCLE.to}`, sourceUrl: RN_FACTS.sourceUrl },
    { text: RN_FACTS.educationPaths, claim: 'education paths to RN practice that BLS lists', sourceUrl: RN_FACTS.sourceUrl },
    { text: NP_JOBS.jobsBase, claim: `NP employment in ${CYCLE.from}`, sourceUrl: BLS_PROJECTIONS.sourceUrl },
    { text: NP_JOBS.change, claim: `projected change in NP employment, ${CYCLE.from} to ${CYCLE.to}`, sourceUrl: BLS_PROJECTIONS.sourceUrl },
    { text: NLC_JURISDICTIONS.count, claim: 'jurisdictions NCSBN lists in the Nurse Licensure Compact', sourceUrl: NLC_JURISDICTIONS.sourceUrl },
    { text: '500', claim: 'minimum faculty-supervised clinical hours for the ANCC family exam', sourceUrl: PRIMARY_SOURCES.anccFnp.url },
    { text: '500', claim: 'minimum faculty-supervised direct patient care hours for the AANPCB family exam', sourceUrl: PRIMARY_SOURCES.aanpcbFnpHandbook.url },
    { text: 'five', claim: 'years an ANCC family NP credential is valid', sourceUrl: PRIMARY_SOURCES.anccFnp.url },
    { text: 'five', claim: 'years an AANPCB certification period lasts', sourceUrl: PRIMARY_SOURCES.aanpcbFnpHandbook.url },
    { text: LAST_CHECKED, claim: 'day the facts on this page were read from their sources', sourceUrl: RN_FACTS.sourceUrl },
    { text: STATE_FILE_READ, claim: 'day the state wage figures were read from the BLS state file', sourceUrl: BLS_STATE_SOURCE_URL },
    { text: RN_API_READ, claim: 'day every RN state median was re-read from the BLS public data API', sourceUrl: BLS_STATE_SOURCE_URL },
    // The state table and its counts, registered from the rows it prints.
    { text: STATE_COUNT, claim: 'states in the BLS state estimates, beside DC', sourceUrl: BLS_STATE_SOURCE_URL },
    { text: JURISDICTION_COUNT, claim: 'states and DC in the BLS state estimates, together', sourceUrl: BLS_STATE_SOURCE_URL },
    { text: String(NP_AHEAD.length), claim: 'states and DC where the NP median is higher', sourceUrl: BLS_STATE_SOURCE_URL },
    ...(TIED.length > 0 ? [{ text: String(TIED.length), claim: 'states and DC where the two medians are equal', sourceUrl: BLS_STATE_SOURCE_URL }] : []),
    ...STATE_ROWS.flatMap((row): VerifiedFigure[] => [
        ...(row.np.value !== null
            ? [{ text: formatBlsDollars(row.np), claim: `${row.state} NP median annual wage, ${BLS_OEWS_REFERENCE_PERIOD}`, sourceUrl: BLS_STATE_SOURCE_URL }]
            : []),
        ...(row.rn.value !== null
            ? [{ text: formatBlsDollars(row.rn), claim: `${row.state} RN median annual wage, ${BLS_OEWS_REFERENCE_PERIOD}`, sourceUrl: BLS_STATE_SOURCE_URL }]
            : []),
        ...(row.npMinusRn
            ? [{ text: dollars(Math.abs(row.npMinusRn)), claim: `${row.state} gap between the two medians, computed from them`, sourceUrl: BLS_STATE_SOURCE_URL }]
            : []),
    ]),
];

export const NP_VS_RN: GuideContent = {
    path: NP_VS_RN_PATH,
    datePublished: PAGE_PUBLISHED,
    dateModified: PAGE_MODIFIED,
    title: `${NP} vs RN: ${NP_TITLE} vs Registered Nurse`,
    description:
        `${NP} stands for ${NP_PROSE}: a registered nurse with graduate ${NP} education, national certification and an APRN ` +
        `license. See ${NP} vs RN scope and pay.`,
    keywords: [
        'np vs rn',
        'rn vs np',
        'nurse practitioner vs registered nurse',
        'nurse practitioner vs nurse',
        'difference between rn and np',
        'np vs rn salary',
    ],
    h1: `${NP} vs RN: ${NP_TITLE} vs Registered Nurse`,
    crumb: `${NP} vs RN`,
    ogTitle: `${NP} vs RN: ${NP_TITLE} vs Registered Nurse`,
    quickAnswer: QUICK_ANSWER,
    heroTone: 'pinkBlue',
    heroIcon: 'scale',
    sections: [DIFFERENCES, SIDE_BY_SIDE, RN_TO_NP, PAY, PAY_BY_STATE, LICENSES, OUTLOOK],
    faqHeading: 'Frequently Asked Questions',
    faqs: FAQS,
    sources: SOURCES,
    sourcesNote:
        `${brand.name} read the state wage figures from the BLS state file on ${STATE_FILE_READ}, re-read every registered ` +
        `nurse state median from the BLS public data API on ${RN_API_READ}, and checked every other fact on this page ` +
        `against these sources on ${LAST_CHECKED}. Licensure and certification rules change, so confirm them with the state ` +
        'board of nursing and the certifying body before you act on them.',
    figures: FIGURES,
    related: [
        {
            href: '/resources/what-is-a-nurse-practitioner',
            title: `What is a ${NP_PROSE}?`,
            description: 'The NP role, the path to practice, certification boards, specialties and pay.',
        },
        {
            href: '/resources/dnp-vs-np',
            title: `DNP vs ${NP}`,
            description: "The degree and the licensed role, MSN vs DNP, and what BLS reports about pay.",
        },
        {
            href: '/resources/np-license-by-state',
            title: `${NP} license requirements by state`,
            description: "How APRN licensure works, with every state's board and license guide.",
        },
        {
            href: '/resources/np-vs-pa',
            title: `${NP} vs PA`,
            description: `How ${NP} and physician assistant education, certification, authority and pay compare.`,
        },
    ],
    cta: {
        heading: `Find ${NP} Jobs`,
        primary: { text: `Browse ${NP} Jobs`, href: '/jobs' },
        secondary: { text: 'View Salary Guide', href: '/salary-guide' },
    },
};
