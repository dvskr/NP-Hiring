/**
 * The DEA rule strip (components/DeaRuleBanner.tsx): its words, the day it
 * comes down and the pages it shows on. Plain data and two pure functions, so
 * the root layout, the strip and its tests read one source.
 *
 * The strip is a notice for job seekers. It names the rule's effective date as
 * this board's own article states it (content/blog, read at the Federal
 * Register on December 15, 2026) and points to that article and to the guide
 * that covers the rule. It states nothing else about the rule.
 *
 * First put on the live site on December 17, 2026.
 */

/**
 * The strip comes down at midnight Eastern time on January 16, 2027
 * (05:00 UTC), fifteen days after the rule takes effect. This is the one place
 * the date lives: change it here and nowhere else.
 */
export const DEA_RULE_BANNER_ENDS_AT = Date.parse('2027-01-16T05:00:00Z');

/** True until the end date. `now` is a timestamp in milliseconds. */
export function deaRuleBannerLive(now: number = Date.now()): boolean {
    return now < DEA_RULE_BANNER_ENDS_AT;
}

/** The strip's words and its two links. */
export const DEA_RULE_BANNER = {
    /** Names the strip for a screen reader's list of regions. */
    label: 'DEA telemedicine rule',
    message: "DEA's telemedicine rule is effective January 1, 2027.",
    article: {
        href: '/blog/what-changes-for-nurse-practitioners-in-2027',
        label: 'See what changes for NPs',
    },
    guide: {
        href: '/guides/telehealth-playbook',
        label: 'The Telehealth NP Playbook, January 2027 edition',
    },
} as const;

/**
 * Where a job seeker reads: the home page and every page under these
 * prefixes. A list of pages to show on, not to hide from, so a new employer,
 * account or admin page never gets the strip by accident.
 */
const SEEKER_PREFIXES: readonly string[] = [
    '/jobs',
    '/companies',
    '/salary-guide',
    '/scope-of-practice',
    '/blog',
    '/resources',
    '/tools',
    '/guides',
    '/job-alerts',
    '/for-job-seekers',
];

/**
 * Pages under those prefixes that stay clear of the strip:
 *   - the page an employer edits a posting on;
 *   - the guides checkout return and a buyer's library;
 *   - the strip's own two targets, which already say what it says;
 *   - the tools built for employers (app/tools/tools-registry.ts marks them;
 *     tests/regressions/dea-rule-banner.test.ts keeps this list in step).
 */
const EXCLUDED_PREFIXES: readonly string[] = [
    '/jobs/edit',
    '/guides/success',
    '/guides/library',
    DEA_RULE_BANNER.article.href,
    DEA_RULE_BANNER.guide.href,
    '/tools/salary-benchmark',
    '/tools/cost-per-hire-calculator',
    '/tools/job-description-generator',
    '/tools/pay-transparency-checker',
    '/tools/cost-of-vacancy-calculator',
    '/tools/clinic-profitability-calculator',
    '/tools/incident-to-roi-calculator',
    '/tools/credentialing-timeline-planner',
    '/tools/interview-scorecard-builder',
];

function under(pathname: string, prefix: string): boolean {
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** True on the public job seeker pages the strip belongs on. */
export function deaRuleBannerShowsOn(pathname: string | null | undefined): boolean {
    if (!pathname) return false;
    if (pathname === '/') return true;
    if (EXCLUDED_PREFIXES.some((prefix) => under(pathname, prefix))) return false;
    return SEEKER_PREFIXES.some((prefix) => under(pathname, prefix));
}
