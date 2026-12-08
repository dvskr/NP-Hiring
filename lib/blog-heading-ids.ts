/**
 * Ids for the headings of one blog post. markdownToHtml gives each heading
 * an id and extractHeadings builds the contents list from the same headings,
 * so both take their ids from one allocator, walking the post in document
 * order: the first heading with a given text keeps the plain slug, a later
 * one takes -2, -3 and so on. A post that repeats a question in its FAQ
 * section once gave two headings one id, so the page carried a duplicate id
 * and the contents list linked the second entry to the first heading.
 */

/** A heading's text as an id: lowercase, punctuation dropped, spaces to hyphens. */
export function headingSlug(text: string): string {
    return text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
}

/**
 * Returns a function that gives each heading of one document an id no other
 * heading in it has. A heading with no letters or digits is "section", as on
 * the sister board this allocator was ported from.
 */
export function createHeadingIdAllocator(): (text: string) => string {
    const used = new Set<string>();
    return (text) => {
        const base = headingSlug(text) || 'section';
        let id = base;
        for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
        used.add(id);
        return id;
    };
}
