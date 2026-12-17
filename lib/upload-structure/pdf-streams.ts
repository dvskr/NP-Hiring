/**
 * The PDF half of lib/upload-structure-check.ts that reads bytes: taking a
 * stream out of its text armour and its compression, within budgets, and
 * deciding which streams of a document are read at all. The reasons are in
 * that file's header.
 */
import { constants as zlibConstants, inflateRawSync } from 'node:zlib';
import { WorkSpentError, mergeFindings, type StructureFindings } from './risks';
import {
    GAP_WORK_PER_FILE,
    declaredChain,
    hasUnseenDecoding,
    mayKeepObjectsInStreams,
    namesAnUnreadEncoding,
    pdfRisksIn,
    saysItHoldsObjects,
    unescapePdfNames,
    type GapWork,
    type PdfFilter,
} from './pdf-names';

/** Streams in one PDF. A document has hundreds; past this it is built to be slow to read. */
const MAX_PDF_STREAMS = 2_000;
/** How much of a stream's start is inflated to see what kind of stream it is. */
const STREAM_LOOK_INPUT_BYTES = 512;
/** Deflate expands about a thousand times at most, so one look stays under this. */
const STREAM_LOOK_OUTPUT_LIMIT = 1024 * 1024;
/**
 * The most that looking may inflate to for one file: the brief looks at each
 * stream's start, and the streams read to their end only to find out what
 * they start with (a picture with a black or transparent top is megabytes of
 * noughts first).
 */
const MAX_LOOKED_AT_BYTES = 64 * 1024 * 1024;
/**
 * The most the streams that are read for their text may inflate to for one
 * file. Each is searched as it is decoded and then let go, so this bounds
 * time more than memory: searching it all takes about half a second. A long
 * document's pages come to a few megabytes, and one heavy with drawing to
 * under twenty.
 */
const MAX_DECODED_BYTES = 32 * 1024 * 1024;

/** Fewer characters than this are too few to call a stream's data text armour. */
const ARMOUR_MIN_CHARACTERS = 16;
/**
 * Streams read in full may take in twice the file and this much more. Each
 * byte of a document belongs to one stream, so only a file whose streams are
 * laid over one another, to be read again and again, comes near it.
 */
const READ_INPUT_SLACK_BYTES = 64 * 1024;

const isPdfSpace = (byte: number): boolean =>
    byte === 0x20 || byte === 0x0a || byte === 0x0d || byte === 0x09 || byte === 0x0c || byte === 0x00;

function hexValue(byte: number): number {
    if (byte >= 0x30 && byte <= 0x39) return byte - 0x30;
    if (byte >= 0x41 && byte <= 0x46) return byte - 0x37;
    if (byte >= 0x61 && byte <= 0x66) return byte - 0x57;
    return -1;
}

const isBase85Digit = (byte: number): boolean => (byte >= 0x21 && byte <= 0x75) || byte === 0x7a;

type TextArmour = 'hex' | 'base85';

const ARMOUR_END: Record<TextArmour, number> = { hex: 0x3e, base85: 0x7e }; // > and ~

/**
 * Which text armour a stream's data is in, told from the bytes: binary data
 * written out as hex digits, or in base 85. A document's producer may wrap a
 * compressed stream this way, and the stream has to come out of it before it
 * can be looked at. Text that is not armour contains letters neither
 * alphabet has within a line or two, and compressed data does at once.
 */
function textArmourAt(file: Buffer, at: number): TextArmour | null {
    const end = Math.min(file.length, at + STREAM_LOOK_INPUT_BYTES);
    let hex = true;
    let base85 = true;
    let seen = 0;
    for (let i = at; i < end && (hex || base85); i += 1) {
        const byte = file[i];
        if (isPdfSpace(byte)) continue;
        if (byte === 0x7e) { hex = false; break; } // ~ ends base 85 data, and is no hex digit
        if (byte === 0x3e && hex) break; // > ends hex data; in base 85 it is a digit like any other
        seen += 1;
        if (hexValue(byte) < 0) hex = false;
        if (!isBase85Digit(byte)) base85 = false;
    }
    if (seen < ARMOUR_MIN_CHARACTERS) return null;
    if (hex) return 'hex';
    return base85 ? 'base85' : null;
}

