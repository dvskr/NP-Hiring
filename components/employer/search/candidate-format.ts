/**
 * How a candidate's facts read on a card and a profile (unit T1). Pure.
 */

const EXPERIENCE_STEPS: ReadonlyArray<readonly [number, string]> = [
    [20, '20+ years'],
    [15, '15 to 20 years'],
    [10, '10 to 15 years'],
    [5, '5 to 10 years'],
    [3, '3 to 5 years'],
    [1, '1 to 2 years'],
    [0, 'New graduate'],
];

export function experienceLabel(years: number | null | undefined): string | null {
    if (typeof years !== 'number' || !Number.isFinite(years)) return null;
    return EXPERIENCE_STEPS.find(([floor]) => years >= floor)?.[1] ?? 'New graduate';
}

/**
 * The same fact where it stands without a label beside it (a card in the talent pool, a row of the applicants
 * list): "5 to 10 years of experience", or "New graduate". One wording for a person on every employer screen.
 */
export function experienceLine(years: number | null | undefined): string | null {
    const label = experienceLabel(years);
    if (label === null) return null;
    return /years?$/.test(label) ? `${label} of experience` : label;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** When the person can start, in words, relative to `now`. */
export function availabilityLabel(iso: string | null | undefined, now: Date = new Date()): string | null {
    if (!iso) return null;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;
    if (date <= now) return 'Available now';
    const days = Math.ceil((date.getTime() - now.getTime()) / DAY_MS);
    if (days <= 14) return 'Within 2 weeks';
    if (days <= 30) return 'Within a month';
    if (days <= 90) return 'Within 3 months';
    return `From ${date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
}

export type MatchTier = 'Strong match' | 'Good match' | 'Possible match';

/**
 * An AI match's tier in words. Similarity sits in a narrow band for clinical text, so a raw figure misleads; the
 * order of the list is the ranking.
 */
export function matchTierOf(percent: number | undefined): MatchTier | null {
    if (typeof percent !== 'number' || !Number.isFinite(percent)) return null;
    if (percent >= 65) return 'Strong match';
    if (percent >= 50) return 'Good match';
    return 'Possible match';
}

export function monthYear(iso: string | null | undefined): string | null {
    if (!iso) return null;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

/** The applicant's page for a person who applied to one of the employer's posts. */
export function applicationHref(application: { jobId: string; applicationId: string }): string {
    const query = new URLSearchParams({ jobId: application.jobId, application: application.applicationId });
    return `/employer/applicants?${query.toString()}`;
}
