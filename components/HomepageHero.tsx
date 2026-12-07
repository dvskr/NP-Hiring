'use client';

import { useMemo, useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Search, MapPin, Globe, Monitor, Clock, Clock3, GraduationCap } from 'lucide-react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';
import { getHeroVariants } from '@/components/header-nav-motion';
import { brand } from '@/config/brand';

/* Berry Editorial hero (2026-12-07): a split. The words, the search and the
   clay quick filters on the left, a tall watercolour on the right, and a
   quiet row of specialty links under both. Nothing sits over the picture. */

/* The clay quick filters keep their own ink. */
const OXBLOOD = '#7A1C2B';

/* Roles that fade through the blush pill in the "<role> jobs." line. "NP"
   is first and is the only one visible before any animation runs, so the
   server frame, the first client frame and the reduced-motion frame agree.
   The fade is pure CSS (HERO_CSS), so there is no timer and no state. */
const STAMP_ROLES = ['NP', 'FNP', 'PMHNP', 'AGNP', 'WHNP', 'PEDS', 'ACNP'];

/* Clay quick filters: the soft, touchable chips under the search bar.

   Indexing audit H-04: each chip links its category landing page, not a
   `/jobs?q=` keyword search. Every search URL answers "noindex, follow" with
   a canonical to /jobs, so the homepage's most prominent links were pointing
   Google at pages it is told to drop, while the landings they stand for (all
   in the sitemap) got no homepage link at all. The keyword search for "New
   Grad Friendly" also returned zero jobs. */
const quickFilters = [
    { label: 'Remote', href: '/jobs/remote', icon: Globe },
    { label: 'Telehealth', href: '/jobs/telehealth', icon: Monitor },
    { label: 'Full-Time', href: '/jobs/full-time', icon: Clock },
    { label: 'Part-Time', href: '/jobs/part-time', icon: Clock3 },
    { label: 'New Grad', href: '/jobs/new-grad', icon: GraduationCap },
];
const CHIP_SHADOW = '4px 4px 10px rgba(190,24,93,0.10), -2px -2px 6px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.7), inset -1px -1px 2px rgba(0,0,0,0.03)';
const CHIP_SHADOW_HOVER = '6px 6px 14px rgba(190,24,93,0.15), -3px -3px 8px rgba(255,255,255,0.9), inset 2px 2px 5px rgba(255,255,255,0.7), inset -1px -1px 2px rgba(0,0,0,0.03)';

/* Specialty links: the quiet row under the split, into real category pages.

   The row follows the index gate (indexing audit H-04): a category link
   renders only while its landing page is indexable (the aggregate-pseo
   'category-landing' verdict, read on the server in app/page.tsx), and the
   next candidate takes its place, so the hero never links a landing Google
   is told to drop or one that shows zero positions. Private Practice and
   AGNP were both live "noindex, follow" with 0 jobs when the audit ran. */
export interface HeroSpecialtyLink {
    label: string;
    href: string;
    /** What the link opens, read after the visible label. */
    aria: string;
}

const LANDING_PREFIX = '/jobs/';

/** The category landing slug a link opens (`/jobs/{slug}`), else null. */
function landingSlugOf(href: string): string | null {
    return href.startsWith(LANDING_PREFIX) ? href.slice(LANDING_PREFIX.length) : null;
}

/* At most this many category links, so the row stays one line on a wide
   screen. The salary guide comes on top of them. */
const MAX_CATEGORY_LINKS = 9;

/* The salary guide is not a listing page and has no category gate, so it
   always leads the row, whatever the category set does. */
const SALARY_GUIDE_LINK: HeroSpecialtyLink = { label: 'Salary Guide', href: '/salary-guide', aria: 'Open the NP salary guide' };

/* Category candidates in priority order. No overlap with the clay quick
   filters under the search bar (Remote, Telehealth, Full-Time, Part-Time,
   New Grad live there). More candidates than places, so a landing that drops
   out of the index is replaced rather than leaving a hole. */
