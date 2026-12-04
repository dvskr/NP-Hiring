/**
 * Prefilled job alert links (/job-alerts?location=..., ?mode=..., ?jobType=...)
 * are rel="nofollow" (site audit crawl of 2026-11-29). /job-alerts is a
 * noindexed form, and every city, state and metro page linked its own
 * prefilled copy, so crawlers met one more noindexed URL for each place
 * page. People still get the prefilled form; crawlers keep to the place
 * pages. The plain /job-alerts link stays a normal link.
 */
import { describe, it, expect } from 'vitest';
import { readCode, sourceFilesUnder } from '../helpers/source';
import { JOB_ALERT_LINK_REL, isPrefilledJobAlertHref, jobAlertHref } from '@/lib/job-alerts/alert-link';

const HELPER = 'lib/job-alerts/alert-link.ts';

/** Every opening <Link> or <a> tag in a source file, with the text of its attributes. */
function anchorTags(src: string): string[] {
    const tags: string[] = [];
    const opener = /<(?:Link|a)\b/g;
    let match: RegExpExecArray | null;
    while ((match = opener.exec(src)) !== null) {
        // Walk to the tag's closing '>' outside any {...} attribute expression.
        let depth = 0;
        let end = match.index + match[0].length;
        for (; end < src.length; end++) {
            const ch = src[end];
            if (ch === '{') depth++;
            else if (ch === '}') depth--;
            else if (ch === '>' && depth === 0) break;
        }
        tags.push(src.slice(match.index, end + 1));
    }
    return tags;
}

describe('jobAlertHref', () => {
    it('builds the prefilled form URL the alert page reads, and the plain form without a filter', () => {
        expect(jobAlertHref({ location: 'Austin, TX' })).toBe('/job-alerts?location=Austin%2C%20TX');
        expect(jobAlertHref({ mode: 'Remote' })).toBe('/job-alerts?mode=Remote');
        expect(jobAlertHref({ jobType: 'Full-Time' })).toBe('/job-alerts?jobType=Full-Time');
        expect(jobAlertHref({ location: '  ' })).toBe('/job-alerts');
        expect(jobAlertHref({})).toBe('/job-alerts');
    });

    it('marks prefilled forms for nofollow and leaves the plain form alone', () => {
        expect(JOB_ALERT_LINK_REL).toBe('nofollow');
        expect(isPrefilledJobAlertHref(jobAlertHref({ location: 'Ohio' }))).toBe(true);
        expect(isPrefilledJobAlertHref('/job-alerts')).toBe(false);
        expect(isPrefilledJobAlertHref('/jobs/remote')).toBe(false);
    });
});

describe('every prefilled alert link in the tree', () => {
    const files = sourceFilesUnder(['app', 'components', 'lib']).filter((file) => !file.startsWith('app/api/'));

    it('sweeps the whole tree (guards the guard)', () => {
        expect(files.length).toBeGreaterThan(500);
    });

    it('is built by jobAlertHref, never as a literal URL', () => {
        const offenders = files
            .filter((file) => file !== HELPER)
            .filter((file) => /(['"`])\/job-alerts\?/.test(readCode(file)));
        expect(offenders).toEqual([]);
    });

    it('renders with rel={JOB_ALERT_LINK_REL} wherever a tag links one', () => {
        const callers = files.filter((file) => file !== HELPER && /\bjobAlertHref\(/.test(readCode(file)));
        expect(callers.length).toBeGreaterThanOrEqual(5);
        const offenders: string[] = [];
        for (const file of callers) {
            for (const tag of anchorTags(readCode(file))) {
                if (/\bjobAlertHref\(/.test(tag) && !/rel=\{JOB_ALERT_LINK_REL\}/.test(tag)) offenders.push(`${file}: ${tag.slice(0, 120)}`);
            }
        }
        expect(offenders).toEqual([]);
    });

    it('a hero passed one as its secondary call to action renders it nofollow', () => {
        const hero = readCode('components/CategoryHero.tsx');
        const secondary = anchorTags(hero).filter((tag) => /href=\{secondaryCtaHref\}/.test(tag));
        expect(secondary).toHaveLength(1);
        expect(secondary[0]).toMatch(/rel=\{isPrefilledJobAlertHref\(secondaryCtaHref\) \? JOB_ALERT_LINK_REL : undefined\}/);
    });

    it('the alert page\'s preset filters link with rel={JOB_ALERT_LINK_REL}', () => {
        const page = readCode('app/job-alerts/page.tsx');
        const presets = anchorTags(page).filter((tag) => /href=\{link\.href\}/.test(tag));
        expect(presets).toHaveLength(1);
        expect(presets[0]).toMatch(/rel=\{JOB_ALERT_LINK_REL\}/);
    });
});
