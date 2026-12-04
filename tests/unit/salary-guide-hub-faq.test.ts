/**
 * The /salary-guide FAQ (lib/salary-guide-hub-faq.ts): every answer comes
 * from a cited BLS figure or from the engine's snapshot with its employer
 * count, falls back to BLS alone without a snapshot, and never says "earn",
 * "average" or uses a dash. Fixtures are fictional.
 */
import { describe, it, expect } from 'vitest';
import { summarizeScope } from '@/components/tools/benchmark-model';
import { scopeRow, stateRows, NATIONAL_BLS, type NpPaySnapshot } from '@/lib/reports/np-pay-model';
import {
    buildHubFaqs,
    highestPaidTypeAnswer,
    hourlyAnswer,
    hourlyLeadAnswer,
    meanAnswer,
    paOrNpAnswer,
    publishedByMedian,
    salaryLeadAnswer,
    startingPayAnswer,
    statesWhereNpMedianTopsPa,
    twoHundredKAnswer,
} from '@/lib/salary-guide-hub-faq';
import { STAT_SOURCES } from '@/lib/stats-sources';
import {
    BLS_NATIONAL,
    BLS_STATE_WAGES,
    bottomStatesByMedian,
    formatBlsDollars,
    formatBlsHourly,
    topStatesByMedian,
} from '@/lib/salary-guide-bls-states';
import { OCCUPATION_WAGES } from '@/lib/salary-guide-occupation-wages';
import { readCode } from '../helpers/source';

const rows = (n: number, base: number) =>
    Array.from({ length: n }, (_, i) => ({ state: 'Texas', employer: `E${base}-${i}`, normalizedMinSalary: base + i * 1_000, normalizedMaxSalary: base + 20_000 + i * 1_000 }));

function snapshot(): NpPaySnapshot {
    const empty = summarizeScope('none', []);
    return {
        asOf: '2026-11-25T06:00:00.000Z',
        disclosure: { disclosed: 300, total: 900 },
        atOrAbove200k: { threshold: 200_000, employers: 4, of: 40 },
        national: scopeRow({ scopeType: 'national', scope: 'United States', summary: summarizeScope('n', rows(40, 110_000)), bls: NATIONAL_BLS }),
        states: stateRows(new Map(), empty, new Map()),
        specialties: [
            scopeRow({ scopeType: 'specialty', scope: 'Dermatology', summary: summarizeScope('d', rows(6, 150_000)) }),
            scopeRow({ scopeType: 'specialty', scope: 'Family Practice', summary: summarizeScope('f', rows(12, 120_000)) }),
            scopeRow({ scopeType: 'specialty', scope: 'Pediatrics', summary: summarizeScope('p', rows(3, 200_000)) }),
        ],
        workModes: [
            scopeRow({ scopeType: 'work_mode', scope: 'Remote', summary: summarizeScope('r', rows(5, 115_000)) }),
            scopeRow({ scopeType: 'work_mode', scope: 'On site', summary: summarizeScope('o', rows(9, 125_000)) }),
        ],
        employmentTypes: [],
        experience: [],
    };
}

const BANNED = /\bearn|average|[–—]/i;

