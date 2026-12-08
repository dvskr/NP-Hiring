import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { Search, Home, Briefcase, ChevronRight } from 'lucide-react';
import { brand } from '@/config/brand';
import { CATEGORY_LABELS } from '@/lib/pseo/category-faq-data';
import './not-found.css';

/**
 * P10 pseo-jobs #5: without its own metadata the 404 inherited the root
 * layout's homepage title ("NP Hiring | Nurse Practitioner Job Board"), so a
 * dead URL's tab, history entry and any crawler snapshot read as the job
 * board's home page. The root title template appends the brand. Next also
 * emits noindex for the 404 status; it is declared here too so the page is
 * never indexable even when served outside that status path.
 */
export const metadata: Metadata = {
    title: 'Page Not Found',
    description: `The page you requested could not be found. Search current ${brand.niche.short} jobs on ${brand.name}.`,
    robots: { index: false, follow: true },
};

/**
 * 404: the single highest-traffic error surface on the board.
 *
 * Every retired donor URL, every expired job, every mistyped pSEO slug and
 * every stale backlink lands here (middleware 410s a few donor slugs; every
 * other unmatched URL is served this page by Next's own not-found handling,
 * prerendered as /_not-found with the full root layout). P10
 * platform-routing-db #2/#4: there is deliberately NO catch-all route. Both
 * app/[...catchall]/page.tsx and the single-segment app/[indexnow]/route.ts
 * matched unmatched URLs and forced notFound() through a render that, under
 * `next start`, emitted the bare __next_error__ shell (or a 0-byte body
 * from the Route Handler). The IndexNow key file is now answered by
 * middleware.ts. Do not reintroduce a catch-all. P3 #13: it previously
 * offered two generic buttons and two marketing cards, and no way to actually
 * find what the visitor came for. It carries a real search entry point plus
 * the three navigational axes the site is organized around (specialty,
 * state, popular destinations).
 *
 * The look is Berry Editorial (owner's pick, 2026-12-07): the site's own
 * header, then on the cream ground the heading in Young Serif, the search,
 * the two berry pill buttons and a row of soft link pills, beside the
 * watercolour map in a 32px rounded frame. Under the first screen, on a blush
 * band, one white paper card of specialty, state and popular page links,
 * then the two audiences as paper cards. Styles: app/not-found.css.
 *
 * Deliberately DB-free: this page is hit by crawlers on dead URLs at
 * unbounded volume, so it must stay statically renderable. Every link below
 * is a permanent route; the category labels derive from the taxonomy's own
 * label map so a renamed slug can't leave a dead link here.
 */

type CategorySlug = keyof typeof CATEGORY_LABELS;

/** Specialty and modality entry points: labels come from the taxonomy map. */
const CATEGORY_LINKS: ReadonlyArray<CategorySlug> = [
    'remote',
    'telehealth',
    'family-practice',
    'acute-care',
    'primary-care',
    'pediatric',
    'women-health',
    'new-grad',
];

/**
 * The soft link pills under the two buttons, in the home page's own words.
 * Each sits flat on one of the Berry Editorial tints (no tilt). A category
 * pill names its taxonomy slug, so a renamed slug fails the type check
 * rather than leaving a dead link. The three marked wideOnly stay off a
 * phone, where five fit the screen.
 */
type ChipTone = 'leaf' | 'blush' | 'apricot';
const STICKERS: ReadonlyArray<{ label: string; tone: ChipTone; wideOnly?: boolean } & ({ category: CategorySlug } | { page: string })> = [
    { label: 'FNP', category: 'family-practice', tone: 'leaf' },
    { label: 'Peds NP', category: 'pediatric', tone: 'blush', wideOnly: true },
    { label: 'WHNP', category: 'women-health', tone: 'blush' },
    { label: 'Urgent Care', category: 'urgent-care', tone: 'apricot' },
    { label: 'Acute Care', category: 'acute-care', tone: 'leaf', wideOnly: true },
    { label: 'Travel NP', category: 'travel', tone: 'apricot', wideOnly: true },
    { label: 'Salary Guide', page: '/salary-guide', tone: 'blush' },
    { label: 'Job Alerts', page: '/job-alerts', tone: 'leaf' },
];

