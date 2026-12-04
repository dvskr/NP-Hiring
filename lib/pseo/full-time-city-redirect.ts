/**
 * lib/pseo/full-time-city-redirect.ts
 *
 * /jobs/full-time/city/{slug} answers a permanent redirect to the city's
 * local page (rank audit 2026-12-04 B5). Full-time is most of the board's
 * postings, so the full-time by city page was the city page twice, and Google
 * showed it for the generic city search ("nurse practitioner jobs houston")
 * ahead of the curated metro page. The target is the one internal links use
 * (lib/city-link-path.ts): the metro page for a curated metro, else the city
 * page. A slug the dataset does not know has no local page, so it gets no
 * target and keeps the 410 an unrecognised city has always had.
 *
 * Edge-safe: it reads only the metro list and the city slug allow-list that
 * the middleware already imports.
 */
import { getAllMetroSlugs } from '@/lib/metro-data';
import { isKnownCitySlug } from '@/lib/pseo/city-data/city-slugs-edge';

const METRO_SLUGS: ReadonlySet<string> = new Set(getAllMetroSlugs());

/** The category whose city pages are folded into the city page. */
export const FOLDED_CITY_CATEGORY = 'full-time';

/** The 308 target for a /jobs/full-time/city/{slug} path, or null for any other path or an unknown city. */
export function fullTimeCityRedirectTarget(pathname: string): string | null {
  const segs = pathname.split('/').filter(Boolean);
  if (segs.length !== 4 || segs[0] !== 'jobs' || segs[1] !== FOLDED_CITY_CATEGORY || segs[2] !== 'city') return null;
  const slug = segs[3].toLowerCase();
  if (METRO_SLUGS.has(slug)) return `/jobs/metro/${slug}`;
  return isKnownCitySlug(slug) ? `/jobs/city/${slug}` : null;
}