/** What a decoder made of some input, and how much of the input it took. */
interface Decoded {
    data: Buffer;
    consumed: number;
}

/**
 * Where a run of armour ends, looking no further than `stop`. `whole` is true
 * when it ends the way its decoder expects: at its end mark, or with the
 * file. A viewer skips a stray character and goes on decoding, so a run that
 * ends on one may hold more than is read here.
 */
function armourSpan(file: Buffer, at: number, armour: TextArmour, stop: number): { end: number; whole: boolean } {
    const isDigit = armour === 'hex' ? (byte: number) => hexValue(byte) >= 0 : isBase85Digit;
    for (let i = at; i < stop; i += 1) {
        const byte = file[i];
        if (isPdfSpace(byte) || isDigit(byte)) continue;
        return { end: i, whole: byte === ARMOUR_END[armour] };
    }
    return { end: stop, whole: stop === file.length };
}

function decodeHex(file: Buffer, at: number, end: number): Buffer {
    const out = Buffer.alloc(Math.ceil((end - at) / 2));
    let written = 0;
    let high = -1;
    for (let i = at; i < end; i += 1) {
        const value = hexValue(file[i]);
        if (value < 0) continue; // white space
        if (high < 0) {
            high = value;
        } else {
            out[written] = (high << 4) | value;
            written += 1;
            high = -1;
        }
    }
    // An odd digit at the end stands for its byte with a zero after it.
    if (high >= 0) {
        out[written] = high << 4;
        written += 1;
    }
    return out.subarray(0, written);
}

function decodeBase85(file: Buffer, at: number, end: number): Buffer {
    // A `z` stands for four zero bytes, so the output can be four times the input.
    const out = Buffer.alloc((end - at) * 4 + 8);
    let group = 0;
    let count = 0;
    let written = 0;
    for (let i = at; i < end; i += 1) {
        const byte = file[i];
        if (isPdfSpace(byte)) continue;
        if (byte === 0x7a && count === 0) {
            written = out.writeUInt32BE(0, written);
            continue;
        }
        group = group * 85 + (byte - 0x21);
        count += 1;
        if (count === 5) {
            written = out.writeUInt32BE(group >>> 0, written);
            group = 0;
            count = 0;
        }
    }
    if (count > 1) {
        // A short last group stands for one byte fewer than it has characters.
        for (let pad = count; pad < 5; pad += 1) group = group * 85 + 84;
        out.writeUInt32BE(group >>> 0, written);
        written += count - 1;
    }
    return out.subarray(0, written);
}

/**
 * Takes a stream's data out of its text armour, reading no further than
 * `stop`. Null when the armour does not end the way its decoder expects (see
 * armourSpan), unless `anyEnd` says a cut-off start is all that is wanted.
 */
function outOfArmour(file: Buffer, at: number, armour: TextArmour, stop: number, anyEnd = false): Decoded | null {
    const { end, whole } = armourSpan(file, at, armour, Math.min(stop, file.length));
    if (!whole && !anyEnd) return null;
    const data = armour === 'hex' ? decodeHex(file, at, end) : decodeBase85(file, at, end);
    return { data, consumed: end - at };
}

/** True when the two bytes at `at` are the header a deflated PDF stream starts with. */
function hasDeflateHeader(data: Buffer, at: number): boolean {
    if (at + 2 > data.length) return false;
    const method = data[at];
    const flags = data[at + 1];
    return (method & 0x0f) === 8 && method >> 4 <= 7 && ((method << 8) | flags) % 31 === 0 && (flags & 0x20) === 0;
}

