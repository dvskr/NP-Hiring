import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

import { HOMEPAGE_FEATURED_POSTS, type FeaturedBlogPost } from '@/config/niche/content-map';

/* ── Blog band, Berry Editorial (2026-12-07) ──
 * A blush band with a static editorial layout. On the left the heading sits
 * over the first post, which stands free: its watercolour in a white arch
 * beside its title. On the right the rest run the full height of the band
 * on hairline rules, each with a round arrow. No marquee and no client JS.
 * (2026-12-09: a smaller arch gives the lead title room to read.)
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

/* The lead story's picture: a watercolour, lifted off its painted ground so
   it can stand in a white arch. It sits with any post, so it is decorative
   (empty alt); the story's title says what opens. */
const LEAD_PICTURE_SRC = '/images/berry/scenes/1099.webp';

/* Contrast on blush #FBE3EC: ink #3A1626 12.6:1, #4E3440 9.2:1, #6B4655
   6.6:1, berry #B8185F 5.2:1. White on the berry "Read" pill is 6.3:1.

   Static CSS only: NO template interpolations in style blocks (styled-jsx
   dynamic styles deadlock Turbopack; see project memory). */
const css = `
    .rtape-wrap {
        background: #FBE3EC;
        padding: var(--be-band-pad-y) var(--be-band-gutter);
    }
    /* The heading over the lead story on the left; the list beside both. */
    .rtape-inner {
        max-width: var(--be-band-max);
        margin: 0 auto;
        display: grid;
        grid-template-columns: minmax(0, 1.14fr) minmax(0, 1fr);
        grid-template-rows: auto 1fr;
        grid-template-areas: "head list" "lead list";
        gap: clamp(30px, 3.4vw, 52px) clamp(32px, 4.6vw, 76px);
    }
    .rtape-head {
        grid-area: head;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 22px;
    }
    .rtape-titles {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }
    .rtape-h2 {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: var(--be-h2);
        line-height: 1.1;
        letter-spacing: -0.015em;
        color: #3A1626;
        text-wrap: balance;
    }
    .rtape-h2 em { font-style: normal; color: #B8185F; }
    .rtape-sub {
        margin: 0;
        font-size: 17px;
        line-height: 1.55;
        color: #4E3440;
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

    .rtape-lead {
        grid-area: lead;
        align-self: center;
        min-width: 0;
        display: flex;
    }
    /* No card: the picture stands in a white arch on the band, its words beside it. */
    .rtape-card {
        flex: 1 1 auto;
        min-width: 0;
        display: grid;
        grid-template-columns: clamp(180px, 16vw, 250px) minmax(0, 1fr);
        align-items: center;
        gap: 22px clamp(22px, 2.6vw, 40px);
        border-radius: 28px;
        text-decoration: none;
        color: #3A1626;
    }
    .rtape-card:focus-visible { outline: 3px solid #B8185F; outline-offset: 8px; }
    .rtape-pic {
        position: relative;
        display: block;
        aspect-ratio: 4 / 5;
        /* A half circle on top: half the width is 40% of the height. */
        border-radius: 50% 50% 28px 28px / 40% 40% 28px 28px;
        overflow: hidden;
        background: #FFFFFF;
        box-shadow: 0 22px 44px rgba(184, 24, 95, 0.12);
    }
    .rtape-pic img {
        object-fit: contain;
        object-position: center bottom;
        box-sizing: border-box;
        padding: 18% 5% 5%;
        transition: transform 0.45s ease;
    }
    .rtape-card:hover .rtape-pic img { transform: scale(1.05); }
    .rtape-lead-text {
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 14px;
    }
    .rtape-chip {
        padding: 5px 13px;
        border-radius: 999px;
        background: #FFFFFF;
        font-size: 13px;
        font-weight: 700;
        color: #B8185F;
    }
    .rtape-title {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(23px, 2vw, 30px);
        line-height: 1.12;
        letter-spacing: -0.01em;
        color: #3A1626;
        text-wrap: balance;
        transition: color 0.18s ease;
    }
    .rtape-card:hover .rtape-title { color: #9C134F; }
    .rtape-desc {
        margin: 0;
        font-size: 16.5px;
        line-height: 1.6;
        color: #4E3440;
    }
    .rtape-read {
        margin-top: 4px;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 46px;
        padding: 0 22px;
        border-radius: 999px;
        background: #B8185F;
        color: #FFFFFF;
        font-size: 15.5px;
        font-weight: 700;
        box-shadow: 0 10px 20px rgba(184, 24, 95, 0.20);
        transition: background-color 0.18s ease;
    }
    .rtape-card:hover .rtape-read { background: #9C134F; }

    .rtape-list {
        grid-area: list;
        align-self: start;
        min-width: 0;
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
    }
    .rtape-list li { border-top: 1px solid #EDBFD0; }
    .rtape-list li:last-child { border-bottom: 1px solid #EDBFD0; }
    .rtape-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 44px;
        align-items: center;
        gap: 18px;
        padding: 14px 14px;
        border-radius: 20px;
        text-decoration: none;
        color: #3A1626;
        transition: background-color 0.18s ease;
    }
    .rtape-row:hover { background-color: rgba(255, 255, 255, 0.7); }
    .rtape-row:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
    .rtape-row-body {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    .rtape-row-chip {
        font-size: 13px;
        font-weight: 700;
        color: #B8185F;
    }
    .rtape-row-title {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(19px, 1.55vw, 23px);
        line-height: 1.22;
        color: #3A1626;
    }
    .rtape-row-desc {
        margin: 0;
        font-size: 14.5px;
        line-height: 1.5;
        color: #6B4655;
    }
    .rtape-row-go {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: #FFFFFF;
        color: #B8185F;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
    }
    .rtape-row:hover .rtape-row-go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }
    .rtape-arrow { display: inline-block; transition: transform 0.18s ease; }
    .rtape-more:hover .rtape-arrow, .rtape-card:hover .rtape-arrow { transform: translateX(3px); }
    @media (prefers-reduced-motion: reduce) {
        .rtape-more, .rtape-pic img, .rtape-title, .rtape-read, .rtape-row, .rtape-row-go, .rtape-arrow { transition: none; }
        .rtape-more:hover, .rtape-more:active, .rtape-card:hover .rtape-pic img, .rtape-row:hover .rtape-row-go,
        .rtape-more:hover .rtape-arrow, .rtape-card:hover .rtape-arrow { transform: none; }
    }

    /* One column: the heading, the lead story, then the list. */
    @media (max-width: 1023px) {
        .rtape-inner {
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto;
            grid-template-areas: "head" "lead" "list";
        }
    }
    /* Phone: the arch, smaller, on top of the lead story's words. */
    @media (max-width: 620px) {
        .rtape-card { grid-template-columns: minmax(0, 1fr); }
        .rtape-pic { width: 200px; }
        .rtape-row { padding: 14px 6px; gap: 12px; }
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
                        <h2 className="rtape-h2">From the <em>blog</em></h2>
                        <p className="rtape-sub">Career guides on pay, licensure and contracts.</p>
                    </div>
                    <Link href={hasPosts ? '/blog' : '/resources'} className="rtape-more">
                        {hasPosts ? 'More posts' : 'All resources'} <span className="rtape-arrow" aria-hidden="true">→</span>
                    </Link>
                </div>

                <article className="rtape-lead">
                    <Link href={lead.href} className="rtape-card">
                        <span className="rtape-pic">
                            <Image src={LEAD_PICTURE_SRC} alt="" fill sizes="(max-width: 620px) 200px, 330px" />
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
                                    <div className="rtape-row-body">
                                        <span className="rtape-row-chip">{post.category}</span>
                                        <h3 className="rtape-row-title">{post.title}</h3>
                                        <p className="rtape-row-desc">{post.description}</p>
                                    </div>
                                    <span className="rtape-row-go" aria-hidden="true">
                                        <ArrowUpRight size={18} />
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}
