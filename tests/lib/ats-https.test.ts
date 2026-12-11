/**
 * An http:// apply link on an applicant tracking host is read as its https://
 * twin (lib/ats-https.ts).
 *
 * Some feeds hand over http:// apply links. The dead-link cron's SSRF guard
 * (app/api/cron/check-dead-links/url-guard.ts) refuses every http:// link,
 * rightly, so such a job was never checked and a dead one stayed listed. The
 * applicant tracking systems this board reads serve every page over https, so
 * the https link is the same page. Every other host is left exactly as it
 * came, and the guard still refuses it.
 */
import { describe, expect, it } from 'vitest';
import { HTTPS_ATS_DOMAINS, isHttpsAtsHost, upgradeAtsLinkToHttps } from '@/lib/ats-https';
import { assessApplyLinkSafety } from '@/app/api/cron/check-dead-links/url-guard';
import { normalizeJobWithReason } from '@/lib/job-normalizer';

describe('upgradeAtsLinkToHttps', () => {
    const UPGRADED: ReadonlyArray<readonly [string, string]> = [
        ['http://boards.greenhouse.io/acme/jobs/1234567', 'https://boards.greenhouse.io/acme/jobs/1234567'],
        ['http://job-boards.greenhouse.io/acme/jobs/1234567?gh_src=feed', 'https://job-boards.greenhouse.io/acme/jobs/1234567?gh_src=feed'],
        ['http://jobs.lever.co/acme/abc-123/apply', 'https://jobs.lever.co/acme/abc-123/apply'],
        ['http://jobs.ashbyhq.com/acme/0d1e2f', 'https://jobs.ashbyhq.com/acme/0d1e2f'],
        ['http://jobs.smartrecruiters.com/Acme/7444', 'https://jobs.smartrecruiters.com/Acme/7444'],
        ['http://acme.wd1.myworkdayjobs.com/en-US/careers/job/Remote/NP_R1', 'https://acme.wd1.myworkdayjobs.com/en-US/careers/job/Remote/NP_R1'],
        ['http://apply.workable.com/acme/j/ABC123/', 'https://apply.workable.com/acme/j/ABC123/'],
        ['http://acme.bamboohr.com/careers/42', 'https://acme.bamboohr.com/careers/42'],
        ['http://acme.applytojob.com/apply/xyz', 'https://acme.applytojob.com/apply/xyz'],
        // Case, an explicit default port and a trailing dot are the same host.
        ['HTTP://Boards.Greenhouse.IO/acme/jobs/1', 'https://boards.greenhouse.io/acme/jobs/1'],
        ['http://boards.greenhouse.io:80/acme/jobs/1', 'https://boards.greenhouse.io/acme/jobs/1'],
        ['http://boards.greenhouse.io./acme/jobs/1', 'https://boards.greenhouse.io./acme/jobs/1'],
    ];

    it.each(UPGRADED)('reads %s as %s, which the guard lets through', (link, expected) => {
        const upgraded = upgradeAtsLinkToHttps(link);
        expect(upgraded).toBe(expected);
        expect(assessApplyLinkSafety(upgraded)).toEqual({ safe: true });
    });

    const UNCHANGED: readonly string[] = [
        // Already https.
        'https://boards.greenhouse.io/acme/jobs/1234567',
        // An employer's own careers page: nothing says it serves https.
        'http://careers.example-clinic.org/openings?gh_jid=1234567',
        // Look-alikes of a tracking host.
        'http://notgreenhouse.io/acme/jobs/1',
        'http://boards.greenhouse.io.example.net/acme/jobs/1',
        'http://greenhouse.io-jobs.example/acme',
        // Internal targets and a raw address stay exactly as they came.
        'http://169.254.169.254/latest/meta-data/',
        'http://localhost/admin',
        'http://10.0.0.5/jobs/1',
        // A tracking host on a port other than the default is not its https page.
        'http://boards.greenhouse.io:8080/acme/jobs/1',
        // Not a web link at all.
        'ftp://boards.greenhouse.io/acme',
        'not a url',
        '',
    ];

    it.each(UNCHANGED)('leaves %j as it came', (link) => {
        expect(upgradeAtsLinkToHttps(link)).toBe(link);
    });

    it('leaves the guard refusing every http link it does not upgrade', () => {
        for (const link of UNCHANGED.filter((l) => l.startsWith('http://'))) {
            expect(assessApplyLinkSafety(upgradeAtsLinkToHttps(link)).safe, link).toBe(false);
        }
    });
});

describe('ingest stores the https address of a new job on a tracking host', () => {
    const rawJob = (applyLink: string): Record<string, unknown> => ({
        title: 'Family Nurse Practitioner',
        employer: 'Example Clinic',
        location: 'Boston, MA',
        description: 'We are seeking a Family Nurse Practitioner to join our outpatient clinic full time.',
        applyLink,
        externalId: 'greenhouse-example-clinic-1001',
    });

    it('upgrades an http link on a tracking host', () => {
        const { job } = normalizeJobWithReason(rawJob('http://boards.greenhouse.io/example-clinic/jobs/1001'), 'greenhouse');
        expect(job?.applyLink).toBe('https://boards.greenhouse.io/example-clinic/jobs/1001');
    });

    it("keeps an employer's own http link as it came", () => {
        const link = 'http://careers.example-clinic.org/openings?gh_jid=1001';
        const { job } = normalizeJobWithReason(rawJob(link), 'greenhouse');
        expect(job?.applyLink).toBe(link);
    });
});

describe('isHttpsAtsHost', () => {
    it('matches each listed domain and its subdomains, and nothing that only contains one', () => {
        for (const domain of HTTPS_ATS_DOMAINS) {
            expect(isHttpsAtsHost(domain), domain).toBe(true);
            expect(isHttpsAtsHost(`tenant.${domain}`), domain).toBe(true);
            expect(isHttpsAtsHost(`${domain}.example.net`), domain).toBe(false);
            expect(isHttpsAtsHost(`x${domain}`), domain).toBe(false);
        }
    });

    it('lists only names that are registrable domains, never a bare suffix', () => {
        expect(HTTPS_ATS_DOMAINS.length).toBeGreaterThanOrEqual(8);
        for (const domain of HTTPS_ATS_DOMAINS) {
            expect(domain).toMatch(/^[a-z0-9-]+\.[a-z]{2,}$/);
        }
    });
});
