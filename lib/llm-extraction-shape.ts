/**
 * The shape of what the model extracts from a job description, and the check
 * that makes an answer that shape.
 *
 * The answer is JSON the model wrote. It used to be cast to the result type
 * with no check, and the prompt's own examples invite a list: a posting for
 * adults and children came back as ["Adults", "Children"]. Both writers
 * (the enrich-jobs cron and the inline ingest rescue) copied the value into a
 * text column, and the database client refused the whole write. In the cron
 * the posting was then never stamped and came back on every run. In the
 * rescue the insert was refused, so a posting the rescue was meant to save
 * was not stored.
 *
 * Nothing here reads the network or the database, so a script can use it
 * without loading the model gateway.
 */

export interface LLMExtractResult {
    salary_min?: number;
    salary_max?: number;
    salary_period?: string;
    job_type?: string;
    work_mode?: string;
    city?: string;
    state?: string;
    experience_level?: string;
    clinical_setting?: string;
    patient_population?: string;
    benefits?: string[];
}

/**
 * The longest text a field may hold. A city, a setting or one benefit longer
 * than this is not one: it is a sentence the model copied.
 */
export const MAX_FIELD_CHARS = 120;

/**
 * The most benefits one posting is given. The posting form offers a dozen; a
 * longer list is the model itemizing a paragraph.
 */
export const MAX_BENEFITS = 20;

/** Between the values of a setting or a population, as the job page shows them. */
const LABEL_SEPARATOR = ', ';

/** A control character, or space of any kind, and whatever run of them follows. */
const CONTROL_OR_SPACE_RUN = /[\s\u0000-\u001f\u007f]+/g;

/** A number written out in digits, with or without a decimal part. */
const PLAIN_NUMBER = /^\d+(\.\d+)?$/;

/**
 * A value as one line of text, when it is text with something in it and of
 * a believable length. A control character or a run of space becomes one
 * space: these are labels shown on a line, and the database refuses a text
 * with a NUL in it, which would refuse the posting's whole write.
 */
function textOf(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const text = value.replace(CONTROL_OR_SPACE_RUN, ' ').trim();
    return text.length > 0 && text.length <= MAX_FIELD_CHARS ? text : undefined;
}

/** The texts in one value or a list of them: trimmed, in the order given, each once whatever its capitals. */
function textsOf(value: unknown): string[] {
    const seen = new Set<string>();
    const texts: string[] = [];
    for (const item of Array.isArray(value) ? value : [value]) {
        const text = textOf(item);
        if (text === undefined || seen.has(text.toLowerCase())) continue;
        seen.add(text.toLowerCase());
        texts.push(text);
    }
    return texts;
}

/**
 * A field that holds one value: text, or a list of exactly one text. Several
 * values are dropped, because picking one of them would be a guess.
 */
function oneValue(value: unknown): string | undefined {
    if (!Array.isArray(value)) return textOf(value);
    return value.length === 1 ? textOf(value[0]) : undefined;
}

/**
 * The text stored for a clinical setting or a patient population, which may
 * honestly be several: one value as it is, a list as its distinct values
 * joined with a comma and a space ("Adults, Children"). When the list would
 * run longer than a field may be, the whole values that fit are kept.
 * Undefined when there is no text in the answer.
 */
export function joinedLabels(answer: unknown): string | undefined {
    let joined = '';
    for (const text of textsOf(answer)) {
        const next = joined === '' ? text : joined + LABEL_SEPARATOR + text;
        if (next.length > MAX_FIELD_CHARS) break;
        joined = next;
    }
    return joined === '' ? undefined : joined;
}

/**
 * A finite number, or text that is one written out in digits once a dollar
 * sign, commas and spaces are set aside ("$165,000"), or a list of exactly
 * one of those. Words, a sign, an exponent or a hexadecimal figure are not
 * read: the model was asked for a number, and reading "1e5" or "0x10" as
 * one would be this code's guess.
 */
function numberOf(value: unknown): number | undefined {
    if (Array.isArray(value)) return value.length === 1 && !Array.isArray(value[0]) ? numberOf(value[0]) : undefined;
    if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
    if (typeof value !== 'string') return undefined;
    const digits = value.replace(/[$,\s]/g, '');
    return PLAIN_NUMBER.test(digits) ? Number(digits) : undefined;
}

/**
 * The texts of a benefits list, no more than a posting is given. One text is
 * a list of one. Undefined when there are none.
 */
function benefitsOf(value: unknown): string[] | undefined {
    if (!Array.isArray(value) && typeof value !== 'string') return undefined;
    const texts = textsOf(value).slice(0, MAX_BENEFITS);
    return texts.length > 0 ? texts : undefined;
}

/** True when a figure was stated (it is there, and not null) and could not be read. */
function statedAndUnread(stated: unknown, read: number | undefined): boolean {
    return stated !== undefined && stated !== null && read === undefined;
}

/**
 * The model's answer as LLMExtractResult says it is. A field of the wrong
 * kind is dropped and never passed on, and so is a field this type does not
 * name. An answer that is no object is "nothing found".
 *
 * Whether a salary pair is a sound one (its bounds, its width, a maximum
 * without a minimum) is not decided here: that is withSoundSalaryPair in
 * lib/llm-enrichment.ts, which runs on what this returns.
 */
export function conformExtraction(answer: unknown): LLMExtractResult {
    if (answer === null || typeof answer !== 'object' || Array.isArray(answer)) return {};
    const given = answer as Record<string, unknown>;
    // A salary figure that is stated and cannot be read takes the pair and
    // its period with it. Dropping only that side would leave a lone minimum
    // (150000 beside "negotiable"), which both writers publish as a salary
    // of exactly that much.
    const salaryMin = numberOf(given.salary_min);
    const salaryMax = numberOf(given.salary_max);
    const salaryRead = !statedAndUnread(given.salary_min, salaryMin) && !statedAndUnread(given.salary_max, salaryMax);
    // Every field of the type is named here: one added to the type and not
    // read below is a type error, not a field passed on unchecked.
    const fields: { [K in keyof Required<LLMExtractResult>]: LLMExtractResult[K] | undefined } = {
        salary_min: salaryRead ? salaryMin : undefined,
        salary_max: salaryRead ? salaryMax : undefined,
        salary_period: salaryRead ? oneValue(given.salary_period) : undefined,
        job_type: oneValue(given.job_type),
        work_mode: oneValue(given.work_mode),
        city: oneValue(given.city),
        state: oneValue(given.state),
        experience_level: oneValue(given.experience_level),
        clinical_setting: joinedLabels(given.clinical_setting),
        patient_population: joinedLabels(given.patient_population),
        benefits: benefitsOf(given.benefits),
    };
    return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as LLMExtractResult;
}
