/**
 * The states drawn so far as "islands" (public/images/berry/islands): the
 * same set as the home page's Top states stage (STAGE_ISLANDS in
 * components/TopStatesList.tsx). A state outside it has no drawing, so its
 * surface shows an icon instead.
 *
 * The /scope-of-practice atlas and the company profile's practice rules both
 * read this one list. The berry pictures test counts the files as named
 * through TopStatesList's set, so the two lists must stay the same.
 */
const STATE_ISLAND_SLUGS: ReadonlySet<string> = new Set([
    'alabama', 'alaska', 'arizona', 'arkansas', 'california',
    'colorado', 'connecticut', 'delaware', 'district-of-columbia', 'florida',
    'georgia', 'illinois', 'iowa', 'kansas', 'kentucky',
    'maryland', 'massachusetts', 'michigan', 'minnesota', 'mississippi',
    'missouri', 'montana', 'nebraska', 'new-hampshire', 'new-mexico',
    'new-york', 'north-carolina', 'north-dakota', 'ohio', 'oklahoma',
    'oregon', 'pennsylvania', 'puerto-rico', 'rhode-island', 'south-carolina',
    'tennessee', 'texas', 'utah', 'vermont', 'virginia',
    'washington', 'west-virginia', 'wisconsin', 'wyoming',
]);

/** The island picture of a state by its URL slug, or null when it has none. */
export function stateIslandSrc(stateSlug: string): string | null {
    return STATE_ISLAND_SLUGS.has(stateSlug) ? `/images/berry/islands/${stateSlug}.webp` : null;
}
