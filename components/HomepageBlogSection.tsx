import Image from 'next/image';
import Link from 'next/link';

import { HOMEPAGE_FEATURED_POSTS, type FeaturedBlogPost } from '@/config/niche/content-map';

/* ── Blog band, Berry Editorial (2026-12-07) ──
 * A blush band with a static editorial layout: the first post as a large
 * white card with a watercolour, the rest as a ruled list beside it. No
 * marquee and no client JS.
 *
 * EMPTY-BLOG FALLBACK: HOMEPAGE_FEATURED_POSTS is empty until NP posts
 * are authored (see config/niche/content-map.ts). Instead of vanishing,
 * the band carries the three live resource guides so the section always
 * has real, non-404 content.
 */

const RESOURCE_GUIDES: FeaturedBlogPost[] = [
    { category: 'Salary Guide', title: 'NP Salary Guide: every state, real numbers', description: 'Median pay, ranges, and the states that pay NPs the most.', href: '/salary-guide' },
    { category: 'Licensure', title: 'What Full Practice Authority means', description: 'How independent practice works for NPs, and how it affects pay.', href: '/resources/fpa-guide' },
    { category: 'Contracts', title: '1099 vs W-2 for NPs', description: 'Taxes, benefits, and the real take-home math for contract work.', href: '/resources/1099-vs-w2' },
];

/* The lead card's picture: a watercolour that sits with any post, so it is
   decorative (empty alt); the card's title says what opens. */
const LEAD_PICTURE_SRC = '/images/categories/heroes/1099.webp';

/* Static CSS only: NO template interpolations in style blocks (styled-jsx
   dynamic styles deadlock Turbopack; see project memory). */
const css = `
    .rtape-wrap {
        background: #FBE3EC;
        padding: clamp(52px, 4.6vw, 66px) clamp(20px, 5vw, 96px);
    }
    .rtape-inner {
        max-width: 1200px;
        margin: 0 auto;
    }
    .rtape-head {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 18px 32px;
    }
    .rtape-titles {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }
    .rtape-eyeb {
        margin: 0;
        font-size: 15.5px;
        font-weight: 700;
        color: #B8185F;
    }
    .rtape-h2 {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(34px, 3.4vw, 48px);
        line-height: 1.06;
        letter-spacing: -0.015em;
        color: #3A1626;
        text-wrap: balance;
    }
    .rtape-more {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 52px;
        box-sizing: border-box;
        padding: 0 28px;
        border-radius: 999px;
        background: #FFFFFF;
        border: 1px solid #EFC3D4;
        color: #3A1626;
        font-size: 16.5px;
        font-weight: 700;
        text-decoration: none;
        box-shadow: 0 10px 22px rgba(184, 24, 95, 0.10);
        transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .rtape-more:hover { transform: translateY(-2px); box-shadow: 0 14px 28px rgba(184, 24, 95, 0.14); }
    .rtape-more:active { transform: translateY(1px); }
    .rtape-more:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }

    .rtape-body {
        margin-top: clamp(24px, 2.25vw, 32px);
        display: flex;
        flex-wrap: wrap;
        align-items: stretch;
        gap: 26px 40px;
    }
    .rtape-lead {
        flex: 1 1 360px;
        min-width: 0;
        display: flex;
    }
    .rtape-card {
        flex: 1 1 auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 12px 12px 24px;
        border-radius: 24px;
        background: #FFFFFF;
        box-shadow: 0 18px 38px rgba(184, 24, 95, 0.10);
        text-decoration: none;
        color: #3A1626;
        transition: transform 0.22s ease, box-shadow 0.22s ease;
    }
    .rtape-card:hover { transform: translateY(-4px); box-shadow: 0 24px 46px rgba(58, 22, 38, 0.13); }
    .rtape-card:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
    .rtape-pic {
        position: relative;
        display: block;
        overflow: hidden;
        border-radius: 16px;
        aspect-ratio: 16 / 10;
        background: #ECCC93;
    }
    .rtape-pic img {
        object-fit: cover;
        transition: transform 0.45s ease;
    }
    .rtape-card:hover .rtape-pic img { transform: scale(1.06); }
    .rtape-lead-text {
        flex: 1 1 auto;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 10px;
        padding: 6px 14px 0;
    }
    .rtape-chip {
        padding: 4px 12px;
        border-radius: 999px;
        background: #FBE3EC;
        font-size: 13px;
        font-weight: 700;
        color: #B8185F;
    }
    .rtape-title {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(22px, 1.95vw, 28px);
        line-height: 1.18;
        letter-spacing: -0.01em;
        color: #3A1626;
    }
    .rtape-desc {
        margin: 0;
        font-size: 16px;
        line-height: 1.6;
        color: #6B4655;
    }
    .rtape-read {
        margin-top: auto;
        padding-top: 4px;
        font-size: 15.5px;
        font-weight: 700;
        color: #B8185F;
    }

    .rtape-list {
        flex: 1.75 1 500px;
        min-width: 0;
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
    }
    .rtape-list li { border-top: 1px solid #EDBFD0; }
    .rtape-list li:last-child { border-bottom: 1px solid #EDBFD0; }
    .rtape-row {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 11px 14px 12px;
        border-radius: 18px;
        text-decoration: none;
        color: #3A1626;
        transition: background-color 0.18s ease;
    }
    .rtape-row:hover { background-color: rgba(255, 255, 255, 0.66); }
    .rtape-row:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
    .rtape-row-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
    }
    .rtape-row-chip {
        font-size: 13px;
        font-weight: 700;
        color: #B8185F;
    }
    .rtape-row-read {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        min-height: 24px;
        font-size: 14.5px;
        font-weight: 700;
        color: #B8185F;
    }
    .rtape-row-title {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: 19px;
        line-height: 1.26;
        color: #3A1626;
    }
    .rtape-row-desc {
        margin: 0;
        font-size: 14.5px;
        line-height: 1.5;
        color: #6B4655;
    }
    .rtape-arrow { display: inline-block; transition: transform 0.18s ease; }
    .rtape-more:hover .rtape-arrow, .rtape-card:hover .rtape-arrow, .rtape-row:hover .rtape-arrow { transform: translateX(3px); }
    @media (prefers-reduced-motion: reduce) {
        .rtape-more, .rtape-card, .rtape-pic img, .rtape-row, .rtape-arrow { transition: none; }
        .rtape-more:hover, .rtape-more:active, .rtape-card:hover, .rtape-card:hover .rtape-pic img,
        .rtape-more:hover .rtape-arrow, .rtape-card:hover .rtape-arrow, .rtape-row:hover .rtape-arrow { transform: none; }
    }
`;

