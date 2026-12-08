import { brand } from '@/config/brand';
import Link from 'next/link';
import Image from 'next/image';
import { Metadata } from 'next';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import {
    getPublishedPosts,
    getPostCount,
    getAllPublishedSlugs,
    BLOG_CATEGORIES,
    type BlogPost,
} from '@/lib/blog';
import { LICENSE_GUIDE_SERIES_PUBLISHED, LICENSE_GUIDE_SLUG_REGEX } from '@/config/niche/content-map';
import { LICENSE_GUIDE_STATES, type LicenseGuideState } from '@/lib/blog-license-guides';
import { CEU_GUIDE_SLUG, CEU_GUIDE_TITLE } from '@/lib/blog-ceu-guide';
import { AUTHORITY_TITLE, isLicenseGuideLive } from '@/lib/pseo/practice-environment';
import type { PracticeAuthority } from '@/lib/state-practice-authority';
import { formatCount, joinWithAnd } from '@/lib/display-text';
import { ART_GROUND } from '@/lib/pseo/category-art-ground';
import VideoJsonLd from '@/components/VideoJsonLd';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { keepHyphenatedWordsWhole } from '@/components/keep-codes';
import { listingCanonical, listingRobots, parseListingPage } from '@/lib/pseo/listing-pagination';
import './blog-index.css';

const NP = brand.niche.short;

// P0 OG sweep: edge-generated card via /api/og — the previous Supabase
// page-screenshot 400'd on every share (pattern: app/for-employers/page.tsx).
const BLOG_OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${NP} Career Articles`)}&type=page`;

// ISR: blog index changes when posts publish/unpublish; 1-hour revalidate is
// well within the editorial cadence. Previously force-dynamic meant every
// Googlebot hit hit Supabase live — wasted DB and CPU on the highest-traffic
// editorial surface.
export const revalidate = 3600;

const POSTS_PER_PAGE = 12;

/**
 * Rows scanned to learn which categories have at least one live post, so the
 * filter row hides donor-era categories with nothing behind them. One merged
 * listing read (lib/blog.ts caps the merge at 1000 rows) instead of one
 * count query per category.
 */
const CATEGORY_SCAN_LIMIT = 1000;

/** Group order for the licensure section: the AANP tiers, most permissive first. */
const AUTHORITY_ORDER: readonly PracticeAuthority[] = ['full', 'reduced', 'restricted'];

const LICENSURE_HEADING_ID = 'blog-licensure-guides';

/**
 * Meta description (thin-spec-4 section 4): the live post count and the live
 * guide count, each clause omitted at zero. Counts come from
 * getAllPublishedSlugs(), the same list the sitemap advertises.
 */
function buildBlogDescription(authoredPosts: number, licenseGuides: number): string {
    const subjects = [
        authoredPosts > 0 ? formatCount(authoredPosts, `${NP} career article`) : null,
        licenseGuides > 0 ? formatCount(licenseGuides, 'state licensure guide') : null,
    ].filter((s): s is string => s !== null);
    const lead = subjects.length > 0 ? joinWithAnd(subjects) : `${NP} career articles`;
    return `${lead} covering certification, interviews, salary negotiation and practice rules by state.`;
}

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
    // TECH-08, M-01: page N is its own canonical and answers noindex, follow,
    // matching the X-Robots-Tag the middleware sends for any ?page >= 2.
    const page = parseListingPage((await searchParams).page);
    const slugs = await getAllPublishedSlugs();
    const licenseGuides = slugs.filter((row) => LICENSE_GUIDE_SLUG_REGEX.test(row.slug)).length;
    const description = buildBlogDescription(slugs.length - licenseGuides, licenseGuides);
    return {
        // Rank audit 2026-12-04 B19: "Articles", so the blog hub no longer
        // shares its name with the guides store (/guides, "NP Career Guides").
        title: `${NP} Career Articles: Licensure, Pay, Job Search`,
        description,
        openGraph: {
            images: [{
                url: BLOG_OG_IMAGE,
                width: 1200,
                height: 630,
                alt: `${NP} career articles on salary negotiation, state licensure and job search`,
            }],
        },
        twitter: { card: 'summary_large_image', images: [BLOG_OG_IMAGE] },
        alternates: {
            canonical: listingCanonical('/blog', page),
        },
        robots: listingRobots(true, page),
    };
}

