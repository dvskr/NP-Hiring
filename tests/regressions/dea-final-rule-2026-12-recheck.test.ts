/**
 * Register 2.24: the DEA telemedicine re-check of 2026-12-02.
 *
 * DEA published "Special Registrations for Telemedicine and Limited State
 * Telemedicine Registrations" as a final rule on 2026-12-02 (FR Doc
 * 2026-24421, 91 FR 77660, RIN 1117-AB40), effective 2027-01-01. Read from
 * GPO's edition of the document on the day:
 *   - DATES: "This Final Rule is effective January 1, 2027." New 21 CFR
 *     1307.42 is in effect "during the period January 1, 2027, until the end
 *     of the day August 15, 2027" for audio-video prescribing of schedules II
 *     to V without an in-person evaluation.
 *   - 1307.43: applicants "on or before August 15, 2027" keep prescribing
 *     while the application is pending; later applicants do not.
 *   - 1301.11(e): "a Practitioner or Mid-Level Practitioner" may apply for
 *     either registration; the advanced one (schedules II to V) needs a board
 *     or nursing certification in one of seven specialties or an advanced
 *     telemedicine practice agreement with a physician special registrant.
 *   - 1301.13(e)(1): $888 for each special registration, $55 for each State
 *     Telemedicine Registration, three years each.
 *
 * Before it, four surfaces said the rule was under review and its text not
 * public. The contract pinned here: each states the final rule's dates, none
 * keeps the pending framing, and the main post keeps the answer-engine shape
 * the rule's arrival called for.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getCategoryFaqs, type CategorySlug } from '@/lib/pseo/category-faq-data';
import { PSYCH_SPECIALTY_SLUG } from '@/lib/pseo/taxonomy-registry';
import { blankComments } from '../helpers/source';

const RECHECK_DAY = '2026-12-02';
const FINAL_RULE_URL = 'https://www.govinfo.gov/content/pkg/FR-2026-12-02/html/2026-24421.htm';
const BRIDGE_END = 'August 15, 2027';
const EFFECTIVE = 'January 1, 2027';

/** The framing the final rule made untrue. */
const PENDING_FRAMING = [
    /Office of Information and Regulatory Affairs/i,
    /\bOIRA\b/,
    /White House review/i,
    /text is not public/i,
    /rule after 2026 is still pending/i,
    /would apply afterward is pending/i,
    /longer-term rule is pending/i,
    /Possible path after December 31, 2026/i,
    /does not predict one/i,
    /That is unsettled/i,
];

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