/**
 * Inflates a stream as far as it decodes, from `at`, reading no more than
 * `inputBytes` of it and writing no more than `limit`. Null when the bytes
 * are not a deflate stream or are damaged; 'too-large' past the limit.
 *
 * The decoder finds the end of the stream itself and leaves what follows, so
 * neither a stated length nor a stray `endstream` in the data decides how much
 * is read. It is started past the two header bytes, where it does not ask for
 * the checksum at the end: a viewer reads a stream with a wrong checksum, and
 * so must this.
 */
function inflateFrom(data: Buffer, at: number, limit: number, inputBytes = data.length): Decoded | 'too-large' | null {
    if (!hasDeflateHeader(data, at)) return null;
    try {
        const inflated = inflateRawSync(data.subarray(at + 2, at + inputBytes), {
            // Decode what a cut-off input gives, instead of failing on the cut.
            finishFlush: zlibConstants.Z_SYNC_FLUSH,
            maxOutputLength: Math.max(limit, 1),
            // With this the engine comes back too, and says how much it read.
            info: true,
        }) as unknown as { buffer: Buffer; engine: { bytesWritten: number } };
        return { data: inflated.buffer, consumed: inflated.engine.bytesWritten + 2 };
    } catch (error) {
        return (error as NodeJS.ErrnoException | undefined)?.code === 'ERR_BUFFER_TOO_LARGE' ? 'too-large' : null;
    }
}

interface StreamBudgets {
    /** What is left for the output of streams read for their text. */
    decoded: number;
    /** What is left for looking: the starts of streams, and streams read only to see what they start with. */
    look: number;
    /** What is left of the file's own bytes for streams read in full to take in. */
    input: number;
    /** What is left for reading keys: the stops at them, and the white space and comments after them (see pdf-names.ts). */
    gaps: GapWork;
}

/** What one stream turned out to be: nothing to read, unreadable, or its decoded text. */
type StreamRead = 'not-objects' | 'unreadable' | { text: string };

/** One for each byte that is white space to a reader of objects. A table, because megabytes of them are passed over one by one. */
const IS_PDF_SPACE = (() => {
    const table = new Uint8Array(256);
    for (const byte of [0x00, 0x09, 0x0a, 0x0c, 0x0d, 0x20]) table[byte] = 1;
    return table;
})();

/** A block of noughts, to pass over a picture's black or transparent rows a block at a time. */
const NOUGHTS = Buffer.alloc(64 * 1024);

/**
 * Where the white space and comments that start at `from` in decoded bytes
 * end. The length of the bytes when nothing else follows.
 */
function pastBlanksAndComments(data: Buffer, from = 0): number {
    const length = data.length;
    let at = from;
    while (at + NOUGHTS.length <= length && data.compare(NOUGHTS, 0, NOUGHTS.length, at, at + NOUGHTS.length) === 0) at += NOUGHTS.length;
    for (;;) {
        while (at < length && IS_PDF_SPACE[data[at]] === 1) at += 1;
        if (at >= length || data[at] !== 0x25) return at;
        // A comment runs to the end of its line.
        while (at < length && data[at] !== 0x0a && data[at] !== 0x0d) at += 1;
    }
}

/** What the start of a stream's decoded bytes is: the table of an object stream, something else, or too little to say. */
type TableStart = 'table' | 'other' | 'unclear';

const DIGIT = 1;
const POINT = 2;
const PLUS = 3;
const MINUS = 4;
const EXPONENT = 5;
/** What part of a number a byte can be, for the most lenient viewer. Nought for a byte that is none. */
const NUMBER_PART = (() => {
    const table = new Uint8Array(256);
    for (let byte = 0x30; byte <= 0x39; byte += 1) table[byte] = DIGIT;
    table[0x2e] = POINT;
    table[0x2b] = PLUS;
    table[0x2d] = MINUS;
    table[0x45] = EXPONENT;
    table[0x65] = EXPONENT;
    return table;
})();
/** A sign, a point or a digit: what a number starts with. The letter of an exponent only goes on with one. */
const startsNumber = (byte: number): boolean => NUMBER_PART[byte] !== 0 && NUMBER_PART[byte] !== EXPONENT;

