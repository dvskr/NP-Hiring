/**
 * A file check that needs no outside service.
 *
 * lib/virus-scan.ts runs it when the virus scanner cannot give a verdict and
 * uploads are set to go through anyway (VIRUS_SCAN_FAIL_OPEN). It is not a
 * virus scan and knows no signatures. It refuses the kinds of content the
 * scanner's own rules refuse, where they can be seen in the bytes of the
 * formats the upload routes accept (PDF, Word, and three image types):
 * programs, scripts, Office macros and password protection.
 *
 * The rule it works by: what it cannot read, it does not vouch for. It turns
 * a file down in two ways, and says which:
 *  - for what the file is: one of the things above, a file with another file
 *    inside it (a PDF attachment, a packaged object in a Word file), or an
 *    archive or a compound file that is no Word document. Trying again does
 *    not help such a file.
 *  - because it could not read it (`couldNotRead`): none of the formats, a
 *    part that holds a document's objects and cannot be decoded here, or a
 *    file that asks for more work than one file gets. That says nothing
 *    about the file, and the scanner may pass it once it answers again.
 *
 * A PDF is the hard one. A viewer takes a document's objects from compressed
 * "object streams", and nothing in the file has to say honestly which streams
 * those are, or which dictionary goes with which stream. So:
 *  - A stream whose dictionary says it holds objects (by type, or by the
 *    `/First` every object stream needs) must decode here the way that
 *    dictionary says, and start the way an object stream starts. The encoding
 *    is read from `/Filter` and from `/F`, which one viewer takes for its
 *    short form.
 *  - Every other stream is looked at briefly (out of its text armour, if it
 *    is in one) and read in full when it starts with two numbers, which is
 *    how an object stream starts. A start that is only white space is read
 *    on until it says something.
 *  - A file with either of those names in it must not name, anywhere, an
 *    encoding that could keep objects from this check. That is asked of the
 *    whole file because the pairing of dictionary and stream can be forged.
 *    It refuses a PDF with bookmarks that also holds a stream in one of the
 *    two old encodings this check does not decode.
 * That is a judgement on the bytes, not a parse of the document.
 *
 * What it cannot see, and the scanner can:
 *  - known malware by signature;
 *  - PDF objects in a stream that this check pairs with the wrong dictionary
 *    (text inside a dictionary can be written to read as the start of a
 *    stream, and one stream can be written inside another's dictionary) when
 *    that stream is also behind a predictor, behind an encoding meant for
 *    pictures (a file may name those anywhere, since most files have
 *    pictures), in text armour with stray characters that a viewer skips, or
 *    starts with words where the numbers of its table belong, which one
 *    viewer passes over;
 *  - PDF objects behind an encoding this check does not decode, in a stream
 *    that says it holds objects only through a `/First` kept in another
 *    object, or does not say so at all (a few viewers need neither);
 *  - XML external entities inside a compressed Office part;
 *  - what an image carries beyond being an image: it is taken at its first
 *    bytes.
 * It is also wrong the other way now and then. A name it looks for can turn
 * up by chance in a picture's compressed bytes, in about one PDF in a
 * thousand for each megabyte of pictures it holds, and that PDF is refused.
 * So is a document whose own text spells one of those names after a slash on
 * a page that starts with two numbers, and one with a page written without
 * compression that carries a small picture in its own instructions ahead of
 * a stream of objects (the picture's short encoding key reads as the
 * stream's).
 *
 * This file is the way in, and reads the legacy Word format itself. The PDF
 * and the Word archive are read in lib/upload-structure/.
 */
import { checkPdf } from './upload-structure/pdf-streams';
import {
    WorkSpentError,
    startsWith,
    type StructureCheckResult,
    type StructureFindings,
    type StructureRisks,
} from './upload-structure/risks';
import { checkArchive } from './upload-structure/word-archive';

export type { StructureCheckResult, StructureRisks } from './upload-structure/risks';

/** The sector size of a compound file, and where a Word binary starts in its stream. */
const COMPOUND_SECTOR_BYTES = 512;
const WORD_BINARY_IDENT = 0xa5ec;
/** The versions Word has written, from Word 6 on. */
const WORD_BINARY_VERSION_MIN = 0x0065;
const WORD_BINARY_VERSION_MAX = 0x0200;
const WORD_BINARY_FLAGS_AT = 0x0a;
const WORD_BINARY_ENCRYPTED_FLAG = 0x0100;