export default function HomepageBlogSection() {
    const hasPosts = HOMEPAGE_FEATURED_POSTS.length > 0;
    const items = hasPosts ? HOMEPAGE_FEATURED_POSTS : RESOURCE_GUIDES;
    const [lead, ...rest] = items;

    return (
        <section className="rtape-wrap" aria-label="Career guides from the blog">
            <style>{css}</style>

            <div className="rtape-inner">
                <div className="rtape-head">
                    <div className="rtape-titles">
                        <p className="rtape-eyeb">Career guides</p>
                        <h2 className="rtape-h2">From the blog</h2>
                    </div>
                    <Link href={hasPosts ? '/blog' : '/resources'} className="rtape-more">
                        {hasPosts ? 'More posts' : 'All resources'} <span className="rtape-arrow" aria-hidden="true">→</span>
                    </Link>
                </div>

                <div className="rtape-body">
                    <article className="rtape-lead">
                        <Link href={lead.href} className="rtape-card">
                            <span className="rtape-pic">
                                <Image src={LEAD_PICTURE_SRC} alt="" fill sizes="(max-width: 960px) 100vw, 440px" />
                            </span>
                            <div className="rtape-lead-text">
                                <span className="rtape-chip">{lead.category}</span>
                                <h3 className="rtape-title">{lead.title}</h3>
                                <p className="rtape-desc">{lead.description}</p>
                                <span className="rtape-read" aria-hidden="true">
                                    Read <span className="rtape-arrow">→</span>
                                </span>
                            </div>
                        </Link>
                    </article>

                    {rest.length > 0 && (
                        <ul className="rtape-list">
                            {rest.map((post) => (
                                <li key={post.href}>
                                    <Link href={post.href} className="rtape-row">
                                        <span className="rtape-row-top">
                                            <span className="rtape-row-chip">{post.category}</span>
                                            <span className="rtape-row-read" aria-hidden="true">
                                                Read <span className="rtape-arrow">→</span>
                                            </span>
                                        </span>
                                        <h3 className="rtape-row-title">{post.title}</h3>
                                        <p className="rtape-row-desc">{post.description}</p>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </section>
    );
}