/**
 * What decoded bytes start like, past any white space and comments.
 *
 * An object stream starts with pairs of whole numbers: an object's number and
 * where the object starts. A viewer needs nothing more of the start than
 * that, so two numbers are a table here whatever follows them, and they are
 * taken as numbers the way the most lenient viewer takes them: a sign or a
 * point with no digit is a nought, a number may carry an exponent, and a
 * second number may follow the first with nothing between them but its own
 * plus sign or a second point. One number and then anything else is a page's
 * drawing instructions, or a picture.
 *
 * The first run of number characters is read to its end, however long. A
 * picture whose first rows are one dark colour is megabytes of such
 * characters (the bytes of #333333 are the digit three), and so is a number
 * written with a few thousand noughts in front of it: what tells them apart
 * is what comes after the run, not how long it is. A run counts as two
 * numbers by itself only when it has a digit in it. One of nothing but plus
 * signs or points is a row of noughts at best, with no object's number among
 * them, and it is also what the grey #2B2B2B looks like.
 *
 * `ended` says the bytes are all there is of the stream: with nothing in
 * them, or one number and no more, they are then something else. When more
 * is still to come, that cannot be told yet ('unclear').
 */
function startOf(data: Buffer, ended: boolean): TableStart {
    const length = data.length;
    const whenItRunsOut: TableStart = ended ? 'other' : 'unclear';
    const first = pastBlanksAndComments(data);
    if (first >= length) return whenItRunsOut;
    if (!startsNumber(data[first])) return 'other';

    let at = first;
    let hasDigit = false;
    let points = 0;
    let secondNumber = false;
    for (let part = NUMBER_PART[data[at]]; part !== 0; part = at < length ? NUMBER_PART[data[at]] : 0) {
        if (part === DIGIT) hasDigit = true;
        else if (part === POINT) points += 1;
        // After the letter of an exponent a plus sign belongs to it. Anywhere
        // else inside the run it starts a second number.
        else if (part === PLUS && at > first && NUMBER_PART[data[at - 1]] !== EXPONENT) secondNumber = true;
        at += 1;
    }
    if (at >= length) return whenItRunsOut;
    if (hasDigit && (secondNumber || points > 1)) return 'table';

    // What stands right after the run is no part of a number, so a second
    // number can only come after white space or a comment.
    const second = pastBlanksAndComments(data, at);
    if (second >= length) return whenItRunsOut;
    return startsNumber(data[second]) ? 'table' : 'other';
}

/**
 * Decodes a whole stream through `chain`, within what is left of the budget
 * named by `charge`. Null past it, or when the stream is damaged beyond
 * reading: a viewer may still read what this could not.
 *
 * The first step reads the file from the stream's first byte and finds the
 * end of the data itself. What it took in is counted: streams laid over one
 * another would otherwise each be read to the end of the file, for no output
 * that any other budget sees.
 */
function decodeThrough(
    file: Buffer,
    dataStart: number,
    chain: readonly PdfFilter[],
    budgets: StreamBudgets,
    charge: 'decoded' | 'look',
): Buffer | null {
    let data = file;
    let at = dataStart;
    for (const filter of chain) {
        const decoded = filter === 'flate'
            ? inflateFrom(data, at, budgets[charge])
            : filter === 'hex' || filter === 'base85'
                ? outOfArmour(data, at, filter, data.length)
                : null;
        if (decoded === null || decoded === 'too-large') return null;
        if (data === file) budgets.input -= decoded.consumed;
        budgets[charge] -= decoded.data.length;
        if (budgets.input < 0 || budgets[charge] < 0) return null;
        data = decoded.data;
        at = 0;
    }
    return data;
}