const CATEGORY_LINKS: readonly HeroSpecialtyLink[] = [
    { label: 'FNP', href: '/jobs/family-practice', aria: 'Browse family practice NP jobs' },
    { label: 'Peds NP', href: '/jobs/pediatric', aria: 'Browse pediatric NP jobs' },
    { label: 'PMHNP', href: '/jobs/psychiatric-mental-health', aria: 'Browse psychiatric-mental health NP jobs' },
    { label: 'Urgent Care', href: '/jobs/urgent-care', aria: 'Browse urgent care NP jobs' },
    { label: 'Per Diem', href: '/jobs/per-diem', aria: 'Browse per diem NP jobs' },
    { label: 'Acute Care', href: '/jobs/acute-care', aria: 'Browse acute care NP jobs' },
    { label: 'Travel NP', href: '/jobs/travel', aria: 'Browse travel NP jobs' },
    { label: 'WHNP', href: '/jobs/women-health', aria: "Browse women's health NP jobs" },
    { label: 'AGNP', href: '/jobs/adult-gerontology', aria: 'Browse adult-gerontology NP jobs' },
    { label: 'Private Practice', href: '/jobs/private-practice', aria: 'Browse private practice NP jobs' },
    { label: 'Primary Care', href: '/jobs/primary-care', aria: 'Browse primary care NP jobs' },
    { label: 'Emergency', href: '/jobs/emergency', aria: 'Browse emergency NP jobs' },
];

/**
 * The specialty links to render: the salary guide first, then every
 * candidate whose landing is in `indexableLandingSlugs`, in priority order,
 * up to MAX_CATEGORY_LINKS.
 */
export function selectSpecialtyLinks(indexableLandingSlugs: readonly string[]): HeroSpecialtyLink[] {
    const indexable = new Set(indexableLandingSlugs);
    const categories = CATEGORY_LINKS.filter((link) => {
        const slug = landingSlugOf(link.href);
        return slug !== null && indexable.has(slug);
    }).slice(0, MAX_CATEGORY_LINKS);
    return [SALARY_GUIDE_LINK, ...categories];
}

/* The visible H1 (indexing audit L-03). The "<role> jobs." line below it is
   decorative, so the one heading that anchors the domain names the topic in
   words a search engine and a screen reader can use. */
const HERO_HEADING = `${brand.niche.descriptor.charAt(0).toUpperCase()}${brand.niche.descriptor.slice(1)} jobs`;

const HERO_PICTURE_SRC = '/images/categories/heroes/women-health.webp';
const HERO_PICTURE_ALT = 'Watercolour of a nurse practitioner in a white coat talking with a patient across a small clinic table';

/* Static CSS only: no template interpolation in style blocks (styled-jsx
   dynamic styles deadlock Turbopack). */
