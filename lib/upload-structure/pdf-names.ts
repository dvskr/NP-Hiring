/**
 * The PDF half of lib/upload-structure-check.ts that reads text: what the
 * names in a stretch of a PDF say about what a viewer would do with it, and
 * how a dictionary says its stream is encoded. The reasons are in that file's
 * header.
 *
 * A key and its value may have white space and comments between them, as
 * much as the writer likes. That gap is read here by hand and counted (see
 * GapWork): written as one pattern, a file of comments laid inside one another
 * made the search read the same megabytes again for every key in them.
 */
import { WorkSpentError, type StructureFindings } from './risks';

/**
 * The work reading one file's keys may take, in all. A character of white
 * space or comment after a key is one (a document's gaps are a character or
 * two each); a stop at a key and an escape in a name are charged below.
 */
export const GAP_WORK_PER_FILE = 32 * 1024 * 1024;
/**
 * What one `#xx` in a name takes out of that. A document has a few hundred of
 * them (a space in a font's name); half a million use the allowance up.
 */
const NAME_ESCAPE_WORK = 64;
/**
 * What stopping at one key to read its value takes out of that, before
 * anything after the key is read. Of 155 real documents none was stopped at
 * more than 428 times; half a million stops use the allowance up. A file made
 * of nothing but a short key was stopped at more than three million times, and
 * how long that took was left to how cheap one stop happened to be.
 */
const KEY_WORK = 64;
/** Encodings named in one file. A document names one for a stream, and its streams are capped. */
const MAX_FILTER_KEYS = 4_096;
/** No stream is behind this many encodings. */
const MAX_FILTERS_IN_A_LIST = 16;
/** The longest name the format allows. A longer one is no encoding a viewer knows. */
const MAX_NAME_CHARS = 127;
/** A dictionary of decoding parameters is a few dozen characters. Past this it is not read. */
const MAX_PARAMETERS_CHARS = 4_096;

/** What is left of GAP_WORK_PER_FILE while one file is read. */
export interface GapWork {
    left: number;
}

/**
 * Takes `amount` out of what is left. Throws when it is spent: the file is
 * built to be read over and over, and the check turns that into "not read".
 */
function spend(work: GapWork, amount: number): void {
    work.left -= amount;
    if (work.left < 0) throw new WorkSpentError();
}

const isPdfSpace = (code: number): boolean =>
    code === 0x20 || code === 0x0a || code === 0x0d || code === 0x09 || code === 0x0c || code === 0x00;
const isDigit = (code: number): boolean => code >= 0x30 && code <= 0x39;
const isLetterOrDigit = (code: number): boolean =>
    isDigit(code) || (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a);
/** White space or one of the characters that end a name: ( ) < > [ ] { } / % */
const endsName = (code: number): boolean =>
    isPdfSpace(code) || code === 0x28 || code === 0x29 || code === 0x3c || code === 0x3e || code === 0x5b
    || code === 0x5d || code === 0x7b || code === 0x7d || code === 0x2f || code === 0x25;
/** A sign, a point or a digit: what a number starts with for the most lenient viewer. */
const startsNumber = (code: number): boolean => isDigit(code) || code === 0x2b || code === 0x2d || code === 0x2e;

/** Where the white space and comments that start at `at` end. */
function afterGap(text: string, at: number, work: GapWork): number {
    let i = at;
    for (;;) {
        const code = text.charCodeAt(i);
        if (isPdfSpace(code)) {
            i += 1;
            spend(work, 1);
        } else if (code === 0x25) {
            // A comment runs to the end of its line.
            let end = i + 1;
            while (end < text.length && text.charCodeAt(end) !== 0x0a && text.charCodeAt(end) !== 0x0d) end += 1;
            spend(work, end - i + 1);
            // One that never ends is not a gap between two tokens.
            if (end >= text.length) return i;
            i = end + 1;
        } else {
            return i;
        }
    }
}

function digitsEnd(text: string, at: number, work: GapWork): number {
    let end = at;
    while (isDigit(text.charCodeAt(end))) end += 1;
    spend(work, end - at);
    return end;
}