function isProgram(file: Buffer): boolean {
    return (
        startsWith(file, [0x4d, 0x5a]) || // Windows
        startsWith(file, [0x7f, 0x45, 0x4c, 0x46]) || // ELF
        startsWith(file, [0xfe, 0xed, 0xfa, 0xce]) || // Mach-O, and its variants
        startsWith(file, [0xfe, 0xed, 0xfa, 0xcf]) ||
        startsWith(file, [0xce, 0xfa, 0xed, 0xfe]) ||
        startsWith(file, [0xcf, 0xfa, 0xed, 0xfe]) ||
        startsWith(file, [0xca, 0xfe, 0xba, 0xbe]) // Java class, universal binary
    );
}

function isImage(file: Buffer): boolean {
    return (
        startsWith(file, [0xff, 0xd8, 0xff]) || // JPEG
        startsWith(file, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) || // PNG
        (startsWith(file, [0x52, 0x49, 0x46, 0x46]) && startsWith(file, [0x57, 0x45, 0x42, 0x50], 8)) // WebP
    );
}

// ── Legacy Office (compound file) ───────────────────────────────────────────

/**
 * True when a Word binary in this compound file says it is encrypted. A Word
 * binary's stream starts on a sector boundary with a fixed mark, and one of
 * the flags after it is "encrypted". The older ways of locking a .doc set that
 * flag and leave no stream named for it.
 */
function wordBinaryIsEncrypted(file: Buffer): boolean {
    for (let at = COMPOUND_SECTOR_BYTES; at + WORD_BINARY_FLAGS_AT + 2 <= file.length; at += COMPOUND_SECTOR_BYTES) {
        if (file.readUInt16LE(at) !== WORD_BINARY_IDENT) continue;
        // The version number that follows the mark, so that two bytes of a
        // picture which happen to match the mark are not read as a document.
        const version = file.readUInt16LE(at + 2);
        if (version < WORD_BINARY_VERSION_MIN || version > WORD_BINARY_VERSION_MAX) continue;
        if ((file.readUInt16LE(at + WORD_BINARY_FLAGS_AT) & WORD_BINARY_ENCRYPTED_FLAG) !== 0) return true;
    }
    return false;
}

function checkCompoundFile(file: Buffer): StructureFindings {
    // Storage and stream names are kept as UTF-16 in the file's directory.
    const hasName = (name: string) => file.includes(Buffer.from(name, 'utf16le'));
    // Installers and other Office formats are compound files too. Only a Word
    // document is accepted, and it always has this stream.
    const isWord = hasName('WordDocument');
    // A packaged object: any file at all, a program included, inside the document.
    const carriesFile = hasName('Ole10Native');
    return {
        ...(hasName('_VBA_PROJECT') ? { macros: true } : {}),
        ...(hasName('EncryptedPackage') || wordBinaryIsEncrypted(file) ? { passwordProtected: true } : {}),
        ...(!isWord || carriesFile ? { invalidFile: true } : {}),
    };
}

// ── entry point ─────────────────────────────────────────────────────────────

function findingsOf(file: Buffer): StructureFindings {
    if (isProgram(file)) return { executable: true };
    if (startsWith(file, [0x23, 0x21])) return { script: true }; // #!
    if (startsWith(file, [0x25, 0x50, 0x44, 0x46])) return checkPdf(file); // %PDF
    if (startsWith(file, [0x50, 0x4b])) return checkArchive(file); // PK
    if (startsWith(file, [0xd0, 0xcf, 0x11, 0xe0])) return checkCompoundFile(file);
    if (isImage(file)) return {};
    // None of the formats an upload route accepts: nothing here can read it.
    return { unread: true };
}

/** Looks at the file's own bytes. Never throws: a file it cannot read is a file it does not vouch for. */
export function checkFileStructure(file: Buffer): StructureCheckResult {
    let findings: StructureFindings;
    let checkFault: string | undefined;
    try {
        findings = findingsOf(file);
    } catch (error) {
        findings = { unread: true };
        // Running out of the work one file gets is an answer about the file.
        // Anything else is a fault in this check, and the caller should hear of it.
        if (!(error instanceof WorkSpentError)) checkFault = error instanceof Error ? error.name : 'unknown error';
    }
    const { unread, ...named } = findings;
    const turnedDown = Object.values(named).some(Boolean);
    const contentRisks: StructureRisks = { ...named, ...(unread || named.invalidFile ? { invalidFile: true } : {}) };
    return {
        clean: !turnedDown && !unread,
        contentRisks,
        couldNotRead: unread === true && !turnedDown,
        ...(checkFault ? { checkFault } : {}),
    };
}
