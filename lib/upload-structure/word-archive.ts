/**
 * The Word half of lib/upload-structure-check.ts: a .docx is a zip archive,
 * and what it carries is told from its entries and from its own list of its
 * parts. The reasons are in that file's header.
 */
import { inflateRawSync } from 'node:zlib';
import { startsWith, type StructureFindings } from './risks';

const MAX_ARCHIVE_ENTRIES = 5_000;
/** No part of an Office document has a name near this long. */
const MAX_ENTRY_NAME_BYTES = 1_024;
/**
 * The list of parts is not read past this, stored or deflated. Word's is a
 * few kilobytes, and every pattern below is run over the whole of it.
 */
const MAX_PART_LIST_BYTES = 1024 * 1024;

const ZIP_LOCAL_HEADER = 0x04034b50;
const ZIP_CENTRAL_HEADER = 0x02014b50;
const ZIP_ENCRYPTED_FLAG = 0x0001;
const ZIP_STORED = 0;
const ZIP_DEFLATED = 8;
/**
 * The highest "version needed" and packing method any zip writer has used.
 * Some writers put the system they ran on in the version's upper byte, and
 * the format defines twenty of those.
 */
const ZIP_MAX_VERSION_NEEDED = 63;
const ZIP_MAX_HOST_SYSTEM = 19;
const ZIP_MAX_METHOD = 99;
const CONTENT_TYPES_PART = '[content_types].xml';
/** The type a Word document or template declares for its main part, with macros or without. */
const WORD_MAIN_PART = /application\/vnd\.(?:openxmlformats-officedocument\.wordprocessingml\.(?:document|template)\.main\+xml|ms-word\.)/i;

