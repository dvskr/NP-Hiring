/**
 * Image SEO for the sitemaps (indexing audit FB-4, CS-01, TECH-01, CQ-04,
 * B-01, fixSoon 15).
 *
 * The standalone /image-sitemap.xml is retired: it listed a page for every
 * state diorama and every static route with no index gate, so it offered
 * Google 52 noindex pages (/post-job, /job-alerts and the thin state hubs and
 * salary guides) and 14 that 404, plus /api/og text cards with no image
 * search value. Its route is deleted (the URL answers 404, the documented way
 * to make Google drop a sitemap it already knows) and robots.txt no longer
 * lists it.
 *
 * A state page's own picture rides on the primary sitemap entry that already
 * passed its index gate: app/sitemap.ts attaches it (MetadataRoute.Sitemap
 * `images`, emitted as <image:image><image:loc>) to the gated
 * /jobs/state/{slug} entry (the state diorama that page renders) and to the
 * gated /salary-guide/{slug} entry (the state island its hero draws since the
 * Berry Editorial redesign of 2026-12-08). Each entry names only the picture
 * its own page shows. An image can therefore never be offered for a page
 * Google should not index, and there is no second list to drift from the
 * gates.
 */

// The diorama path comes from the component the state job page renders
// (app/jobs/state/[state]). That module owns the slug to artwork contract and
// is pinned against the real directory listing by
// tests/regressions/p2-state-imagery-diorama-wiring.test.ts. The island path
// comes from the list the salary guide's hero reads.
import { stateDioramaSrc } from '@/components/StateImage';
import { stateIslandSrc } from '@/components/state-islands';

/**
 * The absolute image URLs a state job page's sitemap entry carries: its
 * diorama, or none when no artwork ships for the slug.
 */
export function stateDioramaSitemapImages(stateSlug: string, baseUrl: string): string[] {
    return absoluteImages(stateDioramaSrc(stateSlug), baseUrl);
}

/**
 * The absolute image URLs a state salary guide's sitemap entry carries: the
 * island its hero draws, or none for a state without one (that hero shows the
 * map drawing instead).
 */
export function stateIslandSitemapImages(stateSlug: string, baseUrl: string): string[] {
    return absoluteImages(stateIslandSrc(stateSlug), baseUrl);
}

/** A site path as an absolute URL, the base and the path joined once. */
function absoluteImages(src: string | null, baseUrl: string): string[] {
    return src ? [`${baseUrl.replace(/\/+$/, '')}${src}`] : [];
}
