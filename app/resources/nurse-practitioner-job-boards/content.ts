/**
 * Copy and data for /resources/nurse-practitioner-job-boards.
 *
 * Rendered by the definition-guide view (guide-view.tsx), like the other
 * resource guides. Ported in shape from the sister board's job board
 * comparison, but every statement about another company is a claim read on
 * that company's own page, dated beside it.
 *
 * TRUTH RULES for this file:
 *   - A claim about another board appears only if it was read on that
 *     board's own page, and its row says on which day. Two review days exist:
 *       COMPARE_REVIEW_DATE (lib/compare-data.ts, 2026-08-06): AANP
 *       JobCenter and ENP Network, the claims the /compare pages already print.
 *       INDEED_READ_ON (2026-12-04): Indeed's pricing page.
 *     On 2026-12-04 the AANP JobCenter, ENP Network, PracticeMatch,
 *     DocCafe and Health eCareers pages refused or could not be loaded for
 *     this review, and LinkedIn's page returned no pricing. Those boards get
 *     a name and a link and no claim. Re-read a board's own pages before
 *     adding a cell for it, then move its date.
 *   - Our own row states no price: the pricing page does, and it changes
 *     with the launch promo clock, so this static page links to it.
 *   - No audience or traffic figures for anyone, ours included, and no
 *     ranking of boards.
 */
import { brand } from '@/config/brand';
import { COMPARE_REVIEW_DATE, COMPARE_REVIEW_DATE_LABEL } from '@/lib/compare-data';
import {
    formatGuideDate,
    type FaqItem,
    type GuideContent,
    type GuideSection,
    type Rich,
    type SourceLink,
    type VerifiedFigure,
} from '@/app/resources/what-is-a-nurse-practitioner/guide-model';

export const NP_JOB_BOARDS_PATH = '/resources/nurse-practitioner-job-boards';

export const PAGE_PUBLISHED = '2026-12-04';
/** Last content change: Article.dateModified and the visible "Updated" date. Keep in step with lastmod.ts. */
export const PAGE_MODIFIED = '2026-12-04';

/** The day Indeed's own employer pricing page was read for this page. */
export const INDEED_READ_ON = '2026-12-04';

/** The day the unread boards were retried and LinkedIn's employer page was read. */
export const RETRY_READ_ON = '2026-12-06';

const NP = brand.niche.short;
const NP_PROSE = brand.niche.descriptor;
const NP_SENTENCE = NP_PROSE.charAt(0).toUpperCase() + NP_PROSE.slice(1);

const AANP_HOME = 'https://jobcenter.aanp.org/';
const AANP_PRICING = 'https://jobcenter.aanp.org/employer/pricing/';
const ENP_JOBS = 'https://www.enpnetwork.com/nurse-practitioner-jobs';
const ENP_EMPLOYERS = 'https://www.enpnetwork.com/nurse-practitioner-jobs/for-employers';
const INDEED_PRICING = 'https://www.indeed.com/hire/resources/howtohub/how-pricing-works-on-indeed';
const INDEED_SEARCH = 'https://www.indeed.com/jobs?q=nurse+practitioner';

const AUG = formatGuideDate(COMPARE_REVIEW_DATE);
const DEC = formatGuideDate(INDEED_READ_ON);
const DEC6 = formatGuideDate(RETRY_READ_ON);
const LINKEDIN_EMPLOYERS = 'https://business.linkedin.com/talent-solutions/post-jobs';

const QUICK_ANSWER =
    `${NP_SENTENCE} job boards fall into three groups: ${NP}-only boards, association boards and general job sites. ` +
    `${brand.name}, which publishes this page, lists ${NP_PROSE} jobs only. This comparison states only what each board's ` +
    'own pages said on the day we read them, with that day beside it, and makes no claim about a board it could not load.';