/** Reads a whole stream for its text. */
function readInFull(file: Buffer, dataStart: number, chain: readonly PdfFilter[], budgets: StreamBudgets): StreamRead {
    const data = decodeThrough(file, dataStart, chain, budgets, 'decoded');
    return data === null ? 'unreadable' : { text: data.toString('latin1') };
}

/**
 * Reads a whole stream whose start said nothing either way (only white space
 * and comments, or too few bytes), to see what comes after that. A stream that
 * turns out to be something else has cost a look and is passed over; only one
 * that starts like a table is taken for its text.
 */
function readUndecided(file: Buffer, dataStart: number, chain: readonly PdfFilter[], budgets: StreamBudgets): StreamRead {
    const data = decodeThrough(file, dataStart, chain, budgets, 'look');
    if (data === null) return 'unreadable';
    if (startOf(data, true) === 'other') return 'not-objects';
    budgets.decoded -= data.length;
    return budgets.decoded < 0 ? 'unreadable' : { text: data.toString('latin1') };
}

/**
 * A stream whose dictionary gives no sign of what is in it, or names no
 * encoding for it. Only its start is decoded, to see whether it starts like a
 * stream that holds objects; all of it only then.
 */
function readSniffedStream(file: Buffer, dataStart: number, budgets: StreamBudgets): StreamRead {
    const armour = textArmourAt(file, dataStart);
    // Out of its armour as far as a look needs, wherever that cuts it.
    const unwrapped = armour ? outOfArmour(file, dataStart, armour, dataStart + STREAM_LOOK_INPUT_BYTES, true) : null;
    const start = unwrapped ? unwrapped.data : file;
    const startAt = unwrapped ? 0 : dataStart;
    const available = Math.min(STREAM_LOOK_INPUT_BYTES, start.length - startAt);

    const look = inflateFrom(start, startAt, STREAM_LOOK_OUTPUT_LIMIT, STREAM_LOOK_INPUT_BYTES);
    if (look === 'too-large') return 'unreadable';
    if (look) budgets.look -= look.data.length;
    if (budgets.look < 0) return 'unreadable';
    // Neither armoured nor deflated: left as plain text, it was read with the
    // rest of the file. Encoded some other way, it gave no sign of objects.
    if (!look && !armour) return 'not-objects';

    const chain: PdfFilter[] = [...(armour ? [armour] : []), ...(look ? ['flate' as const] : [])];
    // The look is all of the stream only when the decoder stopped by itself,
    // short of what it was given. Armour alone is never known to have ended.
    const shown = look ? look.data : start.subarray(startAt);
    const ended = look !== null && look.consumed < available;
    switch (startOf(shown, ended)) {
        case 'other': return 'not-objects';
        case 'table': return readInFull(file, dataStart, chain, budgets);
        default: return readUndecided(file, dataStart, chain, budgets);
    }
}

/**
 * A stream whose dictionary says it holds objects. It is decoded the way the
 * dictionary says, and what comes out has to start with the table an object
 * stream starts with: anything else is not what a viewer would be reading.
 */
function readDeclaredStream(file: Buffer, dataStart: number, region: string, budgets: StreamBudgets): StreamRead {
    if (hasUnseenDecoding(region, budgets.gaps)) return 'unreadable';
    const chain = declaredChain(region, budgets.gaps);
    if (chain === null) return 'unreadable';
    // No encoding named: left as written, it was read with the rest of the
    // file. It is still looked at like any other stream, in case its bytes
    // are encoded all the same.
    if (chain.length === 0) return readSniffedStream(file, dataStart, budgets);
    const data = decodeThrough(file, dataStart, chain, budgets, 'decoded');
    if (data === null) return 'unreadable';
    if (pastBlanksAndComments(data) >= data.length) return 'not-objects';
    return startOf(data, true) === 'table' ? { text: data.toString('latin1') } : 'unreadable';
}

