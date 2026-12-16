import { employerPricing } from '@/lib/employer/pricing-bridge';
import { config } from '@/lib/config';

/**
 * The "How We Compare" table on /pricing and /for-employers.
 *
 * Every cell in the Indeed and LinkedIn columns is a public statement about
 * another company, under a heading that calls the table honest. So each one
 * has to be something that company's own pages say, not what we remember.
 * The table used to say LinkedIn job posts have no screening questions and
 * that Indeed has no way to message a candidate; both sites document the
 * opposite. Both pages now read this one list, so they cannot drift apart.
 *
 * What the other sites' pages said when the list was last checked
 * (COMPARISON_CHECKED_LABEL):
 *
 *  - LinkedIn Help, "Add screening questions to your job post": every job
 *    post includes a screening question; more come with a promoted post.
 *  - LinkedIn Help, "Post a free job on LinkedIn": a free post is active for
 *    up to 14 days, is then paused, and closes after 30 days unless promoted.
 *  - Indeed for Employers, "Indeed Messaging": an employer can message the
 *    candidates who applied to its jobs.
 *  - Indeed for Employers, "Smart Sourcing": searching resumes and contacting
 *    people who have not applied is a paid subscription.
 *  - Indeed for Employers, hiring FAQ and help center: a free post is visible
 *    for a limited time (30 days in the US); a sponsored job stays visible
 *    for as long as it is sponsored, on a budget.
 *
 * The caption under the table names only the rows these sources cover:
 * screening questions, candidate messaging and listing length. The other
 * cells about the two sites (per-click pricing, the first-post discount, the
 * kind of alerts, LinkedIn's paid add-ons) are the page's older statements
 * and were not read against a source in this change; the caption must not
 * claim them until someone has.
 *
 * Before changing a cell in the Indeed or LinkedIn column, read that site's
 * current page, and move the checked label forward when you have.
 */

export type ComparisonCell = true | false | 'partial';

export interface ComparisonRow {
    readonly feature: string;
    readonly us: ComparisonCell;
    readonly indeed: ComparisonCell;
    readonly linkedin: ComparisonCell;
    readonly note?: string;
}

/** Month the Indeed and LinkedIn cells were last read against those sites' own pages. */
export const COMPARISON_CHECKED_LABEL = 'November 2026';

/**
 * The colour of the word "Partial" in a comparison table: 11px text, so it needs
 * 4.5:1 on the table's white and near-white rows. The amber one table used
 * (#F59E0B) is 2.1:1 there.
 */
export const COMPARISON_PARTIAL_COLOR = '#B45309';

export const COMPETITOR_COMPARISON_ROWS: readonly ComparisonRow[] = [
    { feature: 'NP-dedicated audience', us: true, indeed: false, linkedin: false },
    { feature: 'NP-focused applicant pool', us: true, indeed: false, linkedin: false },
    {
        feature: `First post $${employerPricing.firstPostPrice}: $${employerPricing.firstPostDiscountDollars()} off`,
        us: true, indeed: false, linkedin: false,
        note: 'Once per employer',
    },
    {
        feature: `Flat $${config.postingPrice} per post, no bidding`,
        us: true, indeed: false, linkedin: false,
        note: 'Indeed is pay-per-click',
    },
    {
        // Their free posts end within 30 days; a paid one runs for as long as
        // the employer keeps paying. Neither is "no", so neither is a cross.
        feature: `${config.durationDays}-day listing duration`,
        us: true, indeed: 'partial', linkedin: 'partial',
        note: 'Others: free posts end within 30 days',
    },
    {
        // Both let an employer message people who applied. Reaching anyone
        // else is Smart Sourcing on Indeed and InMail on LinkedIn, both paid.
        feature: 'Direct candidate messaging',
        us: true, indeed: 'partial', linkedin: 'partial',
        note: 'Others: applicants only, or a paid add-on',
    },
    {
        feature: 'Candidate profile unlocks',
        us: true, indeed: 'partial', linkedin: 'partial',
        note: 'Others: paid add-on',
    },
    { feature: 'Built-in screening questions', us: true, indeed: true, linkedin: true },
    {
        // Alert emails go out weekly unless a reader chooses otherwise, so the
        // row names what they are, never how often they are sent.
        feature: 'NP job alert emails',
        us: true, indeed: 'partial', linkedin: 'partial',
        note: 'Others: generic alerts',
    },
    { feature: 'Instant apply notifications', us: true, indeed: true, linkedin: true },
];

/**
 * The "How We Compare" table on /for-job-seekers. The same rule applies: a
 * cross in another company's column is a public statement that it lacks the
 * thing, so a cross has to be true. This table kept its own copy of its rows
 * and said the other sites hide salary and that Indeed has no resume parsing.
 *
 * What the other sites' pages said when the list was last checked
 * (COMPARISON_CHECKED_LABEL):
 *
 *  - Indeed for Employers, on pay in job posts: a post shows the pay the
 *    employer gave; where the employer gave none, job seekers may be shown an
 *    estimate.
 *  - LinkedIn, "Introducing Salary Insights on Jobs": a job shows the salary
 *    its poster provided, or an estimate built from members' reported pay.
 *  - Indeed Job Seeker Help, "Uploading a Resume File to Your Profile": the
 *    content of an uploaded file is read into the profile, and may need
 *    correcting there.
 *
 * So both salary cells and Indeed's resume cell are "Partial", not a cross.
 * Searching and applying are free on LinkedIn (its paid plan is extra), so
 * that row is a tick. Three cells were not read against a source: LinkedIn's
 * resume cell and both state salary data cells. They say "Partial" rather than
 * claim the feature is missing, and the caption under the table does not name
 * them. The crosses that remain are about this board being NP-only and
 * about its own state guides.
 */
export const JOB_SEEKER_COMPARISON_ROWS: readonly ComparisonRow[] = [
    { feature: '100% NP-Only Jobs', us: true, indeed: false, linkedin: false },
    {
        feature: 'Salary Transparency',
        us: true, indeed: 'partial', linkedin: 'partial',
        note: 'Others: employer pay or an estimate',
    },
    { feature: 'Free Job Search and Applications', us: true, indeed: true, linkedin: true },
    { feature: 'One-Click Direct Apply', us: true, indeed: true, linkedin: true },
    { feature: 'Practice Authority Guide for Every State', us: true, indeed: false, linkedin: false },
    { feature: 'State-by-State Salary Data', us: true, indeed: 'partial', linkedin: 'partial' },
    { feature: 'Save & Track Applications', us: true, indeed: true, linkedin: true },
    {
        feature: 'AI Resume Parser',
        us: true, indeed: 'partial', linkedin: 'partial',
        note: 'Others: resume upload',
    },
    { feature: 'NP-Only Listings, No Generic Spam', us: true, indeed: false, linkedin: false },
];