/* ─── Berry Editorial (2026-12-08): a magazine front page ───
 * A cream masthead (the heading, three facts, the lifted midwifery scene in
 * an arch and the category bar), then the posts of the page as a front page
 * on white: the lead story in the middle, two more beside it, a ruled list on
 * the right. The rest of the page's posts follow on blush as text led
 * entries, then the licensure guides on leaf tint and the resources on cream.
 * Styles in ./blog-index.css.
 */

/* The masthead picture: a watercolour of a nurse practitioner talking with
   an expecting mother, lifted off its painted ground so it can stand in an
   arch. Decorative (empty alt): the heading says what the page is. */
const MASTHEAD_PICTURE_SRC = '/images/berry/scenes/midwifery.webp';
/* The arch is --be-arch-w wide (300 to 480 pixels) and shows the square
   scene whole at that width. Each hint is at or above the width it is drawn
   at, so the browser never fetches a copy smaller than it paints; quality 90
   keeps the washes and pen lines crisp. A phone leaves the arch out, and the
   1 pixel hint sends it the smallest copy. */
const MASTHEAD_PICTURE_SIZES = '(max-width: 760px) 1px, (max-width: 999px) 400px, (max-width: 1599px) 40vw, 640px';

/* Beside the licensure guides: the lifted map of the states in a circle. */
const LICENSURE_PICTURE_SRC = '/images/berry/scenes/us-map.webp';

/* ─── Category chips ───
 * Keyed by BlogCategory id (was 'job_seeker_tips', a key that exists in no
 * category taxonomy: Job Seeker Tips posts fell through to the fallback
 * style). Each category takes one of three palette pairs, every one 5:1 or
 * more: #9C134F on blush 6.6:1, leaf on leaf tint 5.0:1, #4E3440 on apricot
 * 8.7:1 (blog-index.css, .bl-chip--*).
 */
type ChipTone = 'berry' | 'leaf' | 'plum';

const CATEGORY_COLORS: Record<string, ChipTone> = {
    job_seeker_attraction: 'berry',
    career_opportunities: 'leaf',
    salary_negotiation: 'plum',
    career_myths: 'berry',
    state_spotlight: 'leaf',
    employer_facing: 'plum',
    community_lifestyle: 'berry',
    industry_awareness: 'leaf',
    product_lead_gen: 'plum',
    success_stories: 'leaf',
    mental_health_trends: 'berry',
    policy_industry: 'plum',
    tech_tools: 'leaf',
};

const chipTone = (catId: string): ChipTone => CATEGORY_COLORS[catId] ?? 'plum';

/** One post as the front page shows it: where it goes and how it is labelled. */
interface StoryEntry {
    post: BlogPost;
    href: string;
    label: string;
    tone: ChipTone;
    date: string;
}

/**
 * License guides whose slug is actually published (C.0: every link to a
 * guide is gated by isLicenseGuideLive, one cached slug read per request).
 */
async function loadLiveLicenseGuides(): Promise<LicenseGuideState[]> {
    if (!LICENSE_GUIDE_SERIES_PUBLISHED) return [];
    const flags = await Promise.all(LICENSE_GUIDE_STATES.map((s) => isLicenseGuideLive(s.stateSlug)));
    return LICENSE_GUIDE_STATES.filter((_, i) => flags[i]);
}

/**
 * A story's title or description as printed: a code or a word joined by
 * hyphens ("FNP-BC", "RN-to-BSN", "part-time") stays on one line, where a
 * phone had left "FNP-" at the end of a line and "BC" under it.
 */
