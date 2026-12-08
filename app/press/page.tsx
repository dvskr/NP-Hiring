/**
 * /press — media + data room (content audit P2 #9, trust cluster).
 *
 * The press@ inbox already existed and is cited by the licensure checker
 * and the salary guide; this is the page those citations land on.
 *
 * TRUTH RULES this page is built around:
 *   - Every national statistic renders from lib/stats-sources.ts — the
 *     same objects /editorial-policy, /salary-guide, and the pSEO layer
 *     cite. No figure is retyped here.
 *   - The practice-authority breakdown is DERIVED at render time from
 *     lib/state-practice-authority.ts via getStatesByAuthority(), so the
 *     counts on this page cannot drift from the dataset the state pages
 *     and licensure checker read.
 *   - Board inventory is a live aggregate over the same
 *     activeIndexableJobWhere() filter the sitemaps and feed use. If the
 *     database is unreachable the whole block is OMITTED rather than
 *     rendered from a fallback constant — a press page must never quote a
 *     placeholder number.
 *   - Brand assets are real files in public/. No asset is offered that
 *     does not exist on disk, no two entries are the same file under
 *     different names, and the stated dimensions are read back from the
 *     PNG header by the regression guard — "the link resolves" is not a
 *     high enough bar for a press kit, since a false description of a
 *     real file passes it.
 *   - No journalist, publication, or coverage clipping is invented. There
 *     is no "as seen in" strip, because there is nothing to put in it.
 */
import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, Download } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import CopyCitation from '@/components/CopyCitation';
import BerryIcon from '@/components/berry/BerryIcon';
import TrustHero from '@/components/trust/TrustHero';
import { TRUST_BASE_CSS } from '@/components/trust/trust-styles';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { canonicalActiveJobWhere, canonicalEmployerWhere } from '@/lib/canonical-counts';
import { brand } from '@/config/brand';
import { STAT_SOURCES, STATS_LAST_REVIEWED } from '@/lib/stats-sources';
import { getStatesByAuthority } from '@/lib/state-practice-authority';
// P5 A7/A8: the /reports surfaces this page links to. Links render from the
// same array the /reports hub renders from, so this list can never name a
// report that has no page.
import { ALL_REPORTS, NP_PAY_REPORT, REPORTS_HUB_PATH } from '@/lib/reports/editions';
import { NP_PAY_CSV_PATH } from '@/lib/reports/np-pay-model';

/** Live aggregates are cheap enough hourly; the stat table is static. */
export const revalidate = 3600;

export const metadata: Metadata = {
    title: 'Press & Data Room',
    description: `Media resources for ${brand.name}: the ${brand.niche.long} workforce data we publish, how each figure is produced, how to cite it, brand assets, and our press contact.`,
    alternates: { canonical: `${brand.baseUrl}/press` },
    robots: { index: true, follow: true },
    openGraph: {
        title: `${brand.name} | Press & Data Room`,
        description: `${brand.niche.long} workforce data, methodology, brand assets, and media contact.`,
        images: [
            {
                url: `${brand.baseUrl}/api/og?title=${encodeURIComponent('Press & Data Room')}&type=page`,
                width: 1200,
                height: 630,
                alt: `${brand.name} press and data room`,
            },
        ],
    },
};

/**
 * Muted/meta text. The site's old muted grey, #6B7F8A, measures 4.177:1 on
 * #FFFFFF and 3.689:1 on #F5F0EB, under the 4.5:1 AA minimum for
 * normal-size text, and is named as a known contrast gap on /accessibility.
 * Since the Berry Editorial pass (2026-12-08) the muted text is the palette's
 * muted plum: 6.87:1 on #FFFFFF, 6.53:1 on the cream #FFF8F2, 6.07:1 on
 * #F5F0EB, 5.73:1 on the leaf tint, 5.66:1 on the blush and 5.34:1 on the
 * apricot this page paints, while staying subordinate to body copy (#4A5568
 * measures 7.53:1 on white). Ratios are sRGB relative luminance per WCAG 2.x;
 * recompute before changing this value.
 */
const MUTED_TEXT = '#74505F';

