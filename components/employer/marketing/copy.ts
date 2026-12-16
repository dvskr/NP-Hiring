import { employerPricing } from '@/lib/employer/pricing-bridge';
/**
 * The words of the employer's entry pages (/for-employers and /pricing), spelled once so both pages, the pack
 * cards and the sign up note say the same thing (EMPLOYER-JOURNEY, unit P1).
 *
 * Rules kept here:
 * - Every sentence is something the code does. "Where your post appears" follows the inventory of what a paid post
 *   gets (featured order, Featured sections, alert emails, closed job pages, Google markup and feeds), and "After
 *   you post" names only services a post includes.
 * - Prices, the run length, the two per-post limits, pack sizes and plan slots are read from lib/config.ts.
 * - No count of candidates, readers or organizations, no promise of a result, and never "daily" for alert emails
 *   (most alerts go out weekly).
 * - No long dash, no exclamation mark, the company speaks as "we".
 *
 * Pure and client safe: the pack cards, a client component, read it too. It imports only the config and the
 * public brand, so it adds nothing to a browser bundle (the package list, which needs the screening limit, is in
 * ./package-items.ts for that reason).
 */
import { publicBrand } from '@/config/brand-public';
import { config } from '@/lib/config';

const DAYS = config.durationDays;
const UNLOCKS = config.limits.candidateUnlocksPerPosting;
const MESSAGES = config.limits.inmailsPerPosting;
const FIRST = `$${employerPricing.firstPostPrice}`;
const STANDARD = `$${config.postingPrice}`;

/** "a, b and c", the house list style (no serial comma). */
export function listOf(items: readonly (string | number)[], conjunction = 'and'): string {
    if (items.length <= 1) return items.join('');
    return `${items.slice(0, -1).join(', ')} ${conjunction} ${items[items.length - 1]}`;
}

// ── Claims both pages share ──────────────────────────────────────────

export const FULL_PACKAGE_HEADING = 'Every post gets the full package';

/** The offer in one line: the sign up note and the closing band. */
export function firstPostLine(): string {
    return `Your first post is ${FIRST}. Every post is featured for ${DAYS} days.`;
}

/** What the run length means, in place of a comparison with other boards. */
export function daysLiveLine(): string {
    return `${DAYS} days live for one price. No daily budget and no bidding.`;
}

/** What "featured" does to the order, and only that: the pin holds on the default order. */
export const FEATURED_ORDER_LINE = 'Featured posts come first in the default order of the job list.';

export const ALERT_EMAILS_TITLE = 'Job alert emails';
export const ALERT_EMAILS_LINE = 'Your post goes into alert emails that match its state and work mode.';

export const UNLOCK_STAYS_LINE = 'A candidate you unlock stays unlocked for your account.';

/** "25 profile unlocks": one name for the allowance on every screen. */
export function unlocksLabel(): string {
    return `${UNLOCKS} profile unlocks`;
}

/** InMails, said in plain words the first time a page names them. */
export function messagesLabel(): string {
    return `${MESSAGES} messages to candidates (InMails)`;
}

// ── Where your post appears ──────────────────────────────────────────

export type WhereItemId = 'order' | 'featured' | 'alerts' | 'closed' | 'search';

export interface WhereItem {
    readonly id: WhereItemId;
    /** The opening words of `text`, which the band sets in bold so five long lines can be scanned. */
    readonly lead: string;
    readonly text: string;
}

export const WHERE_HEADING = 'Where your post appears';

export const WHERE_EYEBROW = 'Placement';

export function whereLede(): string {
    return `Every post is featured for ${DAYS} days. Here is what that covers.`;
}

export const WHERE_ITEMS: readonly WhereItem[] = [
    { id: 'order', lead: 'First in the default order', text: 'First in the default order of the job list and of its state and city pages' },
    { id: 'featured', lead: 'In the Featured jobs sections', text: 'In the Featured jobs sections on the home page, state pages, salary guides and articles' },
    { id: 'alerts', lead: 'In job alert emails', text: 'In job alert emails that match its state and work mode' },
    { id: 'closed', lead: 'On closed job pages', text: 'On closed job pages in its state, so a candidate who finds a filled role sees yours' },
    { id: 'search', lead: 'With Google job search markup', text: 'With Google job search markup, and in our job feeds' },
];

// ── After you post ───────────────────────────────────────────────────

export type AfterStepId = 'reach' | 'share' | 'review';

export interface AfterStep {
    readonly id: AfterStepId;
    /** The step's name, as the sentence opens: "Reach out." */
    readonly lead: string;
    readonly text: string;
}

export const AFTER_HEADING = 'After you post';
export const AFTER_EYEBROW = 'Included with every post';
export const AFTER_LEDE = 'Three things to do once your post is live.';

