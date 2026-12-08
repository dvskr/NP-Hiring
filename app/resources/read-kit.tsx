/**
 * Shared parts of the long-read resource pages (Berry Editorial, 2026-12-08).
 * Not a route file. Server components only: BerryIcon holds every drawing of
 * the site's icon family, so no client file may import this module.
 *
 * The look lives in read-kit-css.ts (READ_CSS), printed once by each page.
 */
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';

// ─── The hero ────────────────────────────────────────────────────────────────

/** A lifted scene in the arch. The arch's scene is the page's LCP picture, so it says what it shows. */
interface SceneArt {
    readonly kind: 'scene';
    readonly src: string;
    readonly alt: string;
}

/** The page's own drawing, centred on two white rings in the arch. */
interface IconArt {
    readonly kind: 'icon';
    readonly icon: BerryIconName;
}

/** A state island in the arch. Decoration beside the words, so no alt text. */
interface IslandArt {
    readonly kind: 'island';
    readonly src: string;
}

export type HeroArt = SceneArt | IconArt | IslandArt;

/** The arch's ground. */
export type ArchTone = 'apricot' | 'blush' | 'leaf';

/* A square picture is shown whole in the four by five arch, so it is drawn at
   nearly the arch's width (--be-arch-w, 300 to 480 pixels; 340 at most on a
   phone). Each hint is above that width, so the browser never fetches a copy
   smaller than it paints; quality 90 keeps the washes and pen lines crisp. */
const ARCH_SIZES = '(max-width: 760px) 420px, (max-width: 999px) 400px, (max-width: 1599px) 40vw, 640px';
const ARCH_QUALITY = 90;

const ARCH_TONE: Record<ArchTone, string> = { apricot: 'rl-arch', blush: 'rl-arch is-blush', leaf: 'rl-arch is-leaf' };

/**
 * The hero's one picture beside the words: an arch holding the page's scene,
 * its drawing on two white rings, or a state island. (2026-12-09: the round
 * window, dot, leaf petal and two smaller islands that stood beside it were
 * dropped, so the words get the room.)
 */
export function HeroArch({ art, tone = 'apricot' }: { art: HeroArt; tone?: ArchTone }) {
    if (art.kind === 'icon') {
        return (
            <div className={ARCH_TONE[tone]} aria-hidden="true">
                {/* The site's one icon hero look (app/globals.css): the drawing at its own size on two white rings. */}
                <span className="be-arch-emblem"><BerryIcon name={art.icon} size={120} /></span>
            </div>
        );
    }
    if (art.kind === 'island') {
        return (
            <div className={ARCH_TONE[tone]} aria-hidden="true">
                <Image src={art.src} alt="" fill priority sizes={ARCH_SIZES} quality={ARCH_QUALITY} />
            </div>
        );
    }
    return (
        <div className={ARCH_TONE[tone]}>
            <Image src={art.src} alt={art.alt} fill priority sizes={ARCH_SIZES} quality={ARCH_QUALITY} />
        </div>
    );
}

export interface Crumb {
    readonly label: string;
    /** Absent on the last crumb, the page itself. */
    readonly href?: string;
}

/** The trail above the H1: the same links and order as before, set quietly. */
export function Crumbs({ items }: { items: readonly Crumb[] }) {
    return (
        <nav aria-label="Breadcrumb" className="rl-crumbs">
            <ol>
                {items.flatMap((item, index) => [
                    ...(index > 0 ? [<li key={`${item.label}-sep`} aria-hidden="true">/</li>] : []),
                    item.href ? (
                        <li key={item.label}><Link href={item.href}>{item.label}</Link></li>
                    ) : (
                        <li key={item.label} aria-current="page">{item.label}</li>
                    ),
                ])}
            </ol>
        </nav>
    );
}

// ─── Small marks ─────────────────────────────────────────────────────────────

/** A tick in a leaf circle (the ticks of .rl-checks). */
export function Tick() {
    return (
        <svg className="rl-tick" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
            <circle cx="15" cy="15" r="15" />
            <path d="M9 15.6l4 4 8-8.6" pathLength={1} />
        </svg>
    );
}

/** A caution in a ticked list: the tick's circle in berry with an exclamation mark. */
export function Warn() {
    return (
        <svg className="rl-tick is-warn" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
            <circle cx="15" cy="15" r="15" />
            <path d="M15 8.6v8.2" pathLength={1} />
            <path d="M15 21.4v0.4" pathLength={1} />
        </svg>
    );
}

/** The arrow in a circle that ends a row link. */
export function Go() {
    return (
        <span className="rl-go" aria-hidden="true">
            <ArrowUpRight size={18} />
        </span>
    );
}

/** The plus that turns into a minus as a question opens. */
export function FaqMark() {
    return (
        <span aria-hidden="true" className="rl-mark">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
                <path d="M5 12h14" />
                <path className="rl-mark-v" d="M12 5v14" />
            </svg>
        </span>
    );
}

/** A heading's last word, coloured: "From the <em>blog</em>", as on the home page. */
export function LastWord({ text }: { text: string }) {
    const cut = text.lastIndexOf(' ');
    if (cut === -1) return <em>{text}</em>;
    return (
        <>
            {text.slice(0, cut + 1)}
            <em>{text.slice(cut + 1)}</em>
        </>
    );
}

// ─── Bands ───────────────────────────────────────────────────────────────────

export interface RelatedItem {
    readonly href: string;
    readonly title: string;
    readonly description?: string;
}

/** One ruled row: the title, a line under it and the arrow in a circle. */
export function RelatedRow({ href, title, description }: RelatedItem) {
    return (
        <li>
            <Link href={href} className="rl-row">
                <div>
                    <h3 className="rl-row-t">{title}</h3>
                    {description && <p className="rl-row-d">{description}</p>}
                </div>
                <Go />
            </Link>
        </li>
    );
}

/**
 * Keep reading: the heading on the left (with anything in `aside` under it,
 * such as the guides store card), ruled rows on the right. Rows come from
 * `items`, then from any RelatedRow children.
 */
export function RelatedBand({ heading, items = [], aside, children }: { heading: ReactNode; items?: readonly RelatedItem[]; aside?: ReactNode; children?: ReactNode }) {
    return (
        <section className="rl-band rl-g-leaf" aria-label="Related guides">
            <div className="rl-in rl-rel-in">
                <div className="rl-head">
                    <h2 className="rl-h2">{heading}</h2>
                    {aside}
                </div>
                <ul className="rl-rel-list">
                    {items.map((item) => <RelatedRow key={item.href} {...item} />)}
                    {children}
                </ul>
            </div>
        </section>
    );
}

export interface CtaLink {
    readonly text: string;
    readonly href: string;
}

/** The one berry band on the page: the heading in cream, a cream pill and a quiet one. */
export function BerryCta({ heading, primary, secondary }: { heading: ReactNode; primary: CtaLink; secondary?: CtaLink }) {
    return (
        <section className="rl-band rl-cta" aria-label="Next step">
            <div className="rl-in rl-cta-in">
                <h2 className="rl-cta-h">{heading}</h2>
                <div className="rl-cta-row">
                    <Link href={primary.href} className="rl-btn-cream">
                        {primary.text} <ArrowUpRight size={18} aria-hidden="true" />
                    </Link>
                    {secondary && (
                        <Link href={secondary.href} className="rl-btn-line">
                            {secondary.text}
                        </Link>
                    )}
                </div>
            </div>
        </section>
    );
}