const HERO_CSS = `
.bh-hero {
    position: relative;
    margin: -80px 0 0;
    background: var(--be-cream, #FFF8F2);
    color: var(--be-ink, #3A1626);
    padding: clamp(112px, 9vw, 140px) 0 clamp(30px, 2.8vw, 48px);
    overflow-x: clip;
}
.bh-col {
    box-sizing: border-box;
    max-width: 1608px;
    margin: 0 auto;
    padding: 0 24px;
}
.bh-split {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 40px 56px;
}
.bh-copy {
    flex: 1.25 1 520px;
    min-width: 0;
    box-sizing: border-box;
    padding-left: clamp(0px, 1.8vw, 30px);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
}
.ns-h1 {
    margin: 0;
    max-width: 6.4em;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(50px, 6.2vw, 108px);
    line-height: 0.98;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.bh-role {
    margin: clamp(14px, 1.4vw, 24px) 0 0;
    display: flex;
    align-items: center;
    gap: 0.26em;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(30px, 3vw, 54px);
    line-height: 1.12;
    letter-spacing: -0.01em;
    color: #3A1626;
}
.bh-role-pill {
    display: inline-grid;
    padding: 0.04em 0.34em 0.1em;
    border-radius: 0.3em;
    background: #FBE3EC;
    color: #B8185F;
}
.bh-role-word {
    grid-area: 1 / 1;
    justify-self: center;
    opacity: 0;
    animation: bh-role-b 11.9s ease-in-out infinite;
}
.bh-role-word:first-child {
    opacity: 1;
    animation-name: bh-role-a;
    animation-delay: 2.5s;
}
.bh-role-word:nth-child(2) { animation-delay: 4.01s; }
.bh-role-word:nth-child(3) { animation-delay: 5.71s; }
.bh-role-word:nth-child(4) { animation-delay: 7.41s; }
.bh-role-word:nth-child(5) { animation-delay: 9.11s; }
.bh-role-word:nth-child(6) { animation-delay: 10.81s; }
.bh-role-word:nth-child(7) { animation-delay: 12.51s; }
@keyframes bh-role-a {
    0%, 11.1% { opacity: 1; transform: translateY(0); }
    12.7% { opacity: 0; transform: translateY(-0.14em); }
    12.8%, 98.4% { opacity: 0; transform: translateY(0.14em); }
    100% { opacity: 1; transform: translateY(0); }
}
@keyframes bh-role-b {
    0% { opacity: 0; transform: translateY(0.14em); }
    1.6%, 12.7% { opacity: 1; transform: translateY(0); }
    14.29%, 100% { opacity: 0; transform: translateY(-0.14em); }
}
.bh-search {
    position: relative;
    margin: clamp(26px, 2.6vw, 40px) 0 0;
    box-sizing: border-box;
    width: 100%;
    max-width: clamp(540px, 44vw, 760px);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 7px 7px 7px 20px;
    border-radius: 999px;
    background: #FFFFFF;
    border: 1px solid #EADBD3;
    box-shadow: 0 0 34px rgba(184, 24, 95, 0.08), 0 16px 38px rgba(58, 22, 38, 0.08);
    transition: box-shadow 0.2s ease, border-color 0.2s ease;
}
.bh-search:focus-within {
    border-color: #B8185F;
    box-shadow: 0 0 0 3px rgba(184, 24, 95, 0.22), 0 0 46px rgba(184, 24, 95, 0.24), 0 18px 40px rgba(58, 22, 38, 0.10);
}
.bh-field {
    flex: 1.15 1 170px;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
}
.bh-field + .bh-sep + .bh-field {
    flex: 1 1 150px;
    padding-left: 6px;
}
.bh-field svg { flex: 0 0 auto; color: #B8185F; }
.bh-hero .hero-search-input {
    flex: 1 1 auto;
    width: 100%;
    min-width: 0;
    min-height: 52px;
    font-family: inherit;
    font-size: clamp(16px, 1.15vw, 19px);
    font-weight: 500;
    color: #3A1626;
}
.bh-hero .hero-search-input::placeholder { color: #8A6676; opacity: 1; }
.bh-sep {
    flex: 0 0 auto;
    width: 1px;
    height: 30px;
    background: #EADBD3;
}
.bh-go {
    flex: 0 0 auto;
    min-height: 54px;
    padding: 0 28px;
    border: 0;
    border-radius: 999px;
    background: #B8185F;
    color: #FFFFFF;
    font-family: inherit;
    font-size: clamp(16px, 1.1vw, 18px);
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184, 24, 95, 0.16);
    transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}
.bh-go:hover { background: #9C134F; transform: translateY(-2px); }
.bh-go:active { transform: translateY(2px); box-shadow: 0 1px 0 #7E0F40, 0 6px 14px rgba(184, 24, 95, 0.14); }
.bh-go:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; box-shadow: 0 3px 0 #7E0F40; }
.bh-arrow { display: inline-block; transition: transform 0.18s ease; }
.bh-go:hover .bh-arrow { transform: translateX(3px); }
.bh-chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin-top: 20px;
}
.ns-intro {
    margin: 22px 0 0;
    max-width: 610px;
    font-size: clamp(16px, 1.15vw, 18.5px);
    line-height: 1.6;
    color: #6B4655;
}
.bh-pic {
    position: relative;
    flex: 1 1 400px;
    min-width: 0;
    aspect-ratio: 7 / 8;
    border-radius: 32px;
    overflow: hidden;
    background: #D9BCB6;
    box-shadow: 0 30px 60px rgba(58, 22, 38, 0.12);
}
.bh-pic img {
    object-fit: cover;
    animation: bh-drift 26s ease-in-out infinite alternate;
}
@keyframes bh-drift {
    from { transform: scale(1); }
    to { transform: scale(1.05); }
}
.bh-spec {
    margin-top: clamp(24px, 2.3vw, 40px);
    box-sizing: border-box;
    padding: 0 clamp(0px, 1.8vw, 30px);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 clamp(18px, 2.2vw, 38px);
}
.bh-spec a {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    font-size: 15.5px;
    font-weight: 600;
    color: #3A1626;
    text-decoration: none;
    transition: color 0.15s ease;
}
.bh-spec a svg { flex: 0 0 auto; color: #23704E; }
.bh-spec a:hover { color: #B8185F; text-decoration: underline; text-underline-offset: 4px; }
.bh-spec a:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; border-radius: 6px; box-shadow: none; }
@media (max-width: 960px) {
    .bh-search { border-radius: 30px; padding-left: 16px; }
    .bh-sep { display: none; }
    .bh-go { flex: 1 1 100%; }
}
@media (min-width: 761px) and (max-width: 1023px) {
    .bh-pic { aspect-ratio: 5 / 4; }
}
@media (max-width: 760px) {
    .bh-hero { padding-top: 104px; }
    .bh-col { padding: 0 20px; }
    .bh-split { gap: 32px; }
    .bh-copy { flex-basis: 100%; padding-left: 0; }
    .bh-pic { flex-basis: 100%; }
    .bh-spec { padding: 0; }
}
@media (max-width: 560px) {
    .bh-field, .bh-field + .bh-sep + .bh-field { flex: 1 1 100%; padding-left: 0; }
}
@media (prefers-reduced-motion: reduce) {
    .bh-role-word, .bh-pic img { animation: none; }
    .bh-go, .bh-arrow, .bh-search, .bh-spec a { transition: none; }
    .bh-go:hover, .bh-go:active, .bh-go:hover .bh-arrow { transform: none; }
}
`;

