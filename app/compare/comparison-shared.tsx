/**
 * app/compare/comparison-shared.tsx: shared renderer + metadata builder for
 * the three /compare/<slug> pages (P5 A2).
 *
 * NOT a route file. All three comparison routes render THIS component from
 * profiles built by the SAME builder in lib/compare-data.ts (per render, so
 * our price statements follow the launch-promo clock), so the pages cannot
 * drift from each other or from the single review-date constant. JSON-LD
 * derives from the same profile object the visible sections render.
 *
 * Competitor names appear as text only (nominative use): no logos, no
 * competitor imagery. External competitor links carry rel="nofollow".
 *
 * Design (Berry Editorial, 2026-12-08, eased 2026-12-09). Each band has its
 * own ground and its own layout: a cream hero whose words keep the bands'
 * left edge beside one arch that holds the site's own drawing on two white
 * rings (the drawing rises into place, hero-arch-reveal), the intro as one
 * editorial column under a drop cap (page-rise-in), the competitor's
 * strengths as ticks that draw one by one on leaf tint (band-checklist),
 * the side by side table as a ruled sheet whose rows arrive in turn
 * (jobs-rows-arrive), the differences as numbered stones on the one berry
 * band (steps-stones-pop), the two "better choice" lists as a staggered
 * pair on apricot (page-stagger), the method note with its pages as rows
 * a blush wipe crosses (jobs-row-wipe), and the closing call on blush
 * (buttons-arrow-nudge). Every band after the hero keeps its words in the
 * reading box (--be-band-max), and no link is underlined. Motion is static
 * CSS, screen only, and off for reduced motion; a waiting state needs
 * script, so nothing hides without it.
 */
import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Check, ExternalLink } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon from '@/components/berry/BerryIcon';
import InViewClass from '@/components/InViewClass';
import { brand } from '@/config/brand';
import {
    COMPARE_HUB_PATH,
    COMPARE_PUBLISHED_AT,
    COMPARE_REVIEW_DATE,
    COMPARE_REVIEW_DATE_LABEL,
    type CompetitorProfile,
} from '@/lib/compare-data';
import { COMPARE_CSS } from './comparison-styles';

/**
 * JSON-LD serializer matching the repo convention (app/resources/fpa-guide/
 * page.tsx, app/companies/page.tsx): angle brackets are escaped so no
 * serialized value can terminate the surrounding script element.
 */
export const ldJson = (obj: unknown): string =>
    JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

/** Edge-generated OG card (repo pattern: app/pricing/page.tsx). */
const ogImageFor = (profile: CompetitorProfile): string =>
    `${brand.baseUrl}/api/og?title=${encodeURIComponent(profile.title)}&type=page`;

/** Builds the route file's exported metadata from the shared profile. */
export function buildCompareMetadata(profile: CompetitorProfile): Metadata {
    const og = ogImageFor(profile);
    return {
        title: profile.metaTitle,
        description: profile.metaDescription,
        openGraph: {
            title: profile.metaTitle,
            description: profile.metaDescription,
            type: 'article',
            images: [{ url: og, width: 1200, height: 630, alt: profile.title }],
        },
        twitter: { card: 'summary_large_image', images: [og] },
        alternates: { canonical: `${brand.baseUrl}${COMPARE_HUB_PATH}/${profile.slug}` },
    };
}

/** The place of an item in its list, for the staggered entrances. */
const order = (index: number): CSSProperties => ({ '--i': index }) as CSSProperties;

/** The page title with its existing word "vs" set in berry, when it has one. */
function TitleWithVs({ title }: { title: string }) {
    const at = title.indexOf(' vs ');
    if (at < 0) return <>{title}</>;
    return (
        <>
            {title.slice(0, at)} <em>vs</em> {title.slice(at + 4)}
        </>
    );
}

interface ComparisonPageBodyProps {
    profile: CompetitorProfile;
}

