/**
 * The job title as a person reads it.
 *
 * WHY THIS EXISTS. A job title is DATA, and feeds send it the way their own
 * systems print it. Some of that is plumbing, not a title:
 *   - a locum feed puts its breadcrumb in front and its own suffixes behind:
 *     "NP / Oncology / New York / Locum tenens / Locums NP/PA-Oncology Job in
 *     New York Job";
 *   - many applicant tracking systems join phrases with spaced hyphens, pipes
 *     or bullets: "Physician Assistant - Neurosurgery - Rotating";
 *   - some glue an acronym to the next word with a hyphen: "NP/PA-Oncology".
 * The stored title stays exactly as it arrived, because relevance matching,
 * dedupe and slugs read it. This function runs only where a title is SHOWN:
 * job cards, the job page and its metadata, JSON-LD, emails, OG images and
 * feeds. The card already shows the location, so a "Job in <place>" tail adds
 * nothing there.
 *
 * WHY NO IMPORTS. The same file ships byte for byte in every code base that
 * prints these titles, with the same fixture test beside it
 * (tests/lib/display-job-title.test.ts), so every site prints a title the same
 * way. It runs in client components too, so it uses no regex lookbehind
 * (older Safari throws on it). The vocabularies are regular expressions, not
 * strings: a matcher is not copy, and the engine's lexicon sweeps read strings.
 *
 * SAFETY. Never fewer than two words and never without the role. When the
 * real title after a breadcrumb is too thin ("CRNA", "Emergency Medicine"),
 * the breadcrumb's own profession and specialty name the role; when that
 * still falls short, the original is returned with only its separators
 * rewritten. Credentials (PA-C, PMHNP-BC, CCC-SLP, BCBA-D) and hyphenated
 * words (Full-Time, Follow-Up, Child-Adolescent) are never split.
 */

const US_STATE_NAMES = [
    'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
    'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois',
    'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland',
    'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana',
    'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York',
    'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania',
    'Puerto Rico', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas',
    'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
];

const US_STATE_CODES = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN',
    'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH',
    'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'PR', 'RI', 'SC', 'SD', 'TN', 'TX',
    'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];

const STATE_NAME_SET = new Set(US_STATE_NAMES.map((name) => name.toLowerCase()));

/** A breadcrumb segment that is the feed's profession code, matched as a whole segment. */
const BREADCRUMB_PROFESSION = /^(?:np|pa|crna|cnm|cns|fnp|pmhnp|aprn|slp|bcba|lcsw|physician|psychologist|psy\.?d|speech language pathologist|np or pa|pa or np|np\/pa|pa\/np)$/i;

/** A breadcrumb segment that is the feed's job type, matched as a whole segment. */
const BREADCRUMB_JOB_TYPE = /^(?:permanent|locum tenens|locums?|locums? or permanent|locums? to perm(?:anent)?|temp to perm|per diem|prn|contract|travel|full[- ]time|part[- ]time)$/i;

/** A slash with a space on at least one side splits breadcrumb segments; "NP/PA" stays whole. */
const BREADCRUMB_SPLIT = /(\s+\/\s*|\s*\/\s+)/;

function escapeForRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** "Indiana", "IN", "Fayetteville, North Carolina", "Boston, MA", "Cedar Rapids IA". */
const PLACE = '(?:(?:[A-Z][\\w.\'-]*\\s+){0,3}?[A-Z][\\w.\'-]*,?\\s+)?(?:'
    + [...US_STATE_NAMES].sort((a, b) => b.length - a.length).map(escapeForRegExp).join('|')
    + '|' + US_STATE_CODES.join('|') + ')';

const JOB_WORD = '(?:Job|JOB|job)s?';
const TRAILING_JOB = new RegExp(`\\s+${JOB_WORD}\\s*$`);
const TRAILING_JOB_PLACE = new RegExp(`\\s+${JOB_WORD}\\s+(?:in|near|IN|NEAR)\\s+${PLACE}\\s*$`);

const URL_PATTERN = /(?:https?:\/\/|www\.)\S*/gi;