/** An XML declaration, after the three bytes that may mark UTF-8, naming any encoding but UTF-8. */
const OTHER_ENCODING_DECLARED = /^(?:\xef\xbb\xbf)?\s*<\?xml[^>]*\bencoding\s*=\s*["'](?!utf-8["'])/i;
const XML_DECLARATION_SHOWN = 512;

const PROGRAM_NAME = /\.(?:exe|dll|scr|com|msi|cpl|jar|pif|lnk)$/i;
const SCRIPT_NAME = /\.(?:js|jse|vbs|vbe|wsf|wsh|ps1|bat|cmd|sh|hta|py)$/i;
const MACRO_PART_NAME = /(?:^|\/)vba(?:Project|Data)[^/]*$/i;

interface ArchiveEntry {
    name: string;
    encrypted: boolean;
    /** How the part is packed, how long it is packed, and where its local header is. */
    method: number;
    packedBytes: number;
    localHeaderAt: number;
}

interface Archive {
    entries: ArchiveEntry[];
    /** False when a name is longer than any real part's, or there are more entries than are read. */
    readable: boolean;
}

const ZIP_HEADER_LAYOUTS = [
    { signature: ZIP_LOCAL_HEADER, versionAt: 4, flagsAt: 6, methodAt: 8, packedAt: 18, nameLengthAt: 26, nameAt: 30, localOffsetAt: -1 },
    { signature: ZIP_CENTRAL_HEADER, versionAt: 6, flagsAt: 8, methodAt: 10, packedAt: 20, nameLengthAt: 28, nameAt: 46, localOffsetAt: 42 },
] as const;

/** Entry names and flags, read from the local and the central headers alike. */
function archiveEntries(file: Buffer): Archive {
    const entries: ArchiveEntry[] = [];
    for (let i = 0; i + 4 <= file.length; i += 1) {
        if (file[i] !== 0x50 || file[i + 1] !== 0x4b) continue;
        const signature = file.readUInt32LE(i);
        const layout = ZIP_HEADER_LAYOUTS.find((l) => l.signature === signature);
        if (!layout || i + layout.nameAt > file.length) continue;
        // Four bytes of a picture match a header's mark now and then. A header
        // also states a version and a packing method, and those of a real one
        // are small numbers.
        const method = file.readUInt16LE(i + layout.methodAt);
        const version = file.readUInt16LE(i + layout.versionAt);
        if ((version & 0xff) > ZIP_MAX_VERSION_NEEDED || version >> 8 > ZIP_MAX_HOST_SYSTEM || method > ZIP_MAX_METHOD) continue;
        const nameLength = file.readUInt16LE(i + layout.nameLengthAt);
        const nameEnd = i + layout.nameAt + nameLength;
        if (nameEnd > file.length) continue;
        // Entries past the cap would go unread, and a part hidden behind
        // thousands of decoys is what the cap would then let through.
        if (nameLength > MAX_ENTRY_NAME_BYTES || entries.length >= MAX_ARCHIVE_ENTRIES) return { entries, readable: false };
        entries.push({
            name: file.toString('utf8', i + layout.nameAt, nameEnd),
            encrypted: (file.readUInt16LE(i + layout.flagsAt) & ZIP_ENCRYPTED_FLAG) !== 0,
            method,
            packedBytes: file.readUInt32LE(i + layout.packedAt),
            localHeaderAt: layout.localOffsetAt < 0 ? i : file.readUInt32LE(i + layout.localOffsetAt),
        });
    }
    return { entries, readable: true };
}

/** The bytes of the archive part that lists the document's parts. Null when it cannot be read here. */
function partListBytes(file: Buffer, entry: ArchiveEntry): Buffer | null {
    const at = entry.localHeaderAt;
    if (at + 30 > file.length || file.readUInt32LE(at) !== ZIP_LOCAL_HEADER) return null;
    const dataStart = at + 30 + file.readUInt16LE(at + 26) + file.readUInt16LE(at + 28);
    if (dataStart > file.length) return null;
    if (entry.method === ZIP_STORED) {
        // Stored as written, so only the headers say how long it is. With no
        // length, or one past what is read here, part of it would go unread.
        const end = dataStart + entry.packedBytes;
        if (entry.packedBytes === 0 || entry.packedBytes > MAX_PART_LIST_BYTES || end > file.length) return null;
        return file.subarray(dataStart, end);
    }
    if (entry.method !== ZIP_DEFLATED) return null;
    try {
        // The decoder stops at the end of the part by itself, and fails past the cap.
        return inflateRawSync(file.subarray(dataStart), { maxOutputLength: MAX_PART_LIST_BYTES });
    } catch {
        return null;
    }
}

/**
 * The document's own list of its parts, as text. 'none' when the archive has
 * no such list (it is some other archive), 'unread' when it has one that
 * cannot be read here the way Word reads it.
 */
function partListText(file: Buffer, entries: readonly ArchiveEntry[]): { text: string } | 'none' | 'unread' {
    const lists = entries.filter((e) => e.name.toLowerCase() === CONTENT_TYPES_PART);
    if (lists.length === 0) return 'none';
    // One list, in one place, packed one way: a local header and the
    // directory's entry for it. Two lists, or headers that disagree, and
    // which one Word reads cannot be told from here. Reading each of
    // thousands of entries that all point at one part is also how a small
    // file was made to take minutes.
    const [list] = lists;
    if (lists.some((e) => e.localHeaderAt !== list.localHeaderAt || e.method !== list.method)) return 'unread';
    const bytes = partListBytes(file, { ...list, packedBytes: Math.max(...lists.map((e) => e.packedBytes)) });
    if (bytes === null) return 'unread';
    // Word writes the list as UTF-8. In UTF-16 the names in it would not read
    // as names here, and text put in for a reader of bytes would: two bytes
    // of plain text are one character of UTF-16.
    if (bytes.includes(0) || startsWith(bytes, [0xff, 0xfe]) || startsWith(bytes, [0xfe, 0xff])) return 'unread';
    const text = bytes.toString('latin1');
    // The same for any other encoding the list says it is in. That is said in
    // its first line and nowhere else, so only its start is read for it.
    if (OTHER_ENCODING_DECLARED.test(text.slice(0, XML_DECLARATION_SHOWN))) return 'unread';
    // A document type definition can stand a short name in for any text. Word
    // refuses a list that has one.
    if (/<!(?:DOCTYPE|ENTITY)/i.test(text)) return 'unread';
    // A character can also be written as its number.
    return {
        text: text.replace(/&#(?:x([0-9a-f]{1,6})|(\d{1,7}));/gi, (_reference, hex?: string, decimal?: string) => {
            const code = hex ? parseInt(hex, 16) : parseInt(decimal ?? '', 10);
            return code <= 0x10ffff ? String.fromCodePoint(code) : '';
        }),
    };
}

/**
 * What the document's own list of its parts says. Word runs a macro project
 * by the type declared here, whatever the part is called, so a renamed part
 * still shows.
 */
function declaredPartFindings(file: Buffer, entries: readonly ArchiveEntry[]): StructureFindings {
    const list = partListText(file, entries);
    if (list === 'unread') return { unread: true };
    // The list has to say this is a Word document. An archive with no list,
    // or with only a file by the list's name in it, is some other archive.
    if (list === 'none' || !WORD_MAIN_PART.test(list.text)) return { invalidFile: true };
    return {
        ...(/vbaProject|macroEnabled/i.test(list.text) ? { macros: true } : {}),
        ...(/activeX/i.test(list.text) ? { script: true } : {}),
        // A packaged object can wrap any file, a program included.
        ...(/officedocument\.oleObject/i.test(list.text) ? { invalidFile: true } : {}),
    };
}

export function checkArchive(file: Buffer): StructureFindings {
    const { entries, readable } = archiveEntries(file);
    const declared = declaredPartFindings(file, entries);
    return {
        ...(declared.macros || entries.some((e) => MACRO_PART_NAME.test(e.name)) ? { macros: true } : {}),
        ...(entries.some((e) => PROGRAM_NAME.test(e.name)) ? { executable: true } : {}),
        ...(declared.script || entries.some((e) => SCRIPT_NAME.test(e.name)) ? { script: true } : {}),
        ...(entries.some((e) => e.encrypted) ? { passwordProtected: true } : {}),
        ...(declared.invalidFile ? { invalidFile: true } : {}),
        ...(!readable || declared.unread ? { unread: true } : {}),
    };
}