/* Berry Editorial (2026-12-08). The data room reads like a magazine: each
   band its own ground and layout.
     hero              cream      words left, one apricot arch right that
                                  holds the employer track drawing
     the figures       white      the table beside practice authority in a
                                  ruled side column, its three counts on
                                  tiles of three grounds
     our own listings  leaf tint  three figures in a row (only when the live
                                  count is available)
     data reports      blush      the heading and a book on the left, the
                                  reports on hairlines with arrows on the right
     methodology       cream      the five rules as serif lines, each led by a
                                  mark of its own
     how to cite us    apricot    the heading beside its lede, then the
                                  citation and its note on one wide white card
     brand assets and  white      the files as download cards that show what
     company facts                they hold, beside the facts on hairlines
     media contact     berry      cream words, the band the page ends on
   The last band runs under the footer's rounded corners (trust-styles.ts).

   Static CSS only: no template interpolation in style blocks.

   Contrast: a figure's value is berry on white (6.3:1); a table cell
   #4E3440 on white (11.1:1); the tiles' counts are berry on blush (5.2:1),
   leaf #23704E on leaf tint (5.0:1) and ink on apricot (12.3:1); on the berry
   band the words are cream #FFF8F2 (6.0:1) and the links apricot #FFDCC6
   (4.9:1). */