function storyText(text: string | null) {
    return keepHyphenatedWordsWhole(text || '');
}

/** The category chip and the date over a story. */
function StoryMeta({ entry }: { entry: StoryEntry }) {
    return (
        <span className="bl-meta">
            <span className={`bl-chip bl-chip--${entry.tone}`}>{entry.label}</span>
            <span className="bl-date">{entry.date}</span>
        </span>
    );
}

/**
 * A post's cover in its shape, or its category's tint with an icon when it has none.
 * With `letterbox` (the lead's arch), square category art, the pictures
 * lib/pseo/category-art-ground.ts knows the ground of, is shown whole on that
 * ground (blog-index.css, .bl-pic-art); any other cover keeps its crop.
 */
function StoryPicture({
    entry,
    className,
    sizes,
    letterbox = false,
}: {
    entry: StoryEntry;
    className: string;
    sizes: string;
    letterbox?: boolean;
}) {
    const src = entry.post.image_url;
    const ground = letterbox && src ? ART_GROUND[src] : undefined;
    return (
        <div className={className} style={ground ? { background: ground } : undefined}>
            {src && ground ? (
                <span className="bl-pic-art">
                    <Image src={src} alt={entry.post.title} fill sizes={sizes} quality={90} />
                </span>
            ) : src ? (
                <Image src={src} alt={entry.post.title} fill sizes={sizes} quality={90} />
            ) : (
                <span className={`bl-pic-mat bl-pic-mat--${entry.tone}`} aria-hidden="true">
                    <BerryIcon name="newspaper" size={72} />
                </span>
            )}
        </div>
    );
}

/** How wide the lead's arch is drawn, by the front page's shape (1, 2 or 3 columns). */
const LEAD_PICTURE_SIZES: Record<1 | 2 | 3, string> = {
    1: '(max-width: 760px) 92vw, (max-width: 1023px) 46vw, 700px',
    2: '(max-width: 760px) 92vw, (max-width: 1023px) 88vw, 880px',
    3: '(max-width: 760px) 92vw, (max-width: 1023px) 88vw, 640px',
};

/** The lead story: its cover in a wide arch, then its words and a quiet pill. */
function LeadStory({ entry, sizes }: { entry: StoryEntry; sizes: string }) {
    return (
        <article className="bl-lead">
            <Link href={entry.href} className="bl-lead-link">
                <StoryPicture entry={entry} className="bl-lead-pic" sizes={sizes} letterbox />
                <StoryMeta entry={entry} />
                <h2 className="bl-lead-title">{storyText(entry.post.title)}</h2>
                <p className="bl-lead-desc">{storyText(entry.post.meta_description)}</p>
                <span className="bl-read">
                    Read article <ArrowRight size={16} className="bl-arrow" />
                </span>
            </Link>
        </article>
    );
}

/** A second story beside the lead: its cover in a circle. */
function SecondStory({ entry }: { entry: StoryEntry }) {
    return (
        <article className="bl-second">
            <Link href={entry.href} className="bl-second-link">
                <StoryPicture entry={entry} className="bl-second-pic" sizes="(max-width: 760px) 112px, 150px" />
                <StoryMeta entry={entry} />
                <h2 className="bl-second-title">{storyText(entry.post.title)}</h2>
                <p className="bl-second-desc">{storyText(entry.post.meta_description)}</p>
                <span className="bl-textlink">
                    Read article <ArrowRight size={15} className="bl-arrow" />
                </span>
            </Link>
        </article>
    );
}

/** A row of the ruled list on the right: words only, with a round arrow. */
function RuledRow({ entry }: { entry: StoryEntry }) {
    return (
        <li>
            <Link href={entry.href} className="bl-row">
                <div className="bl-row-body">
                    <StoryMeta entry={entry} />
                    <h2 className="bl-row-title">{storyText(entry.post.title)}</h2>
                    <p className="bl-row-desc">{storyText(entry.post.meta_description)}</p>
                    <span className="bl-row-read">Read article</span>
                </div>
                <span className="bl-row-go" aria-hidden="true">
                    <ArrowUpRight size={18} />
                </span>
            </Link>
        </li>
    );
}

