/**
 * app/compare/page.tsx: hub for the vs-competitor comparison series
 * (P5 A2). Rows derive from competitorProfiles() in lib/compare-data.ts,
 * the same profiles the three detail pages render from, so the hub can
 * never advertise a comparison that does not exist. The hub renders only
 * each profile's names, meta title and description, none of which follow
 * the launch-promo clock, so it stays static (and the promo's end never
 * moves its sitemap lastmod).
 *
 * Design (Berry Editorial, 2026-12-08): a cream hero whose picture is a
 * wall of the site's own drawings (the comparison surfaces carry no
 * images, so no competitor mark can ever appear), the ground rules as big
 * numbered stones on the page's one berry band, and the comparisons as a
 * ruled list of big names on white. Motion is static CSS: shapes and chips
 * pop in on load (hero-chips-row), the stones pop in order on arrival
 * (steps-stones-pop) and a blush wipe crosses a row under the pointer
 * (jobs-row-wipe). All of it is screen only and off for reduced motion.
 */
import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon from '@/components/berry/BerryIcon';
import InViewClass from '@/components/InViewClass';
import { brand } from '@/config/brand';
import {
    COMPARE_HUB_PATH,
    COMPARE_REVIEW_DATE_LABEL,
    competitorProfiles,
} from '@/lib/compare-data';
import { ldJson } from './comparison-shared';

const OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(
    `${brand.name} vs other ${brand.niche.short} job boards`,
)}&type=page`;

export const metadata: Metadata = {
    // Absolute (rank audit 2026-12-04 B19): the layout's " | {brand}" suffix
    // would name the brand a second time.
    title: { absolute: `${brand.name} vs Other ${brand.niche.short} Job Boards: Side by Side` },
    description: `Side-by-side comparisons of ${brand.name} with Indeed, the AANP JobCenter, and ENP Network for ${brand.niche.descriptor} job searches and hiring. Every claim dated and checked against each competitor's own pages.`,
    openGraph: {
        title: `${brand.name} vs Other ${brand.niche.short} Job Boards`,
        description: `Dated, source-checked comparisons, including what each competitor does better than we do.`,
        images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: `${brand.name} comparisons` }],
    },
    twitter: { card: 'summary_large_image', images: [OG_IMAGE] },
    alternates: { canonical: `${brand.baseUrl}${COMPARE_HUB_PATH}` },
};

/** The place of an item in its row, for the staggered entrances. */
const order = (index: number): CSSProperties => ({ '--i': index }) as CSSProperties;

