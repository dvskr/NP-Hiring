/**
 * http:// apply links on applicant tracking hosts, read as their https:// twin.
 *
 * Some feeds hand over an http:// apply link. The applicant tracking systems
 * this board reads serve every page over https (and redirect http to it), so
 * on those hosts the https link is the same page. Two places need that:
 *
 *  - The dead-link cron's SSRF guard (app/api/cron/check-dead-links/url-guard.ts)
 *    refuses every http:// link, rightly. Read as https, a tracking host link
 *    passes the guard and is checked; before, such a job came back
 *    inconclusive on every run and a dead one was never caught.
 *  - Ingest (lib/job-normalizer.ts) stores the https link for a new job, so
 *    the job page sends applicants to https too.
 *
 * Every other host is left exactly as it came: an employer's own careers site
 * may not serve https at all, and an internal or raw address must stay
 * something the guard refuses. Only the default port is upgraded, because
 * http on another port is not the https page.
 */

/**
 * Registrable domains of the applicant tracking systems this board ingests
 * from (lib/aggregators), each serving https on every subdomain. A host
 * matches when it is one of them or a subdomain of one.
 */
export const HTTPS_ATS_DOMAINS: readonly string[] = [
    'greenhouse.io', // boards., job-boards.
    'lever.co', // jobs.
    'ashbyhq.com', // jobs.
    'smartrecruiters.com', // jobs., careers.
    'myworkdayjobs.com', // <tenant>.wd1. and the other data centres
    'workable.com', // apply.
    'bamboohr.com', // <tenant>.
    'applytojob.com', // JazzHR: <tenant>.
];

/** True when `hostname` is one of HTTPS_ATS_DOMAINS or a subdomain of one. */
export function isHttpsAtsHost(hostname: string): boolean {
    let host = hostname.toLowerCase();
    if (host.endsWith('.')) host = host.slice(0, -1);
    return HTTPS_ATS_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

/**
 * `rawUrl` with https in place of http when its host is an applicant tracking
 * host on the default port; otherwise `rawUrl` unchanged, character for
 * character (including anything that does not parse as a URL).
 */
export function upgradeAtsLinkToHttps(rawUrl: string): string {
    let parsed: URL;
    try {
        parsed = new URL(rawUrl);
    } catch {
        return rawUrl;
    }
    if (parsed.protocol !== 'http:' || parsed.port !== '' || !isHttpsAtsHost(parsed.hostname)) {
        return rawUrl;
    }
    parsed.protocol = 'https:';
    return parsed.toString();
}