/**
 * A dash between two amounts, days, dates or times is a range: "$20 - $25",
 * "$210/hr - $220/hr", "7:00am - 7:00pm", "12/28/2026 - 1/31/2027". Both sides
 * must be the same kind: in "Team 3 - $2,000" and "$1680 - 8hr day" the dash
 * is a separator.
 */
const RANGE_DASH = '(?:\\s+-{1,2}\\s*|\\s*-{1,2}\\s+|\\s*[\\u2012-\\u2015\\u2212]\\s*)';
const RANGE_UNIT = '(?:\\s?(?:[kK]|am|pm|AM|PM|a\\.m\\.|p\\.m\\.)|\\/\\s?(?:hr|hour|wk|week|yr|year|day|visit|session|shift)s?)?';
const NUMBER_RANGE = new RegExp(
    `((?:\\$\\s?)?\\d[\\d,.:]*(?:\\/\\d+)*${RANGE_UNIT}\\+?)${RANGE_DASH}(?=(\\$?)\\s?\\d)`,
    'g',
);
const DAY = '(?:Mon|Tues?|Wed|Thu(?:rs?)?|Fri|Sat|Sun)(?:day)?';
const DAY_RANGE = new RegExp(`\\b(${DAY})${RANGE_DASH}(?=${DAY}\\b)`, 'gi');

/**
 * An acronym or roman numeral glued by a hyphen to a Capitalized word of three
 * or more letters ("NP/PA-Oncology", "II-Outpatient", "CRNA-Modesto"). The
 * right side must be Capitalized, so PA-C, PMHNP-BC, CCC-SLP and BCBA-D never
 * match. Groups: lead character, acronym, word.
 */
