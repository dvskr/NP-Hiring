/**
 * lib/salary-guide-hub-faq.ts: the /salary-guide FAQ, one array that feeds
 * both the visible accordion and the FAQPage JSON-LD (salary build 2026-11,
 * spec Item 2).
 *
 * Every answer comes from a cited figure or from the one salary engine:
 *   - BLS OEWS May 2025 (STAT_SOURCES, lib/salary-guide-bls-states.ts,
 *     OCCUPATION_WAGES), always with its source and vintage;
 *   - the NP Pay Report snapshot (lib/reports/np-pay.ts), always with its
 *     employer count, and only for scopes the engine publishes.
 * Without a snapshot (a build with no database) the answers fall back to
 * the BLS sentences alone; they never print a posted figure they cannot
 * back. No answer says what nurse practitioners "earn", none says
 * "average", and none carries a dash.
 */
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { OCCUPATION_WAGES } from '@/lib/salary-guide-occupation-wages';
import {
    BLS_NATIONAL,
    BLS_OEWS_REFERENCE_PERIOD,
    BLS_STATE_WAGES,
    blsNpPaStateRows,
    blsStatesByMedianDesc,
    bottomStatesByMedian,
    formatBlsDollars,
    formatBlsHourly,
    topStatesByMedian,
    type BlsStateWage,
} from '@/lib/salary-guide-bls-states';
import { BENCHMARK_MIN_EMPLOYERS } from '@/components/tools/benchmark-model';
import { usd, type NpPayScopeRow, type NpPaySnapshot } from '@/lib/reports/np-pay-model';
import { joinWithAnd } from '@/lib/display-text';

export interface HubFaq {
    q: string;
    a: string;
}

const NP = brand.niche.short;
const NP_PLURAL = `${brand.niche.descriptor}s`;
const BLS_NP_SOURCE = STAT_SOURCES.npMedianWageBls.source;
const NATIONAL = formatBlsDollars(BLS_NATIONAL.np.annualMedian);

/** Scopes the engine published (the median tier or above), highest median first. */
export function publishedByMedian(rows: readonly NpPayScopeRow[]): NpPayScopeRow[] {
    return rows
        .filter((row): row is NpPayScopeRow & { median: number; employers: number } => row.median !== null && row.employers !== null)
        .sort((a, b) => (b.median as number) - (a.median as number));
}

function employersClause(row: NpPayScopeRow): string {
    return `${row.employers} ${row.employers === 1 ? 'employer' : 'employers'}`;
}

/**
 * The first paragraph under the /salary-guide H1: a self-contained answer
 * to "nurse practitioner salary" of 40 to 60 words, the passage answer
 * engines lift. Every figure is from the BLS OEWS release the rest of the
 * page cites: the national median, hourly median and percentiles, and the
 * lowest and highest state medians.
 */
export function salaryLeadAnswer(): string {
    const [high] = topStatesByMedian(1);
    const [low] = bottomStatesByMedian(1);
    const range = high && low
        ? ` State medians run from ${formatBlsDollars(low.annualMedian)} in ${low.state} to ${formatBlsDollars(high.annualMedian)} in ${high.state}.`
        : '';
    return `The median ${brand.niche.descriptor} salary is ${NATIONAL} a year, or ${formatBlsHourly(BLS_NATIONAL.np.hourlyMedian)} an hour, according to the Bureau of Labor Statistics (${BLS_OEWS_REFERENCE_PERIOD}). The lowest paid 10% of ${NP}s made under ${STAT_SOURCES.salaryPercentile10.formatted} and the top 10% over ${STAT_SOURCES.salaryPercentile90.formatted}.${range}`;
}

/** States with a published hourly median, highest first. */
function statesByHourlyDesc(): BlsStateWage[] {
    return Object.values(BLS_STATE_WAGES)
        .filter((row) => row.hourlyMedian.value !== null)
        .sort((a, b) => (b.hourlyMedian.value as number) - (a.hourlyMedian.value as number));
}