function parsePost(slug: string): { fm: Record<string, string>; body: string } {
    const raw = read(`content/blog/${slug}.mdx`);
    const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    const fm: Record<string, string> = {};
    for (const line of (m?.[1] ?? '').split(/\r?\n/)) {
        const idx = line.indexOf(':');
        if (idx > 0) fm[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
    return { fm, body: m?.[2] ?? raw };
}

const MAIN = parsePost('can-nurse-practitioners-prescribe-controlled-substances');
const REMOTE = parsePost('remote-telehealth-np-jobs-guide');

describe('DEA final rule re-check: the controlled substances post', () => {
    it('is reviewed on or after the re-check day', () => {
        expect(MAIN.fm.reviewed >= RECHECK_DAY).toBe(true);
    });

    it('opens with a 40 to 60 word answer that states the 2027 rule', () => {
        const first = MAIN.body.split(/\r?\n/).find((l) => l.trim()) ?? '';
        const answer = first.replace(/^\*\*Quick answer:\*\*/, '').trim();
        const words = answer.split(/\s+/).length;
        expect(words).toBeGreaterThanOrEqual(40);
        expect(words).toBeLessThanOrEqual(60);
        expect(answer).toContain(EFFECTIVE);
        expect(answer).toContain(BRIDGE_END);
        expect(answer).toMatch(/special registration/i);
    });

    it('asks what the final rule changes from January 1, 2027, with a registration table and a dated timeline', () => {
        // 2027 refresh (2026-12-14): the heading was "What changes on January 1, 2027?".
        // It now reads the same before and after that day.
        expect(MAIN.body).toMatch(/^## What does DEA's final rule change from January 1, 2027\?$/m);
        expect(MAIN.body).toMatch(/^\| Registration \| Schedules \|/m);
        for (const name of ['Telemedicine Prescribing Registration', 'Advanced Telemedicine Prescribing Registration', 'State Telemedicine Registration']) {
            expect(MAIN.body).toMatch(new RegExp(`^\\| ${name} \\|`, 'm'));
        }
        expect(MAIN.body).toMatch(/^\| Date \| What happens \| Source \|$/m);
        expect(MAIN.body).toMatch(new RegExp(`^\\| ${BRIDGE_END} \\|`, 'm'));
    });

    it('cites the final rule and no longer cites the review list', () => {
        const sources = MAIN.body.split(/^## Sources\s*$/m)[1] ?? '';
        expect(sources).toContain(FINAL_RULE_URL);
        expect(sources).not.toMatch(/reginfo\.gov/);
    });

    it('answers the 2027 question in its FAQ and keeps the general information note', () => {
        const faq = MAIN.body.split(/^## Frequently asked questions\s*$/m)[1] ?? '';
        const after2026 = faq.split(/^### Can NPs prescribe controlled substances by telehealth after December 31, 2026\?$/m)[1] ?? '';
        expect(after2026.split(/^### /m)[0]).toContain(BRIDGE_END);
        expect(faq).toMatch(/^### Can nurse practitioners get the DEA Advanced Telemedicine Prescribing Registration\?$/m);
        expect(MAIN.body).toMatch(/general information, not legal advice/i);
    });
});

describe('DEA final rule re-check: every surface drops the pending framing', () => {
    const faqSlugs: CategorySlug[] = ['remote', 'telehealth', ...(PSYCH_SPECIALTY_SLUG ? [PSYCH_SPECIALTY_SLUG as CategorySlug] : [])];
    const telehealthAnswers = faqSlugs.map((category) => {
        const faqs = getCategoryFaqs({ category, totalJobs: 5 });
        const item = faqs.find((f) => /telehealth rules apply/i.test(f.question));
        return { category, text: item ? `${item.question} ${item.answer}` : '' };
    });

    const surfaces: Array<{ name: string; text: string }> = [
        { name: 'controlled substances post', text: MAIN.body },
        { name: 'remote telehealth guide', text: REMOTE.body },
        { name: 'prescriptive authority lookup (client)', text: blankComments(read('components/tools/PrescriptiveAuthorityCheckerClient.tsx')) },
        ...telehealthAnswers.map(({ category, text }) => ({ name: `telehealth FAQ on ${category}`, text })),
    ];

    for (const { name, text } of surfaces) {
        it(`${name}: states the bridge end date and none of the pending framing`, () => {
            expect(text, `${name}: telehealth answer missing`).not.toBe('');
            expect(text).toContain(BRIDGE_END);
            for (const pattern of PENDING_FRAMING) expect(text, `${name}: ${pattern}`).not.toMatch(pattern);
        });
    }

    it('the remote guide links the final rule', () => {
        expect(REMOTE.body).toContain(FINAL_RULE_URL);
        expect(REMOTE.fm.reviewed >= RECHECK_DAY).toBe(true);
    });

    it('the telehealth FAQ names the final rule document', () => {
        for (const { category, text } of telehealthAnswers) expect(text, category).toContain('2026-24421');
    });

    it('the llms-full summaries of both posts carry the 2027 dates', () => {
        // 2027 refresh (2026-12-14): both summaries stated the 2026 temporary
        // rule as current ("flexibilities run through December 31, 2026").
        // They now give the final rule by its dates, as the posts do, so they
        // read the same before and after January 1, 2027.
        const llms = read('public/llms-full.txt').split(/\r?\n/);
        for (const slug of ['can-nurse-practitioners-prescribe-controlled-substances', 'remote-telehealth-np-jobs-guide']) {
            const line = llms.find((l) => l.startsWith(`- /blog/${slug}:`)) ?? '';
            expect(line, slug).toContain(`DEA final rule effective ${EFFECTIVE}`);
            expect(line, slug).toContain(BRIDGE_END);
            expect(line, slug).not.toMatch(/run through December 31, 2026/);
            for (const pattern of PENDING_FRAMING) expect(line, `${slug}: ${pattern}`).not.toMatch(pattern);
        }
    });
});
