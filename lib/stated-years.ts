/**
 * The least experience a posting requires, read from its own text.
 *
 * Read at ingest (lib/job-normalizer.ts) and stored with the posting
 * (minYearsExperience), so the /jobs "Your experience" rows have something to
 * compare with: no source sends the figure in a field of its own, and until
 * 2026-12-01 ingest stored none, so every row of that filter listed every job.
 *
 * A figure is taken only where one sentence or bullet states it as a
 * requirement of the candidate:
 *   - years beside the word experience ("2+ years of inpatient experience"),
 *     or after a minimum word ("at least one year as a ..."), or the form
 *     label "Years of experience: 2";
 *   - from one to ten. A larger figure is a company's history or a patient's
 *     age ("over 30 years of experience", "at least 18 years old").
 * A sentence that speaks of a preference, of the employer's or a team's own
 * years, of pay, benefits, training, a contract's length or years as a
 * registered nurse says nothing about a minimum, and neither does a bullet
 * under a heading of preferences. Where several sentences require a figure
 * the largest is the one a candidate has to have.
 *
 * Pure, and the same on every board: the words are English, not a
 * profession's.
 */

/** A minimum a posting states, and the top of the range where it states one. */
export interface StatedYears {
    readonly min: number;
    readonly max: number | null;
}

/** The largest figure read as a requirement. */
const LARGEST_MINIMUM = 10;

const NUMBER_WORDS: Readonly<Record<string, number>> = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};
const WORDS = Object.keys(NUMBER_WORDS).join('|');
/** "two (2)", "2+", "2-3", "2 to 3", "2 or more", then years. The first group is the figure, the second the top of a range. */
const YEARS =
    `(\\d{1,2}|${WORDS})\\s*(?:\\(\\s*\\d{1,2}\\s*\\+?\\s*\\)\\s*)?(?:\\+|plus\\b|or more\\b)?\\s*` +
    `(?:(?:-|\\u2013|to)\\s*(\\d{1,2}|${WORDS})\\s*\\+?\\s*)?(?:or more\\s+)?(?:years?|yrs?)\\b`;
/** Up to five words between the years and the word experience ("years of recent acute care nursing experience"). */
const THEN_EXPERIENCE = `(?:['\\u2019]s?)?\\s+(?:of\\s+)?(?:[a-z0-9/&,()-]+\\s+){0,5}?experience\\b`;
const REQUIRING = '(?:minimum|min\\.?|at\\s+least|requires?|required|must\\s+have|must\\s+possess|no\\s+less\\s+than)';

const PATTERNS: readonly RegExp[] = [
    // A minimum word right before the figure.
    new RegExp(`\\b${REQUIRING}\\s*:?\\s*(?:of\\s+)?(?:an?\\s+)?${YEARS}`, 'gi'),
    // The figure with the word experience after it.
    new RegExp(`\\b${YEARS}${THEN_EXPERIENCE}`, 'gi'),
    // "Years of experience: 2 years", "Experience: 2 years", "Experience required: 2+ years".
    new RegExp(`\\b(?:years?\\s+of\\s+experience|(?:work\\s+)?experience(?:\\s+(?:level|required|needed))?)\\s*:\\s*${YEARS}`, 'gi'),
    // "Years of experience: 2".
    /\byears?\s+of\s+experience(?:\s+(?:required|needed))?\s*:\s*(\d{1,2})\b/gi,
];