/** The small leaf mark in front of each specialty link. */
function LeafMark() {
    return (
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 19c0-8.5 5.5-14 14-14 0 8.5-5.5 14-14 14z" />
            <path d="M5 19l8-8" />
        </svg>
    );
}

interface HomepageHeroProps {
    /** Category landing slugs whose page is indexable right now (app/page.tsx). */
    indexableLandingSlugs?: readonly string[];
}

export default function HomepageHero({ indexableLandingSlugs = [] }: HomepageHeroProps) {
    const specialtyLinks = useMemo(() => selectSpecialtyLinks(indexableLandingSlugs), [indexableLandingSlugs]);
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState('');
    const [locationQuery, setLocationQuery] = useState('');
    /* Entrance stagger. Under prefers-reduced-motion the variants carry a
       zero-duration, zero-delay transition, so the headline, search and chips
       snap to their resting state instead of rising and fading in. */
    const reduceMotion = useReducedMotion();
    const { container, fadeUp } = getHeroVariants(reduceMotion);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (locationQuery.trim()) params.set('location', locationQuery.trim());
        const queryString = params.toString();
        router.push(queryString ? `/jobs?${queryString}` : '/jobs');
    };

    return (
        <LazyMotion features={domAnimation}>
        <section className="bh-hero">
            <style>{HERO_CSS}</style>
            <div className="bh-col">
                <m.div variants={container} initial="hidden" animate="show" className="bh-split">
                    <div className="bh-copy">
                        <m.h1 variants={fadeUp} className="ns-h1">
                            {HERO_HEADING}
                        </m.h1>

                        {/* ── Display line: <role> jobs. ──
                            A decorative restatement of the H1, so it is hidden
                            from assistive tech (the fading roles would otherwise
                            read as a stream of abbreviations). */}
                        <m.p
                            variants={fadeUp}
                            aria-hidden="true"
                            className="bh-role"
                        >
                            <span className="bh-role-pill">
                                {STAMP_ROLES.map((role) => (
                                    <span key={role} className="bh-role-word">{role}</span>
                                ))}
                            </span>
                            <span>jobs.</span>
                        </m.p>

                        {/* ── Search ── */}
                        <m.form
                            variants={fadeUp}
                            onSubmit={handleSubmit}
                            role="search"
                            className="bh-search"
                        >
                            <span className="bh-field">
                                <Search size={20} strokeWidth={2.3} aria-hidden="true" />
                                <input
                                    aria-label="Job title or keyword"
                                    placeholder="Role or specialty"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    autoComplete="off"
                                    className="hero-search-input"
                                />
                            </span>
                            <span className="bh-sep" aria-hidden="true" />
                            <span className="bh-field">
                                <MapPin size={20} strokeWidth={2.3} aria-hidden="true" />
                                <input
                                    aria-label="City or remote"
                                    placeholder="City or 'Remote'"
                                    value={locationQuery}
                                    onChange={(e) => setLocationQuery(e.target.value)}
                                    autoComplete="off"
                                    className="hero-search-input"
                                />
                            </span>
                            <button type="submit" className="bh-go">
                                Search <span className="bh-arrow" aria-hidden="true">→</span>
                            </button>
                        </m.form>

                        {/* ── Clay quick filters ── */}
                        <m.div variants={fadeUp} className="bh-chips">
                            {quickFilters.map((filter) => {
                                const Icon = filter.icon;
                                return (
                                    <Link
                                        key={filter.label}
                                        href={filter.href}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            padding: '12px 20px',
                                            borderRadius: '24px',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            background: '#D5F5F1',
                                            color: OXBLOOD,
                                            textDecoration: 'none',
                                            border: '1px solid rgba(255,255,255,0.5)',
                                            boxShadow: CHIP_SHADOW,
                                            transition: 'all 0.2s ease',
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.background = '#B9EBD6';
                                            e.currentTarget.style.transform = 'translateY(-2px)';
                                            e.currentTarget.style.boxShadow = CHIP_SHADOW_HOVER;
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.background = '#D5F5F1';
                                            e.currentTarget.style.transform = 'translateY(0)';
                                            e.currentTarget.style.boxShadow = CHIP_SHADOW;
                                        }}
                                    >
                                        <Icon size={14} />
                                        {filter.label}
                                    </Link>
                                );
                            })}
                        </m.div>

                        {/* ── What the site is (indexing audit L-03) ──
                            One plain sentence under the chips, so the page that
                            anchors the domain says what it lists and where the
                            listings come from. Rank audit 2026-12-04 B7: it
                            opens by naming the site a job board for the niche,
                            the phrase the title now uses. */}
                        <m.p variants={fadeUp} className="ns-intro">
                            {brand.name} is a job board for {brand.niche.descriptor}s.
                            It lists {brand.niche.short} and other APRN openings from
                            employer career sites, USAJOBS, Adzuna and direct employer posts, updated daily.
                            Free for job seekers.
                        </m.p>
                    </div>

                    {/* The LCP picture is not part of the entrance fade, so it
                        paints as soon as it loads. */}
                    <div className="bh-pic">
                        <Image
                            src={HERO_PICTURE_SRC}
                            alt={HERO_PICTURE_ALT}
                            fill
                            priority
                            sizes="(max-width: 1023px) 100vw, (max-width: 1440px) 42vw, 680px"
                        />
                    </div>
                </m.div>

                {/* ── Specialty links: index-gated (H-04), the salary guide first ── */}
                <nav aria-label="Browse by specialty" className="bh-spec">
                    {specialtyLinks.map((link) => (
                        <Link key={link.href} href={link.href} aria-label={`${link.label}: ${link.aria}`}>
                            <LeafMark />
                            {link.label}
                        </Link>
                    ))}
                </nav>
            </div>
        </section>
        </LazyMotion>
    );
}
