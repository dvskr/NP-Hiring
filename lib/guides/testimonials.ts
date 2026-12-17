import type { ProductSlug } from '@/lib/guides/catalog';

/**
 * What buyers have said about the guides, for the store page
 * (components/guides/GuideTestimonials.tsx).
 *
 * The list is empty, and the store shows nothing for it, until a real buyer
 * has agreed to be quoted. Add an entry only when all of this is true:
 *   - a real buyer of the guide or bundle wrote the words. Trim them if you
 *     must, never reword them;
 *   - that buyer agreed, in writing, to see them published on the store;
 *   - the name and credentials are printed the way the buyer approved them.
 *
 * Never put a sample, a placeholder or a paraphrase here: the store prints
 * every entry as a real reader's words. The list holds no star rating, and no
 * review or rating structured data is built from it.
 */
export interface GuideTestimonial {
    /** The buyer's own words, as they approved them. */
    readonly quote: string;
    /** The name the buyer agreed to print, such as "Dana R." or "Dana Reyes". */
    readonly name: string;
    /** Credentials or role as the buyer gave them, such as "FNP-C". */
    readonly credentials?: string;
    /** The guide or bundle the buyer bought. */
    readonly product: ProductSlug;
    /** The day the buyer agreed to be quoted, YYYY-MM-DD. The record of consent; the store does not print it. */
    readonly approvedOn: string;
}

export const GUIDE_TESTIMONIALS: readonly GuideTestimonial[] = [];