/** The front page: the lead in the middle, two more on the left, a ruled list on the right. */
function FrontPage({ entries }: { entries: readonly StoryEntry[] }) {
    const [lead, ...rest] = entries;
    const seconds = rest.slice(0, 2);
    const ruled = rest.slice(2);
    const shape: 1 | 2 | 3 = ruled.length > 0 ? 3 : seconds.length > 0 ? 2 : 1;
    return (
        <div className={`bl-front bl-front--${shape}`}>
            <LeadStory entry={lead} sizes={LEAD_PICTURE_SIZES[shape]} />
            {seconds.length > 0 && (
                <div className="bl-seconds">
                    {seconds.map((entry) => <SecondStory key={entry.post.slug} entry={entry} />)}
                </div>
            )}
            {ruled.length > 0 && (
                <ul className="bl-ruled">
                    {ruled.map((entry) => <RuledRow key={entry.post.slug} entry={entry} />)}
                </ul>
            )}
        </div>
    );
}

/** A text led entry on the blush band, its cover small in a circle. */
function MoreEntry({ entry }: { entry: StoryEntry }) {
    return (
        <article className="bl-entry">
            <Link href={entry.href} className="bl-entry-link">
                <StoryPicture entry={entry} className="bl-entry-pic" sizes="(max-width: 760px) 72px, 104px" />
                <div className="bl-entry-body">
                    <StoryMeta entry={entry} />
                    <h2 className="bl-entry-title">{storyText(entry.post.title)}</h2>
                    <p className="bl-entry-desc">{storyText(entry.post.meta_description)}</p>
                    <span className="bl-textlink">
                        Read article <ArrowRight size={15} className="bl-arrow" />
                    </span>
                </div>
            </Link>
        </article>
    );
}

/** Previous, the page numbers (gaps as an ellipsis) and Next. */
function Pagination({ currentPage, totalPages, hrefFor }: { currentPage: number; totalPages: number; hrefFor: (page: number) => string }) {
    if (totalPages <= 1) return null;
    const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
        .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
        .reduce<(number | string)[]>((acc, p, idx, arr) => {
            if (idx > 0 && p - (arr[idx - 1] as number) > 1) {
                acc.push('...');
            }
            acc.push(p);
            return acc;
        }, []);
    return (
        <div className="bl-pages">
            {currentPage > 1 && (
                <Link href={hrefFor(currentPage - 1)} className="bl-page bl-page--step">
                    ← Previous
                </Link>
            )}
            {pages.map((p, idx) =>
                typeof p === 'string' ? (
                    <span key={`ellipsis-${idx}`} className="bl-page-gap">
                        …
                    </span>
                ) : (
                    <Link
                        key={p}
                        href={hrefFor(p)}
                        className={p === currentPage ? 'bl-page bl-page--current' : 'bl-page'}
                        aria-current={p === currentPage ? 'page' : undefined}
                    >
                        {p}
                    </Link>
                )
            )}
            {currentPage < totalPages && (
                <Link href={hrefFor(currentPage + 1)} className="bl-page bl-page--step">
                    Next →
                </Link>
            )}
        </div>
    );
}

/**
 * State licensure guides grouped by AANP tier, links gated on publication.
 * Berry Editorial, like the rest of this page: the leaf tint band, each tier
 * a ruled group with its count and white state pills.
 */
