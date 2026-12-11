/**
 * What a log line or an error report may carry: no email address, phone
 * number or private token, no protected trait, none of the user input that
 * Prisma, Postgres and JSON.parse errors quote, and no long free text
 * (resumes, cover letters, answers, AI prompts and replies).
 *
 * Shared by the Sentry configs (scrubSendableEvent, below), the logger
 * (lib/logger.ts) and the server console, which instrumentation.ts wraps in
 * production so every console line (error, warn, log, info, debug, trace,
 * dir) passes scrubLogValue before it reaches the Vercel log. That wrap keeps the
 * hundreds of `console.error('...', error)` lines safe, and the lines other
 * packages print: Prisma prints its "prisma:error" lines, failed call and
 * argument values included, through console.log. An error prints as its type,
 * its code and a short scrubbed message, never its stack or its payload;
 * Sentry keeps the whole error.
 *
 * No Node-only API here: the edge runtime installs the same wrap.
 */
import { maskPrivateTokens } from '@/lib/private-url';

/**
 * An email address, plain or URL-encoded (%40). Quantifiers are bounded (an
 * address part is at most 64 characters) so scanning a long string stays
 * linear.
 */
const EMAIL_ADDRESS = /[A-Za-z0-9._%+-]{1,64}(?:@|%40)[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){0,8}\.[A-Za-z]{2,24}/gi;

/** The text with every email address replaced by [email]. */
export function maskEmailAddresses(text: string): string {
    return text.replace(EMAIL_ADDRESS, '[email]');
}

/**
 * A phone number: international form (+15551234567, as Twilio writes one) or
 * a US number with separators: 555-123-4567, (555) 123-4567, 1 555 123 4567.
 * Ten bare digits are left alone: a Unix time in seconds reads the same.
 */
const PHONE_NUMBER = /(?<![\w+])(?:\+\d{10,15}|(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]\d{4})(?!\w)/g;

function maskPhoneNumbers(text: string): string {
    return text.replace(PHONE_NUMBER, '[phone]');
}

/**
 * Words in a key whose value is a protected trait or a secret, never printed
 * whatever it holds: a veteran flag is as personal as a race.
 */
const PROTECTED_WORDS: ReadonlySet<string> = new Set([
    'eeo', 'race', 'ethnicity', 'ethnic', 'gender', 'sex', 'sexual', 'pronoun', 'pronouns',
    'veteran', 'disability', 'disabled', 'religion', 'religious', 'citizenship', 'criminal',
    'ssn', 'dob', 'birth', 'birthday', 'birthdate', 'password', 'passwd', 'secret',
]);

/**
 * Words in a key whose value is a person's own text or contact detail:
 * resumes, cover letters, answers, notes, profiles, AI prompts and replies,
 * raw request and response bodies, phone numbers and addresses.
 */
const PERSONAL_TEXT_WORDS: ReadonlySet<string> = new Set([
    'resume', 'resumes', 'cv', 'cover', 'coverletter', 'answer', 'answers', 'bio', 'biography',
    'note', 'notes', 'profile', 'prompt', 'transcript', 'response', 'stderr', 'stdout',
    'body', 'payload', 'content', 'text', 'raw', 'phone', 'mobile', 'address', 'street',
]);

/** Words that make a "name" key a person's name: firstName, last_name, candidateName. */
const PERSON_NAME_WORDS: ReadonlySet<string> = new Set([
    'first', 'last', 'full', 'middle', 'given', 'family', 'legal', 'preferred', 'display',
    'user', 'candidate', 'applicant', 'contact',
]);
const PERSON_NAME_KEYS: ReadonlySet<string> = new Set([
    'firstname', 'lastname', 'fullname', 'middlename', 'surname', 'username', 'displayname',
]);

/**
 * A last word that makes the value a fact about the text, not the text:
 * resumeId, answerCount, contentType, responseStatus.
 */
const METADATA_WORDS: ReadonlySet<string> = new Set([
    'id', 'ids', 'count', 'length', 'size', 'type', 'kind', 'status', 'code', 'at', 'ms', 'version', 'format',
]);