/** Where a reference to another object (`12 0 R`) that starts at `at` ends, just past its `R`. -1 when none starts there. */
function referenceEnd(text: string, at: number, work: GapWork): number {
    const numberEnd = digitsEnd(text, at, work);
    if (numberEnd === at) return -1;
    const generation = afterGap(text, numberEnd, work);
    if (generation === numberEnd) return -1;
    const generationEnd = digitsEnd(text, generation, work);
    if (generationEnd === generation) return -1;
    const letter = afterGap(text, generationEnd, work);
    const found = letter > generationEnd && text[letter] === 'R' && !isLetterOrDigit(text.charCodeAt(letter + 1));
    return found ? letter + 1 : -1;
}

/** True when a reference to another object starts at `at`. */
const isReference = (text: string, at: number, work: GapWork): boolean => referenceEnd(text, at, work) >= 0;

/** True when the word `null` stands at `at`. */
const isNull = (text: string, at: number): boolean =>
    text.startsWith('null', at) && !isLetterOrDigit(text.charCodeAt(at + 4));

/** True when `key` stands somewhere in `text` as a whole name, and not only as the start of a longer one. */
function hasKey(text: string, key: string): boolean {
    for (let at = text.indexOf(key); at >= 0; at = text.indexOf(key, at + 1)) {
        if (!isLetterOrDigit(text.charCodeAt(at + key.length))) return true;
    }
    return false;
}

/**
 * Calls `visit` with the place just past each `key` in `text` that is the
 * whole name and not the start of a longer one. Stops when `visit` returns
 * true, and says whether one did. Every stop is counted (KEY_WORK).
 */
function someKey(text: string, key: string, work: GapWork, visit: (afterKey: number) => boolean): boolean {
    for (let at = text.indexOf(key); at >= 0; at = text.indexOf(key, at + 1)) {
        const after = at + key.length;
        if (isLetterOrDigit(text.charCodeAt(after))) continue;
        spend(work, KEY_WORK);
        if (visit(after)) return true;
    }
    return false;
}

/**
 * A PDF name may spell any character as #xx; read it the way a viewer does.
 * Each one is counted, and the count is taken as they are found: a file made
 * of nothing else would otherwise be rewritten character by character, once
 * for the file and once more for every part of it.
 *
 * The pattern is stepped through one match at a time. With a count in a
 * replace callback every match was gathered before the first was counted,
 * and a small file that unpacked to tens of megabytes of escapes held the
 * check for seconds. Stepped through by hand at every number sign, megabytes
 * of number signs that are no escape did the same.
 */
export function unescapePdfNames(text: string, work: GapWork): string {
    const escape = /#([0-9A-Fa-f]{2})/g;
    let out = '';
    let copied = 0;
    for (let found = escape.exec(text); found; found = escape.exec(text)) {
        spend(work, NAME_ESCAPE_WORK);
        out += text.slice(copied, found.index) + String.fromCharCode(parseInt(found[1], 16));
        copied = found.index + 3;
    }
    return copied === 0 ? text : out + text.slice(copied);
}

/**
 * True when a `/JS` entry has a value: a string, or a reference to one. The
 * key by itself is three bytes, which a picture's compressed data holds by
 * chance; with a value after it that is far rarer.
 */
function hasScriptEntry(names: string, work: GapWork): boolean {
    return someKey(names, '/JS', work, (after) => {
        const value = afterGap(names, after, work);
        if (names[value] === '(' || names[value] === '<') return true;
        return value > after && isReference(names, value, work);
    });
}

/**
 * What the names in a stretch of PDF text say, after unescapePdfNames. Matched
 * wherever they stand, inside a string as well: a name that is only text
 * refuses a harmless file, which is the safe way for this check to be wrong.
 *
 * The names that are looked for as they stand cost no work, so they are found
 * even in a file that has used its allowance up. The `/JS` entry does cost
 * work. If it runs out there, what was found stays found and the rest is
 * reported as not read.
 */
