/**
 * Saved-candidate tag colours (unit T1). A tag's colour is saved with the tag (/api/employer/tags), so these are
 * stored values, not the kit's tokens: the chooser offers them by name and a tag is drawn on a tint of its colour.
 */
import type { CSSProperties } from 'react';

export const TAG_COLORS: ReadonlyArray<{ value: string; name: string }> = [
    { value: '#115E59', name: 'Teal' },
    { value: '#7C3AED', name: 'Violet' },
    { value: '#D97706', name: 'Amber' },
    { value: '#DC2626', name: 'Red' },
    { value: '#2563EB', name: 'Blue' },
    { value: '#059669', name: 'Green' },
    { value: '#DB2777', name: 'Pink' },
    { value: '#6366F1', name: 'Indigo' },
];

const LEGACY_TAG_TEAL = '#0d9488';
const FALLBACK = '#6B7F8A';

/**
 * Tags saved before the palette changed still hold the old brand teal, which is under 4.5:1 as small text on its own
 * tint. Map it when drawing; every other stored colour is returned as it is.
 */
export function readableTagColor(color: string): string {
    return color.toLowerCase() === LEGACY_TAG_TEAL ? '#115E59' : color;
}

/**
 * A tag: the page's ink on a tint of the tag's colour, inside a full border of that colour. The colour says which
 * tag it is and the ink keeps the name readable: amber, green and pink as small text on their own tint were under
 * 4.5:1, and ink on any of these tints is far over it.
 */
export function tagLook(color: string | undefined): CSSProperties {
    const c = readableTagColor(color || FALLBACK);
    return { color: 'var(--emp-ink)', backgroundColor: `${c}1F`, borderColor: `${c}99` };
}