/**
 * The keyword that opens a stream's data, as a viewer takes it: the word by
 * itself after the dictionary. `endstream` is one word, and not this.
 */
const STREAM_KEYWORD = String.raw`(?<=[\s\0>])stream(?![A-Za-z0-9])`;

/**
 * Where the line that `from` is on ends: just past its line feed, its
 * carriage return, or both. -1 when no line ends after `from`.
 */
function pastLineEnd(text: string, from: number): number {
    for (let i = from; i < text.length; i += 1) {
        const code = text.charCodeAt(i);
        if (code === 0x0a) return i + 1;
        if (code === 0x0d) return text.charCodeAt(i + 1) === 0x0a ? i + 2 : i + 1;
    }
    return -1;
}

/**
 * What the streams of a PDF that hold, or may hold, objects say. Each is
 * searched as soon as it is decoded and then let go.
 *
 * Whether a stream says it holds objects is looked for in everything between
 * the previous stream and this one: its dictionary is in there, however it is
 * padded and whatever is written to hide where it starts.
 */
function readPdfStreams(text: string, file: Buffer, gaps: GapWork): StructureFindings {
    const found: StructureFindings[] = [];
    const budgets: StreamBudgets = {
        decoded: MAX_DECODED_BYTES,
        look: MAX_LOOKED_AT_BYTES,
        input: 2 * file.length + READ_INPUT_SLACK_BYTES,
        gaps,
    };
    let streams = 0;
    let regionStart = 0;

    try {
        const keyword = new RegExp(STREAM_KEYWORD, 'g');
        for (let match = keyword.exec(text); match; match = keyword.exec(text)) {
            // A viewer passes over whatever is left of the keyword's line, and
            // takes a carriage return alone for the end of one. With no line end
            // after the keyword, nothing opens here, or anywhere later: that also
            // keeps a file of one long line from being searched to its end again
            // for every keyword in it.
            const dataStart = pastLineEnd(text, keyword.lastIndex);
            if (dataStart < 0) break;
            streams += 1;
            if (streams > MAX_PDF_STREAMS) return mergeFindings([...found, { unread: true }]);

            const region = unescapePdfNames(text.slice(regionStart, match.index), gaps);
            regionStart = dataStart;
            keyword.lastIndex = dataStart;

            const read = saysItHoldsObjects(region, gaps)
                ? readDeclaredStream(file, dataStart, region, budgets)
                : readSniffedStream(file, dataStart, budgets);
            if (read === 'unreadable') return mergeFindings([...found, { unread: true }]);
            if (read !== 'not-objects') found.push(pdfRisksIn(unescapePdfNames(read.text, gaps), gaps));
        }
    } catch (error) {
        if (!(error instanceof WorkSpentError)) throw error;
        // What the streams read so far showed still counts.
        return mergeFindings([...found, { unread: true }]);
    }
    return mergeFindings(found);
}

export function checkPdf(file: Buffer): StructureFindings {
    const text = file.toString('latin1');
    const gaps: GapWork = { left: GAP_WORK_PER_FILE };
    let names = text;
    let unread = false;
    try {
        names = unescapePdfNames(text, gaps);
    } catch (error) {
        if (!(error instanceof WorkSpentError)) throw error;
        // More name escapes than any document has. What the text says as it
        // is written still counts, and the rest is not read.
        unread = true;
    }
    const plain = pdfRisksIn(names, gaps);
    if (unread) return mergeFindings([plain, { unread: true }]);

    try {
        // A file a viewer could take objects out of a stream in must not name,
        // anywhere, an encoding that could keep them from this check.
        const streams: StructureFindings = mayKeepObjectsInStreams(names) && namesAnUnreadEncoding(names, gaps)
            ? { unread: true }
            : readPdfStreams(text, file, gaps);
        return mergeFindings([plain, streams]);
    } catch (error) {
        if (!(error instanceof WorkSpentError)) throw error;
        return mergeFindings([plain, { unread: true }]);
    }
}
