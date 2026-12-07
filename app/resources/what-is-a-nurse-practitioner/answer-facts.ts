/**
 * Figures and primary sources for the answer pages added on 2026-12-07:
 *   /resources/np-vs-rn                  (NP vs RN)
 *   /resources/dnp-vs-np                 (DNP vs NP, DNP salary, MSN vs DNP)
 *   /resources/np-license-by-state       (NP and APRN license requirements)
 *   /resources/np-certification-renewal  (ANCC, NPCB and NCC renewal rules)
 *
 * Not a route file. Every value below was read from the primary source named
 * beside it on ANSWER_FACTS_READ_ON and is printed the way that source prints
 * it. NP pay, NP growth and the full practice count still come from
 * lib/stats-sources.ts, NP employment from verified-facts.ts, and the state
 * wages from lib/salary-guide-bls-states.ts, so each figure has one home.
 *
 * Sources that refused automated reads on ANSWER_FACTS_READ_ON (HTTP 403) are
 * not quoted on these pages: AACN (aacnnursing.org), NONPF (nonpf.org) and
 * PNCB (pncb.org). Re-read them in a browser before adding a claim from them.
 */
import { PRIMARY_SOURCES, type PrimarySource } from './verified-facts';

/** The day every figure and fact in this file was read from its source. */
export const ANSWER_FACTS_READ_ON = '2026-12-07';

/** Sources the answer pages cite beside PRIMARY_SOURCES, by key. Labels carry no figures. */
export const ANSWER_SOURCES = {
    nclexFactSheet: {
        label: 'NCSBN, NCLEX Fact Sheet',
        url: 'https://www.ncsbn.org/exams/exam-statistics-and-publications/nclex-fact-sheet.page',
    },
    nlcHome: {
        label: 'Nurse Licensure Compact (NCSBN), participating jurisdictions',
        url: 'https://www.nursecompact.com/',
    },
    nlcFaq: {
        label: 'Nurse Licensure Compact (NCSBN), FAQs',
        url: 'https://www.nursecompact.com/FAQs.page',
    },
    aprnCompact: {
        label: 'APRN Compact (NCSBN), About and Benefits',
        url: 'https://www.aprncompact.com/about.page',
    },
    blsCrnaWageSeries: {
        label: 'BLS public data API, OEWS national annual median wage for nurse anesthetists',
        url: 'https://api.bls.gov/publicAPI/v2/timeseries/data/OEUN000000000000029115113',
    },
    blsCnmWageSeries: {
        label: 'BLS public data API, OEWS national annual median wage for nurse midwives',
        url: 'https://api.bls.gov/publicAPI/v2/timeseries/data/OEUN000000000000029116113',
    },
    anccRenewalHandbook: {
        label: 'ANCC, Certification Renewal Handbook (renewal applications before February 1, 2027)',
        url: 'https://www.nursingworld.org/globalassets/certification/renewals/ancc-certrenewalrequirements.pdf',
    },
    anccRenewalHandbook2027: {
        label: 'ANCC, Certification Renewal Handbook, February 2027',
        url: 'https://www.nursingworld.org/globalassets/certification/renewals/ancc-certification-renewal-handbook_2027.pdf',
    },
    nccMaintain: {
        label: 'National Certification Corporation (NCC), Maintain Your Certification',
        url: 'https://www.nccwebsite.org/maintain-your-certification',
    },
    nccCoreMaintenance: {
        label: 'National Certification Corporation (NCC), Core Certification Maintenance',
        url: 'https://www.nccwebsite.org/maintain-your-certification/core-certification-maintenance',
    },
} as const satisfies Record<string, PrimarySource>;

/**
 * Registered nurses, BLS Occupational Outlook Handbook (page last modified
 * October 29, 2026), from PRIMARY_SOURCES.blsOohRn. Jobs and growth are the
 * 2025 to 2035 Employment Projections cycle, the same cycle as the NP counts in
 * BLS_PROJECTIONS, so the two roles compare like for like.
 */
export const RN_FACTS = {
    sourceUrl: PRIMARY_SOURCES.blsOohRn.url,
    jobs2025: '3,465,400',
    growth: '6%',
    employmentChange: '194,700',
    educationPaths: 'three',
} as const;

/**
 * Jurisdictions the NLC home page lists as part of the compact (enacted, including those still implementing).
 * The map data that page loads (nursecompact.com/maps/NewNurseCompactData.txt), read on ANSWER_FACTS_READ_ON,
 * marks 40 states as NLC states, Massachusetts and the U.S. Virgin Islands as enacted and awaiting
 * implementation, and Guam as partially implemented. The two territories are outside the 50 states and DC
 * that the license table on /resources/np-license-by-state lists, so that page names them.
 */
export const NLC_JURISDICTIONS = {
    count: '43',
    territories: ['Guam', 'the U.S. Virgin Islands'],
    sourceUrl: ANSWER_SOURCES.nlcHome.url,
} as const;

/**
 * The registered nurse state medians (SOC 29-1141, BLS_RN_STATE_ROWS in lib/salary-guide-bls-states.data.ts),
 * re-read from the BLS Public Data API v1 on readOn: one OEUS state series per row (annual median, 2025), each
 * equal to the state file. The state file's own BLS_OEWS_API_CROSSCHECK covers the NP and PA medians only, so
 * this is the record /resources/np-vs-rn cites for its RN columns. Re-run it when the state file moves.
 */
export const RN_STATE_API_CROSSCHECK = {
    readOn: '2026-12-07',
    mediansCompared: 51,
    mismatches: 0,
    record: 'Re-read 2026-12-07 from the BLS Public Data API v1: all 51 registered nurse state annual medians (29-1141) match the state file.',
} as const;

/**
 * National median annual wages for the other two APRN roles a DNP can lead to,
 * BLS OEWS May 2025 (the release of STAT_SOURCES.npMedianWageBls), read from
 * the BLS public data API. The Handbook page for the three roles prints the same
 * figures.
 */
export const APRN_ROLE_MEDIANS = {
    asOf: '2025-05',
    nurseAnesthetists: { formatted: '$236,590', sourceUrl: ANSWER_SOURCES.blsCrnaWageSeries.url },
    nurseMidwives: { formatted: '$134,040', sourceUrl: ANSWER_SOURCES.blsCnmWageSeries.url },
} as const;

/** ANCC renewal, from its renewal page and the two renewal handbooks. */
export const ANCC_RENEWAL = {
    cycleYears: '5',
    ceHours: '75',
    pharmacologyHours: '25',
    practiceHours: '1,000',
    preceptorHours: '120',
    handbook2027From: 'February 1, 2027',
    currentCategories: 'eight',
    pathways2027: 'three',
} as const;

/** NPCB (AANPCB) renewal, from its FAQ and home page. */
export const NPCB_RENEWAL = {
    cycleYears: '5',
    ceHours: '100',
    pharmacologyHours: '25',
    practiceHours: '1,000',
    preceptedHoursCap: '120',
    ceFromPreceptingCap: '25',
} as const;

/** NCC maintenance, from its maintenance pages. */
export const NCC_MAINTENANCE = {
    cycleYears: 'three',
} as const;

/** NPCB applications: how early a student may apply, from the family NP candidate handbook. */
export const NPCB_EARLY_APPLICATION = {
    masterOrCertificateMonths: '6',
    dnpMonths: '12',
} as const;