const HUB_CSS = `
.cmh-hero {
    background: #FFF8F2;
    padding: clamp(36px, 4.6vw, 76px) var(--be-band-gutter) clamp(52px, 5.6vw, 96px);
}
.cmh-hero__in {
    max-width: var(--be-band-max);
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.7fr);
    gap: clamp(28px, 4vw, 72px);
    align-items: center;
}
.cmh-h1 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(46px, 5.8vw, 100px);
    line-height: 0.98;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.cmh-h1 em { font-style: normal; color: #B8185F; }
.cmh-date {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: clamp(22px, 2.4vw, 34px) 0 0;
    font-size: 17px;
    font-weight: 600;
    color: #4E3440;
}
.cmh-date .bi { flex: none; }
.cmh-jump {
    list-style: none;
    margin: 22px 0 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
}
.cmh-jump a {
    display: inline-flex;
    align-items: center;
    min-height: 46px;
    padding: 0 20px;
    border-radius: 999px;
    background: #FFFFFF;
    border: 1px solid #EADBD3;
    color: #3A1626;
    font-size: 15.5px;
    font-weight: 700;
    text-decoration: none;
    transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
}
.cmh-jump a:hover { background: #FBE3EC; border-color: #F3C6D7; color: #9C134F; transform: translateY(-2px); }
.cmh-jump a:active { transform: translateY(1px); }
.cmh-jump a:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
/* The jump pills sit in one row (about 484px for the three). Where the
   text column is narrower they stack as one column of pills as wide as
   the widest, so the last is never left alone under two. The text column
   is the query container, so the switch follows its width. */
.cmh-hero__text { container: cmh-hero-text / inline-size; }
@container cmh-hero-text (max-width: 499.98px) {
    .cmh-jump { display: grid; grid-template-columns: fit-content(100%); }
    .cmh-jump a { display: flex; }
}

/* The picture: a shape wall of the site's own drawings. */
.cmh-wall {
    justify-self: end;
    width: min(100%, 480px);
    aspect-ratio: 1 / 1.05;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: clamp(10px, 1.2vw, 16px);
}
.cmh-wall > span { display: grid; place-items: center; }
.cmh-wall .bi { height: auto; }
.cmh-wall__arch {
    grid-area: 1 / 1 / 4 / 3;
    background: #FFDCC6;
    border-radius: 50% 50% 30px 30px / 32% 32% 30px 30px;
    --bi-wash: #FFFFFF;
}
.cmh-wall__arch .bi { width: 66%; }
.cmh-wall__round {
    grid-area: 1 / 3 / 2 / 4;
    align-self: center;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #FBE3EC;
    --bi-wash: #FFFFFF;
}
.cmh-wall__round .bi { width: 64%; }
.cmh-wall__leaf {
    grid-area: 2 / 3 / 3 / 4;
    border-radius: 100% 30px 30px 30px;
    background: #DCEFE3;
    --bi-wash: #FFFFFF;
}
.cmh-wall__leaf .bi { width: 60%; }
.cmh-wall__dot {
    grid-area: 3 / 3 / 4 / 4;
    place-self: center;
    width: 44%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #B8185F;
}

/* The ground rules: the page's one berry band. */
.cmh-rules {
    background: #B8185F;
    color: #FFF8F2;
    padding: var(--be-band-pad-y) var(--be-band-gutter);
}
.cmh-rules__in {
    max-width: var(--be-band-max);
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: clamp(32px, 5vw, 96px);
    align-items: start;
}
.cmh-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(38px, 4.3vw, 66px);
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: #FFF8F2;
    text-wrap: balance;
}
.cmh-rules__mat {
    display: grid;
    place-items: center;
    margin-top: clamp(26px, 3vw, 44px);
    width: clamp(150px, 14vw, 210px);
    aspect-ratio: 1;
    border-radius: 50% 50% 50% 12%;
    background: #FFF8F2;
    --bi-wash: #FFDCC6;
}
.cmh-rules__mat .bi { width: 58%; height: auto; }
.cmh-rules__list { list-style: none; margin: 0; padding: 0; }
.cmh-rules__list li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: clamp(16px, 2vw, 26px);
    align-items: start;
    padding: clamp(20px, 2vw, 28px) 0;
    border-top: 1px solid rgba(255, 248, 242, 0.34);
}
.cmh-rules__list li:last-child { border-bottom: 1px solid rgba(255, 248, 242, 0.34); }
.cmh-stone {
    display: grid;
    place-items: center;
    width: 58px;
    height: 58px;
    border-radius: 50%;
    background: #FFF8F2;
    color: #B8185F;
    font-family: var(--font-heading);
    font-size: 28px;
    line-height: 1;
}
.cmh-rules__list p {
    margin: 0;
    padding-top: 13px;
    font-size: clamp(17px, 1.3vw, 20px);
    line-height: 1.55;
    color: #FFF8F2;
}
.cmh-rules__list a {
    color: #FFF8F2;
    font-weight: 700;
    text-decoration: underline;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 3px;
    overflow-wrap: anywhere;
}
.cmh-rules__list a:hover { color: #FFDCC6; }
.cmh-rules__list a:focus-visible { outline: 3px solid #FFF8F2; outline-offset: 3px; border-radius: 4px; }

/* The comparisons: a ruled list of big names. */
.cmh-list {
    background: #FFFFFF;
    padding: var(--be-band-pad-y) var(--be-band-gutter);
}
.cmh-list__in { max-width: var(--be-band-max); margin: 0 auto; }
.cmh-rows { list-style: none; margin: 0; padding: 0; }
.cmh-rows > li { padding: 10px 0; scroll-margin-top: 96px; }
.cmh-rows > li + li { border-top: 1px solid #EADBD3; }
.cmh-row {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.1fr) auto;
    gap: 16px clamp(24px, 3.4vw, 56px);
    align-items: center;
    padding: clamp(22px, 2.4vw, 34px) clamp(16px, 2vw, 30px);
    border-radius: 30px;
    color: #3A1626;
    text-decoration: none;
}
.cmh-row::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    background: #FBE3EC;
    clip-path: polygon(0 0, 0 0, -16% 100%, 0 100%);
    transition: clip-path 380ms cubic-bezier(0.22, 1, 0.36, 1);
}
.cmh-row:hover::before,
.cmh-row:focus-visible::before { clip-path: polygon(0 0, 116% 0, 100% 100%, 0 100%); }
.cmh-row:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.cmh-row__name {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(36px, 3.8vw, 62px);
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.cmh-row__vs { color: #B8185F; }
.cmh-row__desc { margin: 0; font-size: 16.5px; line-height: 1.6; color: #4E3440; }
.cmh-row__go {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    font-size: 15px;
    font-weight: 700;
    color: #9C134F;
    white-space: nowrap;
}
.cmh-row__circle {
    display: grid;
    place-items: center;
    flex: none;
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: #FBE3EC;
    color: #B8185F;
    transition: background-color 0.2s ease, color 0.2s ease, transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
.cmh-row:hover .cmh-row__circle,
.cmh-row:focus-visible .cmh-row__circle { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }

.cmh-cta { margin-top: clamp(36px, 4vw, 60px); }
.cmh-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 54px;
    padding: 0 28px;
    border-radius: 999px;
    background: #B8185F;
    color: #FFFFFF;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184, 24, 95, 0.16);
    transition: transform 0.15s ease, background-color 0.15s ease;
}
.cmh-btn:hover { background: #9C134F; transform: translateY(-2px); }
.cmh-btn:active { transform: translateY(2px); }
.cmh-btn:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; box-shadow: 0 3px 0 #7E0F40; }
.cmh-btn__arrow { display: inline-flex; transition: transform 0.18s ease; }
.cmh-btn:hover .cmh-btn__arrow { transform: translateX(3px); }

@media screen and (prefers-reduced-motion: no-preference) {
    .cmh-wall__round, .cmh-wall__leaf, .cmh-wall__dot, .cmh-jump li {
        animation: cmh-pop 0.62s cubic-bezier(0.2, 1.3, 0.4, 1) both;
    }
    .cmh-wall__round { animation-delay: 0.12s; }
    .cmh-wall__leaf { animation-delay: 0.24s; }
    .cmh-wall__dot { animation-delay: 0.36s; }
    .cmh-jump li { animation-delay: calc(0.2s + var(--i, 0) * 75ms); }
}
@keyframes cmh-pop {
    from { opacity: 0; transform: translateY(12px) scale(0.6); }
    to { opacity: 1; transform: none; }
}
@media screen and (scripting: enabled) and (prefers-reduced-motion: no-preference) {
    .cmh-rules__list .cmh-stone {
        transform: scale(0);
        transition: transform 600ms cubic-bezier(0.2, 1.3, 0.4, 1) calc(var(--i, 0) * 150ms);
    }
    .cmh-rules__list p {
        opacity: 0;
        transform: translateX(-10px);
        transition: opacity 260ms ease-out calc(var(--i, 0) * 150ms + 140ms),
            transform 520ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i, 0) * 150ms + 140ms);
    }
    .cmh-rules__list.is-in .cmh-stone,
    .cmh-rules__list.is-in p { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
    .cmh-row::before, .cmh-row__circle, .cmh-jump a, .cmh-btn, .cmh-btn__arrow { transition: none; }
}

@media (max-width: 1023px) {
    .cmh-hero__in { grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr); }
    .cmh-rules__in { grid-template-columns: minmax(0, 1fr); }
    .cmh-rules__head { display: flex; align-items: center; justify-content: space-between; gap: 24px; }
    .cmh-rules__mat { margin-top: 0; width: 132px; }
    .cmh-row { grid-template-columns: minmax(0, 1fr) auto; }
    .cmh-row__desc { grid-column: 1 / -1; grid-row: 2; }
    .cmh-row__go { grid-column: 2; grid-row: 1; }
    .cmh-row__label { display: none; }
}
@media (max-width: 760px) {
    .cmh-hero__in { grid-template-columns: minmax(0, 1fr); }
    .cmh-rules__mat { width: 92px; }
    .cmh-rules__list li { gap: 14px; }
    .cmh-stone { width: 46px; height: 46px; font-size: 22px; }
    .cmh-rules__list p { padding-top: 9px; }
    .cmh-row { padding: 20px 12px; border-radius: 22px; }
    .cmh-row__circle { width: 46px; height: 46px; }
    .cmh-btn { width: 100%; justify-content: center; }
}
`;