const DISCLOSURE =
    `${brand.name} publishes this comparison and is one of the boards in it, so read our own row as a description, not a ` +
    `ranking. ${brand.name} is operated by ${brand.legal.entityName}. We state our own limits the same way: a young board ` +
    'with fewer listings than the general sites.';

const NOT_READ = `Not read for this page: the board's site did not load for our reviews on ${DEC} and ${DEC6}.`;

const link = (text: string, href: string): Rich => [{ text, href }];

// ─── Sections ────────────────────────────────────────────────────────────────

const COMPARE: GuideSection = {
    id: 'compare',
    heading: `How Do the Main ${NP} Job Boards Compare?`,
    icon: 'scale',
    blocks: [
        { kind: 'paragraph', content: [DISCLOSURE] },
        {
            kind: 'table',
            caption:
                'Nurse practitioner job boards compared by what each is, what it says about job seekers and what it publishes ' +
                'for employers, each cell dated to the day its own page was read',
            columns: ['Board', 'What it is', 'Job seekers', 'Employer pricing', 'Read on'],
            rows: [
                {
                    label: brand.name,
                    cells: [
                        [`${NP_SENTENCE} and APRN jobs only, with state and specialty pages and free tools. Ours.`],
                        ['Searching, job alerts and applying are free.'],
                        ['Public on our ', { text: 'pricing page', href: '/pricing' }, ', which follows our launch schedule.'],
                        ['Our own pages, current'],
                    ],
                },
                {
                    label: 'AANP JobCenter',
                    cells: [
                        [`The career board of the American Association of Nurse Practitioners, describing itself as one of the largest sources of ${NP_PROSE} jobs in the nation.`],
                        ['Open to non-members. AANP members get an exclusive two day preview of new jobs, in its own words.'],
                        ['A single 30 day posting at $399, with larger packages listed.'],
                        [AUG],
                    ],
                },
                {
                    label: 'ENP Network',
                    cells: [
                        [`An ${NP_PROSE} network with a job board, an events calendar, a preceptor list and a continuing education directory.`],
                        ['Not stated on the pages we read.'],
                        ['Job postings starting at $389, with packages and resume access passes also listed.'],
                        [AUG],
                    ],
                },
                {
                    label: 'Indeed',
                    cells: [
                        [`A general job site across occupations. Its ${NP_PROSE} search offers Pay, Job type, License, Work setting and Specialty filters.`],
                        ['Not stated on the pages we read.'],
                        [
                            'Up to three free jobs per calendar month, each live for up to 30 days, in the US among other countries. ' +
                                'No flat upfront fee; sponsored jobs are paid per click or per started application, with no rate published ' +
                                'on that page.',
                        ],
                        ['August 6, 2026 for the search filters; ', DEC, ' for pricing'],
                    ],
                },
                {
                    label: 'LinkedIn',
                    cells: [
                        ['A professional network with job posting. Its employer page offers Hiring Pro for occasional hiring and Job Slots for year-round hiring.'],
                        [NOT_READ],
                        ['No price is listed on its employer page, which says pricing varies with the roles, the location and the number of hires.'],
                        [DEC6],
                    ],
                },
                {
                    label: 'Health eCareers',
                    cells: [[NOT_READ], [NOT_READ], [NOT_READ], [DEC6]],
                },
                {
                    label: 'DocCafe',
                    cells: [[NOT_READ], [NOT_READ], [NOT_READ], [DEC6]],
                },
                {
                    label: 'PracticeMatch',
                    cells: [[NOT_READ], [NOT_READ], [NOT_READ], [DEC6]],
                },
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'Prices and wording on every board change, so treat each cell as a snapshot from the day beside it and check the ',
                "board's own page before you decide. We list the boards marked not read by name only because their pages would not load for us; ",
                'that is not a statement about them.',
            ],
        },
    ],
};

