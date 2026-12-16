/**
 * The choices of a candidate alert (unit X2): the same specialties, states,
 * experience steps and work modes Settings has always offered, so a saved
 * alert reads back as it was saved.
 */
import { CANONICAL_STATE_CODES } from '@/lib/us-states';

export const SPECIALTY_PRESETS: readonly string[] = [
    'ADHD', 'Anxiety/Depression', 'PTSD', 'Addiction',
    'Child & Adolescent', 'Geriatric', 'Eating Disorders',
    'OCD', 'Bipolar', 'Schizophrenia', 'General Adult',
];

export const STATE_CODES: readonly string[] = CANONICAL_STATE_CODES;

export const EXPERIENCE_OPTIONS: readonly { value: string; label: string }[] = [
    { value: '0', label: 'New graduate' },
    { value: '1', label: '1+ years' },
    { value: '3', label: '3+ years' },
    { value: '5', label: '5+ years' },
    { value: '10', label: '10+ years' },
];

export const WORK_MODES: readonly string[] = ['Remote', 'On-site', 'Hybrid', 'Telehealth'];

/** The list with the item added, or taken out if it was there. A new list: the old one is not changed. */
export function toggledIn(list: readonly string[], item: string): string[] {
    return list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];
}

/** The chosen states as a reader scans them: in order, comma separated. */
export function statesSummary(states: readonly string[], none: string): string {
    return states.length === 0 ? none : [...states].sort().join(', ');
}