const PRESS_CSS = `
.pr-anchor { scroll-margin-top: 112px; }
.pr-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px 48px;
    margin-bottom: clamp(28px, 3vw, 48px);
}
.pr-head-words { flex: 1 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 18px; }
.pr-mat { width: clamp(80px, 6vw, 100px); aspect-ratio: 1 / 1; }

/* ── The figures: the table and practice authority in a ruled column, half
   the box each, so the two count tiles side by side keep 240 pixels or more
   in the 1200 pixel box ── */
.pr-figures {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 40px clamp(32px, 4vw, 72px);
    align-items: start;
}
.pr-table { width: 100%; border-collapse: collapse; font-size: 15px; line-height: 1.5; }
.pr-table caption {
    caption-side: bottom;
    text-align: left;
    padding-top: 14px;
    font-size: 13.5px;
    color: #74505F;
}
/* A column's head starts where its cells' words start: 12px in, as the
   cells are, and the first column flush. */
.pr-table thead th {
    padding: 0 12px 12px;
    border-bottom: 1px solid #EADBD3;
    text-align: left;
    font-size: 13.5px;
    font-weight: 700;
    color: #74505F;
}
.pr-table thead th:first-child { padding-left: 0; }
.pr-table tbody tr { border-bottom: 1px solid #EADBD3; }
.pr-table tbody th {
    padding: 16px 16px 16px 0;
    text-align: left;
    font-weight: 600;
    color: #3A1626;
    vertical-align: top;
}
.pr-table td { padding: 16px 12px; color: #4E3440; vertical-align: top; }
.pr-value {
    font-family: var(--font-heading);
    font-size: 21px;
    line-height: 1.2;
    color: #B8185F;
    white-space: nowrap;
}
.pr-asof { white-space: nowrap; }
.pr-side {
    min-width: 0;
    padding-left: clamp(0px, 3vw, 48px);
    border-left: 1px solid #EADBD3;
    display: flex;
    flex-direction: column;
    gap: 16px;
    font-size: 15.5px;
    line-height: 1.7;
    color: #4E3440;
}
.pr-side > p { margin: 0; }
.pr-tiles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
}
.pr-tile { padding: 20px 22px; border-radius: 24px; }
.pr-tile:first-child { grid-column: 1 / -1; border-radius: 28px 28px 28px 8px; }
.pr-tile-n {
    margin: 0;
    font-family: var(--font-heading);
    font-size: clamp(30px, 2.5vw, 38px);
    line-height: 1;
    color: #3A1626;
}
.pr-tile.tr-g-blush .pr-tile-n { color: #B8185F; }
.pr-tile.tr-g-leaftint .pr-tile-n { color: #23704E; }
.pr-tile-label { margin: 8px 0 4px; font-size: 15px; font-weight: 700; line-height: 1.35; color: #3A1626; }
.pr-tile-hint { margin: 0; font-size: 14px; line-height: 1.55; }
.pr-note { font-size: 14.5px; }

/* ── Our own listings: three figures, a third smaller since 2026-12-09 ── */
.pr-big {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
    margin-top: clamp(24px, 2.6vw, 40px);
}
.pr-big > div { padding: 8px 0 0; border-top: 1px solid #B7D6C2; }
.pr-big-n {
    margin: 14px 0 0;
    font-family: var(--font-heading);
    font-size: clamp(36px, 3.8vw, 60px);
    line-height: 1;
    letter-spacing: -0.02em;
    color: #3A1626;
}
.pr-big-label { margin: 10px 0 0; font-size: 15.5px; font-weight: 700; }

/* ── Data reports ── */
.pr-split {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 40px clamp(40px, 6vw, 112px);
}
.pr-split-side { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 22px; }
.pr-split-side .pr-mat { margin-top: auto; }
.pr-csv { margin: 24px 0 0; max-width: 68ch; font-size: 15.5px; line-height: 1.7; color: #4E3440; }

/* ── Methodology: the rules as serif lines, each mark level with its line ── */
.pr-rules { list-style: none; margin: clamp(24px, 2.6vw, 40px) 0 0; padding: 0; }
.pr-rules > li {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 8px clamp(28px, 4vw, 72px);
    padding: 24px 0 24px 46px;
    border-top: 1px solid #EADBD3;
    font-size: 16px;
    line-height: 1.7;
    color: #4E3440;
}
.pr-rules > li:last-child { border-bottom: 1px solid #EADBD3; }
.pr-rules > li::before {
    content: '';
    position: absolute;
    left: 0;
    top: 28px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: #B8185F;
}
.pr-rules > li:nth-child(5n + 2)::before { background: #23704E; border-radius: 100% 6px 100% 6px; }
.pr-rules > li:nth-child(5n + 3)::before { background: #3A1626; border-radius: 7px; }
.pr-rules > li:nth-child(5n + 4)::before { background: #B8185F; border-radius: 50% 50% 4px 4px; }
.pr-rules > li:nth-child(5n + 5)::before { background: #23704E; }
.pr-rules strong {
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.22;
    letter-spacing: -0.01em;
    color: #3A1626;
}
.pr-after { margin: 24px 0 0; max-width: 68ch; font-size: 15.5px; line-height: 1.7; color: #4E3440; }

/* ── How to cite us: a heading strip, then the citation on one wide card ── */
.pr-cite-head {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 16px clamp(40px, 6vw, 112px);
    align-items: end;
    margin-bottom: clamp(24px, 2.6vw, 40px);
}
.pr-cite-card {
    display: grid;
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    gap: 20px clamp(24px, 3vw, 48px);
    align-items: start;
    padding: clamp(22px, 2.6vw, 36px);
    border-radius: 32px;
    background: #FFFFFF;
    box-shadow: 0 24px 60px rgba(126, 15, 64, 0.1);
    font-size: 15.5px;
    line-height: 1.7;
    color: #4E3440;
}
.pr-cite-card > * { min-width: 0; }
.pr-cite-card > p { margin: 0; }
/* The shared CopyCitation draws a grey box with a green tick; here it takes
   the page's hairline, corners and ink, and its copy button the berry. */
.pr-cite-card > div > div:first-child {
    border-color: #EADBD3;
    border-radius: 18px;
    background: #FFF8F2;
    color: #3A1626;
}
.pr-cite-card > div > button { color: #B8185F; border-radius: 12px; }
.pr-cite-card > div > button svg { color: inherit; }
.pr-cite-card > div > button:hover { color: #9C134F; background: #FBE3EC; }
.pr-cite-card > div > button:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.pr-cite-card > div > span { color: #23704E; background: #DCEFE3; }

/* ── Brand assets and company facts ── */
.pr-pair {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    gap: 48px clamp(40px, 4vw, 64px);
    align-items: start;
}
.pr-pair > section { min-width: 0; }
.pr-pair p { font-size: 15.5px; line-height: 1.7; color: #4E3440; }
.pr-assets {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
    gap: 14px;
    margin: 20px 0 0;
}
.pr-asset {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 18px;
    border: 1px solid #EADBD3;
    border-radius: 24px;
    background: #FFF8F2;
    text-decoration: none;
    transition: border-color 0.15s ease, transform 0.15s ease, background-color 0.15s ease;
}
.pr-asset:hover { border-color: #B8185F; background: #FFFFFF; transform: translateY(-2px); }
.pr-asset:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.pr-asset-pic {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 96px;
    border-radius: 18px;
    background: #FFFFFF;
}
.pr-asset-pic img { width: 72px; height: 72px; object-fit: contain; }
/* public/logo.png keeps a transparent margin round its mark (the mark is 510
   by 678 of its 1024 by 1024), so at 72px the primary mark stood about half
   the size of the app icon's, which fills its file. The picture scales
   inside its tile until the mark is as tall as the icon's; only transparent
   margin passes the 72px box. */
.pr-asset[href="/logo.png"] .pr-asset-pic img { transform: scale(1.5); }
.pr-asset-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.pr-asset-label { display: block; font-size: 15px; font-weight: 700; color: #B8185F; }
.pr-asset-detail { display: block; margin-top: 2px; font-size: 13.5px; line-height: 1.45; }
.pr-asset .tr-go { width: 36px; height: 36px; }
/* A download arrow steps down rather than turning like a link's arrow. */
.pr-asset:hover .tr-go, .pr-asset:focus-visible .tr-go { transform: translateY(2px); }
.pr-facts { list-style: none; margin: 20px 0 0; padding: 0; }
.pr-facts > li {
    padding: 14px 0;
    border-top: 1px solid #EADBD3;
    font-size: 15.5px;
    line-height: 1.65;
    color: #4E3440;
}
.pr-facts > li:last-child { border-bottom: 1px solid #EADBD3; }
.pr-facts strong { color: #3A1626; }

/* ── Media contact ── */
.pr-contact {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 32px clamp(32px, 5vw, 96px);
    align-items: start;
}
.pr-contact-mat { width: clamp(88px, 7vw, 112px); aspect-ratio: 1 / 1; background: #FFF8F2; --bi-wash: #FBE3EC; }
.pr-contact .tr-prose { margin-top: 20px; font-size: 16.5px; }

/* Beside the company facts the three brand files take two thirds of the box,
   so in the 1200 pixel box each file card keeps 240 pixels or more. Below a
   1200 pixel window the two stack, as they do below 1024, so the files never
   fall two and one. */
@media (max-width: 1199px) {
    .pr-pair { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 1023px) {
    .pr-figures { grid-template-columns: minmax(0, 1fr); }
    .pr-side { padding-left: 0; padding-top: 32px; border-left: 0; border-top: 1px solid #EADBD3; }
}
@media (max-width: 900px) {
    .pr-split, .pr-cite-head, .pr-cite-card { grid-template-columns: minmax(0, 1fr); }
    .pr-rules > li { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 760px) {
    .pr-tiles, .pr-assets { grid-template-columns: minmax(0, 1fr); }
    /* A phone stacks the table (phone-stack, app/phone-layout.css) into
       blocks, and a caption that is a block stands where it is written:
       above the first row, which left the last row's hairline against the
       side column's rule. As a column of flex items the caption goes back
       under the rows, where a wider screen sets it. */
    .phone-stack.pr-table { display: flex; flex-direction: column; }
    .pr-table caption { order: 1; }
    .pr-rules > li { padding-left: 38px; }
    .pr-rules > li::before { width: 18px; height: 18px; top: 30px; }
    .pr-contact { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
    .pr-asset { transition: none; }
    .pr-asset:hover, .pr-asset:hover .tr-go, .pr-asset:focus-visible .tr-go { transform: none; }
}
`;