export function afterYouPostSteps(): readonly AfterStep[] {
    return [
        {
            id: 'reach',
            lead: 'Reach out.',
            text: `Every post includes ${UNLOCKS} profile unlocks and ${MESSAGES} messages to candidates in our talent pool, including people who have not applied.`,
        },
        { id: 'share', lead: 'Share.', text: 'Your post comes with a link that counts the visits you bring.' },
        { id: 'review', lead: 'Review.', text: 'With Easy Apply, applications arrive in one list, each with a match score.' },
    ];
}

// ── How to buy ───────────────────────────────────────────────────────

export type BuyOptionId = 'single' | 'pack' | 'plan';

export interface BuyOption {
    readonly id: BuyOptionId;
    /** Who it is for, as the sentence opens: "One role:" */
    readonly lead: string;
    readonly text: string;
    /** The words on the option's key. */
    readonly action: string;
    /** The ticket's price line, every figure from lib/config.ts. */
    readonly price: BuyPrice;
}

/** A ticket's price line: "$249 first post, then $349 a post", "from $279 a post", "from $249 a month". */
export interface BuyPrice {
    /** Whether the figure is the lowest of several ("from"). */
    readonly from: boolean;
    /** Whole dollars. */
    readonly figure: number;
    /** What the figure buys, beside it. */
    readonly unit: string;
    /** A second line under the figure, when the price changes after the first. */
    readonly then: string | null;
}

export const HOW_TO_BUY_HEADING = 'How to buy';
export const HOW_TO_BUY_EYEBROW = 'Pricing';
export const HOW_TO_BUY_LEDE = 'Choose by how often you hire.';

/** The lowest price a post in any pack, scanned: the array's order is not a promise. */
function lowestPackPerPost(): number {
    return Math.min(...employerPricing.creditPacks.map((pack) => employerPricing.creditPackPerPostPrice(pack)));
}

/** The lowest monthly price of a plan, in whole dollars, as the plan card says it ("From $249 a month"). */
function lowestPlanMonthly(): number {
    return Math.min(...([] as readonly { readonly monthlyPriceCents: number; readonly slots: number; readonly name: string; readonly slug: string }[]).map((plan) => plan.monthlyPriceCents)) / 100;
}

/** The ways to buy, cheapest commitment first. A plan is offered only while plans are on sale to everyone. */
export function howToBuyOptions(plansOnSale: boolean): readonly BuyOption[] {
    const sizes = listOf(employerPricing.creditPacks.map((pack) => pack.credits), 'or');
    const options: BuyOption[] = [
        {
            id: 'single',
            lead: 'One role:',
            text: `a single post, ${FIRST} for your first and ${STANDARD} after.`,
            action: 'Post a job',
            price: { from: false, figure: employerPricing.firstPostPrice, unit: 'first post', then: `then ${STANDARD} a post` },
        },
        {
            id: 'pack',
            lead: 'A few roles a year:',
            text: `a pack of ${sizes} posts, from $${lowestPackPerPost()} a post.`,
            action: 'See the packs',
            price: { from: true, figure: lowestPackPerPost(), unit: 'a post', then: null },
        },
    ];
    if (!plansOnSale) return options;
    const slots = listOf(([] as readonly { readonly monthlyPriceCents: number; readonly slots: number; readonly name: string; readonly slug: string }[]).map((plan) => plan.slots), 'or');
    return [
        ...options,
        {
            id: 'plan',
            lead: 'Hiring all year:',
            text: `a plan with ${slots} live posts.`,
            action: 'See the plans',
            price: { from: true, figure: lowestPlanMonthly(), unit: 'a month', then: null },
        },
    ];
}

// ── The comparison ───────────────────────────────────────────────────

export const COMPARISON_HEADING = 'How we compare';
export const COMPARISON_EYEBROW = 'Job board comparison';
/** Says what the table holds: the three columns below, row by row. */
export const COMPARISON_LEDE = `${publicBrand.name}, Indeed and LinkedIn, compared feature by feature.`;

/** The word each cell says, so a tick or a cross is never the only sign. */
export const COMPARISON_WORDS = { yes: 'Yes', partial: 'Partial', no: 'No' } as const;

export type ComparisonWord = keyof typeof COMPARISON_WORDS;

/** The three sites, in column order. */
export const COMPARISON_SITES = [
    { id: 'us', name: publicBrand.name },
    { id: 'indeed', name: 'Indeed' },
    { id: 'linkedin', name: 'LinkedIn' },
] as const;

export function comparisonCaption(checkedLabel: string): string {
    return `Screening, messaging and listing length details for Indeed and LinkedIn are from their own help pages, checked ${checkedLabel}.`;
}

// ── The closing band ─────────────────────────────────────────────────

export const CLOSING_HEADING = 'Ready to hire your next NP?';
export const POST_A_JOB = 'Post a job';
