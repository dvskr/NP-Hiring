import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

/**
 * The legal and policy pages' one reading style. Only /privacy, /terms,
 * /accessibility, /security, /sub-processors, /do-not-sell and /data-request
 * render it.
 *
 * A page is three bands in the band box (--be-band-*):
 *   1. a hero: the heading, its date and, where the page has one, a short
 *      summary, beside a small wall of palette shapes that holds the page's
 *      own icon on its own mat (the home hero's wall, with an icon instead of
 *      a scene). The wall is decoration: a phone leaves it out.
 *   2. a white reading band: an "On this page" index beside a column of about
 *      70 characters.
 *   3. an end band on a tint: the page's contact, request or related pages.
 *
 * The server pages and the two client form pages both render it, so it never
 * imports BerryIcon (that file holds every drawing): a server page passes
 * <BerryIcon />, a client page <BerryIconSvg> with its one drawing.
 *
 * The styles are one static string, printed by LegalHero, which every legal
 * page renders once.
 */

export type LegalMat = 'leaf-tint' | 'apricot' | 'blush' | 'white' | 'sun' | 'rose' | 'cream';
export type LegalShape = 'arch' | 'circle' | 'bubble';
export type LegalEndGround = 'leaf-tint' | 'blush' | 'apricot';

const MAT_CLASS: Record<LegalShape, string> = {
    arch: 'lg-mat lg-mat-arch',
    circle: 'lg-mat lg-mat-circle',
    bubble: 'lg-mat lg-mat-bubble',
};

const END_CLASS: Record<LegalEndGround, string> = {
    'leaf-tint': 'lg-end lg-end--leaf-tint',
    blush: 'lg-end lg-end--blush',
    apricot: 'lg-end lg-end--apricot',
};

interface LegalHeroProps {
    /** The page's own icon at 120px: BerryIcon on a server page, BerryIconSvg on a client page. */
    icon: ReactNode;
    mat: LegalMat;
    shape: LegalShape;
    /** Cream on every page but one; the data request form's hero is blush. */
    ground?: 'cream' | 'blush';
    /** The heading, the date line and (only where the page has one) the summary. */
    children: ReactNode;
}

export function LegalHero({ icon, mat, shape, ground = 'cream', children }: LegalHeroProps) {
    return (
        <header className={ground === 'blush' ? 'lg-hero lg-hero--blush' : 'lg-hero'}>
            <style>{LEGAL_CSS}</style>
            <div className="lg-hero-inner">
                <div className="lg-hero-copy">{children}</div>
                <div className="lg-wall" data-mat={mat} data-phone-hide="" aria-hidden="true">
                    <div className={MAT_CLASS[shape]}>{icon}</div>
                    <span className="lg-round" />
                    <span className="lg-dot" />
                    <span className="lg-leaf" />
                </div>
            </div>
        </header>
    );
}

/**
 * An index entry's words. A numbered title ("1. Information We Collect") sets
 * its number in the serif; the text reads exactly as the title does.
 */
export function IndexLabel({ title }: { title: string }) {
    const numbered = /^(\d+\.)\s+(.+)$/.exec(title);
    if (!numbered) return <span className="lg-index-text">{title}</span>;
    return (
        <>
            <span className="lg-index-num">{numbered[1]}</span> <span className="lg-index-text">{numbered[2]}</span>
        </>
    );
}

interface LegalEndProps {
    ground: LegalEndGround;
    /** A BerryIcon (server) or BerryIconSvg (client) at 80px, on a white circle. */
    icon: ReactNode;
    titleId: string;
    title: ReactNode;
    /** A list of links is navigation; anything else is a section. */
    landmark?: 'section' | 'nav';
    children: ReactNode;
}

export function LegalEnd({ ground, icon, titleId, title, landmark = 'section', children }: LegalEndProps) {
    const inner = (
        <div className="lg-end-inner">
            <div className="lg-end-head">
                <span className="lg-end-mat" aria-hidden="true">{icon}</span>
                <h2 id={titleId} className="lg-end-title">{title}</h2>
            </div>
            <div className="lg-end-body">{children}</div>
        </div>
    );
    return landmark === 'nav' ? (
        <nav className={END_CLASS[ground]} aria-labelledby={titleId}>{inner}</nav>
    ) : (
        <section className={END_CLASS[ground]} aria-labelledby={titleId}>{inner}</section>
    );
}

