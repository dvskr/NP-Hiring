/**
 * Category FAQ wording and People Also Ask rows, rank #1 build B9
 * (2026-12-04), in lib/pseo/category-faq-data.ts.
 *
 *   - family-practice: every question says "family nurse practitioner", the
 *     phrase searchers type, never "family practice NP"; the PAA pay
 *     question "Which FNP jobs pay the most?" is answered without a ranking,
 *     because BLS publishes one wage series for all nurse practitioners.
 *   - acute-care: "Who gets paid more, FNP or AGACNP?", answered with the
 *     cited all-NP median only, the rule the AGACNP vs AGPCNP post follows.
 *   - part-time: the count question is the PAA question "Can a nurse
 *     practitioner work part-time?", answered with the live count, and the
 *     pay answer names the W-2 and 1099 structures.
 *   - no question on any category says "earn" for pay (NP copy rule).
 *
 * Every check runs the real builders over both pay branches.
 */
import { describe, it, expect } from 'vitest';
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { CATEGORY_LABELS, getCategoryFaqs, type CategorySlug, type FAQItem } from '@/lib/pseo/category-faq-data';

/** A count that cannot collide with any cited figure in the copy. */
const COUNT = 4321;
/** A gated median the copy cannot contain by accident. */
const GATED = 123457;

function faqs(category: CategorySlug, avgSalary?: number): FAQItem[] {
    return getCategoryFaqs({ category, totalJobs: COUNT, avgSalary });
}

function find(category: CategorySlug, question: string, avgSalary?: number): FAQItem {
    const found = faqs(category, avgSalary).find((faq) => faq.question === question);
    if (!found) throw new Error(`${category}: "${question}" is not asked`);
    return found;
}

/** Dollar figures in a text: the only ones allowed are the cited BLS median and the gated median passed in. */
function dollars(text: string): string[] {
    return text.match(/\$[\d,]+/g) ?? [];
}

const FNP = `family ${brand.niche.descriptor}`;

describe('family-practice: the questions say "family nurse practitioner"', () => {
    it.each([undefined, GATED])('no question says "family practice NP" (median %s)', (avgSalary) => {
        for (const { question } of faqs('family-practice', avgSalary)) {
            expect(question).not.toMatch(/family practice NP/i);
        }
    });

    it('asks what an FNP does, what certifies one, the median salary, independence and the outlook in the long phrase', () => {
        const questions = faqs('family-practice').map((faq) => faq.question);
        expect(questions).toContain(`What does a ${FNP} (FNP) do?`);
        expect(questions).toContain(`What certification do ${FNP}s need?`);
        expect(questions).toContain(`What is the median ${FNP} salary?`);
        expect(questions).toContain(`Can ${FNP}s practice independently?`);
        expect(questions).toContain(`What is the job outlook for ${FNP}s?`);
    });

    it('the median answer gives the gated posted median when there is one, and the cited BLS median always', () => {
        const above = find('family-practice', `What is the median ${FNP} salary?`, GATED).answer;
        expect(above).toContain('$123,457');
        expect(above).toContain(STAT_SOURCES.npMedianWageBls.formatted);
        expect(above).toContain(`across ${FNP} listings`);
        const below = find('family-practice', `What is the median ${FNP} salary?`).answer;
        expect(dollars(below)).toEqual([STAT_SOURCES.npMedianWageBls.formatted]);
    });

    it('answers "Which FNP jobs pay the most?" without ranking what BLS does not publish', () => {
        for (const avgSalary of [undefined, GATED]) {
            const { answer } = find('family-practice', 'Which FNP jobs pay the most?', avgSalary);
            expect(answer).toMatch(/BLS publishes one wage series for all nurse practitioners/);
            expect(dollars(answer)).toEqual([]);
            expect(answer).not.toMatch(/\d\s?%/);
            expect(answer).toContain(`${FNP} salary page`);
        }
    });

    it('does not ask the landing role heading again', () => {
        const questions = faqs('family-practice').map((faq) => faq.question.toLowerCase());
        expect(questions.some((q) => q.startsWith('what can you do with') || q.startsWith('what can i do with'))).toBe(false);
    });
});

describe('acute-care: who gets paid more, FNP or AGACNP', () => {
    it.each([undefined, GATED])('is answered with the cited all-NP median only (median %s)', (avgSalary) => {
        const { answer } = find('acute-care', 'Who gets paid more, FNP or AGACNP?', avgSalary);
        expect(answer).toMatch(/BLS does not publish pay for FNPs or AGACNPs separately/);
        expect(answer).toContain(STAT_SOURCES.npMedianWageBls.source);
        expect(dollars(answer)).toEqual([STAT_SOURCES.npMedianWageBls.formatted]);
        expect(answer).not.toMatch(/\d\s?%/);
    });
});

describe('part-time: can a nurse practitioner work part-time', () => {
    it('is the first question, and its answer carries the live count', () => {
        const [first] = faqs('part-time');
        expect(first.question).toBe(`Can a ${brand.niche.descriptor} work part-time?`);
        expect(first.answer).toMatch(/^Yes\. /);
        expect(first.answer).toContain(`${COUNT} part-time`);
    });

    it('never prints a zero count when nothing is listed', () => {
        const empty = getCategoryFaqs({ category: 'part-time', totalJobs: 0 });
        expect(empty[0].question).toBe(`Can a ${brand.niche.descriptor} work part-time?`);
        expect(empty.map((faq) => faq.answer).join('\n')).not.toMatch(/currently 0 /);
    });

    it('the pay answer names the W-2 and 1099 structures', () => {
        const { answer } = find('part-time', `How are part-time ${brand.niche.short}s paid?`);
        expect(answer).toContain('W-2');
        expect(answer).toContain('1099');
    });
});

describe('the NP pay copy rule: no question says "earn"', () => {
    const categories = Object.keys(CATEGORY_LABELS) as CategorySlug[];

    it('covers every category with a builder', () => {
        expect(categories.length).toBeGreaterThanOrEqual(30);
    });

    it.each(categories)('%s', (category) => {
        for (const avgSalary of [undefined, GATED]) {
            for (const { question, answer } of faqs(category, avgSalary)) {
                expect(question).not.toMatch(/\bearns?\b/i);
                expect(`${question} ${answer}`).not.toMatch(/\baverage\b/i);
            }
        }
    });
});
