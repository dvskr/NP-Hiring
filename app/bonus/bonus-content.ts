/**
 * What /bonus lists. PLAIN DATA: the page reads every title, date and blurb
 * from the place that owns it (the article files, the tools registry, the
 * guides store), so this file holds only which ones, and the page's own lines.
 *
 * /bonus is the short address printed in a guide for its readers. It lists
 * only what the site has today: the dated 2027 rule articles, job alerts by
 * email, the tools and the guides. Add a line here only for something a
 * reader can open the day it ships, and never promise a download that does
 * not exist. Pinned by tests/app/bonus-page.test.ts.
 */

/** The 2027 rule articles, newest first. Each is a file under content/blog. */
export const BONUS_ARTICLE_SLUGS = [
    'what-changes-for-nurse-practitioners-in-2027',
    'can-nurse-practitioners-prescribe-controlled-substances',
] as const;

/** Job seeker tools from app/tools/tools-registry.ts, in reading order. */
export const BONUS_TOOL_PATHS = [
    '/tools/prescriptive-authority-checker',
    '/tools/offer-analyzer',
    '/tools/1099-vs-w2-calculator',
    '/tools/licensure-checker',
] as const;

export const BONUS_COPY = {
    title: 'Extras for guide readers',
    lede: 'Thanks for reading one of our guides. These pages go with them: the 2027 rule updates, job alerts by email, the tools and your downloads.',
    updates: {
        eyebrow: 'Rule updates',
        title: '2027 rule updates',
        lede: "DEA's telemedicine rule is effective January 1, 2027. Each article below shows the date of its last review.",
        action: 'Read the article',
    },
    alerts: {
        eyebrow: 'Job alerts',
        title: 'New jobs by email',
        lede: 'Pick a daily or weekly digest of the new jobs that match your search. It is free for job seekers.',
        action: 'Set up a job alert',
    },
    tools: {
        eyebrow: 'Tools',
        title: 'Calculators and checkers',
        lede: 'A few that pair with the guides. Each one is free to use.',
        action: 'Open the tool',
    },
    guides: {
        eyebrow: 'Guides',
        title: 'Your guides',
        library: {
            title: 'Your guide library',
            desc: 'Already have a guide? Open the link in your guides email, and its PDF downloads appear in your library on that browser.',
            action: 'Open your library',
        },
        store: {
            title: 'All guides and bundles',
            desc: 'Every guide and bundle in one place, with what each one covers.',
            action: 'Browse the guides',
        },
    },
} as const;
