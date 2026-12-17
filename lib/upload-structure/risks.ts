/**
 * What the file check in lib/upload-structure-check.ts reports, and the few
 * things its parts share.
 */

export interface StructureRisks {
    executable?: boolean;
    invalidFile?: boolean;
    script?: boolean;
    passwordProtected?: boolean;
    macros?: boolean;
}

/**
 * What a part of the check found. `invalidFile` here is a file the check read
 * and turns down for what it is (it carries another file, or it is no kind of
 * document the upload routes take). `unread` is kept apart from it until the
 * result is put together: something in the file could not be read here, which
 * says nothing about the file.
 */
export interface StructureFindings extends StructureRisks {
    unread?: boolean;
}

export interface StructureCheckResult {
    clean: boolean;
    /** `invalidFile` is set for a file that was turned down for what it is, and for one that could not be read. */
    contentRisks: StructureRisks;
    /**
     * True when the only thing against the file is that this check could not
     * read it. The virus scanner may pass such a file once it answers again,
     * so the person is asked to try later instead of being told the file is
     * bad.
     */
    couldNotRead: boolean;
    /**
     * The class of an error the check itself ran into, when it did. That is a
     * fault in the check and not a property of the file (which is then
     * reported as not read), so the caller logs it.
     */
    checkFault?: string;
}

/**
 * Thrown when one file has used up the work the check does for one file. The
 * check turns it into `unread`; any other error is a fault in the check.
 */
export class WorkSpentError extends Error {
    constructor() {
        super('This file asks for more work than the check does for one file.');
        this.name = 'WorkSpentError';
    }
}

/** The findings of several parts as one. */
export function mergeFindings(parts: readonly StructureFindings[]): StructureFindings {
    const merged: StructureFindings = {};
    for (const part of parts) {
        for (const [risk, found] of Object.entries(part) as Array<[keyof StructureFindings, boolean | undefined]>) {
            if (found) merged[risk] = true;
        }
    }
    return merged;
}

export function startsWith(file: Buffer, bytes: readonly number[], at = 0): boolean {
    return file.length >= at + bytes.length && bytes.every((byte, i) => file[at + i] === byte);
}