describe('salary guide FAQ', () => {
    it('every answer, with or without live data, avoids "earn", "average" and dashes', () => {
        for (const snap of [null, snapshot()]) {
            const faqs = buildHubFaqs(snap);
            expect(faqs.length).toBeGreaterThanOrEqual(9);
            for (const { q, a } of faqs) {
                expect(a, q).not.toMatch(BANNED);
                expect(q).not.toMatch(/average|\bearn/i);
                expect(a, q).not.toMatch(/\$0\b|NaN|undefined|null/);
            }
        }
    });

    it('asks the questions the SERP asks, once each', () => {
        const questions = buildHubFaqs(null).map((f) => f.q);
        expect(new Set(questions).size).toBe(questions.length);
        for (const q of ['highest paying state', 'type of NP', 'PA or NP', '$200,000', 'RN or NP', 'How much do nurse practitioners make', 'make an hour', 'starting salary', 'the same as the mean']) {
            expect(questions.some((question) => question.includes(q)), q).toBe(true);
        }
    });

    it('ranks specialties only among published scopes, with their employer counts', () => {
        const answer = highestPaidTypeAnswer(snapshot());
        // Pediatrics has 3 employers: below the median tier, never ranked.
        expect(answer).not.toContain('Pediatrics');
        expect(answer).toMatch(/Dermatology has the highest median advertised pay at \$[\d,]+ across 6 employers/);
        expect(answer).toContain('Family Practice');
        expect(answer).toContain(OCCUPATION_WAGES.nurseAnesthetists.formatted);
        expect(publishedByMedian(snapshot().specialties).map((r) => r.scope)).toEqual(['Dermatology', 'Family Practice']);
        // Without live data: no ranking, the CRNA note still cites BLS.
        expect(highestPaidTypeAnswer(null)).toContain('no ranking is published');
    });

    it('answers PA or NP from the same BLS release, with the state count it computes', () => {
        const answer = paOrNpAnswer();
        expect(answer).toContain('$135,880');
        expect(answer).toContain('$132,300');
        expect(answer).toContain(`$${((BLS_NATIONAL.pa.annualMedian.value as number) - (BLS_NATIONAL.np.annualMedian.value as number)).toLocaleString('en-US')}`);
        expect(answer).toContain(`higher in ${statesWhereNpMedianTopsPa().length} of the 50 states and DC`);
    });

    it('answers the $200,000 question from BLS, and adds the employer share only with live data', () => {
        expect(twoHundredKAnswer(null)).toContain('$174,420');
        expect(twoHundredKAnswer(null)).not.toContain('employers that disclose pay');
        expect(twoHundredKAnswer(snapshot())).toContain('4 of the 40 employers that disclose pay in live postings');
    });

    it('leads the page with a 40 to 60 word answer built from the BLS rows', () => {
        // Arrange
        const [high] = topStatesByMedian(1);
        const [low] = bottomStatesByMedian(1);

        // Act
        const lead = salaryLeadAnswer();
        const words = lead.trim().split(/\s+/).length;

        // Assert
        expect(words).toBeGreaterThanOrEqual(40);
        expect(words).toBeLessThanOrEqual(60);
        expect(lead).toMatch(/^The median nurse practitioner salary is /);
        for (const figure of [
            STAT_SOURCES.npMedianWageBls.formatted,
            formatBlsHourly(BLS_NATIONAL.np.hourlyMedian),
            STAT_SOURCES.salaryPercentile10.formatted,
            STAT_SOURCES.salaryPercentile90.formatted,
            `${formatBlsDollars(low.annualMedian)} in ${low.state}`,
            `${formatBlsDollars(high.annualMedian)} in ${high.state}`,
        ]) {
            expect(lead).toContain(figure);
        }
        expect(lead).not.toMatch(BANNED);
    });

    it('answers the hourly, mean and starting pay questions from the same release', () => {
        const hourly = hourlyAnswer();
        expect(hourly).toContain(`${formatBlsHourly(BLS_NATIONAL.np.hourlyMedian)} in May 2025`);
        const ranked = Object.values(BLS_STATE_WAGES)
            .filter((row) => row.hourlyMedian.value !== null)
            .sort((a, b) => (b.hourlyMedian.value as number) - (a.hourlyMedian.value as number));
        expect(hourly).toContain(`${formatBlsHourly(ranked[0].hourlyMedian)} in ${ranked[0].state}`);
        expect(hourly).toContain(`${formatBlsHourly(ranked[ranked.length - 1].hourlyMedian)} an hour in ${ranked[ranked.length - 1].state}`);

        // The mean is named as the mean, beside the median, never as the median.
        const mean = meanAnswer();
        expect(mean).toMatch(/^No\. /);
        expect(mean).toContain(`the mean annual wage for nurse practitioners was ${formatBlsDollars(BLS_NATIONAL.np.annualMean)}`);
        expect(mean).toContain(`the median was ${formatBlsDollars(BLS_NATIONAL.np.annualMedian)}`);

        // Starting pay: BLS has no experience breakdown, so without live data the answer says so and prints no posted figure.
        expect(startingPayAnswer(null)).toContain('BLS does not publish NP wages by years of experience');
        expect(startingPayAnswer(null)).toContain('no advertised figure is published');
    });

    it('prints the new-grad advertised median only when the engine publishes it, with its employer count', () => {
        // Arrange
        const withNewGrad = {
            ...snapshot(),
            experience: [scopeRow({ scopeType: 'experience', scope: 'New-grad friendly roles', summary: summarizeScope('g', rows(7, 100_000)) })],
        };
        const tooFew = {
            ...snapshot(),
            experience: [scopeRow({ scopeType: 'experience', scope: 'New-grad friendly roles', summary: summarizeScope('t', rows(3, 100_000)) })],
        };

        // Act
        const published = startingPayAnswer(withNewGrad);
        const withheld = startingPayAnswer(tooFew);

        // Assert
        expect(published).toMatch(/postings marked new-grad friendly advertise a median of \$[\d,]+ across 7 employers/);
        expect(withheld).not.toContain('advertise a median of');
        expect(withheld).toContain('no advertised figure is published');
    });

    it('names the highest paying state from the BLS rows', () => {
        const [first] = topStatesByMedian(1);
        const faq = buildHubFaqs(null).find((f) => f.q.includes('highest paying state'));
        expect(faq?.a).toContain(`${first.state} had the highest median annual wage`);
        expect(buildHubFaqs(null).find((f) => f.q.includes('RN or NP'))?.a).toContain('$97,550');
    });

    it('rank audit B6: the per-hour answer prints the national and state hourly medians generated from the BLS rows', () => {
        const ranked = Object.values(BLS_STATE_WAGES)
            .filter((row) => row.hourlyMedian.value !== null)
            .sort((a, b) => (b.hourlyMedian.value as number) - (a.hourlyMedian.value as number));
        const high = ranked[0];
        const low = ranked[ranked.length - 1];
        expect(ranked.length).toBe(51);
        expect(hourlyLeadAnswer()).toBe(
            `The median hourly wage for nurse practitioners was ${formatBlsHourly(BLS_NATIONAL.np.hourlyMedian)} in May 2025, according to the Bureau of Labor Statistics. `
            + `State medians range from ${formatBlsHourly(low.hourlyMedian)} an hour in ${low.state} to ${formatBlsHourly(high.hourlyMedian)} in ${high.state}.`,
        );
        // The national figure is the cited median wage's hourly form in the same release.
        expect(BLS_NATIONAL.np.annualMedian.value).toBe(Number(STAT_SOURCES.npMedianWageBls.value));
        expect(hourlyLeadAnswer()).not.toMatch(BANNED);
    });

    it('rank audit B6: the hub renders the answer under a "Salary per Hour" heading near the top', () => {
        const page = readCode('app/salary-guide/page.tsx');
        const heading = page.indexOf('{brand.niche.long} Salary per Hour</h2>');
        expect(heading).toBeGreaterThan(-1);
        // Before the state table section, right under the yearly quick answer.
        expect(heading).toBeLessThan(page.indexOf('id="salary-by-state"'));
        expect(heading).toBeGreaterThan(page.indexOf('Make a Year?</h2>'));
        expect(page.slice(heading, heading + 400)).toContain('{hourlyLeadAnswer()}');
    });
});