/** The words of a key: "eeoGender" is eeo and gender, "EEORace" eeo and race, "cover_letter" cover and letter. */
function keyWords(key: string): string[] {
    return key
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
}

/**
 * Whether a key's value is never printed: 'trait' for a protected trait or a
 * secret, whatever the value; 'text' for a person's own text or contact
 * detail. "name" alone stays: it names a company or a job as often as a person.
 */
function personalKey(key: string): 'trait' | 'text' | undefined {
    const words = keyWords(key);
    if (words.some((word) => PROTECTED_WORDS.has(word))) return 'trait';
    const isPersonName = PERSON_NAME_KEYS.has(words.join(''))
        || (words.includes('name') && words.some((word) => PERSON_NAME_WORDS.has(word)));
    if (isPersonName) return 'text';
    const last = words[words.length - 1];
    if (last !== undefined && METADATA_WORDS.has(last)) return undefined;
    return words.some((word) => PERSONAL_TEXT_WORDS.has(word)) ? 'text' : undefined;
}

/**
 * A key and its quoted value in logged text, JSON ("resume": "...") or a
 * printed object (resume: '...'): a stringified request body, a provider
 * reply quoted in a message. A pair whose key is personal loses its value,
 * and so does a value the text cuts off before its closing quote. The two
 * alternatives in the value never overlap, so a long value scans once.
 */
const KEYED_TEXT_VALUE = /(?:"([A-Za-z0-9_$-]{1,64})"|\b([A-Za-z_$][\w$]{0,63}))(\s*:\s*)(["'])(?:(?!\4)[^\\\n]|\\.)*(?:\4|(?=\n)|$)/g;

function withoutPersonalKeyedValues(text: string): string {
    if (!text.includes(':')) return text;
    return text.replace(
        KEYED_TEXT_VALUE,
        (pair: string, quotedKey: string | undefined, bareKey: string | undefined, colon: string, quote: string) => {
            const key = quotedKey ?? bareKey ?? '';
            if (personalKey(key) === undefined) return pair;
            return `${quotedKey === undefined ? key : `"${key}"`}${colon}${quote}[removed]${quote}`;
        },
    );
}

/**
 * A Prisma call error ("Invalid `prisma.x.y()` invocation") prints the whole
 * call, argument values included: names, cover letters, alert keywords. Every
 * errorFormat does; "minimal", Prisma 7's default in production, drops only
 * the code frame. Kept: which call failed, and the last paragraph, which says
 * what was wrong in terms of fields and types.
 */
const PRISMA_CALL = /Invalid `[^`\n]+` invocation/;

function withoutPrismaArguments(text: string): string {
    const match = text.includes('` invocation') ? PRISMA_CALL.exec(text) : null;
    if (!match) return text;
    const rest = text.slice(match.index + match[0].length).split(/\n[ \t]*\n/);
    const reason = rest.length > 1 ? rest[rest.length - 1].trim() : '';
    return `${text.slice(0, match.index)}${match[0]}: [call details removed]${reason ? `\n\n${reason}` : ''}`;
}

/**
 * V8's JSON.parse error quotes the start (or a slice) of the input: AI or
 * resume text. V8 quotes at most about 21 characters; the bound keeps the
 * pattern from backtracking across a long line full of quotes.
 */
const JSON_PARSE_MARKER = ' is not valid JSON';
const JSON_PARSE_INPUT = /(?:\.\.\.)?"[^\n]{0,64}"(?:\.\.\.)? is not valid JSON/;

function withoutJsonParseInput(text: string): string {
    if (!text.includes(JSON_PARSE_MARKER)) return text;
    return text.replace(JSON_PARSE_INPUT, `"[input removed]"${JSON_PARSE_MARKER}`);
}

/**
 * Postgres quotes the value it could not take in a few errors, and Prisma keeps
 * that message as the reason above ("Raw query failed. Code: `22P02`. Message:
 * `invalid input syntax for type integer: "Jane Applicant"`"). The value is
 * whatever was sent, so it goes; the type and the code stay. The window is
 * bounded and runs to the last quote before Prisma's closing backtick, so a
 * value with quotes or line breaks in it goes whole.
 */