export default function CompareHubPage() {
    const profiles = competitorProfiles(new Date());
    return (
        <div className="min-h-screen" style={{ backgroundColor: 'var(--be-cream)' }}>
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'Compare', url: `${brand.baseUrl}${COMPARE_HUB_PATH}` },
                ]}
            />
            {/* ItemList derives from the SAME array the rows render from. */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: ldJson({
                        '@context': 'https://schema.org',
                        '@type': 'CollectionPage',
                        name: `${brand.name} comparisons`,
                        url: `${brand.baseUrl}${COMPARE_HUB_PATH}`,
                        mainEntity: {
                            '@type': 'ItemList',
                            itemListElement: profiles.map((profile, idx) => ({
                                '@type': 'ListItem',
                                position: idx + 1,
                                name: profile.metaTitle,
                                url: `${brand.baseUrl}${COMPARE_HUB_PATH}/${profile.slug}`,
                            })),
                        },
                    }),
                }}
            />
            <style>{HUB_CSS}</style>

            {/* Hero: cream, the heading beside a wall of drawings */}
            <section className="cmh-hero">
                <div className="cmh-hero__in">
                    <div className="cmh-hero__text">
                        <h1 className="cmh-h1">
                            {brand.name} <em>vs</em> other {brand.niche.short} job boards
                        </h1>
                        <p className="cmh-date">
                            <BerryIcon name="calendar" size={44} />
                            <span>Claims checked on {COMPARE_REVIEW_DATE_LABEL}</span>
                        </p>
                        <ul className="cmh-jump" aria-label="Comparisons on this page">
                            {profiles.map((profile, idx) => (
                                <li key={profile.slug} style={order(idx)}>
                                    <a href={`#vs-${profile.slug}`}>vs {profile.competitorName}</a>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="cmh-wall" aria-hidden="true" data-phone-hide="">
                        <span className="cmh-wall__arch"><BerryIcon name="scale" size={120} /></span>
                        <span className="cmh-wall__round"><BerryIcon name="checklist" size={72} /></span>
                        <span className="cmh-wall__leaf"><BerryIcon name="search" size={64} /></span>
                        <span className="cmh-wall__dot" />
                    </div>
                </div>
            </section>

            {/* Ground rules: the one berry band, numbered stones */}
            <section className="cmh-rules" aria-labelledby="cmh-rules-heading">
                <div className="cmh-rules__in">
                    <div className="cmh-rules__head">
                        <h2 id="cmh-rules-heading" className="cmh-h2">
                            How these comparisons work
                        </h2>
                        <span className="cmh-rules__mat" aria-hidden="true">
                            <BerryIcon name="shield" size={96} />
                        </span>
                    </div>
                    <InViewClass as="ol" className="cmh-rules__list">
                        <li style={order(0)}>
                            <span className="cmh-stone" aria-hidden="true">1</span>
                            <p>
                                Every factual claim about a competitor was checked against that competitor&apos;s own public
                                pages on {COMPARE_REVIEW_DATE_LABEL}. Each comparison lists the pages reviewed.
                            </p>
                        </li>
                        <li style={order(1)}>
                            <span className="cmh-stone" aria-hidden="true">2</span>
                            <p>Claims we could not verify on that date were left out.</p>
                        </li>
                        <li style={order(2)}>
                            <span className="cmh-stone" aria-hidden="true">3</span>
                            <p>Each comparison opens with what the competitor does well.</p>
                        </li>
                        <li style={order(3)}>
                            <span className="cmh-stone" aria-hidden="true">4</span>
                            <p>
                                Competitor names are used only to identify the services compared. All trademarks belong to
                                their owners, and none of these companies is affiliated with {brand.name}.
                            </p>
                        </li>
                        <li style={order(4)}>
                            <span className="cmh-stone" aria-hidden="true">5</span>
                            <p>
                                Corrections are welcome at{' '}
                                <a href={`mailto:${brand.email.press}`}>{brand.email.press}</a>.
                            </p>
                        </li>
                    </InViewClass>
                </div>
            </section>

            {/* Comparisons: derived from the same profiles as the routes */}
            <section className="cmh-list">
                <div className="cmh-list__in">
                    <ul className="cmh-rows">
                        {profiles.map((profile) => (
                            <li key={profile.slug} id={`vs-${profile.slug}`}>
                                <Link href={`${COMPARE_HUB_PATH}/${profile.slug}`} className="cmh-row">
                                    <h2 className="cmh-row__name">
                                        <span className="cmh-row__vs">vs</span> {profile.competitorName}
                                    </h2>
                                    <p className="cmh-row__desc">{profile.metaDescription}</p>
                                    <span className="cmh-row__go">
                                        <span className="cmh-row__label">Read the comparison</span>
                                        <span className="cmh-row__circle" aria-hidden="true">
                                            <ArrowUpRight className="h-5 w-5" />
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>

                    <div className="cmh-cta">
                        <Link href="/jobs" className="cmh-btn">
                            Browse {brand.niche.short} jobs
                            <span className="cmh-btn__arrow" aria-hidden="true">
                                <ArrowRight className="h-5 w-5" />
                            </span>
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    );
}
