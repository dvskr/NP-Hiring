/** Joins class names, leaving out the ones that are not there. */
export function cx(...parts: ReadonlyArray<string | false | null | undefined>): string {
    return parts.filter(Boolean).join(' ');
}