const GROUPS: GuideSection = {
    id: 'groups',
    heading: `Which Kind of ${NP} Job Board Fits Which Search?`,
    icon: 'compass',
    blocks: [
        {
            kind: 'choices',
            columns: [
                {
                    heading: `${NP}-only and association boards`,
                    items: [
                        [`Every listing is an ${NP_PROSE} or APRN role, so results stay focused`],
                        ['Association boards can add membership perks such as early access to new postings'],
                        ['Smaller inventories than the general sites, so pair one with a general site'],
                    ],
                },
                {
                    heading: 'General job sites',
                    items: [
                        ['One search covers every occupation and employer size'],
                        [`${NP} roles share the site with every other occupation, so filters matter`],
                        ['Free and sponsored listings sit side by side'],
                    ],
                },
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'Whichever you use, check the employer, the practice setting and the pay before you apply, and confirm the license a role needs. ',
                'Browse ',
                { text: `${NP_PROSE} jobs`, href: '/jobs' },
                ' with ',
                { text: 'state pay from the salary guide', href: '/salary-guide' },
                ', and set ',
                { text: 'job alerts', href: '/job-alerts' },
                ' on two or three boards instead of checking one site each day.',
            ],
        },
        {
            kind: 'paragraph',
            content: [
                'Our head to head pages cover three of these boards in detail: ',
                ...link('NP Hiring vs Indeed', '/compare/np-hiring-vs-indeed'),
                ', ',
                ...link('NP Hiring vs AANP JobCenter', '/compare/np-hiring-vs-aanp-jobcenter'),
                ' and ',
                ...link('NP Hiring vs ENP Network', '/compare/np-hiring-vs-enp-network'),
                '.',
            ],
        },
    ],
};

// ─── FAQ ─────────────────────────────────────────────────────────────────────

const FAQS: readonly FaqItem[] = [
    {
        question: `Where can I find ${NP_PROSE} jobs?`,
        answer: [
            `On ${NP}-only boards such as ${brand.name}, on association boards such as the AANP JobCenter, on an ${NP_PROSE} ` +
                'network such as ENP Network and on general job sites such as Indeed. Each is described in the table above with ' +
                'the day its own page was read. Set alerts on two or three so new postings come to you.',
        ],
    },
    {
        question: `Which job board is right for a ${NP_PROSE}?`,
        answer: [
            'It depends on the role. A board that lists only NP jobs keeps results focused, an association board can add ' +
                'member perks, and a general site adds breadth. This page does not rank them: it states what each one said ' +
                'about itself on the day we read it.',
        ],
    },
    {
        question: `Are ${NP_PROSE} job boards free for job seekers?`,
        answer: [
            `Searching and applying on ${brand.name} is free. The AANP JobCenter is open to non-members, with a member preview of ` +
                'new jobs. We did not read a job seeker price on the other boards, so check each board before you sign up for ' +
                'anything.',
        ],
    },
    {
        question: 'Does Indeed charge employers to post nurse practitioner jobs?',
        answer: [
            `Indeed's own pricing page, read on ${DEC}, says employers can post up to three free jobs per calendar month, each ` +
                'live for up to 30 days, and that there is no flat upfront fee. Sponsored jobs are paid per click or per started ' +
                'application, and the page gives no rate.',
        ],
    },
    {
        question: 'Who publishes this comparison?',
        answer: [DISCLOSURE],
    },
];

// ─── Sources and figures ─────────────────────────────────────────────────────

const SOURCES: readonly SourceLink[] = [
    { label: 'AANP JobCenter: home', url: AANP_HOME, note: `its description, the member preview and open access, read ${AUG}` },
    { label: 'AANP JobCenter: employer pricing', url: AANP_PRICING, note: `the single posting price, read ${AUG}` },
    { label: 'ENP Network: nurse practitioner jobs', url: ENP_JOBS, note: `what the network offers, read ${AUG}` },
    { label: 'ENP Network: for employers', url: ENP_EMPLOYERS, note: `the starting posting price, read ${AUG}` },
    { label: 'LinkedIn: post a job', url: LINKEDIN_EMPLOYERS, note: `the two posting options and the pricing answer, read ${DEC6}` },
    { label: 'Indeed: how pricing works', url: INDEED_PRICING, note: `free jobs, sponsored job pricing, read ${DEC}` },
    { label: 'Indeed: nurse practitioner job search', url: INDEED_SEARCH, note: `the search filters, read ${AUG}` },
];