/** A row link: the words, then an arrow in a circle that turns berry and a quarter on hover. */
export function LegalRowLink({ href, children }: { href: string; children: ReactNode }) {
    return (
        <Link href={href} className="lg-row">
            <span className="lg-row-title">{children}</span>
            <span className="lg-row-go" aria-hidden="true">
                <ArrowUpRight size={20} strokeWidth={2.2} />
            </span>
        </Link>
    );
}

const LEGAL_CSS = `
/* ── Band 1: the hero. Words left, the page's icon on its mat right. ── */
.lg-hero {
    background: #FFF8F2;
    padding: clamp(28px, 3vw, 56px) var(--be-band-gutter) clamp(52px, 5.4vw, 92px);
}
.lg-hero--blush { background: #FBE3EC; }
/* Most addresses get a 64 pixel top padding on the main column
   (components/MainContent.tsx). On the cream ground it reads as part of the
   hero, but above a blush hero it showed as a cream strip under the header.
   The column drops it there, so the hero starts right below the header's 100
   pixel spacer, as the heroes on the bare routes do (app/not-found.css does
   the same). A browser without :has() keeps the padding: the hero sits
   lower, never under the header. */
#main-content:has(.lg-hero--blush) { padding-top: 0; }
.lg-hero-inner {
    max-width: var(--be-band-max);
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 40px clamp(40px, 6vw, 120px);
}
/* The words grow into the whole row wherever the wall is left out. */
.lg-hero-copy {
    flex: 1 1 400px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
}
.lg-h1 {
    margin: 0;
    max-width: 9.5em;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(46px, 5.6vw, 92px);
    line-height: 1;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.lg-h1 em { font-style: normal; color: #B8185F; }
.lg-h1--long {
    max-width: 13em;
    font-size: clamp(38px, 4.3vw, 66px);
    line-height: 1.04;
}
/* The date chip. Its radius is half its one-line height (36px), so a date on
   one line is a pill; a chip that wraps (the accessibility date on a phone)
   grows by its padding into a block with soft corners, where a 999px radius
   drew a stretched pill as wide as the column. */
.lg-date {
    margin: clamp(18px, 1.8vw, 28px) 0 0;
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    padding: 6px 16px;
    border: 1px solid #EADBD3;
    border-radius: 18px;
    background: #FFFFFF;
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.45;
    color: #4E3440;
}
/* Words that read as one (a date, a hyphenated word) never break inside: a
   narrow line broke "2026-09-15" and "opt-out" at a hyphen. */
.lg-keep { white-space: nowrap; }
.lg-summary {
    margin: clamp(18px, 1.8vw, 26px) 0 0;
    max-width: 36em;
    font-size: clamp(17px, 1.2vw, 19px);
    line-height: 1.62;
    color: #4E3440;
}
.lg-summary + .lg-summary { margin-top: 14px; }
.lg-summary strong { color: #3A1626; }

/* The wall: three columns by three rows, as on the home hero. The mat takes
   two columns and the whole height; a round, a dot and a leaf stand beside it. */
.lg-wall {
    flex: 0 1 clamp(260px, 27vw, 380px);
    aspect-ratio: 1 / 1;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: clamp(10px, 0.9vw, 14px);
}
.lg-mat {
    grid-area: 1 / 1 / 4 / 3;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--lg-mat);
    --bi-wash: #FFFFFF;
}
/* A true arch: two columns of three wide and the whole wall tall, so half
   its width is 32.9% of its height. */
.lg-mat-arch {
    border-radius: 50% 50% 28px 28px / 32.9% 32.9% 28px 28px;
    padding-top: 24%;
}
.lg-mat-circle, .lg-mat-bubble { align-self: center; aspect-ratio: 1 / 1; }
.lg-mat-circle { border-radius: 50%; }
.lg-mat-bubble { border-radius: 50% 50% 50% 12%; }
.lg-mat .bi { width: 46%; max-width: 120px; height: auto; }
.lg-round, .lg-dot, .lg-leaf { display: block; }
.lg-round { grid-area: 1 / 3 / 2 / 4; border-radius: 50%; background: var(--lg-round); }
.lg-dot { grid-area: 2 / 3 / 3 / 4; border-radius: 50%; background: var(--lg-dot); }
.lg-leaf { grid-area: 3 / 3 / 4 / 4; border-radius: 100% 28px 28px 28px; background: var(--lg-leaf); }
.lg-wall[data-mat="leaf-tint"] { --lg-mat: #DCEFE3; --lg-round: #FBE3EC; --lg-dot: #B8185F; --lg-leaf: #FFDCC6; }
.lg-wall[data-mat="apricot"] { --lg-mat: #FFDCC6; --lg-round: #DCEFE3; --lg-dot: #23704E; --lg-leaf: #FBE3EC; }
.lg-wall[data-mat="blush"] { --lg-mat: #FBE3EC; --lg-round: #FFDCC6; --lg-dot: #23704E; --lg-leaf: #DCEFE3; }
.lg-wall[data-mat="white"] { --lg-mat: #FFFFFF; --lg-round: #DCEFE3; --lg-dot: #B8185F; --lg-leaf: #FFDCC6; }
.lg-wall[data-mat="sun"] { --lg-mat: #FFC9A8; --lg-round: #FBE3EC; --lg-dot: #23704E; --lg-leaf: #DCEFE3; }
.lg-wall[data-mat="rose"] { --lg-mat: #F6C9DA; --lg-round: #DCEFE3; --lg-dot: #B8185F; --lg-leaf: #FFDCC6; }
.lg-wall[data-mat="cream"] { --lg-mat: #FFF8F2; --lg-round: #FFFFFF; --lg-dot: #B8185F; --lg-leaf: #DCEFE3; }
/* On white and cream the drawing keeps its own blush wash; a white mat on
   the cream ground takes a hairline so its shape still reads. */
.lg-wall[data-mat="white"] .lg-mat, .lg-wall[data-mat="cream"] .lg-mat { --bi-wash: #FBE3EC; }
.lg-wall[data-mat="white"] .lg-mat { border: 1px solid #EADBD3; }

/* Entrance, once on load: the mat rises inside its shape and the icon eases
   back to size (Motion Library hero-arch-reveal), then the three small
   shapes pop in (the home wall's own entrance). Nothing cycles. */
@media (prefers-reduced-motion: no-preference) {
    .lg-mat { animation: lg-reveal 0.9s cubic-bezier(0.65, 0, 0.35, 1) 0.12s backwards; }
    .lg-mat .bi { animation: lg-settle 1.4s cubic-bezier(0.16, 1, 0.3, 1) 0.12s backwards; }
    .lg-round, .lg-dot, .lg-leaf { animation: lg-pop 0.62s cubic-bezier(0.2, 1.3, 0.4, 1) backwards; }
    .lg-round { animation-delay: 0.42s; }
    .lg-dot { animation-delay: 0.54s; }
    .lg-leaf { animation-delay: 0.66s; }
}
@keyframes lg-reveal {
    from { clip-path: inset(100% 0 0 0); }
    to { clip-path: inset(0 0 0 0); }
}
@keyframes lg-settle {
    from { transform: scale(1.16); }
    to { transform: scale(1); }
}
@keyframes lg-pop {
    from { opacity: 0; transform: scale(0.72); }
    to { opacity: 1; transform: scale(1); }
}

/* ── Band 2: the reading band. The column on the left edge of the band box,
   the index on the right, under the wall. ── */
.lg-read {
    background: #FFFFFF;
    padding: var(--be-band-pad-y) var(--be-band-gutter);
}
.lg-read-inner {
    max-width: var(--be-band-max);
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 37em) minmax(15em, 19em);
    justify-content: space-between;
    align-items: start;
    column-gap: clamp(40px, 6vw, 120px);
    font-size: 17px;
}
.lg-read-inner--single { grid-template-columns: minmax(0, 37em); }
/* A reading band that ends its page (/data-request has no end band) runs
   under the footer's rounded corners like the end band below: the footer
   rises 48px and the band carries the same 48px as extra bottom padding. */
:root:has(.lg-read--end) { --site-footer-pull: -48px; }
.lg-read--end { padding-bottom: calc(var(--be-band-pad-y) + 48px); }
.lg-index { grid-column: 2; grid-row: 1; }
.lg-prose { grid-column: 1; grid-row: 1; }

.lg-index {
    padding: 24px 22px 14px;
    border-radius: 24px;
    background: #FFF8F2;
    font-size: 15px;
}
.lg-index-title {
    margin: 0 0 10px 6px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: 23px;
    line-height: 1.2;
    letter-spacing: -0.01em;
    color: #3A1626;
}
.lg-index-list, .lg-index-sub { list-style: none; margin: 0; padding: 0; }
.lg-index-list > li { border-top: 1px solid #EADBD3; }
.lg-index-sub { padding: 0 0 8px 2.1em; }
.lg-index-link {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 9px 6px;
    border-radius: 10px;
    color: #4E3440;
    line-height: 1.4;
    text-decoration: none;
    transition: color 0.15s ease, background-color 0.15s ease;
}
.lg-index-sub .lg-index-link { padding: 4px 6px; font-size: 14.5px; }
.lg-index-num { flex: 0 0 1.75em; font-family: var(--font-heading); color: #B8185F; }
.lg-index-link:hover { color: #B8185F; background-color: #FFFFFF; }
.lg-index-link:hover .lg-index-text { text-decoration: underline; text-underline-offset: 3px; }
.lg-index-link:focus-visible { outline: 3px solid #B8185F; outline-offset: 1px; }

.lg-prose {
    min-width: 0;
    font-size: 17px;
    line-height: 1.72;
    color: #4E3440;
    overflow-wrap: break-word;
}
.lg-prose > :first-child { margin-top: 0; }
.lg-prose p { margin: 0 0 1.05em; }
.lg-prose > h2, .lg-prose .lg-h2 {
    margin: 2.2em 0 0.65em;
    padding-top: 1.15em;
    border-top: 1px solid #EADBD3;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(26px, 2.2vw, 33px);
    line-height: 1.14;
    letter-spacing: -0.01em;
    color: #3A1626;
    text-wrap: balance;
    scroll-margin-top: 116px;
}
.lg-prose > h2:first-child { padding-top: 0; border-top: 0; }
.lg-prose h3 {
    margin: 1.7em 0 0.5em;
    font-size: 18px;
    font-weight: 700;
    line-height: 1.35;
    color: #3A1626;
}
.lg-prose ul, .lg-prose ol { margin: 0 0 1.15em; padding-left: 1.3em; }
/* Tailwind's base styles take the marker off every list, so the column's
   lists showed no bullets. They keep theirs (berry, below); a list meant to
   read plain says so (.lg-plain, .lg-ruled). */
.lg-prose ul { list-style-type: disc; }
.lg-prose ol { list-style-type: decimal; }
.lg-prose li { margin: 0 0 0.55em; padding-left: 0.25em; }
.lg-prose li::marker { color: #B8185F; }
.lg-prose .lg-plain { list-style: none; padding-left: 0; }
.lg-prose .lg-plain li { padding-left: 0; }
.lg-prose strong { font-weight: 700; color: #3A1626; }
.lg-prose .lg-lead { font-weight: 700; color: #3A1626; }
.lg-prose .lg-lead-in { font-weight: 600; color: #3A1626; }
/* A link in running words (a link with a class, a row, pill or button,
   styles itself). */
.lg-summary a:not([class]), .lg-prose a:not([class]), .lg-end-body a:not([class]) {
    color: #B8185F;
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
    transition: color 0.15s ease;
}
.lg-summary a:not([class]):hover, .lg-prose a:not([class]):hover, .lg-end-body a:not([class]):hover {
    color: #9C134F;
    text-decoration-thickness: 2px;
}
.lg-summary a:not([class]):focus-visible, .lg-prose a:not([class]):focus-visible, .lg-end-body a:not([class]):focus-visible {
    outline: 3px solid #B8185F;
    outline-offset: 2px;
    border-radius: 4px;
}
/* A code word in running words (a header's value): the blog's code chip,
   cream with a hairline, in the system monospace (the site loads no
   monospace face). */
.lg-prose code {
    padding: 2px 6px;
    border: 1px solid #EADBD3;
    border-radius: 6px;
    background: #FFF8F2;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.88em;
}

/* A sentence that matters set apart: a tint with no edge stripe. */
.lg-note {
    margin: 0 0 1.6em;
    padding: 20px 24px;
    border-radius: 22px;
    background: #FFDCC6;
    color: #3A1626;
}
.lg-note p { margin: 0; }

/* A report or policy section: the icon on its tile beside the heading
   (on a phone the words below take the whole width: app/phone-layout.css),
   each section opening under a hairline like a heading of the column. */
.lg-prose .icon-section { padding-top: 36px; border-top: 1px solid #EADBD3; scroll-margin-top: 116px; }
/* A column that opens with a section starts level with the index (the
   section's own top margin is inline, so only !important reaches it). */
.lg-prose > .icon-section:first-child { margin-top: 0 !important; padding-top: 0; border-top: 0; }
.lg-tile {
    width: 64px;
    height: 64px;
    flex: 0 0 auto;
    border-radius: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #FBE3EC;
    --bi-wash: #FFFFFF;
}
.lg-tile--leaf-tint { background: #DCEFE3; }
.lg-tile .bi { width: 48px; height: 48px; }
.lg-sec-text { min-width: 0; flex: 1 1 auto; }
.lg-sec-text > div > :last-child { margin-bottom: 0; }
.lg-prose .lg-sec-title {
    margin: 12px 0 14px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(25px, 2vw, 30px);
    line-height: 1.15;
    letter-spacing: -0.01em;
    color: #3A1626;
    text-wrap: balance;
    scroll-margin-top: 116px;
}

/* A list of entries, one per ruled row. */
.lg-prose .lg-ruled { list-style: none; margin: 0 0 1.15em; padding: 0; border-bottom: 1px solid #EADBD3; }
.lg-prose .lg-ruled > li { margin: 0; padding: 18px 0; border-top: 1px solid #EADBD3; }
.lg-prose .lg-ruled p { margin: 0; }
.lg-prose .lg-ruled .lg-ruled-title {
    margin: 0 0 6px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: 21px;
    line-height: 1.25;
    color: #3A1626;
}
.lg-prose .lg-ruled .lg-ruled-plan { margin: 10px 0 0; font-size: 15.5px; color: #76505F; }
.lg-ruled-plan strong { color: #B8185F; }
/* A ruled list that ends its section closes on the next section's hairline:
   a closing rule of its own, a margin above that one, read as a double line. */
.lg-prose .lg-sec-text .lg-ruled:last-child { border-bottom: 0; }

/* A table: one hairline box, the first column set in the serif. */
.lg-table-wrap {
    margin: 0 0 1.6em;
    padding: 4px 22px;
    border: 1px solid #EADBD3;
    border-radius: 22px;
    background: #FFFFFF;
}
.lg-table { width: 100%; border-collapse: collapse; font-size: 16px; }
.lg-table th {
    padding: 14px 14px 12px 0;
    text-align: left;
    font-size: 13.5px;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: #76505F;
    border-bottom: 1px solid #EADBD3;
}
.lg-table td {
    padding: 16px 14px 16px 0;
    vertical-align: top;
    line-height: 1.6;
    color: #4E3440;
    border-bottom: 1px solid #F3E9E3;
}
.lg-table tr:last-child td { border-bottom: 0; }
.lg-table td:first-child {
    width: 32%;
    font-family: var(--font-heading);
    font-size: 18px;
    line-height: 1.35;
    color: #3A1626;
}

/* The sub-processors: one ruled entry per vendor, its facts in two columns.
   The list has no closing rule: the heading after it opens on its own
   hairline, and a rule of the list's own a margin above it read as a double
   line. */
.lg-vendors { margin: 0 0 1.4em; }
.lg-vendor { padding: 26px 0; border-top: 1px solid #EADBD3; scroll-margin-top: 116px; }
.lg-prose .lg-vendor-name {
    margin: 0 0 14px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(22px, 1.8vw, 26px);
    line-height: 1.2;
    color: #3A1626;
}
.lg-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 28px; margin: 0; }
.lg-facts dt { margin: 0 0 3px; font-size: 13.5px; font-weight: 700; color: #76505F; }
.lg-facts dd { margin: 0; font-size: 16px; line-height: 1.55; color: #3A1626; }
.lg-pills { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
.lg-pill {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: 42px;
    padding: 0 7px 0 16px;
    border: 1px solid #EADBD3;
    border-radius: 999px;
    background: #FFFFFF;
    color: #3A1626;
    font-size: 14.5px;
    font-weight: 700;
    text-decoration: none;
    transition: border-color 0.15s ease, color 0.15s ease;
}
.lg-pill-go {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: #FBE3EC;
    color: #B8185F;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
}
.lg-pill:hover { border-color: #B8185F; color: #B8185F; }
.lg-pill:hover .lg-pill-go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }
.lg-pill:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }

/* ── Forms (the data request and the opt-out) ── */
.lg-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 52px;
    padding: 0 26px;
    border: 0;
    border-radius: 999px;
    background: #B8185F;
    color: #FFFFFF;
    font: inherit;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
    box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184, 24, 95, 0.16);
    transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}
.lg-btn:hover { background: #9C134F; transform: translateY(-2px); }
.lg-btn:active { transform: translateY(2px); box-shadow: 0 6px 14px rgba(184, 24, 95, 0.14); }
.lg-btn:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.lg-btn:disabled { background: #B8185F; transform: none; }
.lg-action {
    margin: 0 0 1.6em;
    padding: clamp(22px, 2.4vw, 30px);
    border-radius: 24px;
    background: #FBE3EC;
}
.lg-action .lg-lead { margin: 0 0 8px; }
.lg-action p { margin: 0 0 16px; }
.lg-done {
    margin: 0 0 1.6em;
    display: flex;
    align-items: flex-start;
    gap: 14px;
    padding: 22px 24px;
    border-radius: 24px;
    background: #DCEFE3;
    color: #3A1626;
}
.lg-done > svg { flex: 0 0 auto; margin-top: 4px; color: #23704E; }
.lg-done p { margin: 0 0 6px; }
.lg-done p:last-child { margin-bottom: 0; }
.lg-done code {
    padding: 2px 8px;
    border: 0;
    border-radius: 8px;
    background: #FFFFFF;
    /* The system monospace, as .lg-prose code: --font-mono lives in Tailwind's
       inline theme, so var(--font-mono) is unset here and dropped the whole
       list, which set the reference in the body face. */
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.92em;
}
.lg-form { display: flex; flex-direction: column; gap: 24px; }
.lg-label { display: block; margin: 0 0 8px; font-size: 15px; font-weight: 700; color: #3A1626; }
.lg-input {
    display: block;
    width: 100%;
    box-sizing: border-box;
    min-height: 52px;
    padding: 12px 16px;
    border: 1px solid #9A7A88;
    border-radius: 14px;
    background: #FFFFFF;
    color: #3A1626;
    font: inherit;
    font-size: 16px;
    line-height: 1.5;
    transition: border-color 0.15s ease;
}
.lg-input:hover { border-color: #6B4655; }
.lg-input:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; border-color: #B8185F; }
.lg-input[readonly] { background: #FFF8F2; color: #4E3440; cursor: not-allowed; }
textarea.lg-input { min-height: 132px; resize: vertical; }
.lg-prose .lg-help { margin: 8px 0 0; font-size: 14.5px; line-height: 1.55; color: #76505F; }
.lg-action .lg-help { margin-top: 18px; }
/* A signal the page has found switched on (Global Privacy Control). */
.lg-prose .lg-ok { font-weight: 600; color: #23704E; }
.lg-prose .lg-error { margin: 0; font-size: 15px; font-weight: 600; color: #B91C1C; }

/* ── Band 3: the end band. The heading on the left with its icon, the
   contact, request or related pages on the right. ── */
/* The end band is the last band of every page that has one, so it runs
   under the footer's rounded top corners at every width, as the trust
   pages' last band does (--site-footer-pull, components/Footer.tsx): the
   footer rises 48px and the band carries the same 48px as extra bottom
   padding, so nothing of the band is covered. On a phone the main column
   drops its bottom padding when the footer follows it (app/globals.css), so
   the band meets the footer there too. /data-request has no end band and
   leaves the pull unset. */
:root:has(.lg-end) { --site-footer-pull: -48px; }
.lg-end { padding: var(--be-band-pad-y) var(--be-band-gutter) calc(var(--be-band-pad-y) + 48px); }
.lg-end--leaf-tint { background: #DCEFE3; }
.lg-end--blush { background: #FBE3EC; }
.lg-end--apricot { background: #FFDCC6; }
.lg-end-inner {
    max-width: var(--be-band-max);
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    align-items: start;
    gap: 36px clamp(40px, 6vw, 120px);
}
.lg-end-head { display: flex; flex-direction: column; align-items: flex-start; gap: 24px; }
.lg-end-mat {
    width: 124px;
    height: 124px;
    border-radius: 50%;
    background: #FFFFFF;
    display: flex;
    align-items: center;
    justify-content: center;
}
.lg-end-mat .bi { width: 80px; height: 80px; }
.lg-end-title {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(38px, 4.3vw, 66px);
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
    scroll-margin-top: 116px;
}
.lg-end-title em { font-style: normal; color: #B8185F; }
.lg-end--leaf-tint .lg-end-title em { color: #23704E; }
.lg-end-body {
    min-width: 0;
    max-width: 37em;
    font-size: 17px;
    line-height: 1.72;
    color: #4E3440;
    overflow-wrap: break-word;
}
.lg-end-body > :first-child { margin-top: 0; }
.lg-end-body p { margin: 0 0 1em; }
/* The marker Tailwind's base styles take off, as in the column. */
.lg-end-body ul { margin: 0 0 1em; padding-left: 1.3em; list-style-type: disc; }
.lg-end-body li { margin: 0 0 0.5em; padding-left: 0.25em; }
.lg-end-body li::marker { color: #B8185F; }
.lg-end-body strong { color: #3A1626; }
/* A second section the end band carries: its own heading, a step smaller. */
.lg-end-sub {
    margin: 1.9em 0 0.6em;
    padding-top: 1.1em;
    border-top: 1px solid rgba(58, 22, 38, 0.14);
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(25px, 2vw, 30px);
    line-height: 1.15;
    letter-spacing: -0.01em;
    color: #3A1626;
    text-wrap: balance;
    scroll-margin-top: 116px;
}
.lg-end-body .lg-rows { list-style: none; margin: 0; padding: 0; border-bottom: 1px solid rgba(58, 22, 38, 0.14); }
.lg-end-body .lg-rows li { margin: 0; padding: 0; border-top: 1px solid rgba(58, 22, 38, 0.14); }
.lg-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 44px;
    align-items: center;
    gap: 18px;
    padding: 14px 12px;
    border-radius: 18px;
    color: #3A1626;
    text-decoration: none;
    transition: background-color 0.18s ease;
}
.lg-row:hover { background-color: rgba(255, 255, 255, 0.6); }
.lg-row:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.lg-row-title {
    font-family: var(--font-heading);
    font-size: clamp(20px, 1.7vw, 26px);
    line-height: 1.2;
}
.lg-row-go {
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
.lg-row:hover .lg-row-go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }

/* ── Narrower screens ── */
@media (max-width: 1100px) {
    .lg-read-inner { grid-template-columns: minmax(0, 37em); }
    .lg-index, .lg-prose { grid-column: 1; grid-row: auto; }
    .lg-index { margin-bottom: clamp(36px, 5vw, 56px); }
    .lg-index-list { columns: 2; column-gap: 24px; }
    .lg-index-list > li { break-inside: avoid; }
    .lg-index--nested .lg-index-list { columns: 1; }
}
@media (max-width: 1023px) {
    .lg-end-inner { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 760px) {
    .lg-hero { padding-top: 20px; padding-bottom: 44px; }
    .lg-index { padding: 20px 16px 10px; }
    .lg-index-list { columns: 1; }
    .lg-end-mat { width: 96px; height: 96px; }
    .lg-end-mat .bi { width: 64px; height: 64px; }
    .lg-table-wrap { padding: 4px 16px; }
    .lg-table td:first-child { width: auto; }
    .lg-facts { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
    .lg-index-link, .lg-summary a, .lg-prose a, .lg-end-body a, .lg-pill, .lg-pill-go, .lg-row, .lg-row-go, .lg-btn, .lg-input { transition: none; }
    .lg-pill:hover .lg-pill-go, .lg-row:hover .lg-row-go, .lg-btn:hover, .lg-btn:active { transform: none; }
}
@media print {
    .lg-wall, .lg-index { display: none; }
    .lg-hero, .lg-read, .lg-end { padding: 12px 0; background: none; }
    /* The end band prints with 12px under it, so the footer stays below it. */
    :root:has(.lg-end) { --site-footer-pull: 0px; }
    :root:has(.lg-read--end) { --site-footer-pull: 0px; }
    .lg-read-inner, .lg-end-inner { display: block; }
    .lg-end-mat { display: none; }
    .lg-mat, .lg-mat .bi, .lg-round, .lg-dot, .lg-leaf { animation: none; }
}
`;