function LicensureGuidesBand({ guides }: { guides: readonly LicenseGuideState[] }) {
    if (guides.length === 0) return null;
    return (
        <section aria-labelledby={LICENSURE_HEADING_ID} className="bl-band bl-licensure">
            <div className="bl-band-inner bl-licensure-inner">
                <div className="bl-licensure-head">
                    <h2 id={LICENSURE_HEADING_ID} className="bl-h2">
                        {NP} license guides by <em>state</em>
                    </h2>
                    <p className="bl-sub">
                        Grouped by the AANP practice-authority classification.
                    </p>
                    <div className="bl-licensure-pic" data-phone-hide="">
                        <Image src={LICENSURE_PICTURE_SRC} alt="" fill loading="lazy" sizes="(max-width: 760px) 1px, 300px" />
                    </div>
                </div>
                <div className="bl-tiers">
                    {AUTHORITY_ORDER.map((tier) => {
                        const states = guides.filter((s) => s.authority === tier);
                        if (states.length === 0) return null;
                        return (
                            <div key={tier} className="blog-tier">
                                <div className="blog-tier-head">
                                    <h3 className="blog-tier-title">{AUTHORITY_TITLE[tier]}</h3>
                                    <span className="blog-tier-count">{states.length}</span>
                                </div>
                                <div className="blog-tier-states">
                                    {states.map((s) => (
                                        <Link key={s.slug} href={`/blog/${s.slug}`} className="blog-state-pill">
                                            {s.name}
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}

/** The three resources, as a bento: the salary guide tall on the left. */
const BROWSE_LINKS: ReadonlyArray<{ href: string; icon: BerryIconName; tone: 'wide' | 'blush' | 'apricot'; title: string; desc: string }> = [
    { href: '/salary-guide', icon: 'salary-benchmark', tone: 'wide', title: 'Salary Guide', desc: 'Median posted pay by state and specialty' },
    // P0 #5: no inventory count or cadence claim here; counts live on the listing pages.
    { href: '/jobs', icon: 'search', tone: 'blush', title: 'Browse Jobs', desc: `Open ${NP} positions by state and setting` },
    { href: '/resources', icon: 'book', tone: 'apricot', title: 'Resources', desc: 'Licensure guides and tools' },
];

function BrowseMoreBand() {
    return (
        <section className="bl-band bl-browse" aria-labelledby="bl-browse-title">
            <div className="bl-band-inner">
                <h2 id="bl-browse-title" className="bl-h2 bl-browse-title">
                    Browse More <em>Resources</em>
                </h2>
                <div className="bl-bento">
                    {BROWSE_LINKS.map((item) => (
                        <Link key={item.href} href={item.href} className={`bl-tile bl-tile--${item.tone}`}>
                            <span className="bl-tile-mat" aria-hidden="true">
                                <BerryIcon name={item.icon} size={item.tone === 'wide' ? 64 : 56} />
                            </span>
                            <div className="bl-tile-text">
                                <h3 className="bl-tile-title">{item.title}</h3>
                                <p className="bl-tile-desc">{item.desc}</p>
                            </div>
                            <span className="bl-tile-go" aria-hidden="true">
                                <ArrowUpRight size={18} />
                            </span>
                        </Link>
                    ))}
                </div>
                {/* SITE-COPY 58/152b: the CE hub's only listing link sat on a
                    noindexed ?page=N, so every page of the index links it here. */}
                <p className="bl-ceu">
                    Renewing a license?{' '}
                    <Link href={`/blog/${CEU_GUIDE_SLUG}`} className="bl-ceu-link">
                        {CEU_GUIDE_TITLE}
                    </Link>
                </p>
            </div>
        </section>
    );
}

export default async function BlogIndexPage({
    searchParams,
}: {
    searchParams: Promise<{ category?: string; page?: string }>;
}) {
    const { category, page } = await searchParams;
    // The shared rule generateMetadata reads too: anything unparsable is page 1.
    const currentPage = parseListingPage(page);
    const categoryFilter = category || undefined;

    const [posts, totalCount, categoryScan, liveGuides] = await Promise.all([
        getPublishedPosts(currentPage, POSTS_PER_PAGE, categoryFilter),
        getPostCount(categoryFilter),
        getPublishedPosts(1, CATEGORY_SCAN_LIMIT),
        loadLiveLicenseGuides(),
    ]);

    const totalPages = Math.ceil(totalCount / POSTS_PER_PAGE);

    // Donor-era categories with nothing behind them imply content that does
    // not exist, so only categories with at least one live post get a pill.
    const categoriesWithPosts = new Set(categoryScan.map((post) => post.category));
    const visibleCategories = BLOG_CATEGORIES.filter((c) => categoriesWithPosts.has(c.id));

    const categoryLabels: Record<string, string> = {};
    BLOG_CATEGORIES.forEach((c) => {
        categoryLabels[c.id] = c.label;
    });

    // Format date helper
    const formatDate = (dateStr: string | null) => {
        if (!dateStr) return '';
        return new Date(dateStr).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    };

    // Build pagination URL
    const buildUrl = (p: number, cat?: string) => {
        const params = new URLSearchParams();
        if (cat && cat !== 'all') params.set('category', cat);
        if (p > 1) params.set('page', p.toString());
        const qs = params.toString();
        return `/blog${qs ? `?${qs}` : ''}`;
    };

    // The page's posts in listing order: the first seven make the front
    // page, the rest follow on the blush band.
    const entries: StoryEntry[] = posts.map((post) => ({
        post,
        href: `/blog/${post.slug}`,
        label: categoryLabels[post.category] || post.category,
        tone: chipTone(post.category),
        date: formatDate(post.publish_date || post.created_at),
    }));
    const frontEntries = entries.slice(0, 7);
    const moreEntries = entries.slice(7);

    const facts: ReadonlyArray<{ value: string; label: string; icon: BerryIconName; mat: 'blush' | 'leaf' | 'apricot' }> = [
        { value: `${totalCount}`, label: 'Articles', icon: 'newspaper', mat: 'blush' },
        { value: `${visibleCategories.length}`, label: 'Categories', icon: 'book', mat: 'leaf' },
        { value: 'Free', label: 'Always', icon: 'gift', mat: 'apricot' },
    ];

    const pagination = (
        <Pagination currentPage={currentPage} totalPages={totalPages} hrefFor={(p) => buildUrl(p, categoryFilter)} />
    );

    return (
        <div className="bl-index">
            <VideoJsonLd pathname="/blog" />
            <BreadcrumbSchema items={[
                { name: 'Home', url: brand.baseUrl },
                { name: 'Blog', url: `${brand.baseUrl}/blog` },
            ]} />
            {/* SEO Fix #16: wrap the post list in a Blog @graph alongside
                ItemList. Previously only ItemList was emitted, so Google had
                no signal that this is a blog index — losing eligibility for
                blog-style rich result treatment. The Blog node carries the
                publisher / mainEntity link to Organization defined in
                app/layout.tsx, and ItemList stays as the listing payload.
                Both list exactly the posts rendered on this page. */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify({
                    '@context': 'https://schema.org',
                    '@graph': [
                        {
                            '@type': 'Blog',
                            '@id': `${brand.baseUrl}/blog#blog`,
                            name: `${NP} Career Blog`,
                            description: `Career guides, salary insights, and licensure guides for ${brand.niche.descriptor}s.`,
                            url: `${brand.baseUrl}/blog`,
                            inLanguage: 'en-US',
                            publisher: { '@id': `${brand.baseUrl}/#organization` },
                            blogPost: posts.map((post) => ({
                                '@type': 'BlogPosting',
                                headline: post.title,
                                url: `${brand.baseUrl}/blog/${post.slug}`,
                                datePublished: post.publish_date || post.created_at,
                            })),
                        },
                        {
                            '@type': 'ItemList',
                            '@id': `${brand.baseUrl}/blog#postlist`,
                            name: `${NP} Career Blog`,
                            numberOfItems: totalCount,
                            itemListElement: posts.map((post, i) => ({
                                '@type': 'ListItem',
                                position: i + 1,
                                name: post.title,
                                url: `${brand.baseUrl}/blog/${post.slug}`,
                            })),
                        },
                    ],
                }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e') }}
            />

            {/* Masthead (cream): the heading and three facts beside the arch,
                then the category bar. (2026-12-09: the hand drawn line under
                the last word, the round icon window and the dot beside the
                arch were dropped so the words get the room.) */}
            <section className="bl-hero" aria-labelledby="bl-title">
                <div className="bl-hero-inner">
                    <div className="bl-hero-split">
                        <div className="bl-hero-copy">
                            <h1 id="bl-title" className="bl-h1">
                                {NP} Career{' '}
                                <em>Articles</em>
                            </h1>

                            <ul className="bl-facts">
                                {facts.map((fact) => (
                                    <li key={fact.label} className="bl-fact">
                                        <span className={`bl-fact-mat bl-mat--${fact.mat}`} aria-hidden="true">
                                            <BerryIcon name={fact.icon} size={40} />
                                        </span>
                                        <span className="bl-fact-value">{fact.value}</span>
                                        <span className="bl-fact-label">{fact.label}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Decorative on a phone (760 pixels and narrower): not
                            shown there, and the 1 pixel size hint sends a phone
                            the smallest copy. */}
                        <div className="bl-arch" data-phone-hide="">
                            <Image src={MASTHEAD_PICTURE_SRC} alt="" fill priority sizes={MASTHEAD_PICTURE_SIZES} quality={90} />
                        </div>
                    </div>

                    <nav className="bl-sections" aria-label="Blog categories">
                        <ul>
                            <li>
                                <Link
                                    href="/blog"
                                    className={!categoryFilter ? 'bl-section-link is-active' : 'bl-section-link'}
                                    aria-current={!categoryFilter ? 'true' : undefined}
                                >
                                    All
                                </Link>
                            </li>
                            {visibleCategories.map((cat) => {
                                const isActive = categoryFilter === cat.id;
                                return (
                                    <li key={cat.id}>
                                        <Link
                                            href={`/blog?category=${cat.id}`}
                                            className={isActive ? 'bl-section-link is-active' : 'bl-section-link'}
                                            aria-current={isActive ? 'true' : undefined}
                                        >
                                            {cat.label}
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>
                </div>
            </section>

            {/* The front page (white). */}
            <div className="bl-band bl-front-band">
                <div className="bl-band-inner">
                    {frontEntries.length > 0 ? (
                        <FrontPage entries={frontEntries} />
                    ) : (
                        <div className="bl-empty">
                            <span className="bl-empty-mat" aria-hidden="true">
                                <BerryIcon name="newspaper" size={72} />
                            </span>
                            <h3 className="bl-empty-title">
                                No posts found
                            </h3>
                            <p className="bl-empty-text">
                                {/* A page number past the end must not claim nothing
                                    is published while posts exist on earlier pages. */}
                                {totalCount > 0 ? (
                                    <>
                                        This page is past the end of the list.{' '}
                                        <Link href={buildUrl(1, categoryFilter)} className="bl-inline-link">
                                            Go to the first page
                                        </Link>
                                    </>
                                ) : categoryFilter
                                    ? 'There are no posts in this category yet.'
                                    : 'No articles are listed yet.'}
                            </p>
                        </div>
                    )}
                    {moreEntries.length === 0 && pagination}
                </div>
            </div>

            {/* The rest of the page's posts (blush), then the page numbers. */}
            {moreEntries.length > 0 && (
                <div className="bl-band bl-more">
                    <div className="bl-band-inner">
                        <div className="bl-more-grid">
                            {moreEntries.map((entry) => <MoreEntry key={entry.post.slug} entry={entry} />)}
                        </div>
                        {pagination}
                    </div>
                </div>
            )}

            {/* State licensure guides (leaf tint; links gated on publication). */}
            <LicensureGuidesBand guides={liveGuides} />

            {/* Browse more resources (cream). */}
            <BrowseMoreBand />
        </div>
    );
}