const FIGURES: readonly VerifiedFigure[] = [
    { text: '$399', claim: 'AANP JobCenter single 30 day posting price', sourceUrl: AANP_PRICING },
    { text: '30', claim: 'days a single AANP JobCenter posting runs, and the days an Indeed free job stays live', sourceUrl: AANP_PRICING },
    { text: 'two', claim: 'days of exclusive preview of new jobs for AANP members', sourceUrl: AANP_HOME },
    { text: '$389', claim: 'ENP Network job posting starting price', sourceUrl: ENP_EMPLOYERS },
    { text: 'three', claim: 'free Indeed jobs per calendar month', sourceUrl: INDEED_PRICING },
    { text: formatGuideDate(COMPARE_REVIEW_DATE), claim: 'day the AANP JobCenter and ENP Network pages were read', sourceUrl: AANP_HOME },
    { text: formatGuideDate(INDEED_READ_ON), claim: 'day Indeed pricing page was read, and the first day other boards failed to load', sourceUrl: INDEED_PRICING },
];

export const NP_JOB_BOARDS: GuideContent = {
    path: NP_JOB_BOARDS_PATH,
    datePublished: PAGE_PUBLISHED,
    dateModified: PAGE_MODIFIED,
    title: `${brand.niche.long} Job Boards Compared`,
    description:
        `${NP_SENTENCE} job boards compared: ${NP}-only, association and general sites, with what each says about job ` +
        'seekers and employer pricing, dated.',
    keywords: [
        'nurse practitioner job boards',
        'np job boards',
        'where to find nurse practitioner jobs',
        'aanp jobcenter',
        'enp network jobs',
        'nurse practitioner job sites',
    ],
    h1: `${brand.niche.long} Job Boards Compared`,
    crumb: `${NP} Job Boards`,
    ogTitle: `${brand.niche.long} Job Boards Compared`,
    quickAnswer: QUICK_ANSWER,
    heroTone: 'pinkBlue',
    heroIcon: 'listChecks',
    sections: [COMPARE, GROUPS],
    faqHeading: 'Frequently Asked Questions',
    faqs: FAQS,
    sources: SOURCES,
    sourcesNote:
        `Claims about the AANP JobCenter and ENP Network were read from their own pages on ${COMPARE_REVIEW_DATE_LABEL}, ` +
        `and Indeed's pricing on ${DEC}. LinkedIn's employer page was read on ${DEC6}. On ${DEC} and again on ${DEC6} the pages of the AANP JobCenter, ENP Network, Health eCareers, ` +
        'DocCafe and PracticeMatch would not load for a re-read, so no later check is claimed for them. Boards change ' +
        'their prices and terms, so confirm on the board before you rely on a cell.',
    figures: FIGURES,
    related: [
        { href: '/compare', title: 'NP Hiring vs other job boards', description: 'Dated, source-checked head to head comparisons.' },
        { href: '/jobs', title: `${NP} jobs`, description: `Browse current ${NP_PROSE} jobs by state, specialty and setting.` },
        { href: '/salary-guide', title: `${NP} salary guide`, description: 'Pay by state and specialty, with sources.' },
        {
            href: '/resources/what-is-a-nurse-practitioner',
            title: `What is a ${NP_PROSE}?`,
            description: 'The NP role, the path to practice, certification boards, specialties and pay.',
        },
    ],
    cta: {
        heading: `Find ${NP} Jobs`,
        primary: { text: `Browse ${NP} Jobs`, href: '/jobs' },
        secondary: { text: 'View Salary Guide', href: '/salary-guide' },
    },
};