/**
 * State entry points. Names and slugs only: no counts, no "top"/"most"
 * ranking claim (that would be an uncited statistic), and no coverage
 * claim about the /jobs/locations index this list links on to: that page
 * renders `stats.states`, a Prisma groupBy over currently-published jobs
 * filtered through its own US whitelist, so it lists only states that hold
 * live inventory today, not a fixed 50/51. Labels here therefore name the
 * destination ("All locations"), never its size.
 */
const STATE_LINKS: ReadonlyArray<{ name: string; slug: string }> = [
    { name: 'California', slug: 'california' },
    { name: 'Texas', slug: 'texas' },
    { name: 'Florida', slug: 'florida' },
    { name: 'New York', slug: 'new-york' },
    { name: 'Pennsylvania', slug: 'pennsylvania' },
    { name: 'Illinois', slug: 'illinois' },
    { name: 'Ohio', slug: 'ohio' },
    { name: 'North Carolina', slug: 'north-carolina' },
    { name: 'Georgia', slug: 'georgia' },
    { name: 'Michigan', slug: 'michigan' },
    { name: 'Washington', slug: 'washington' },
    { name: 'Arizona', slug: 'arizona' },
];

/* Labels only, no per-link blurbs (owner call, 2026-10-12). */
const POPULAR_PAGES: ReadonlyArray<{ href: string; label: string }> = [
    { href: '/jobs', label: 'All jobs' },
    { href: '/salary-guide', label: 'Salary guide' },
    { href: '/jobs/locations', label: 'Jobs by location' },
    { href: '/blog', label: 'Career guides' },
    { href: '/resources', label: 'Resources & tools' },
    { href: '/job-alerts', label: 'Job alerts' },
    { href: '/companies', label: 'Companies' },
    { href: '/post-job', label: 'Post a job' },
];

/* The search field's base look is inline, so it beats the site wide input
   rules in globals.css, and it carries .be-input, so their placeholder rule
   (which outweighs .nb-404__input::placeholder) leaves its hint the muted
   plum of not-found.css, not the site's blue-grey. A search field draws no
   focus ring (owner's rule); its focus shows on the pill around it, whose
   edge turns berry. */
const searchInputStyle: React.CSSProperties = {
    // Basis auto: the field keeps its height when the bar stacks on a phone.
    flex: '1 1 auto',
    minWidth: 0,
    height: '54px',
    padding: '0 4px',
    border: 'none',
    borderRadius: 0,
    background: 'transparent',
    boxShadow: 'none',
    fontSize: '16px',
    fontWeight: 500,
    color: '#3A1626',
};