export function hourlyAnswer(): string {
    const ranked = statesByHourlyDesc();
    const high = ranked[0];
    const low = ranked[ranked.length - 1];
    const range = high && low && high !== low
        ? ` State medians in the same survey run from ${formatBlsHourly(low.hourlyMedian)} an hour in ${low.state} to ${formatBlsHourly(high.hourlyMedian)} in ${high.state}.`
        : '';
    return `The median hourly wage for ${NP_PLURAL} was ${formatBlsHourly(BLS_NATIONAL.np.hourlyMedian)} in ${BLS_OEWS_REFERENCE_PERIOD}, according to the BLS Occupational Employment and Wage Statistics survey, which puts the median annual wage for the same jobs at ${NATIONAL}.${range}`;
}

/**
 * The answer under the hub's "{Role} Salary per Hour" heading (rank audit
 * 2026-12-04 B6): the national BLS hourly median, then the lowest and
 * highest state hourly medians, every figure generated from the same OEWS
 * release, never typed.
 */
export function hourlyLeadAnswer(): string {
    const ranked = statesByHourlyDesc();
    const high = ranked[0];
    const low = ranked[ranked.length - 1];
    const range = high && low && high !== low
        ? ` State medians range from ${formatBlsHourly(low.hourlyMedian)} an hour in ${low.state} to ${formatBlsHourly(high.hourlyMedian)} in ${high.state}.`
        : '';
    return `The median hourly wage for ${NP_PLURAL} was ${formatBlsHourly(BLS_NATIONAL.np.hourlyMedian)} in ${BLS_OEWS_REFERENCE_PERIOD}, according to the Bureau of Labor Statistics.${range}`;
}

/**
 * The mean beside the median, from the same release. BLS publishes a mean
 * wage as well as the median; this answer names each one for what it is,
 * so the page never presents the median as anything but the median.
 */
export function meanAnswer(): string {
    const mean = BLS_NATIONAL.np.annualMean;
    const median = BLS_NATIONAL.np.annualMedian.value;
    if (mean.value === null || median === null) {
        return `BLS publishes a median annual wage of ${NATIONAL} for ${NP_PLURAL} for ${BLS_OEWS_REFERENCE_PERIOD}. The median is the middle wage, with half of jobs paying more and half paying less.`;
    }
    const relation = mean.value > median ? 'above' : 'below';
    const pull = mean.value > median ? 'the highest wages pull it' : 'the lowest wages pull it';
    return `No. In the BLS ${BLS_OEWS_REFERENCE_PERIOD} survey, the mean annual wage for ${NP_PLURAL} was ${formatBlsDollars(mean)} and the median was ${NATIONAL}. The median is the middle wage, with half of jobs paying more and half paying less. The mean adds every wage and divides by the number of jobs, so ${pull} ${relation} the median.`;
}

/** The engine's experience bucket for roles open to new graduates (EXPERIENCE_GROUPS in lib/reports/np-pay.ts). */
const NEW_GRAD_SCOPE = 'New-grad friendly roles';

export function startingPayAnswer(snapshot: NpPaySnapshot | null): string {
    const bls = `BLS does not publish ${NP} wages by years of experience. In its ${BLS_OEWS_REFERENCE_PERIOD} survey, 10% of ${NP} jobs paid less than ${STAT_SOURCES.salaryPercentile10.formatted} a year and the median was ${NATIONAL}.`;
    const newGrad = snapshot?.experience.find((row) => row.scope === NEW_GRAD_SCOPE);
    if (newGrad && newGrad.median !== null && newGrad.employers !== null) {
        return `${bls} On ${brand.name}, postings marked new-grad friendly advertise a median of ${usd(newGrad.median)} across ${employersClause(newGrad)}, each employer counted once.`;
    }
    return `${bls} Fewer than ${BENCHMARK_MIN_EMPLOYERS} employers disclose pay for new-grad friendly roles in live postings here right now, so no advertised figure is published.`;
}