export default function ComparisonPageBody({ profile }: ComparisonPageBodyProps) {
    const pageUrl = `${brand.baseUrl}${COMPARE_HUB_PATH}/${profile.slug}`;

    return (
        <div className="min-h-screen" style={{ backgroundColor: 'var(--be-cream)' }}>
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'Compare', url: `${brand.baseUrl}${COMPARE_HUB_PATH}` },
                    { name: `vs ${profile.competitorName}`, url: pageUrl },
                ]}
            />
            {/* Article schema derives from the SAME profile object the visible
                page renders: headline, dates, and description cannot diverge. */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: ldJson({
                        '@context': 'https://schema.org',
                        '@type': 'Article',
                        headline: profile.metaTitle,
                        description: profile.metaDescription,
                        datePublished: COMPARE_PUBLISHED_AT,
                        dateModified: COMPARE_REVIEW_DATE,
                        image: ogImageFor(profile),
                        mainEntityOfPage: pageUrl,
                        author: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name },
                        publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
                    }),
                }}
            />
            <style>{COMPARE_CSS}</style>

            {/* Hero: the words, and one arch that holds the drawing on two
                white rings (left out on a phone) */}
            <section className="cmp-hero">
                <div className="cmp-hero__in">
                    <div className="cmp-hero__copy">
                        <h1 className="cmp-h1">
                            <TitleWithVs title={profile.title} />
                        </h1>
                        <p className="cmp-checked">
                            <BerryIcon name="calendar" size={44} />
                            <span>
                                Claims checked against {profile.competitorName}&apos;s own public pages on {COMPARE_REVIEW_DATE_LABEL}
                            </span>
                        </p>
                    </div>
                    <div className="cmp-arch" aria-hidden="true" data-phone-hide="">
                        <span className="be-arch-emblem" aria-hidden="true">
                            <BerryIcon name="scale" size={120} />
                        </span>
                    </div>
                </div>
            </section>

            {/* Intro */}
            <section className="cmp-intro">
                <InViewClass className="cmp-in cmp-intro__in">
                    <span className="cmp-intro__mat" aria-hidden="true">
                        <BerryIcon name="lightbulb" size={64} />
                    </span>
                    <div className="cmp-intro__text">
                        {profile.intro.map((paragraph, idx) => (
                            <p key={idx}>{paragraph}</p>
                        ))}
                    </div>
                </InViewClass>
            </section>

            {/* What the competitor does well */}
            <section className="cmp-well" aria-labelledby="cmp-well-heading">
                <div className="cmp-in cmp-well__in">
                    <div className="cmp-well__head">
                        <h2 id="cmp-well-heading" className="cmp-h2">
                            What {profile.competitorName} does <em>well</em>
                        </h2>
                        <span className="cmp-well__mat" aria-hidden="true">
                            <BerryIcon name="award" size={64} />
                        </span>
                    </div>
                    <InViewClass as="ul" className="cmp-checks">
                        {profile.strengths.map((claim, idx) => (
                            <li key={idx} style={order(idx)}>
                                <svg className="cmp-tick" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
                                    <circle cx="16" cy="16" r="15" />
                                    <path d="M9.5 16.5l4.5 4.5 8.5-9" pathLength={1} />
                                </svg>
                                <p>
                                    {claim.text}{' '}
                                    <a
                                        href={claim.sourceUrl}
                                        target="_blank"
                                        rel="nofollow noopener noreferrer"
                                        className="cmp-src"
                                    >
                                        source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                    </a>
                                </p>
                            </li>
                        ))}
                    </InViewClass>
                </div>
            </section>

            {/* Capability table */}
            <section className="cmp-side" aria-labelledby="cmp-side-heading">
                <div className="cmp-in">
                    <div className="cmp-side__head">
                        <h2 id="cmp-side-heading" className="cmp-h2">
                            Side by <em>side</em>
                        </h2>
                        <p className="cmp-side__note">
                            {profile.competitorName} figures are snapshots from {COMPARE_REVIEW_DATE_LABEL}.
                            &ldquo;Not found on the pages we reviewed&rdquo; refers only to the pages listed in the
                            method note below.
                        </p>
                    </div>
                    <InViewClass className="cmp-sheet">
                        <div className="cmp-sheet__scroll">
                            <table className="phone-stack cmp-table">
                                <thead>
                                    <tr>
                                        <th scope="col">Dimension</th>
                                        <th scope="col" className="cmp-us">
                                            {brand.name}
                                        </th>
                                        <th scope="col">
                                            {profile.competitorName}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {profile.table.map((row, idx) => (
                                        <tr key={row.dimension} style={order(idx)}>
                                            <th scope="row">{row.dimension}</th>
                                            <td data-label={brand.name} className="cmp-us">
                                                {row.us}
                                            </td>
                                            <td data-label={profile.competitorName}>
                                                {row.them}
                                                {row.themSourceUrl ? (
                                                    <>
                                                        {' '}
                                                        <a
                                                            href={row.themSourceUrl}
                                                            target="_blank"
                                                            rel="nofollow noopener noreferrer"
                                                            className="cmp-src"
                                                            aria-label={`Source for ${profile.competitorName}: ${row.dimension}`}
                                                        >
                                                            [source]
                                                        </a>
                                                    </>
                                                ) : null}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </InViewClass>
                </div>
            </section>

            {/* Where we differ */}
            <section className="cmp-diff" aria-labelledby="cmp-diff-heading">
                <div className="cmp-in">
                    <h2 id="cmp-diff-heading" className="cmp-h2">
                        Where {brand.name} <em>differs</em>
                    </h2>
                    <InViewClass as="ol" className="cmp-diff__list">
                        {profile.differences.map((item, idx) => (
                            <li key={item.title} style={order(idx)}>
                                <span className="cmp-stone" aria-hidden="true">{idx + 1}</span>
                                <div>
                                    <h3>{item.title}</h3>
                                    <p>
                                        {item.body}
                                        {item.href ? (
                                            <>
                                                {' '}
                                                <Link href={item.href} className="cmp-live">
                                                    See it live <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                                </Link>
                                            </>
                                        ) : null}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </InViewClass>
                </div>
            </section>

            {/* Honest guidance */}
            <section className="cmp-guide">
                <InViewClass className="cmp-in cmp-guide__in">
                    <div className="cmp-guide__col" style={order(0)}>
                        <span className="cmp-guide__mat" aria-hidden="true">
                            <BerryIcon name="handshake" size={60} />
                        </span>
                        <h2>When {profile.competitorName} is the better choice</h2>
                        <ul>
                            {profile.guidance.useThem.map((reason, idx) => (
                                <li key={idx}>
                                    <span className="cmp-guide__tick" aria-hidden="true">
                                        <Check className="h-4 w-4" strokeWidth={3} />
                                    </span>
                                    <span>{reason}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="cmp-guide__col cmp-guide__col--us" style={order(1)}>
                        <span className="cmp-guide__mat" aria-hidden="true">
                            <BerryIcon name="target" size={60} />
                        </span>
                        <h2>When {brand.name} is the better choice</h2>
                        <ul>
                            {profile.guidance.useUs.map((reason, idx) => (
                                <li key={idx}>
                                    <span className="cmp-guide__tick" aria-hidden="true">
                                        <Check className="h-4 w-4" strokeWidth={3} />
                                    </span>
                                    <span>{reason}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </InViewClass>
            </section>

            {/* Factual-claims-basis footer */}
            <section className="cmp-method" aria-labelledby="cmp-method-heading">
                <div className="cmp-in cmp-method__in">
                    <div className="cmp-method__head">
                        <h2 id="cmp-method-heading" className="cmp-h2">
                            How we verified this page
                        </h2>
                        <p className="cmp-method__lede">
                            Every factual claim about {profile.competitorName} on this page was checked directly against
                            the public pages listed below on {COMPARE_REVIEW_DATE_LABEL}. Counts and prices are snapshots
                            from that date and will change. Claims we could not confirm that day were left out. A
                            &ldquo;not found&rdquo; cell covers only these pages on that date.
                        </p>
                        <span className="cmp-method__mat" aria-hidden="true">
                            <BerryIcon name="search" size={56} />
                        </span>
                    </div>
                    <div>
                        <ul className="cmp-pages">
                            {profile.pagesReviewed.map((page) => (
                                <li key={page.url}>
                                    <a
                                        href={page.url}
                                        target="_blank"
                                        rel="nofollow noopener noreferrer"
                                        className="cmp-page"
                                    >
                                        <span>{page.label}</span>
                                        <span className="cmp-page__circle" aria-hidden="true">
                                            <ArrowUpRight className="h-5 w-5" />
                                        </span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                        <p className="cmp-fine">
                            {profile.competitorName} and any related marks are trademarks of their respective owners.{' '}
                            {brand.name} is not affiliated with, sponsored by, or endorsed by {profile.competitorName}.
                            The name is used only to identify the service being compared.
                        </p>
                        <p className="cmp-fine">
                            If you spot something outdated or incorrect, email{' '}
                            <a href={`mailto:${brand.email.press}`}>{brand.email.press}</a>{' '}
                            and we will correct it. Our own editorial standards are documented in the{' '}
                            <Link href={brand.editorial.policyPath}>editorial policy</Link>.
                        </p>
                    </div>
                </div>
            </section>

            {/* Cross-links + CTA */}
            <section className="cmp-cta" aria-labelledby="cmp-cta-heading">
                <div className="cmp-in cmp-cta__in">
                    <div>
                        <h2 id="cmp-cta-heading" className="cmp-h2">
                            See the product for <em>yourself</em>
                        </h2>
                        <div className="cmp-cta__row">
                            <Link href="/jobs" className="cmp-btn">
                                Browse {brand.niche.short} jobs
                                <span className="cmp-btn__arrow" aria-hidden="true">
                                    <ArrowRight className="h-5 w-5" />
                                </span>
                            </Link>
                            <Link href={COMPARE_HUB_PATH} className="cmp-quiet">
                                All comparisons
                            </Link>
                        </div>
                    </div>
                    <div className="cmp-cta__art" aria-hidden="true" data-phone-hide="">
                        <span className="cmp-cta__arch"><BerryIcon name="briefcase" size={72} /></span>
                        <span className="cmp-cta__round"><BerryIcon name="search" size={64} /></span>
                        <span className="cmp-cta__leaf"><BerryIcon name="bell" size={56} /></span>
                    </div>
                </div>
            </section>
        </div>
    );
}