const DATABASE_VALUE_MARKER = /invalid input|literal: "|out of range/i;
const DATABASE_QUOTED_VALUES: ReadonlyArray<readonly [RegExp, string]> = [
    [/(invalid input (?:syntax|value) for [^:\n`]{1,80}: )"[^`]{0,500}"/gi, '$1"[value removed]"'],
    [/(malformed (?:array|record|range) literal: )"[^`]{0,500}"/gi, '$1"[value removed]"'],
    [/(date\/time field value out of range: )"[^`]{0,500}"/gi, '$1"[value removed]"'],
    [/(\bvalue )"[^"\n`]{0,200}"( is out of range for type )/gi, '$1"[value removed]"$2'],
];

function withoutDatabaseValues(text: string): string {
    if (!DATABASE_VALUE_MARKER.test(text)) return text;
    return DATABASE_QUOTED_VALUES.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), text);
}

/**
 * Text with email addresses, phone numbers and private tokens
 * (lib/private-url.ts) masked, personal values in JSON or printed-object text
 * removed, and the user input that Prisma, Postgres and JSON.parse errors
 * quote taken out.
 */
export function maskSendableText(text: string): string {
    const withoutQuotedInput = withoutDatabaseValues(withoutJsonParseInput(withoutPrismaArguments(text)));
    return maskPhoneNumbers(maskEmailAddresses(maskPrivateTokens(withoutPersonalKeyedValues(withoutQuotedInput))));
}

// ── Log lines ────────────────────────────────────────────────────────

/** The most of an error's message a log line keeps, after scrubbing. */
const ERROR_MESSAGE_MAX = 200;
/** The most of one logged text a line keeps. Resume, cover letter and AI text run longer. */
const LOG_TEXT_MAX = 600;
/** The longest logged text read as JSON, so a JSON line (the logger's own) keeps its shape. */
const LOG_JSON_MAX = 64_000;
/** How deep, how wide and how long a logged object or array is followed. */
const LOG_DEPTH_MAX = 5;
const LOG_KEYS_MAX = 40;
const LOG_ITEMS_MAX = 20;

/** A code worth printing: P2002, ECONNRESET, 23505, rate_limit_exceeded. */
const SAFE_CODE = /^[A-Za-z0-9_.:-]{1,40}$/;
/** An error type worth printing: PrismaClientKnownRequestError, AbortError, validation_error. */
const SAFE_NAME = /^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/;

/** The end a cut leaves. A line scrubbed twice (the logger's, then the console's) is cut once. */
const CUT_MARK = /\.\.\. \[\d+ more characters\]$/;

function cut(text: string, max: number): string {
    if (text.length <= max) return text;
    const mark = CUT_MARK.exec(text);
    if (mark && mark.index <= max) return text;
    return `${text.slice(0, max)}... [${text.length - max} more characters]`;
}

function oneLine(text: string): string {
    return text.replace(/\s+/g, ' ').trim();
}

interface ErrorLike {
    readonly message: string;
    readonly name?: unknown;
    readonly code?: unknown;
}

/**
 * A thrown value that is not an Error but reads like one: a Supabase or
 * PostgREST error ({ message, details, hint, code }), a Resend error
 * ({ name, message }). Its details and hint are never printed: PostgREST puts
 * the offending value there ("Key (email)=(...) already exists").
 */
function isErrorLike(value: unknown): value is ErrorLike {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
    const record = value as Record<string, unknown>;
    return typeof record.message === 'string'
        && ['name', 'code', 'details', 'hint', 'status', 'statusCode'].some((key) => key in record);
}

function codeOf(error: ErrorLike): string | undefined {
    const { code } = error;
    if (typeof code === 'string' && SAFE_CODE.test(code)) return code;
    if (typeof code === 'number' && Number.isFinite(code)) return String(code);
    return undefined;
}

/**
 * The error as a log line may name it: its type, its code and its message on
 * one line, scrubbed and cut short. Never its stack, cause, details or hint,
 * and a type that is not a plain identifier prints as Error.
 * "PrismaClientKnownRequestError P2002: Invalid `prisma.user.create()`
 * invocation: [call details removed] Unique constraint failed on the fields: (`email`)"
 */
export function errorSummary(error: unknown): string {
    if (error instanceof Error || isErrorLike(error)) {
        const name = typeof error.name === 'string' && SAFE_NAME.test(error.name) ? error.name : 'Error';
        const code = codeOf(error);
        const message = cut(oneLine(maskSendableText(String(error.message ?? ''))), ERROR_MESSAGE_MAX);
        const label = code ? `${name} ${code}` : name;
        return message ? `${label}: ${message}` : label;
    }
    if (typeof error === 'string') return cut(oneLine(maskSendableText(error)), ERROR_MESSAGE_MAX);
    if (error === null || error === undefined) return String(error);
    if (typeof error === 'number' || typeof error === 'boolean' || typeof error === 'bigint') return String(error);
    return `non-error ${typeof error}`;
}

function isPlainObject(value: object): boolean {
    const prototype = Object.getPrototypeOf(value) as unknown;
    return prototype === Object.prototype || prototype === null;
}

/** Logged text that is a JSON object or array, scrubbed as the value it holds and written back as JSON. */
function scrubJsonText(text: string, depth: number): string | undefined {
    if (text.length > LOG_JSON_MAX) return undefined;
    const trimmed = text.trim();
    const isJsonShaped = (trimmed.startsWith('{') && trimmed.endsWith('}'))
        || (trimmed.startsWith('[') && trimmed.endsWith(']'));
    if (!isJsonShaped) return undefined;
    try {
        return JSON.stringify(scrubLogValue(JSON.parse(trimmed) as unknown, depth));
    } catch {
        return undefined;
    }
}

/**
 * The value under a key: removed when the key is personal. A missing value
 * stays, and so does a yes/no flag beside a person's text (hasResume).
 */
function keptUnder(key: string, value: unknown, depth: number): unknown {
    const kind = personalKey(key);
    if (kind === undefined || value === null || value === undefined) return scrubLogValue(value, depth + 1);
    return kind === 'text' && typeof value === 'boolean' ? value : '[removed]';
}

/**
 * A value as the server console may print it: text scrubbed and cut short
 * (JSON text kept as JSON), an error as its summary, objects and arrays
 * followed a few levels with personal values left out, anything else as its
 * kind.
 */
export function scrubLogValue(value: unknown, depth = 0): unknown {
    if (typeof value === 'string') return scrubJsonText(value, depth) ?? cut(maskSendableText(value), LOG_TEXT_MAX);
    if (value === null || value === undefined || typeof value === 'number' || typeof value === 'boolean') return value;
    if (typeof value === 'bigint') return value.toString();
    if (value instanceof Error || isErrorLike(value)) return errorSummary(value);
    if (typeof value !== 'object') return `[${typeof value}]`;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
    if (value instanceof URL) return cut(maskSendableText(value.href), LOG_TEXT_MAX);
    if (depth >= LOG_DEPTH_MAX) return Array.isArray(value) ? '[array]' : '[object]';
    if (Array.isArray(value)) {
        const kept = value.slice(0, LOG_ITEMS_MAX).map((item) => scrubLogValue(item, depth + 1));
        return value.length > LOG_ITEMS_MAX ? [...kept, `[${value.length - LOG_ITEMS_MAX} more items]`] : kept;
    }
    if (!isPlainObject(value)) return `[${value.constructor?.name || 'object'}]`;
    const entries = Object.entries(value);
    const kept = entries.slice(0, LOG_KEYS_MAX).map(([key, inner]): [string, unknown] => [
        maskSendableText(key),
        keptUnder(key, inner, depth),
    ]);
    const more: Array<[string, unknown]> = entries.length > LOG_KEYS_MAX ? [['[more keys]', entries.length - LOG_KEYS_MAX]] : [];
    return Object.fromEntries([...kept, ...more]);
}

/** Set on a console once its methods scrub. */
const CONSOLE_SCRUBBED = Symbol.for('log-scrub.console');
/** What is printed instead of a line that could not be scrubbed: the line is withheld, never printed raw. */
const WITHHELD_LINE = '[log line withheld: it could not be scrubbed]';
/** Every console method that prints its arguments. */
const CONSOLE_METHODS = ['error', 'warn', 'log', 'info', 'debug', 'trace', 'dir'] as const;

/**
 * The arguments as the console may print them. A first argument that was not
 * text was no format string; scrubbed into text it would become one, so a %
 * in it is doubled and the arguments after it are not taken as its values.
 */
function scrubbedArguments(args: readonly unknown[]): unknown[] {
    const scrubbed = args.map((arg) => scrubLogValue(arg));
    const [first, ...rest] = scrubbed;
    if (rest.length > 0 && typeof args[0] !== 'string' && typeof first === 'string') {
        return [first.replace(/%/g, '%%'), ...rest];
    }
    return scrubbed;
}

/**
 * Wraps every printing method of the console so each argument passes
 * scrubLogValue before it is written. Installing twice wraps once. Called by
 * instrumentation.ts in production, after Sentry's init, so Sentry's own
 * console hooks see the scrubbed line too.
 */
export function installConsoleScrub(target: Console = console): void {
    const marked = target as Console & { [CONSOLE_SCRUBBED]?: true };
    if (marked[CONSOLE_SCRUBBED]) return;
    for (const method of CONSOLE_METHODS) {
        const original: unknown = target[method];
        if (typeof original !== 'function') continue;
        const write = (original as (...args: unknown[]) => void).bind(target);
        target[method] = (...args: unknown[]) => {
            let scrubbed: unknown[];
            try {
                scrubbed = scrubbedArguments(args);
            } catch {
                scrubbed = [WITHHELD_LINE];
            }
            write(...scrubbed);
        };
    }
    marked[CONSOLE_SCRUBBED] = true;
}

/**
 * What an AI provider's error body may say in a log: its error type and code.
 * Never its message, which can quote the prompt, and the prompt holds resume
 * or profile text.
 */
export function providerErrorLabel(body: string): string {
    try {
        const parsed = JSON.parse(body) as { error?: { type?: unknown; code?: unknown } } | null;
        const parts = [parsed?.error?.type, parsed?.error?.code]
            .filter((part): part is string => typeof part === 'string' && SAFE_CODE.test(part));
        return [...new Set(parts)].join(' ') || 'no error type';
    } catch {
        return 'unreadable error body';
    }
}

// ── Error reports ────────────────────────────────────────────────────

/**
 * A Sentry event with every text in it scrubbed as a log line's text is
 * (maskSendableText): the message, the exception values, breadcrumbs, extra
 * context. Masked value by value while serializing, not over the JSON text:
 * an address right after an escape ("\n") would leave a broken escape behind.
 * sdkProcessingMetadata is never sent (Sentry deletes it when it builds the
 * envelope) and holds raw, circular objects, so it is carried over as it is.
 * An event that does not serialize comes back as it was.
 */
export function scrubSendableEvent<T extends object>(event: T): T {
    const { sdkProcessingMetadata, ...sendable } = event as T & { sdkProcessingMetadata?: unknown };
    try {
        let changed = false;
        const json = JSON.stringify(sendable, (_key, value: unknown) => {
            if (typeof value === 'string') {
                const masked = maskSendableText(value);
                if (masked !== value) changed = true;
                return masked;
            }
            if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
                const entries = Object.entries(value);
                if (entries.some(([key]) => maskSendableText(key) !== key)) {
                    changed = true;
                    return Object.fromEntries(entries.map(([key, inner]) => [maskSendableText(key), inner]));
                }
            }
            return value;
        });
        if (!changed) return event;
        const parsed = JSON.parse(json) as T;
        return sdkProcessingMetadata === undefined ? parsed : { ...parsed, sdkProcessingMetadata };
    } catch {
        return event;
    }
}