const GLUED_ACRONYM = /(^|[\s(/,-])((?:[A-Z]{2,}[A-Z0-9]*|I{1,3}|IV|VI{0,3})(?:\/[A-Z]{2,}[A-Z0-9]*)*)-([A-Z][a-z]{2,})(?=[^A-Za-z]|$)/g;

/** "CRNA-Only", "NHSC-Approved", "SLP-Assistant": the hyphen makes one word. */
const GLUED_WORD_KEEP = /^(?:only|based|approved|certified|owned|led|focused|friendly|trained|eligible|specific|related|assistants?|aides?|credentialed|licensed|required|preferred|guided|like|style|wide|compliant|driven|funded|supported|accredited|registered|verified|ready|level|bound|free|run|centered|informed)$/i;

/** "OB-Gyn", "GYN-Oncology", "GI-Hospitalist", "MEDI-Weightloss", "OR-First Assist": a field or a name. */
const GLUED_ACRONYM_KEEP = /^(?:OB|GYN|GI|ENT|MEDI|HEM|ONC|OR)$/;

/** Place names that are a doubled word and must stay doubled. */
const DOUBLED_PLACE_NAME = /^(?:walla|sing|pago|bora|baden)$/i;

/**
 * Role acronyms, matched case-sensitively so "do" in prose never counts. PT,
 * OT, BT, DO, LP and CF are left out: in a title they more often mean part
 * time, a location or a word than a role.
 */
const ROLE_ACRONYM = /(?:^|[^A-Za-z])(?:NP|PA|APP|APC|APN|APRN|ARNP|CRNA|SRNA|CNM|CNS|FNP|AGNP|AGPCNP|AGACNP|ACNP|ANP|PNP|NNP|WHNP|PMHNP|DNP|RN|LPN|LVN|MD|BCBA|BCaBA|RBT|SLP|SLPA|CCC|CFY|LCSW|LICSW|LMSW|LSW|LPC|LPCC|LCPC|LMHC|LMFT|MFT|AMFT|ACSW|LCMHC|LCMHCA|LCADC|CADC|LADC|LAC|LCAS|LCASA|QMHP|PsyD|Psy\.D|PhD|OTR|COTA|PTA|MSW|CSW|MFTC|SWC|LPCA|LPCI|LMHCA|CMHC|LCPCA|LGPC|LLPC|LCDC|CAADC|CASAC|MHT|QBA|BCAT)s?(?:[^A-Za-z]|$)/;

/** Role nouns, in any case. */
const ROLE_WORD = /\b(?:practitioners?|assistants?|associates?|anesthetists?|anesthesiologists?|anesthesia|nurses?|therapists?|counsel+ors?|clinicians?|psychologists?|psychiatrists?|physicians?|providers?|pathologists?|speech|workers?|analysts?|technicians?|techs?|specialists?|midwi(?:fe|ves)|hospitalists?|nocturnists?|intensivists?|doctors?|surgeons?|coordinators?|directors?|managers?|supervisors?|leads?|instructors?|faculty|professors?|educators?|consultants?|interventionists?|trainers?|aides?|paraprofessionals?|psychotherapists?|advocates?|coaches?|interns?|fellows?|residents?|scientists?|researchers?|administrators?|officers?|chiefs?|mentors?|tutors?|teachers?|evaluators?|liaisons?|navigators?|audiologists?|dietitians?|pharmacists?|staff|mid-?levels?|injectors?|examiners?)\b/i;

function hasRole(text: string): boolean {
    return ROLE_ACRONYM.test(text) || ROLE_WORD.test(text);
}

function wordCount(text: string): number {
    return text.split(/[\s/]+/).filter((word) => /[A-Za-z0-9]/.test(word)).length;
}

/** Whitespace runs become one space; the ends are trimmed. */
function collapseSpaces(text: string): string {
    return text.replace(/\s+/g, ' ').trim();
}

/**
 * Separators left dangling at either end after a cut. Keeps a closing ")" "!"
 * "?" "." at the end. A trailing lowercase "and" or "or" is a cut phrase; the
 * capitals "OR" are Oregon ("Portland, OR") and stay.
 */
function trimDanglingEnds(text: string): string {
    return text
        .replace(/^[\s,;:/|.&+-]+/, '')
        .replace(/[\s,;:/|&+-]+$/, '')
        .replace(/\s+(?:and|or)$/, '')
        .trim();
}

/**
 * Every separator between phrases becomes ", ". A dash inside a range of
 * amounts, days or times becomes " to ". A hyphen inside a word is left alone.
 * This is also the whole of the fallback, so a title that cannot be cleaned
 * safely still shows no dash between its phrases.
 */
function rewriteSeparators(text: string): string {
    return text
        // "(Part time --> Full time)".
        .replace(/\s*(?:-+>|=>|\u2192)\s*/g, ' to ')
        .replace(NUMBER_RANGE, (match: string, from: string, toDollar: string) => (
            from.startsWith('$') === (toDollar === '$') ? `${from} to ` : match
        ))
        .replace(DAY_RANGE, '$1 to ')
        // "Full- time", "Part - Time", "Center - Based": a hyphenated word typed
        // with spaces, not a separator.
        .replace(/\b(Full|Part)\s+-\s*(time)\b|\b(Full|Part)\s*-\s+(time)\b/gi, (_match: string, a?: string, b?: string, c?: string, d?: string) => `${a ?? c}-${b ?? d}`)
        .replace(/\b([A-Za-z]+)\s+-\s+(based|only|led|owned|focused|friendly|centered|driven)\b/gi, '$1-$2')
        // Figure, en and em dashes, the horizontal bar and the minus sign: always a separator here.
        .replace(/\s*[\u2012-\u2015\u2212]+\s*/g, ', ')
        // "Unit--NIGHTS", "Therapist -- Remote".
        .replace(/\s*-{2,}\s*/g, ', ')
        // A hyphen with a space on either side ("A - B", "A- B", "A -B"), except a
        // suspended one ("Full- and Part-Time").
        .replace(/\s+-\s*|\s*-\s+(?!(?:and|or|to|&)\s)/g, ', ')
        // Pipes and bullets.
        .replace(/\s*[|\u2022\u00b7]+\s*/g, ', ');
}

/** Removes a feed's own "Job" tail, including "Job in <state>" and "Job near <city, state>". */
function stripFeedSuffixes(text: string): string {
    let out = text;
    for (let i = 0; i < 6; i += 1) {
        const next = out.replace(TRAILING_JOB_PLACE, '').replace(TRAILING_JOB, '');
        if (next === out) break;
        out = next;
    }
    return out;
}

type SegmentKind = 'P' | 'S' | 'J' | 'O';

function segmentKind(segment: string): SegmentKind {
    const key = collapseSpaces(segment);
    if (BREADCRUMB_PROFESSION.test(key)) return 'P';
    if (STATE_NAME_SET.has(key.toLowerCase())) return 'S';
    if (BREADCRUMB_JOB_TYPE.test(key)) return 'J';
    return 'O';
}

interface Breadcrumb {
    /** The segments before the state and the job type: profession codes and the specialty. */
    lead: string[];
    jobType: string;
    /** The real title after the breadcrumb, possibly empty. */
    rest: string;
}

/**
 * A locum feed's breadcrumb: "<Profession> / <Specialty> / <State> / <Job type> /
 * <title>". Recognised by its shape, not by a fixed count: one or two
 * profession codes, then at most one specialty, a state and a job type, with
 * the state or the job type present; or up to three segments followed by a
 * state and then a job type.
 */
function readBreadcrumb(text: string): Breadcrumb | null {
    const parts = text.split(BREADCRUMB_SPLIT);
    const segments = parts.filter((_part, index) => index % 2 === 0);
    if (segments.length < 3) return null;
    const kinds = segments.map(segmentKind).join('');
    let prefixLength = 0;
    const professionLed = /^P{1,2}O?S?J?/.exec(kinds);
    if (professionLed && /[SJ]/.test(professionLed[0]) && professionLed[0].length >= 3) {
        prefixLength = professionLed[0].length;
    } else {
        const stateLed = /^[PO]{0,3}SJ/.exec(kinds);
        if (stateLed) prefixLength = stateLed[0].length;
    }
    if (prefixLength === 0) return null;
    const prefix = segments.slice(0, prefixLength).map(collapseSpaces);
    return {
        lead: prefix.filter((_segment, index) => kinds[index] === 'P' || kinds[index] === 'O'),
        jobType: prefix.find((_segment, index) => kinds[index] === 'J') ?? '',
        rest: parts.slice(prefixLength * 2).join('').trim(),
    };
}

/** Some rows carry the breadcrumb twice; the innermost one is returned with the title after it. */
function stripBreadcrumbs(text: string): { title: string; crumb: Breadcrumb | null } {
    let title = text;
    let crumb: Breadcrumb | null = null;
    for (let pass = 0; pass < 3 && title; pass += 1) {
        const next = readBreadcrumb(title);
        if (!next) break;
        crumb = next;
        title = next.rest;
    }
    return { title, crumb };
}

/** "Surgery - Cardiothoracic" is the feed's "<field> - <subspecialty>": "Cardiothoracic Surgery". */
function specialtyPhrase(segment: string): string {
    const parts = segment.split(/\s+-\s+/);
    return parts.length === 2 ? `${parts[1]} ${parts[0]}` : segment;
}

/**
 * When a breadcrumb's real title is too thin to stand alone ("CRNA", ".",
 * "Emergency Medicine", "Stamford Connecticut"), the breadcrumb's own
 * profession and specialty name the role: "Anesthesiology CRNA",
 * "Physician Assistant, Stamford Connecticut". Nothing is added that the
 * title did not already say.
 */
function titleFromBreadcrumb(crumb: Breadcrumb, rest: string): string {
    const roleSegments = crumb.lead.filter(hasRole);
    const plainSegments = crumb.lead.filter((segment) => !hasRole(segment)).map(specialtyPhrase);
    const spelledOut = roleSegments.filter((segment) => segment.length > 5).sort((a, b) => b.length - a.length);
    let role = spelledOut.length > 0 ? spelledOut[0] : roleSegments.join(' / ');
    if (rest && wordCount(rest) < 2 && hasRole(rest)) role = rest;
    let title = [...plainSegments, role].filter(Boolean).join(' ');
    const restKey = normalisedPhrase(rest);
    if (restKey && !` ${normalisedPhrase(title)} `.includes(` ${restKey} `)) {
        title = /^(?:in|near|at)\s/i.test(rest)
            ? `${title} ${rest.charAt(0).toLowerCase()}${rest.slice(1)}`
            : `${title}, ${rest}`;
    }
    if (wordCount(title) < 2 && crumb.jobType) title = `${title}, ${crumb.jobType}`;
    return title;
}

function splitGluedAcronyms(text: string): string {
    return text.replace(GLUED_ACRONYM, (match: string, lead: string, acronym: string, word: string) => {
        if (GLUED_WORD_KEEP.test(word)) return match;
        if (GLUED_ACRONYM_KEEP.test(acronym.split('/')[0])) return match;
        return `${lead}${acronym}, ${word}`;
    });
}

/** Drops unmatched closing brackets and closes unmatched opening ones. */
function balanceBrackets(text: string): string {
    let depth = 0;
    let out = '';
    for (const char of text) {
        if (char === '(') {
            depth += 1;
        } else if (char === ')') {
            if (depth === 0) continue;
            depth -= 1;
        }
        out += char;
    }
    return out + ')'.repeat(depth);
}

function tidy(text: string): string {
    const spaced = collapseSpaces(text)
        // "Practitioner(PMHNP)" reads as two words.
        .replace(/([A-Za-z])\(/g, '$1 (')
        // "(PMHNP)-Westmount": a bracket glued to the next phrase.
        .replace(/\)-(?=[A-Z][a-z])/g, '), ')
        // Brackets left empty by a cut: "()", "( , )".
        .replace(/\(\s*[,;:.\s-]*\)|\[\s*[,;:.\s-]*\]/g, '')
        // No space or separator just inside a bracket.
        .replace(/([([])[\s,;:]+/g, '$1')
        .replace(/[\s,;:]+([)\]])/g, '$1')
        // "Franklin,TN" and "PNP ,FNP": one space after a comma, none before.
        .replace(/\s+,/g, ',')
        .replace(/,(?=[A-Za-z(])/g, ', ')
        // ", ," and ",," left by a removed phrase.
        .replace(/,(?:\s*,)+/g, ',')
        .replace(/\s+([;:!?])/g, '$1');
    return collapseSpaces(balanceBrackets(trimDanglingEnds(collapseSpaces(spaced))));
}

function normalisedPhrase(text: string): string {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** "Clinical Psychologist, Clinical Psychologist" and "Urgent Care Care" read once. */
function dedupeAdjacent(text: string): string {
    // Split on ", " only: the comma inside "$10,000" is not a separator.
    const phrases = text.split(/\s*,\s+/);
    const kept: string[] = [];
    for (const phrase of phrases) {
        const previous = kept[kept.length - 1];
        const previousKey = previous === undefined ? '' : normalisedPhrase(previous);
        if (previousKey !== '' && previousKey === normalisedPhrase(phrase)) continue;
        kept.push(phrase);
    }
    return kept
        .join(', ')
        .replace(/\b([A-Za-z][\w']*(?:\s+[A-Za-z][\w']*){0,3})(?:\s+\1\b)+/gi, (match: string, phrase: string) => (
            DOUBLED_PLACE_NAME.test(phrase) ? match : phrase
        ));
}

function cleanPhrases(text: string): string {
    return tidy(dedupeAdjacent(tidy(splitGluedAcronyms(rewriteSeparators(text)))));
}

/** At least two words, and the role whenever the original named one. */
function keepsTheRole(original: string, title: string): boolean {
    return wordCount(title) >= 2 && (!hasRole(original) || hasRole(title));
}

/**
 * The title as a job card, a job page, an email or a feed should print it.
 * Pure, dependency free and idempotent: applying it twice changes nothing.
 */
export function displayJobTitle(raw: string): string {
    const original = collapseSpaces(String(raw ?? ''));
    if (!original) return '';

    const unwrapped = stripFeedSuffixes(collapseSpaces(original.replace(URL_PATTERN, '')));
    const { title: rest, crumb } = stripBreadcrumbs(unwrapped);
    let title = cleanPhrases(stripFeedSuffixes(rest));
    if (crumb && !keepsTheRole(original, title)) title = cleanPhrases(titleFromBreadcrumb(crumb, title));
    if (keepsTheRole(original, title)) return title;
    // The safe fallback: the title as it arrived, with only its separators rewritten.
    return tidy(rewriteSeparators(original)) || original;
}