export function pdfRisksIn(names: string, work: GapWork): StructureFindings {
    const namesCode =
        /\/JavaScript(?![A-Za-z])/.test(names) ||
        /\/Launch(?![A-Za-z])/.test(names) ||
        /\/XFA(?![A-Za-z])/.test(names);
    const encrypted = /\/Encrypt(?![A-Za-z])/.test(names);
    // A file attached inside the PDF, which this check cannot open.
    const carriesFile = /\/EmbeddedFiles?(?![A-Za-z])/.test(names);
    let scriptEntry = false;
    let unread = false;
    if (!namesCode) {
        try {
            scriptEntry = hasScriptEntry(names, work);
        } catch (error) {
            if (!(error instanceof WorkSpentError)) throw error;
            unread = true;
        }
    }
    return {
        ...(namesCode || scriptEntry ? { script: true } : {}),
        ...(encrypted ? { passwordProtected: true } : {}),
        ...(carriesFile ? { invalidFile: true } : {}),
        ...(unread ? { unread: true } : {}),
    };
}

/**
 * True when a dictionary says its stream holds objects: by type, or by a
 * `/First` with a number of its own (where the first object starts), which a
 * viewer needs before it can take any object out. A document's outline has a
 * `/First` too, and that one is a reference to another object.
 */
export function saysItHoldsObjects(names: string, work: GapWork): boolean {
    return hasKey(names, '/ObjStm')
        || someKey(names, '/First', work, (after) => {
            const value = afterGap(names, after, work);
            return value > after && startsNumber(names.charCodeAt(value)) && !isReference(names, value, work);
        });
}

/**
 * True of any file a viewer could take objects out of a stream in by what
 * its dictionaries say. A `/First` may also be given as a reference to a
 * number kept elsewhere, which cannot be told from an outline's, so any
 * `/First` at all counts here.
 */
export function mayKeepObjectsInStreams(names: string): boolean {
    return hasKey(names, '/ObjStm') || hasKey(names, '/First');
}

/**
 * Where the dictionary that opens at `at` closes, just past its `>>`. -1 when
 * it does not within MAX_PARAMETERS_CHARS, or holds a string: the parameters
 * of an encoding are numbers and names.
 */
function dictionaryEnd(text: string, at: number, work: GapWork): number {
    const stop = Math.min(text.length, at + MAX_PARAMETERS_CHARS);
    let depth = 0;
    for (let i = at; i < stop; i += 1) {
        spend(work, 1);
        if (text.startsWith('<<', i)) {
            depth += 1;
            i += 1;
        } else if (text.startsWith('>>', i)) {
            depth -= 1;
            i += 1;
            if (depth === 0) return i + 1;
        } else if (text[i] === '(') {
            return -1;
        }
    }
    return -1;
}

/**
 * True when a stream's dictionary says something that changes its decoded
 * bytes in a way this check does not follow: data kept in another file,
 * decoding parameters kept in another object, or any predictor but "none".
 *
 * Decoding parameters are a dictionary, a list with one entry for each
 * encoding, or nothing. Written in place, the predictor in them is found
 * below. A reference in their place (for the whole value, or for an entry of
 * the list) is where it would not be. Any other value is one no viewer makes
 * anything of: asking for "anything not written in place" refused a file
 * whenever the three bytes of the short key turned up in a picture.
 */
