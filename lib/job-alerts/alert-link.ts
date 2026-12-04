/**
 * lib/job-alerts/alert-link.ts
 *
 * Links into the job alert sign-up with a filter already filled in
 * (/job-alerts?location=Austin%2C%20TX, ?mode=Remote, ?jobType=Full-Time).
 *
 * /job-alerts is a noindexed form. Every city, state and metro page linked
 * its own prefilled copy, so a crawler met one more noindexed URL for each
 * place page: the site audit crawl of 2026-11-29 found them by the hundred,
 * each a 200 with noindex and no H1 of its own. The links stay for people and
 * carry rel="nofollow", so crawlers spend their visits on the place pages.
 * The plain /job-alerts link (footer, category heroes) stays a normal link.
 *
 * Every prefilled alert link is built here (a sweep in
 * tests/regressions/job-alert-links-nofollow.test.ts holds the rest of the
 * tree to it), and the tag that renders one sets rel={JOB_ALERT_LINK_REL}.
 */

/** rel for a link to a prefilled alert form. */
export const JOB_ALERT_LINK_REL = 'nofollow';

/** The filters the alert form reads from its query string. */
export interface JobAlertPrefill {
  location?: string;
  mode?: string;
  jobType?: string;
}

const PREFILL_KEYS: ReadonlyArray<keyof JobAlertPrefill> = ['location', 'mode', 'jobType'];

/** The alert form's URL with the given filters; the plain form when none is set. */
export function jobAlertHref(prefill: JobAlertPrefill): string {
  const query = PREFILL_KEYS.flatMap((key) => {
    const value = prefill[key]?.trim();
    return value ? [`${key}=${encodeURIComponent(value)}`] : [];
  }).join('&');
  return query ? `/job-alerts?${query}` : '/job-alerts';
}

/** Whether an href is a prefilled alert form, which crawlers are asked not to follow. */
export function isPrefilledJobAlertHref(href: string): boolean {
  return href.startsWith('/job-alerts?');
}