export default function NotFound() {
    return (
        <div className="nb-404">
            <div className="nb-404__hero">
                <div className="nb-404__copy">
                    <h1 className="nb-404__h1">We could not find that page</h1>
                    <p className="nb-404__text">
                        The link may be out of date, or the job it pointed to may have been filled or expired.
                    </p>

                    {/* Plain GET form: works without JavaScript, submits to the
                        /jobs search param parsed by lib/filters.ts (`q`). */}
                    <form action="/jobs" method="get" role="search" className="nb-404__search">
                        <label htmlFor="notfound-search" className="nb-404__label">
                            Search {brand.niche.short} jobs
                        </label>
                        <div className="nb-404__bar">
                            <Search size={19} strokeWidth={2.4} aria-hidden="true" className="nb-404__glass" />
                            <input
                                id="notfound-search"
                                type="search"
                                name="q"
                                placeholder="Job title, specialty, employer, or city"
                                autoComplete="off"
                                className="nb-404__input be-input"
                                style={searchInputStyle}
                            />
                            <button type="submit" className="nb-404__go">
                                Search
                            </button>
                        </div>
                    </form>

                    <div className="nb-404__actions">
                        <Link href="/jobs" className="nb-404__btn nb-404__btn--berry">
                            <Briefcase size={18} strokeWidth={2.4} aria-hidden="true" />
                            Find {brand.niche.short} Jobs
                        </Link>
                        <Link href="/" className="nb-404__btn nb-404__btn--quiet">
                            <Home size={18} strokeWidth={2.4} aria-hidden="true" />
                            Return Home
                        </Link>
                    </div>

                    <ul className="nb-404__chips">
                        {STICKERS.map((s) => (
                            <li key={s.label} className={s.wideOnly ? 'nb-404__chip--wide-only' : undefined}>
                                <Link
                                    href={'category' in s ? `/jobs/${s.category}` : s.page}
                                    className={`nb-404__chip nb-404__chip--${s.tone}`}
                                >
                                    {s.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* The watercolour map: decoration beside the words, in a
                    32px frame on its own ground, nothing laid over it. The
                    frame is --be-arch-w wide: 30vw, then 480px from 1600. */}
                <div className="nb-404__frame">
                    <Image
                        src="/images/categories/heroes/us-map.webp"
                        alt=""
                        width={1024}
                        height={1024}
                        sizes="(max-width: 1023px) 1px, (max-width: 1599px) 30vw, 480px"
                        quality={90}
                        loading="eager"
                    />
                </div>
            </div>

            <div className="nb-404__more">
                <div className="nb-sheet">
                    {/* Browse by specialty */}
                    <div className="nb-sheet__col">
                        <h2 className="nb-sheet__title">Browse by specialty</h2>
                        <ul className="nb-pills">
                            {CATEGORY_LINKS.map((slug) => (
                                <li key={slug}>
                                    <Link href={`/jobs/${slug}`} className="nb-pill">
                                        {CATEGORY_LABELS[slug]}
                                    </Link>
                                </li>
                            ))}
                            <li>
                                <Link href="/jobs" className="nb-pill nb-pill--all">All categories</Link>
                            </li>
                        </ul>
                    </div>

                    {/* Browse by state */}
                    <div className="nb-sheet__col">
                        <h2 className="nb-sheet__title">Browse by state</h2>
                        <ul className="nb-pills">
                            {STATE_LINKS.map((s) => (
                                <li key={s.slug}>
                                    <Link href={`/jobs/state/${s.slug}`} className="nb-pill">
                                        {s.name}
                                    </Link>
                                </li>
                            ))}
                            <li>
                                <Link href="/jobs/locations" className="nb-pill nb-pill--all">All locations</Link>
                            </li>
                        </ul>
                    </div>

                    {/* Popular destinations */}
                    <div className="nb-sheet__col">
                        <h2 className="nb-sheet__title">Popular pages</h2>
                        <ul className="nb-rows">
                            {POPULAR_PAGES.map((p) => (
                                <li key={p.href}>
                                    <Link href={p.href} className="nb-rowlink">
                                        <ChevronRight size={16} strokeWidth={2.6} aria-hidden="true" style={{ flexShrink: 0 }} />
                                        {p.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Audience split */}
                <div className="nb-404__ways">
                    <Link href="/for-job-seekers" className="nb-way">
                        <span className="nb-way__tile nb-way__tile--leaf" aria-hidden="true">
                            <Search size={20} strokeWidth={2.4} />
                        </span>
                        <span className="nb-way__words">
                            <span className="nb-way__name">Job seekers</span>
                            <span className="nb-way__sub">Career resources and tools</span>
                        </span>
                        <ChevronRight size={20} strokeWidth={2.6} aria-hidden="true" />
                    </Link>

                    <Link href="/for-employers" className="nb-way">
                        <span className="nb-way__tile nb-way__tile--blush" aria-hidden="true">
                            <Briefcase size={20} strokeWidth={2.4} />
                        </span>
                        <span className="nb-way__words">
                            <span className="nb-way__name">Employers</span>
                            <span className="nb-way__sub">Hire {brand.niche.long}s</span>
                        </span>
                        <ChevronRight size={20} strokeWidth={2.6} aria-hidden="true" />
                    </Link>
                </div>
            </div>
        </div>
    );
}