export function hasUnseenDecoding(names: string, work: GapWork): boolean {
    const parametersKeptElsewhere = (after: number): boolean => {
        let at = afterGap(names, after, work);
        if (isReference(names, at, work)) return true;
        if (names[at] !== '[') return false;
        at = afterGap(names, at + 1, work);
        for (let entries = 0; names[at] !== ']'; entries += 1) {
            if (entries >= MAX_FILTERS_IN_A_LIST) return true;
            if (names.startsWith('<<', at)) {
                const end = dictionaryEnd(names, at, work);
                if (end < 0) return true;
                at = afterGap(names, end, work);
            } else if (isNull(names, at)) {
                at = afterGap(names, at + 4, work);
            } else {
                // A reference, the end of the text, or something a viewer may read more into.
                return true;
            }
        }
        return false;
    };
    const predictorOtherThanNone = (after: number): boolean => {
        const value = afterGap(names, after, work);
        if (value === after || names[value] !== '1') return true;
        // The number has to be the one character and nothing more: "12" and
        // "1.5" are other numbers, and so are "1e1" and "1-2" to a viewer
        // that reads an exponent or passes over a sign inside a number.
        if (!endsName(names.charCodeAt(value + 1))) return true;
        // "1 0 R" is a reference to the real number.
        const next = names.charCodeAt(afterGap(names, value + 1, work));
        return isDigit(next) || next === 0x2e;
    };
    return hasKey(names, '/FFilter')
        || hasKey(names, '/FDecodeParms')
        || someKey(names, '/DecodeParms', work, parametersKeptElsewhere)
        || someKey(names, '/DP', work, parametersKeptElsewhere)
        || someKey(names, '/Predictor', work, predictorOtherThanNone);
}

export type PdfFilter = 'flate' | 'hex' | 'base85' | 'image' | 'unread';

/** The encodings a viewer decodes, by their full names and the short ones it also accepts. */
const PDF_FILTERS = new Map<string, PdfFilter>([
    ['FlateDecode', 'flate'], ['Fl', 'flate'],
    ['ASCIIHexDecode', 'hex'], ['AHx', 'hex'],
    ['ASCII85Decode', 'base85'], ['A85', 'base85'],
    // What comes out of these is a picture.
    ['DCTDecode', 'image'], ['DCT', 'image'], ['JPXDecode', 'image'], ['JPX', 'image'],
    ['CCITTFaxDecode', 'image'], ['CCF', 'image'], ['JBIG2Decode', 'image'],
    // A viewer decodes these and this check does not.
    ['LZWDecode', 'unread'], ['LZW', 'unread'], ['RunLengthDecode', 'unread'], ['RL', 'unread'],
]);

/**
 * What a name written as an encoding stands for. Every encoding the format
 * has is called something that ends in "Decode", and a viewer newer than the
 * list above may decode one this check has never heard of: that is an
 * encoding it does not read. Any other name is one a viewer either refuses or
 * passes the data through untouched, so it is left out of the chain (null).
 */
function filterNamed(name: string): PdfFilter | null {
    return PDF_FILTERS.get(name) ?? (name.endsWith('Decode') ? 'unread' : null);
}

/** The chains this check takes a stream's text out of. */
const READABLE_CHAINS = new Set(['', 'flate', 'hex', 'base85', 'hex,flate', 'base85,flate']);

/** The name that starts at `at` (just past its slash), and where it ends. */
function nameAt(text: string, at: number, work: GapWork): { name: string; end: number } {
    let end = at;
    while (end < text.length && !endsName(text.charCodeAt(end))) end += 1;
    spend(work, end - at);
    return { name: end - at <= MAX_NAME_CHARS ? text.slice(at, end) : '', end };
}

/**
 * The value of a `/Filter` key that ends at `after`: one name, or a list of
 * names. Null when it is anything else (a reference to another object, say):
 * what the stream decodes with cannot be told.
 */
function filterValueAt(names: string, after: number, work: GapWork): PdfFilter[] | null {
    const written: string[] = [];
    let at = afterGap(names, after, work);
    if (names[at] === '/') {
        written.push(nameAt(names, at + 1, work).name);
    } else if (names[at] === '[') {
        at = afterGap(names, at + 1, work);
        while (names[at] === '/') {
            const { name, end } = nameAt(names, at + 1, work);
            written.push(name);
            if (written.length > MAX_FILTERS_IN_A_LIST) return null;
            at = afterGap(names, end, work);
        }
        if (names[at] !== ']') return null;
    } else {
        return null;
    }
    return written.flatMap((name) => filterNamed(name) ?? []);
}

