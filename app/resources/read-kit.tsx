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
    /** The drawing in the round window beside the arch. */
    readonly round: BerryIconName;
}

/** The page's own drawing, large, on a palette mat in the arch. */
interface IconArt {
    readonly kind: 'icon';
    readonly icon: BerryIconName;
    readonly round: BerryIconName;
}

/** Three state islands in round windows. Decoration beside the words, so no alt text. */
interface IslandArt {
    readonly kind: 'islands';
    readonly islands: readonly [string, string, string];
}

export type WallArt = SceneArt | IconArt | IslandArt;

/** The arch's ground. */
export type WallTone = 'apricot' | 'blush' | 'leaf';

const ARCH_SIZES = '(max-width: 760px) 200px, (max-width: 1023px) 270px, 360px';
const ISLAND_SIZES = ['(max-width: 760px) 190px, (max-width: 1023px) 260px, 350px', '(max-width: 760px) 140px, (max-width: 1023px) 190px, 250px', '(max-width: 760px) 100px, (max-width: 1023px) 130px, 180px'] as const;

const ARCH_TONE: Record<WallTone, string> = { apricot: 'rl-arch', blush: 'rl-arch is-blush', leaf: 'rl-arch is-leaf' };
const ROUND_TONE: Record<WallTone, string> = { apricot: 'rl-round rl-mat', blush: 'rl-round rl-mat is-apricot', leaf: 'rl-round rl-mat is-apricot' };

/** The shape wall beside the hero's words: an arch, a round window, a berry dot and a leaf petal. */
export function HeroWall({ art, tone = 'apricot' }: { art: WallArt; tone?: WallTone }) {
    if (art.kind === 'islands') {
        const [a, b, c] = art.islands;
        return (
            <div className="rl-wall" aria-hidden="true">
                <div className="rl-isle rl-isle-a"><Image src={a} alt="" fill priority sizes={ISLAND_SIZES[0]} /></div>
                <div className="rl-isle rl-isle-b"><Image src={b} alt="" fill sizes={ISLAND_SIZES[1]} /></div>
                <div className="rl-isle rl-isle-c"><Image src={c} alt="" fill sizes={ISLAND_SIZES[2]} /></div>
                <div className="rl-isle-dot" />
            </div>
        );
    }
    return (
        <div className="rl-wall">
            {art.kind === 'scene' ? (
                <div className={ARCH_TONE[tone]}>
                    <Image src={art.src} alt={art.alt} fill priority sizes={ARCH_SIZES} />
                </div>
            ) : (
                <div className={`${ARCH_TONE[tone]} rl-mat`} aria-hidden="true">
                    {/* The drawings are made for 40 to 120px, so the arch holds a white plate and the drawing at its own size. */}
                    <span className="rl-plate"><BerryIcon name={art.icon} size={120} /></span>
                </div>
            )}
            <div className={ROUND_TONE[tone]} aria-hidden="true">
                <BerryIcon name={art.round} size={104} />
            </div>
            <div className="rl-dot" aria-hidden="true" />
            <div className="rl-leaf" aria-hidden="true" />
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