/** What a statement says around the figure that makes it a wish and not a requirement. */
const A_PREFERENCE = /\b(?:preferred|preferably|prefer|prefers|desired|desirable|a plus|ideal|ideally|nice to have|advantage|asset|encouraged)\b/i;
const SAYS_REQUIRED = /\b(?:required|requires|require|must)\b/i;
/** The employer's or a team's own years, a patient's or an applicant's age, a benefit, a driving record. */
const NOT_THE_CANDIDATES =
    /\byears?\s+(?:old|of\s+age|in\s+business|running|ago)\b|\b(?:aged?|ages|combined|collective|collectively|founded|established|celebrat\w*|history|heritage|anniversary|trusted|loan|repay\w*|reimburse\w*|retirement|401|pension|vest|vesting|vested|accru\w*|pto|vacation|retention|commit\w*|driver\S*|driving)\b|\b(?:our|we|we've|we’ve)\s+(?:\w+\s+){0,3}(?:has|have|brings?|with)\b|\bwith\s+over\b|\bfor\s+(?:over|more than|nearly|almost)\b/i;
/** Right after the years: a span that is no experience, or experience in another licence. */
const A_SPAN_OF_SOMETHING_ELSE =
    /^\W{0,3}(?:of\s+)?(?:[a-z-]+\s+){0,2}?(?:training|residency|fellowship|program|degree|school|schooling|college|coursework|curriculum|study|education|term|contract|service|employment|tenure)\b|\b(?:as\s+an?\s+rn|as\s+an?\s+registered\s+nurse|rn\s+experience|registered\s+nurse\s+experience|nursing\s+experience|bedside)\b/i;
/** Right before the figure: a window, a ceiling, or a comparison, not a floor. */
const NO_FLOOR = /\b(?:past|last|previous|within|next|first|every|each|less than|fewer than|under|up to|exceed|after)\s+(?:the\s+)?(?:\w+\s+)?$/i;

/** A statement that ends in a heading of preferences, or in any other heading. */
const PREFERENCES_HEADING = /\b(?:preferred|desired|nice to have|bonus|ideal)(?:\s+[a-z/&]+){0,3}\s*:?\s*$/i;
const OTHER_HEADING =
    /\b(?:required|requirements?|minimum|basic|mandatory|essential|responsibilities|duties|benefits|compensation|about us|overview|licens\w+|certifications?|education)(?:\s+[a-z/&]+){0,3}\s*:?\s*$/i;

const value = (text: string): number => NUMBER_WORDS[text.toLowerCase()] ?? parseInt(text, 10);

/** Sentences and bullets: a figure is read beside the words of its own one only. */
function statements(text: string): string[] {
    return text
        .replace(/<[^>]+>/g, '\n')
        .split(/[\n\r•·;]+|(?<=[a-z0-9)%])[.!?](?:\s+|$)|\s[-*–—]\s/i)
        .map((part) => part.trim())
        .filter((part) => part.length > 0);
}

const HOLDS_A_FIGURE = new RegExp(`\\d|\\b(?:${WORDS})\\b`, 'i');
const AROUND = 70;
const JUST_AFTER = 45;

/** Every figure one statement requires. */
function required(statement: string): StatedYears[] {
    if (!HOLDS_A_FIGURE.test(statement)) return [];
    const out: StatedYears[] = [];
    for (const pattern of PATTERNS) {
        for (const match of statement.matchAll(pattern)) {
            const at = match.index ?? 0;
            const near = statement.slice(Math.max(0, at - AROUND), at + match[0].length + AROUND);
            const yearsAt = match[0].search(/(?:years?|yrs?)\b/i);
            const after = statement.slice(at + Math.max(0, yearsAt), at + match[0].length + JUST_AFTER).replace(/^(?:years?|yrs?)(?:['’]s?)?/i, '');
            if (NO_FLOOR.test(statement.slice(Math.max(0, at - 30), at))) continue;
            if (NOT_THE_CANDIDATES.test(near)) continue;
            if (A_SPAN_OF_SOMETHING_ELSE.test(after)) continue;
            if (A_PREFERENCE.test(near) && !SAYS_REQUIRED.test(near)) continue;
            const min = value(match[1]);
            const top = match[2] === undefined ? null : value(match[2]);
            if (!Number.isFinite(min) || min < 1 || min > LARGEST_MINIMUM) continue;
            out.push({ min, max: top !== null && top > min && top <= LARGEST_MINIMUM * 2 ? top : null });
        }
    }
    return out;
}

/** The least experience the text requires, or null where it requires none it states. */
export function statedMinimumYears(text: string | null | undefined): StatedYears | null {
    if (!text) return null;
    let underPreferences = false;
    const found: StatedYears[] = [];
    for (const statement of statements(text)) {
        if (!underPreferences) found.push(...required(statement));
        if (PREFERENCES_HEADING.test(statement)) underPreferences = true;
        else if (OTHER_HEADING.test(statement)) underPreferences = false;
    }
    if (found.length === 0) return null;
    return found.reduce((most, next) => (next.min > most.min ? next : most));
}
