/**
 * Answer-first license guides (2026-12-03): every one of the 51 generated
 * guides opens with a 40 to 60 word Quick answer, then a "<state> NP license
 * at a glance" table, and its section headings ask the questions people
 * search. Every value comes from the generator's own data: the AANP tier and
 * the national full practice count from lib/state-practice-authority.ts, the
 * physician verdicts and compact sets in lib/blog-license-guides.ts, and the
 * cited facts in lib/license-guide-facts.ts.
 */
import { describe, it, expect } from 'vitest';
import {
    LICENSE_GUIDE_PHYSICIAN_VERDICTS,
    LICENSE_GUIDE_QUICK_ANSWER_WORDS,
    LICENSE_GUIDE_REVIEWED_AT,
    LICENSE_GUIDE_STATES,
    NLC_LIVE_ROSTER_URL,
    buildLicenseGuideGlanceRows,
    buildLicenseGuideQuickAnswer,
    getLicenseGuideFactRows,
    getLicenseGuidePost,
    licenseGuideFactsHeading,
    licenseGuideFullPracticeCount,
    licenseGuideGlanceFeesValue,
    licenseGuideGlanceHeading,
    licenseGuideRenderedWords,
    nlcTableLabel,
} from '@/lib/blog-license-guides';
import { STATE_PRACTICE_AUTHORITY, getStatesByAuthority } from '@/lib/state-practice-authority';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { brand } from '@/config/brand';

const DASHES = /[–—]| - /;
const FIRST_PERSON = /\b(We|we|Our|our|us)\b/;
const TIER_WORD = { full: 'full practice', reduced: 'reduced practice', restricted: 'restricted practice' } as const;

/** Rendered word count, counted here independently of the generator's helper. */
function words(markdown: string): number {
    return markdown.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '').trim().split(/\s+/).filter(Boolean).length;
}

/** The national count, counted from the dataset in the test itself. */
const FULL_STATES = getStatesByAuthority('full').filter((name) => name !== 'District of Columbia');
const DC_FULL = STATE_PRACTICE_AUTHORITY['District of Columbia']?.authority === 'full';

describe('the national full practice count comes from the dataset', () => {
    it('counts the full-tier rows and agrees with the cited AANP figure', () => {
        const expected = DC_FULL ? `${FULL_STATES.length} states plus the District of Columbia` : `${FULL_STATES.length} states`;
        expect(licenseGuideFullPracticeCount()).toBe(expected);
        expect(String(FULL_STATES.length)).toBe(STAT_SOURCES.fullPracticeStates.value);
    });
});