export function howMuchAnswer(): string {
    const [high] = topStatesByMedian(1);
    const [low] = bottomStatesByMedian(1);
    const range = high && low
        ? ` State medians in the same survey run from ${formatBlsDollars(low.annualMedian)} in ${low.state} to ${formatBlsDollars(high.annualMedian)} in ${high.state}.`
        : '';
    return `The median annual wage for ${NP_PLURAL} was ${NATIONAL} in ${BLS_OEWS_REFERENCE_PERIOD}, according to federal wage data (${BLS_NP_SOURCE}). The 10th percentile wage was ${STAT_SOURCES.salaryPercentile10.formatted} and the 90th percentile wage was ${STAT_SOURCES.salaryPercentile90.formatted}.${range} Individual offers move with setting, specialty and location.`;
}

export function highestPayingStateAnswer(): string {
    const [first, second, third] = topStatesByMedian(3);
    if (!first || !second || !third) {
        return `The BLS ${BLS_OEWS_REFERENCE_PERIOD} survey publishes a median annual wage for ${NP_PLURAL} in each state, and the national median was ${NATIONAL}.`;
    }
    return `In the BLS ${BLS_OEWS_REFERENCE_PERIOD} survey, ${first.state} had the highest median annual wage for ${NP_PLURAL} at ${formatBlsDollars(first.annualMedian)}, followed by ${second.state} (${formatBlsDollars(second.annualMedian)}) and ${third.state} (${formatBlsDollars(third.annualMedian)}). The national median was ${NATIONAL}.`;
}

export function highestPaidTypeAnswer(snapshot: NpPaySnapshot | null): string {
    const crna = `Nurse anesthetists are a separate APRN role, not ${NP_PLURAL}: their median annual wage was ${OCCUPATION_WAGES.nurseAnesthetists.formatted} (${OCCUPATION_WAGES.nurseAnesthetists.source}).`;
    const ranked = snapshot ? publishedByMedian(snapshot.specialties) : [];
    if (ranked.length >= 2) {
        const [first, second] = ranked;
        return `BLS does not publish ${NP} wages by specialty. On ${brand.name}, among specialties where at least ${BENCHMARK_MIN_EMPLOYERS} employers disclose pay in live postings, ${first.scope} has the highest median advertised pay at ${usd(first.median as number)} across ${employersClause(first)}, followed by ${second.scope} at ${usd(second.median as number)} across ${employersClause(second)}. ${crna}`;
    }
    return `BLS does not publish ${NP} wages by specialty, and fewer than ${BENCHMARK_MIN_EMPLOYERS} employers disclose pay for most specialties in live postings here right now, so no ranking is published. ${crna}`;
}

/** States where the BLS NP median was above the PA median, counted from the same release. */
export function statesWhereNpMedianTopsPa(): string[] {
    return blsNpPaStateRows().filter((row) => row.higher === 'np').map((row) => row.state);
}

export function paOrNpAnswer(): string {
    const pa = BLS_NATIONAL.pa.annualMedian.value;
    const np = BLS_NATIONAL.np.annualMedian.value;
    if (pa === null || np === null) return `BLS publishes both occupations' wages each year; see the side by side comparison on ${brand.name}.`;
    const higher = pa > np ? 'physician assistants' : NP_PLURAL;
    const npStates = statesWhereNpMedianTopsPa().length;
    return `In the BLS ${BLS_OEWS_REFERENCE_PERIOD} survey, the median annual wage was ${formatBlsDollars(BLS_NATIONAL.pa.annualMedian)} for physician assistants and ${NATIONAL} for ${NP_PLURAL}, so ${higher} were ahead by ${usd(Math.abs(pa - np))} nationally. By state the order changes: the ${NP} median was higher in ${npStates} of the 50 states and DC. The NP vs PA guide compares training, practice authority and pay side by side.`;
}

export function twoHundredKAnswer(snapshot: NpPaySnapshot | null): string {
    const above = blsStatesByMedianDesc().filter((row) => row.annualP90.value !== null && row.annualP90.value >= 200_000);
    const states = above.length > 0
        ? ` In ${above.length} ${above.length === 1 ? 'state' : 'states'} the 90th percentile wage reached $200,000 or more: ${joinWithAnd(above.map((row) => row.state))}.`
        : '';
    const share = snapshot?.atOrAbove200k;
    const posted = share
        ? ` On ${brand.name}, ${share.employers} of the ${share.of} employers that disclose pay in live postings advertise a median of $200,000 or more (each employer counted once).`
        : '';
    return `Yes, though it is uncommon. The BLS 90th percentile wage for ${NP_PLURAL} was ${STAT_SOURCES.salaryPercentile90.formatted} nationally in ${BLS_OEWS_REFERENCE_PERIOD}, so fewer than one in ten ${NP} jobs paid $200,000 or more.${states}${posted}`;
}