interface InventorySnapshot {
    totalJobs: number;
    totalEmployers: number;
    totalStates: number;
}

/**
 * Live board inventory. Returns null on any failure so the caller can omit
 * the block entirely — quoting a fallback constant on a page journalists
 * cite would be fabrication.
 *
 * Live review 2026-08-17 item #4a/#4c: counts now run through the canonical
 * predicates (lib/canonical-counts.ts) — the same activeIndexableJobWhere +
 * GLOBAL_EXCLUSIONS filter /jobs browses with — so this page can never quote
 * a bigger board than a journalist finds by clicking through. Employers are
 * the ONE shared definition (Company rows with ≥1 canonical active job), not
 * a distinct-employer-string count that disagreed with /companies and /about.
 * canonicalActiveJobWhere() carries no top-level OR, so composing the state
 * filter by spread cannot clobber the expiry gate.
 */
async function getInventorySnapshot(): Promise<InventorySnapshot | null> {
    try {
        const where = canonicalActiveJobWhere();
        const [totalJobs, totalEmployers, stateGroups] = await Promise.all([
            prisma.job.count({ where }),
            prisma.company.count({ where: canonicalEmployerWhere() }),
            prisma.job.groupBy({ by: ['state'], where: { ...where, state: { not: null } } }),
        ]);
        return {
            totalJobs,
            totalEmployers,
            totalStates: stateGroups.length,
        };
    } catch (error) {
        logger.error('[press] inventory snapshot unavailable — omitting the block', error);
        return null;
    }
}

/**
 * Downloadable brand assets. Every entry must be a DISTINCT file whose
 * description matches what a downloader actually receives.
 *
 * /logo-cropped.png was previously offered here as a second, "tighter
 * bounding box" mark. It is not one: it is byte-identical to /logo.png
 * (sha1 423968c48ad8d710d24fca0771c3bc35154c1c3e, both 1024 × 1024,
 * both 228,592 bytes). A design desk downloading the "cropped" version got
 * the same image with a different filename, which is a false description of
 * a real file — the worst kind for a press kit, because the link resolves.
 * It is dropped rather than relabelled; when a genuinely cropped mark is
 * produced, add it back with its real dimensions. The regression guard now
 * hashes these files and fails if two entries resolve to the same bytes.
 */