describe.each(LICENSE_GUIDE_STATES.map((s) => [s.name, s] as const))('%s guide', (_name, s) => {
    const post = getLicenseGuidePost(s.stateSlug);
    if (!post) throw new Error(`no guide for ${s.stateSlug}`);
    const content = post.content;
    const quick = buildLicenseGuideQuickAnswer(s);
    const authority = STATE_PRACTICE_AUTHORITY[s.name].authority;

    it('opens with a 40 to 60 word Quick answer, followed by the rule the post page hoists it at', () => {
        expect(content.startsWith(`**Quick answer:** ${quick}\n\n---\n\n## ${licenseGuideGlanceHeading(s)}\n`)).toBe(true);
        const count = words(quick);
        expect(count).toBeGreaterThanOrEqual(LICENSE_GUIDE_QUICK_ANSWER_WORDS.min);
        expect(count).toBeLessThanOrEqual(LICENSE_GUIDE_QUICK_ANSWER_WORDS.max);
        expect(licenseGuideRenderedWords(quick)).toBe(count);
    });

    it('answers from the data: the board, the AANP tier, the state rule and the compact status', () => {
        expect(quick).toContain(`[${s.boardName}](${s.boardUrl})`);
        expect(quick).toContain('APRN licensure');
        expect(quick).toContain(`AANP classifies ${s.name} as a ${TIER_WORD[authority]} `);
        // The state's own practice answer always survives: its verdict, or
        // without one the rule itself (no firmer claim than the rule).
        const verdict = LICENSE_GUIDE_PHYSICIAN_VERDICTS[s.name];
        if (verdict) expect(quick).toContain(`Do you need a collaborating or supervising physician? ${verdict.verdict}`);
        else expect(quick).toContain(STATE_PRACTICE_AUTHORITY[s.name].details);
        // The compact sentence, when it fits, states the roster status.
        if (quick.includes('Nurse Licensure Compact')) {
            if (s.nlcStatus === 'member') expect(quick).toContain('is a Nurse Licensure Compact member');
            if (s.nlcStatus === 'non-member') expect(quick).toContain('is not a Nurse Licensure Compact member');
            if (s.nlcStatus === 'pending') expect(quick).toContain('has enacted the Nurse Licensure Compact');
        }
    });

    it('tables the facts at a glance, each row from its source', () => {
        const rows = buildLicenseGuideGlanceRows(s);
        const byTopic = new Map(rows.map((row) => [row.topic, row.value]));
        expect(byTopic.get('Licensing board')).toBe(`[${s.boardName}](${s.boardUrl})`);
        const environment = byTopic.get('AANP practice environment') ?? '';
        expect(environment).toContain(STAT_SOURCES.fullPracticeStates.sourceUrl);
        if (authority === 'full') {
            expect(environment.startsWith(`Full practice, one of ${licenseGuideFullPracticeCount()} (`)).toBe(true);
        } else {
            expect(environment.toLowerCase().startsWith(TIER_WORD[authority])).toBe(true);
            expect(environment).not.toContain('one of');
        }
        const verdict = LICENSE_GUIDE_PHYSICIAN_VERDICTS[s.name];
        expect(byTopic.get('Physician collaboration or supervision')).toBe(verdict ? verdict.verdict : `See the ${s.name} practice rule below`);
        const compact = byTopic.get('Nurse Licensure Compact') ?? '';
        expect(compact.startsWith(`${nlcTableLabel(s.nlcStatus)} (`)).toBe(true);
        expect(compact).toContain(NLC_LIVE_ROSTER_URL);

        // Fees, renewal and CE stay in the cited facts section, the only place
        // a guide prints them; the table says where they are.
        const hasFacts = getLicenseGuideFactRows(s.code).length > 0;
        expect(byTopic.get('Fees, renewal and continuing education')).toBe(licenseGuideGlanceFeesValue(hasFacts));
        expect(content.includes(`## ${licenseGuideFactsHeading(s)}`)).toBe(hasFacts);
        const glanceStart = content.indexOf(`## ${licenseGuideGlanceHeading(s)}`);
        const glance = content.slice(glanceStart, content.indexOf('\n## ', glanceStart + 3));
        expect(glance).not.toMatch(/\$\d|\bcontact hours?\b/i);

        for (const { topic, value } of rows) {
            expect(`${topic} ${value}`).not.toContain('|');
            expect(content).toContain(`| ${topic} | ${value} |`);
        }
    });

    it('asks its section headings as questions, each answered in its first sentence', () => {
        const h2s = [...content.matchAll(/^## (.+)$/gm)].map((match) => match[1]);
        const statements = new Set([licenseGuideGlanceHeading(s), licenseGuideFactsHeading(s), 'Frequently asked questions']);
        const questions = h2s.filter((heading) => !statements.has(heading));
        expect(questions).toEqual([
            `Does ${s.name} have full practice authority?`,
            `Is ${s.name} in the Nurse Licensure Compact?`,
            `How do you apply for an APRN license in ${s.name}?`,
            `How do you renew an APRN license in ${s.name}?`,
            `What do ${brand.niche.short}s earn in ${s.name}?`,
        ]);
        const sectionStart = (heading: string) => content.split(`## ${heading}\n\n`)[1] ?? '';
        expect(sectionStart(questions[0]).startsWith(authority === 'full' ? "By AANP's classification, yes." : "Not by AANP's classification.")).toBe(true);
        expect(sectionStart(questions[2]).startsWith(`You apply to the [${s.boardName}](${s.boardUrl}) for APRN licensure`)).toBe(true);
        expect(sectionStart(questions[3]).startsWith(`You renew through the ${s.boardName}`)).toBe(true);
        expect(sectionStart(questions[4]).startsWith(`The national median for ${brand.niche.descriptor}s is ${STAT_SOURCES.npMedianWageBls.formatted}`)).toBe(true);
    });

    it('keeps the house copy rules: no dashes, no first person, no hand-typed full practice count', () => {
        // Prose only: link targets and bare URLs (state.al.us) are not words.
        const prose = content.replace(/\]\([^)]*\)/g, ']').replace(/https?:\/\/\S+/g, '');
        expect(prose).not.toMatch(DASHES);
        expect(prose).not.toMatch(FIRST_PERSON);
        expect(content).not.toContain(STAT_SOURCES.fullPracticeStates.formatted);
    });

    it('carries the answer-first review date as its updated date', () => {
        expect((post.reviewed_at ?? '') >= LICENSE_GUIDE_REVIEWED_AT).toBe(true);
        expect(LICENSE_GUIDE_REVIEWED_AT.startsWith('2026-12-03')).toBe(true);
        expect(post.updated_at).toBe(post.reviewed_at);
    });
});