export function rnOrNpAnswer(): string {
    return `In the BLS ${BLS_OEWS_REFERENCE_PERIOD} survey, the median annual wage was ${formatBlsDollars(BLS_NATIONAL.rn.annualMedian)} for registered nurses and ${NATIONAL} for ${NP_PLURAL}. Every ${NP} holds a registered nurse license plus a graduate degree and a national certification in a population focus.`;
}

export function telehealthAnswer(snapshot: NpPaySnapshot | null): string {
    const remote = snapshot?.workModes.find((row) => row.scope === 'Remote');
    const onSite = snapshot?.workModes.find((row) => row.scope === 'On site');
    if (remote?.median != null && onSite?.median != null) {
        const lead = remote.median < onSite.median ? 'On the postings here, remote roles advertise less' : 'Not on the postings here';
        return `${lead}: on ${brand.name}, the median advertised pay is ${usd(remote.median)} for remote postings (${employersClause(remote)}) and ${usd(onSite.median)} for on-site postings (${employersClause(onSite)}). Telehealth roles also differ on licensure cost across states and on patient volume, so compare whole offers.`;
    }
    return `There is no reliable comparison yet: fewer than ${BENCHMARK_MIN_EMPLOYERS} employers disclose pay for remote or on-site roles in live postings here. Telehealth roles also differ on licensure cost across states and on patient volume, so compare whole offers.`;
}

export function increaseAnswer(): string {
    return `The levers that move pay are the state you practice in (the BLS table on this page shows how far state medians differ), the specialty and setting, the employment structure, and negotiation. Practice authority matters too: Full Practice states open independent, contract and telehealth work, though several first require a transition period. Model private practice against your own visit volume and overhead, consider rural and underserved roles for loan repayment, and negotiate the whole package.`;
}

export function travelAnswer(): string {
    return `Travel and locum tenens work is quoted as an hourly or weekly rate plus stipends rather than a salary, so it is not directly comparable to a permanent offer: the rate has to cover the health coverage, malpractice, retirement and unpaid downtime a permanent job absorbs. Hourly and weekly rates are left out of every pay figure on this page for that reason. The 1099 vs W-2 comparison works out the rate a contract has to clear to match a salaried package.`;
}

/** The hub FAQ, in display order. */
export function buildHubFaqs(snapshot: NpPaySnapshot | null): HubFaq[] {
    return [
        { q: `How much do ${NP_PLURAL} make?`, a: howMuchAnswer() },
        { q: `How much do ${NP_PLURAL} make an hour?`, a: hourlyAnswer() },
        { q: `Is the median ${NP} salary the same as the mean?`, a: meanAnswer() },
        { q: `What is the starting salary for a ${brand.niche.descriptor}?`, a: startingPayAnswer(snapshot) },
        { q: `What is the highest paying state for ${NP_PLURAL}?`, a: highestPayingStateAnswer() },
        { q: `What type of ${NP} gets paid the most?`, a: highestPaidTypeAnswer(snapshot) },
        { q: `Which pays more, PA or ${NP}?`, a: paOrNpAnswer() },
        { q: `Can a ${brand.niche.descriptor} make $200,000 a year?`, a: twoHundredKAnswer(snapshot) },
        { q: `What pays more, RN or ${NP}?`, a: rnOrNpAnswer() },
        { q: `Do telehealth ${NP}s make less than in-person?`, a: telehealthAnswer(snapshot) },
        { q: `How can I increase my ${NP} salary?`, a: increaseAnswer() },
        { q: `How much do travel ${NP}s make?`, a: travelAnswer() },
    ];
}