const BRAND_ASSETS: { href: string; label: string; detail: string }[] = [
    { href: '/logo.png', label: 'Primary logo', detail: 'PNG · 1024 × 1024 · transparent background' },
    { href: '/android-chrome-512x512.png', label: 'App icon', detail: 'PNG · 512 × 512' },
    { href: '/apple-touch-icon.png', label: 'Touch icon', detail: 'PNG · 180 × 180' },
];

export default async function PressPage() {
    const inventory = await getInventorySnapshot();

    // Derived at render time from the practice-authority dataset itself, so
    // these counts and the state pages can never disagree. D.C. is a
    // jurisdiction in the dataset, not a state: the full tier counts states
    // only and the tile names DC beside it, so this tile and the cited
    // "states + DC" figure agree, as /resources/fpa-guide does.
    const fullPracticeCount = getStatesByAuthority('full').filter((s) => s !== 'District of Columbia').length;
    const reducedPracticeCount = getStatesByAuthority('reduced').length;
    const restrictedPracticeCount = getStatesByAuthority('restricted').length;

    const dataSourceRows = [
        { label: `Median ${brand.niche.short} salary, United States`, stat: STAT_SOURCES.npMedianWageBls },
        { label: `Projected ${brand.niche.short} employment growth`, stat: STAT_SOURCES.blsGrowth2035 },
        { label: 'Population in primary-care shortage areas', stat: STAT_SOURCES.hrsaShortagePopulation },
        { label: 'Full Practice Authority jurisdictions', stat: STAT_SOURCES.fullPracticeStates },
    ];

    const citation = `${brand.name}, "${brand.niche.long} Salary Guide," ${brand.legal.entityName}. Data last verified ${STATS_LAST_REVIEWED}. ${brand.baseUrl}/salary-guide`;

    // Organization JSON-LD for the press/contact relationship. Derived from
    // config/brand.ts — the same object the visible copy renders from — and
    // escaped with the repo's < pattern so a stray angle bracket can
    // never terminate the script element early.
    const orgSchema = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        '@id': `${brand.baseUrl}/#organization`,
        name: brand.name,
        legalName: brand.legal.entityName,
        url: brand.baseUrl,
        logo: `${brand.baseUrl}/logo.png`,
        foundingDate: brand.legal.foundingYear,
        address: {
            '@type': 'PostalAddress',
            streetAddress: brand.legal.addressLine,
            addressLocality: brand.legal.addressCity,
            addressRegion: brand.legal.addressRegion,
            postalCode: brand.legal.addressPostalCode,
            addressCountry: brand.legal.addressCountry,
        },
        contactPoint: [
            {
                '@type': 'ContactPoint',
                contactType: 'press',
                email: brand.email.press,
                url: `${brand.baseUrl}/press`,
            },
        ],
    };

    return (
        <div className="tr-page">
            <style>{TRUST_BASE_CSS}</style>
            <style>{PRESS_CSS}</style>
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'Press', url: `${brand.baseUrl}/press` },
                ]}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(orgSchema)
                        .replace(/</g, '\\u003c')
                        .replace(/>/g, '\\u003e'),
                }}
            />

            <TrustHero
                id="press-heading"
                pulled
                heading={<>Press &amp; <em>Data Room</em></>}
                art={{
                    kind: 'drawing',
                    src: '/images/berry/steps/step-employer-track.webp',
                    alt: 'Drawing of a woman presenting a board of rising charts while a colleague takes notes on a clipboard',
                }}
                arch="apricot"
            >
                <p className="trh-meta">
                    Source data last verified: {STATS_LAST_REVIEWED} · Media contact:{' '}
                    <a href={`mailto:${brand.email.press}`} className="tr-link">
                        {brand.email.press}
                    </a>
                </p>
                <p className="trh-lede">
                    {brand.name} is a job board covering every {brand.niche.long} specialty and the wider{' '}
                    {brand.niche.adjective} nursing cohort, operated by <strong>{brand.legal.entityName}</strong> (
                    {brand.legal.jurisdiction}, founded {brand.legal.foundingYear}). Reporters and researchers use us
                    for two things: the workforce datasets we publish, and what our own listings say about where{' '}
                    {brand.niche.descriptor} demand is going. Everything on this page is free to quote with
                    attribution.
                </p>
            </TrustHero>

            <section id="data" className="tr-band tr-g-white pr-anchor" aria-labelledby="data-heading">
                <div className="tr-in">
                    <div className="pr-head">
                        <div className="pr-head-words">
                            <h2 id="data-heading" className="tr-h2 tr-rise">
                                The figures we <em>publish</em>
                            </h2>
                            <p className="tr-lede">
                                These are the national statistics that appear across our salary and licensure pages. Every
                                page that quotes one shows the value below, with the same &quot;as of&quot; date:
                            </p>
                        </div>
                        {/* Decorative: left out on a phone (760 pixels and narrower). */}
                        <div className="tr-mat tr-g-blush pr-mat tr-fade" data-phone-hide="">
                            <BerryIcon name="chart" size={64} />
                        </div>
                    </div>

                    <div className="pr-figures">
                        <div className="tr-rise">
                            <table className="phone-stack pr-table">
                                <caption>
                                    National {brand.niche.long} statistics published by {brand.name}, with primary
                                    sources.
                                </caption>
                                <thead>
                                    <tr>
                                        <th scope="col">Figure</th>
                                        <th scope="col">Value</th>
                                        <th scope="col">Primary source</th>
                                        <th scope="col">As of</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {dataSourceRows.map((row) => (
                                        <tr key={row.label}>
                                            <th scope="row">
                                                {row.label}
                                            </th>
                                            <td data-label="Value" className="pr-value">{row.stat.formatted}</td>
                                            <td data-label="Primary source">
                                                <a
                                                    href={row.stat.sourceUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="tr-link"
                                                >
                                                    {row.stat.source}
                                                </a>
                                            </td>
                                            <td data-label="As of" className="pr-asof">{row.stat.asOf}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="pr-side tr-rise">
                            <h3 className="tr-h3">
                                Practice authority across the 50 states and DC
                            </h3>
                            <p>
                                We maintain a per-jurisdiction classification of {brand.niche.long} practice authority, based
                                on the{' '}
                                <a
                                    href={STAT_SOURCES.fullPracticeStates.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="tr-link"
                                >
                                    {STAT_SOURCES.fullPracticeStates.source}
                                </a>
                                . The split below comes from that dataset:
                            </p>
                            <div className="pr-tiles">
                                {[
                                    // Hints paraphrase AANP's own tier definitions. They
                                    // used to state a rule per tier ("Physician supervision
                                    // required"), which is untrue of several states in each
                                    // tier; what one state requires is its own details.
                                    { n: fullPracticeCount, label: 'Full practice states, plus DC', hint: 'Exclusive licensure authority of the state board of nursing, though some states first require a transition period', ground: 'tr-g-blush' },
                                    { n: reducedPracticeCount, label: 'Reduced practice', hint: 'State law reduces at least one element of practice', ground: 'tr-g-leaftint' },
                                    { n: restrictedPracticeCount, label: 'Restricted practice', hint: 'State law restricts at least one element of practice', ground: 'tr-g-apricot' },
                                ].map((s) => (
                                    <div key={s.label} className={`pr-tile ${s.ground}`}>
                                        <p className="pr-tile-n">
                                            {s.n}
                                        </p>
                                        <p className="pr-tile-label">
                                            {s.label}
                                        </p>
                                        <p className="pr-tile-hint" style={{ color: MUTED_TEXT }}>{s.hint}</p>
                                    </div>
                                ))}
                            </div>
                            <p className="pr-note" style={{ color: MUTED_TEXT }}>
                                The full-practice tile counts states only; the District of Columbia, which also has full practice
                                authority, is named in its label, matching the &quot;{STAT_SOURCES.fullPracticeStates.formatted}&quot; phrasing in the table above.
                                Each state&apos;s rule is in our{' '}
                                <Link href="/scope-of-practice" className="tr-link">
                                    scope of practice explorer
                                </Link>
                                , and what each classification means is explained in our{' '}
                                <Link href="/resources/fpa-guide" className="tr-link">
                                    practice-authority guide
                                </Link>
                                .
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {inventory && (
                <section id="inventory" className="tr-band tr-g-leaftint pr-anchor" aria-labelledby="inventory-heading">
                    <div className="tr-in">
                        <h2 id="inventory-heading" className="tr-h2 tr-rise">
                            What our own listings <em>show</em>
                        </h2>
                        <p className="tr-lede" style={{ marginTop: '18px' }}>
                            The figures below count the open listings on {brand.name} when this page was generated.
                            They describe this board only, not the national job market.
                        </p>
                        <div className="phone-tiles pr-big">
                            {[
                                { n: inventory.totalJobs.toLocaleString(), label: 'Open listings' },
                                { n: inventory.totalEmployers.toLocaleString(), label: 'Hiring organizations' },
                                { n: inventory.totalStates.toLocaleString(), label: 'States represented' },
                            ].map((s) => (
                                <div key={s.label} className="tr-rise">
                                    <p className="pr-big-n">
                                        {s.n}
                                    </p>
                                    <p className="pr-big-label" style={{ color: MUTED_TEXT }}>{s.label}</p>
                                </div>
                            ))}
                        </div>
                        <p className="pr-after" style={{ color: MUTED_TEXT }}>
                            Counted with the same filter the /jobs browse pages use: published, unexpired, not
                            flagged as a repeatedly dead source link, and with out-of-scope (non-{brand.niche.short})
                            roles excluded. If you need a breakdown by specialty, state, or setting, ask and we will
                            run it.
                        </p>
                    </div>
                </section>
            )}

            <section id="reports" className="tr-band tr-g-blush pr-anchor" aria-labelledby="reports-heading">
                <div className="tr-in pr-split">
                    <div className="pr-split-side">
                        <h2 id="reports-heading" className="tr-h2 tr-rise">
                            Data <em>reports</em>
                        </h2>
                        <p className="tr-lede">
                            Longer-form analyses of the same data, with sample gates and methodology on
                            each page. Start at the{' '}
                            <Link href={REPORTS_HUB_PATH} className="tr-link">
                                reports hub
                            </Link>
                            :
                        </p>
                        {/* Decorative: left out on a phone (760 pixels and narrower). */}
                        <div className="tr-mat tr-mat--bubble tr-g-white pr-mat tr-fade" data-phone-hide="">
                            <BerryIcon name="book" size={64} />
                        </div>
                    </div>
                    <div className="tr-rise">
                        <ul className="tr-rows">
                            {ALL_REPORTS.map((report) => (
                                <li key={report.slug}>
                                    <Link href={report.path} className="tr-row">
                                        {report.title}
                                        <span className="tr-go" aria-hidden="true"><ArrowUpRight size={18} strokeWidth={2.2} /></span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <p className="pr-csv">
                            Every figure in the{' '}
                            <Link href={NP_PAY_REPORT.path} className="tr-link">
                                {brand.niche.short} Pay Report
                            </Link>{' '}
                            downloads as a CSV, one row per scope with the employers behind each figure, refreshed
                            daily:{' '}
                            <a href={NP_PAY_CSV_PATH} className="tr-link" download>
                                download the CSV
                            </a>
                            . The report page carries the methodology and a citation line.
                        </p>
                    </div>
                </div>
            </section>

            <section id="methodology" className="tr-band tr-g-cream pr-anchor" aria-labelledby="methodology-heading">
                <div className="tr-in">
                    <h2 id="methodology-heading" className="tr-h2 tr-rise">
                        <em>Methodology</em>
                    </h2>
                    <ul className="pr-rules">
                        <li className="tr-rise">
                            <strong>Salary, growth, and shortage figures come from federal sources.</strong> We
                            republish them unchanged, with attribution to the sources named in the table.
                        </li>
                        <li className="tr-rise">
                            <strong>Practice-authority classifications are a curated dataset.</strong> We maintain the
                            per-state mapping from the professional-association source above. Legislatures change
                            these rules, so check the &quot;as of&quot; date before quoting.
                        </li>
                        <li className="tr-rise">
                            <strong>Listing aggregates describe this board, not the labor market.</strong> Pay ranges
                            from our postings reflect what employers advertised on {brand.name}, and only postings
                            that state a salary are counted. They are labeled as posting-derived wherever they appear.
                        </li>
                        <li className="tr-rise">
                            <strong>Figures we cannot compute are left out, not estimated.</strong>
                        </li>
                        <li className="tr-rise">
                            <strong>Certification bodies are attributed per specialty.</strong> AANPCB (operating as NPCB) or ANCC for{' '}
                            {brand.niche.short} certification, NBCRNA for nurse anesthetists, and AMCB for certified
                            nurse-midwives.
                        </li>
                    </ul>
                    <p className="pr-after">
                        The longer version, covering how our pages are produced, our correction policy, and our
                        clinical review status, is on the{' '}
                        <Link href="/editorial-policy" className="tr-link">
                            editorial policy
                        </Link>{' '}
                        page.
                    </p>
                </div>
            </section>

            <section id="cite" className="tr-band tr-g-apricot pr-anchor" aria-labelledby="cite-heading">
                <div className="tr-in">
                    <div className="pr-cite-head">
                        <h2 id="cite-heading" className="tr-h2 tr-rise">
                            How to <em>cite</em> us
                        </h2>
                        <p className="tr-lede">
                            Quote freely with attribution and a link. A ready-made citation for our salary guide:
                        </p>
                    </div>
                    <div className="pr-cite-card tr-rise">
                        <CopyCitation citation={citation} />
                        <p>
                            For a specific page, cite the page title and its URL with the same publisher and
                            verification date. If you need the underlying figures as a spreadsheet, or a per-state cut
                            that is not published, email{' '}
                            <a href={`mailto:${brand.email.press}`} className="tr-link">
                                {brand.email.press}
                            </a>{' '}
                            and we will send it.
                        </p>
                    </div>
                </div>
            </section>

            <div className="tr-band tr-g-white">
                <div className="tr-in pr-pair">
                    <section id="assets" className="pr-anchor" aria-labelledby="assets-heading">
                        <h2 id="assets-heading" className="tr-h2 tr-h2--pair tr-rise">
                            Brand <em>assets</em>
                        </h2>
                        <p style={{ margin: '16px 0 0' }}>
                            Logo files for editorial use. Please do not recolor, stretch, or add effects to the mark, or
                            pair it with other logos in a way that suggests a partnership.
                        </p>
                        <div className="pr-assets">
                            {BRAND_ASSETS.map((a) => (
                                <a key={a.href} href={a.href} download className="pr-asset tr-rise">
                                    <span className="pr-asset-pic">
                                        <Image src={a.href} alt="" width={72} height={72} />
                                    </span>
                                    <span className="pr-asset-row">
                                        <span>
                                            <span className="pr-asset-label">
                                                {a.label}
                                            </span>
                                            <span className="pr-asset-detail" style={{ color: MUTED_TEXT }}>
                                                {a.detail}
                                            </span>
                                        </span>
                                        <span className="tr-go" aria-hidden="true"><Download size={16} strokeWidth={2.2} /></span>
                                    </span>
                                </a>
                            ))}
                        </div>
                        <p style={{ margin: '16px 0 0', fontSize: '14.5px', color: MUTED_TEXT }}>
                            The correct written form of our name is &quot;{brand.name}&quot;. The operating entity is{' '}
                            {brand.legal.entityName}.
                        </p>
                    </section>

                    <section id="facts" className="pr-anchor" aria-labelledby="facts-heading">
                        <h2 id="facts-heading" className="tr-h2 tr-h2--pair tr-rise">
                            Company <em>facts</em>
                        </h2>
                        <ul className="pr-facts">
                            <li>
                                <strong>Product:</strong> a job board for {brand.niche.long}s and the wider{' '}
                                {brand.niche.adjective} nursing cohort, covering all 50 states and DC.
                            </li>
                            <li>
                                <strong>Operating entity:</strong> {brand.legal.entityName}, {brand.legal.jurisdiction}.
                            </li>
                            <li>
                                <strong>Founded:</strong> {brand.legal.foundingYear}.
                            </li>
                            <li>
                                <strong>Built by:</strong> {brand.legal.creatorName}, {brand.legal.creatorTitle}. Read more on{' '}
                                <Link href="/about" className="tr-link">
                                    the about page
                                </Link>
                                .
                            </li>
                        </ul>
                    </section>
                </div>
            </div>

            <section id="contact" className="tr-band tr-g-berry tr-last pr-anchor" aria-labelledby="media-contact-heading">
                <div className="tr-in pr-contact">
                    {/* Decorative: left out on a phone (760 pixels and narrower). */}
                    <div className="tr-mat pr-contact-mat" data-phone-hide="">
                        <BerryIcon name="mail" size={72} />
                    </div>
                    <div>
                        <h2 id="media-contact-heading" className="tr-h2 tr-rise">
                            Media <em>contact</em>
                        </h2>
                        <div className="tr-prose">
                            <p>
                                Interviews, data requests, custom cuts, and fact-checks:{' '}
                                <a href={`mailto:${brand.email.press}`} className="tr-link">
                                    {brand.email.press}
                                </a>
                                . We answer fact-check requests on deadline where we can. Please say so in the subject line
                                and include your deadline.
                            </p>
                            <p>
                                Corrections to anything we have already published go to{' '}
                                <a href={`mailto:${brand.email.contact}`} className="tr-link">
                                    {brand.email.contact}
                                </a>
                                . We fix verified errors at the data source so the correction propagates to every page that
                                quotes it. Accessibility questions about our site are handled on the{' '}
                                <Link href="/accessibility" className="tr-link">
                                    accessibility statement
                                </Link>
                                .
                            </p>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