/**
 * The value of an `/F` key that ends at `after`, for the viewer that reads
 * `/F` in a stream's dictionary as the short form of `/Filter`.
 *
 * `/F` is far more often something else: an annotation's flags (a number) or
 * the name of a file (a string). So only a value that can name an encoding
 * counts: a name, a list of names, or a reference, which cannot be told
 * (null). Anything else is no encoding (undefined).
 *
 * A list is read entry by entry, with whatever white space and comments its
 * writer put between them: names make the chain, and a reference among them
 * cannot be told. The first thing in it that is neither is where it stops
 * being a list of encodings: a viewer refuses such a list, and the two bytes
 * of the key followed by a bracket in a picture's data read that way too. (It
 * was first told apart by whether the list "looked like text" within a short
 * window, which a nought or a comment in the list, or a long run of spaces,
 * was enough to get past.)
 */
function shortFilterValueAt(names: string, after: number, work: GapWork): PdfFilter[] | null | undefined {
    let at = afterGap(names, after, work);
    if (names[at] === '/') return filterValueAt(names, after, work);
    if (names[at] !== '[') return isReference(names, at, work) ? null : undefined;

    const written: string[] = [];
    let keptElsewhere = false;
    at = afterGap(names, at + 1, work);
    for (let entries = 0; names[at] !== ']'; entries += 1) {
        if (entries >= MAX_FILTERS_IN_A_LIST) return null;
        if (names[at] === '/') {
            const { name, end } = nameAt(names, at + 1, work);
            written.push(name);
            at = afterGap(names, end, work);
            continue;
        }
        const end = referenceEnd(names, at, work);
        if (end < 0) return undefined;
        keptElsewhere = true;
        at = afterGap(names, end, work);
    }
    return keptElsewhere ? null : written.flatMap((name) => filterNamed(name) ?? []);
}

/**
 * Every filter chain named in a stretch of PDF text, one for each key that
 * names one. Null when one of them cannot be told, or there are more than any
 * document has.
 */
function filterChainsIn(names: string, work: GapWork): PdfFilter[][] | null {
    const chains: PdfFilter[][] = [];
    const untold = someKey(names, '/Filter', work, (after) => {
        const chain = filterValueAt(names, after, work);
        if (chain === null) {
            // `</Filter>` is the end of an element in the document's XML
            // description, not a key: one `<` opens a string, two a dictionary.
            const keyAt = after - '/Filter'.length;
            return !(names[keyAt - 1] === '<' && names[keyAt - 2] !== '<');
        }
        chains.push(chain);
        return chains.length > MAX_FILTER_KEYS;
    }) || someKey(names, '/F', work, (after) => {
        const chain = shortFilterValueAt(names, after, work);
        if (chain === undefined) return false;
        if (chain === null) return true;
        chains.push(chain);
        return chains.length > MAX_FILTER_KEYS;
    });
    return untold ? null : chains;
}

/** True when a stream behind this chain could hold objects this check would not see. */
function mayHideObjects(chain: readonly PdfFilter[]): boolean {
    // A picture's own encoding comes last, and what is under it is pixels.
    const underPicture = chain[chain.length - 1] === 'image' ? chain.slice(0, -1) : chain;
    return !READABLE_CHAINS.has(underPicture.join(','));
}

/**
 * True when the file names, for any stream, an encoding this check cannot
 * take objects out of. Asked of the whole file and not stream by stream: a
 * dictionary can be written so that the text before a stream is not the
 * dictionary a viewer reads for it.
 */
export function namesAnUnreadEncoding(names: string, work: GapWork): boolean {
    const chains = filterChainsIn(names, work);
    return chains === null || chains.some(mayHideObjects);
}

/**
 * The one filter chain the text before a stream names for it. Null when that
 * text names two different ones (under either key: one viewer goes by `/F`
 * and the others by `/Filter`), or one this check does not decode.
 */
export function declaredChain(region: string, work: GapWork): PdfFilter[] | null {
    const chains = filterChainsIn(region, work);
    if (chains === null) return null;
    const named = chains.filter((chain) => chain.length > 0);
    if (new Set(named.map((chain) => chain.join(','))).size > 1) return null;
    const chain = named[0] ?? [];
    return READABLE_CHAINS.has(chain.join(',')) ? chain : null;
}
