/**
 * The site kit (2026-12-14): the home page's look as a few server parts, so a rebuilt page reads as the same site
 * without writing its own heading sizes, eyebrows, keys, rooms or questions. The look is site-kit.css (prefix sk-),
 * extracted from the live home page and pinned to it by tests/components/site-kit.test.ts. Importing anything from
 * here loads that one sheet; pages that do not import the kit never load it, and the home page keeps its own sheets.
 *
 *   <Room world="sea" hero>            a section on the paper, in a colour world and a shared width
 *   <SectionHead eyebrow title lede>   eyebrow, centred title and lede as one part (page={true} for the page's h1)
 *   <Button href variant>              the primary or the secondary key
 *   <Chip href icon>                   a pill that goes somewhere
 *   <Faq items>                        the questions, on details and summary: no script, keyboard by nature
 *
 * Surfaces and type are classes (sk-panel, sk-scene, sk-inset, sk-card-title, sk-body, sk-small, sk-link, sk-tag,
 * sk-content, sk-narrow, sk-split); the usage notes for page builders sit beside the proof of this round.
 *
 * Three embeddable parts (GuidePromo, GuideBundleShelf, HireByStateBlock) and two client screens (the job seeker's
 * settings page and onboarding form) import './site-kit.css' directly instead of this index, on purpose: a CSS-only
 * import keeps the kit's JavaScript out of client bundles (the dashboard, a client component, draws the guide
 * shelf). tests/components/site-kit.test.ts names those five and refuses any other.
 * Server components; the only client part is KitPlay, the entrance marker a Room adds when asked to play.
 */
import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { columnsOf, splitLead } from './faq-text';
import { KitPlay } from './KitPlay';
import './site-kit.css';

/** The colour worlds: the ones the home page uses. `sea` is also the employer screens' mint. */
export const KIT_WORLDS = ['sea', 'sky', 'coast', 'sage', 'lilac', 'rose', 'periwinkle', 'plum', 'deep-sea'] as const;
export type KitWorld = (typeof KIT_WORLDS)[number];

/** The shared widths: edge to edge, the wider room (1720px) and the narrower one (1400px). */
export const KIT_WIDTHS = ['band', 'scene', 'reading'] as const;
export type KitWidth = (typeof KIT_WIDTHS)[number];

const cx = (...names: Array<string | false | null | undefined>): string => names.filter(Boolean).join(' ');

/** The entrance order of a part inside a playing room (80ms apart). */
export const stagger = (i: number): CSSProperties => ({ '--i': i }) as CSSProperties;

// ─── A room ──────────────────────────────────────────────────────────────

export interface RoomProps {
    readonly world: KitWorld;
    /** Defaults to `scene`; a hero is always `band`. */
    readonly width?: KitWidth;
    /**
     * The page's first room, edge to edge, starting right under the site header. `'compact'` (2026-12-14) is the
     * short hero for a page whose list is the page (categories, states, cities, companies): it keeps the first screen
     * for the list. Pair it with `<SectionHead page compact>` or the sk-hero-c classes.
     */
    readonly hero?: boolean | 'compact';
    /** The page's last room: the gap under it (none for a band, which runs into the footer). */
    readonly last?: boolean;
    /**
     * Adds the entrance marker: parts inside marked data-sk-play play once as they come into view. Only a room with
     * `play` ever hides a part before it plays; `play` on a head or questions anywhere else does nothing.
     */
    readonly play?: boolean;
    readonly id?: string;
    readonly labelledBy?: string;
    readonly className?: string;
    readonly children: ReactNode;
}

export function Room({ world, width = 'scene', hero, last, play, id, labelledBy, className, children }: RoomProps) {
    return (
        <div className="sk-track" data-width={hero ? 'band' : width} data-hero={hero === 'compact' ? 'compact' : hero ? '' : undefined} data-last={last ? '' : undefined}>
            <section id={id} className={cx('sk-room', className)} data-world={world} aria-labelledby={labelledBy} data-sk-plays={play ? '' : undefined}>
                {children}
                {play ? <KitPlay /> : null}
            </section>
        </div>
    );
}

// ─── A section head ──────────────────────────────────────────────────────

export interface SectionHeadProps {
    readonly title: ReactNode;
    /** A second line of the page title in teal (the home hero's "PMHNP Role"). */
    readonly accent?: ReactNode;
    readonly eyebrow?: ReactNode;
    readonly lede?: ReactNode;
    /** The heading's id, for the room's aria-labelledby. */
    readonly id?: string;
    /** The page's own head: an h1 at the page title size, in the hero. It never plays an entrance. */
    readonly page?: boolean;
    /** Defaults to 1 for the page head and 2 for a section. */
    readonly level?: 1 | 2 | 3;
    /** Plays the head's entrance. Takes effect only inside a Room with `play`; elsewhere the head simply shows. */
    readonly play?: boolean;
    /** Keys under the lede (Button), centred. */
    readonly children?: ReactNode;
    /** With `page`: the compact hero's head (2026-12-14), a smaller title step, the keys on the lede's next line. */
    readonly compact?: boolean;
    /**
     * A section head inside running prose (2026-12-14): the reading title step (the blog post's h2, about 30px on a
     * desktop) and less space around it, so an article's sections read as one text. Not with `page`.
     */
    readonly reading?: boolean;
}

export function SectionHead({ title, accent, eyebrow, lede, id, page, level, play, children, compact, reading }: SectionHeadProps) {
    if (page && compact) {
        return (
            <header className="sk-hero-c">
                {eyebrow ? <p className="sk-eyebrow">{eyebrow}</p> : null}
                <h1 id={id} className="sk-hero-c-title">
                    {title}
                    {accent ? (
                        <>
                            {' '}
                            <span className="sk-accent">{accent}</span>
                        </>
                    ) : null}
                </h1>
                {lede ? <p className="sk-lede">{lede}</p> : null}
                {children ? <div className="sk-hero-c-keys">{children}</div> : null}
            </header>
        );
    }
    const playing = Boolean(play && !page);
    const prose = Boolean(reading && !page);
    const Heading = `h${level ?? (page ? 1 : 2)}` as 'h1' | 'h2' | 'h3';
    const at = (i: number) => (playing ? stagger(i) : undefined);
    return (
        <header className="sk-head" data-page={page ? '' : undefined} data-reading={prose ? '' : undefined} data-sk-play={playing ? '' : undefined}>
            {eyebrow ? <p className={cx('sk-eyebrow', playing && 'sk-in')}>{eyebrow}</p> : null}
            <Heading id={id} className={cx(page ? 'sk-page-title' : prose ? 'sk-read-title' : 'sk-title', playing && 'sk-in')} style={at(1)}>
                {title}
                {accent ? (
                    <>
                        {' '}
                        <span className="sk-accent">{accent}</span>
                    </>
                ) : null}
            </Heading>
            {lede ? (
                <p className={cx('sk-lede', playing && 'sk-in')} style={at(2)}>
                    {lede}
                </p>
            ) : null}
            {children ? (
                <div className={cx('sk-actions', playing && 'sk-in')} style={at(3)}>
                    {children}
                </div>
            ) : null}
        </header>
    );
}

// ─── Keys and chips ──────────────────────────────────────────────────────

interface ButtonCommon {
    readonly children: ReactNode;
    readonly variant?: 'primary' | 'secondary';
    /** The id of the sentence that explains the key (why it is not available, what it does). */
    readonly describedBy?: string;
    readonly className?: string;
}

/** A key that goes somewhere. A link cannot be disabled: a key that cannot be used yet is a button. */
export interface LinkButtonProps extends ButtonCommon {
    readonly href: string;
    readonly rel?: string;
    readonly target?: string;
    readonly type?: never;
    readonly disabled?: never;
}

/** A key that does something on the page. Disabled, it says why beside it (describedBy). */
export interface NativeButtonProps extends ButtonCommon {
    readonly href?: undefined;
    readonly type?: 'button' | 'submit' | 'reset';
    readonly disabled?: boolean;
    readonly rel?: never;
    readonly target?: never;
}

export type ButtonProps = LinkButtonProps | NativeButtonProps;

export function Button(props: ButtonProps) {
    const classes = cx('sk-btn', props.variant === 'secondary' && 'sk-secondary', props.className);
    if (props.href !== undefined) {
        // The types forbid a disabled link. One that arrives anyway (untyped props) is drawn as a disabled control,
        // never as a live link.
        if ((props as { disabled?: unknown }).disabled) {
            return (
                <span className={classes} role="link" aria-disabled="true" aria-describedby={props.describedBy}>
                    {props.children}
                </span>
            );
        }
        return (
            <Link href={props.href} className={classes} rel={props.rel} target={props.target} aria-describedby={props.describedBy}>
                {props.children}
            </Link>
        );
    }
    return (
        <button type={props.type ?? 'button'} className={classes} disabled={props.disabled} aria-describedby={props.describedBy}>
            {props.children}
        </button>
    );
}

export interface ChipProps {
    readonly href: string;
    readonly children: ReactNode;
    /** A small clay icon (60 by 60 source or larger), drawn at 30px in its round tile. */
    readonly icon?: { readonly src: string; readonly width: number; readonly height: number };
    /** The chip for the page the reader is on. */
    readonly current?: boolean;
}

export function Chip({ href, children, icon, current }: ChipProps) {
    return (
        <Link href={href} className="sk-chip" aria-current={current ? 'page' : undefined}>
            {icon ? (
                <span className="sk-chip-ic" aria-hidden="true">
                    <Image src={icon.src} alt="" width={icon.width} height={icon.height} sizes="30px" />
                </span>
            ) : null}
            {children}
        </Link>
    );
}

// ─── The questions ───────────────────────────────────────────────────────

export interface KitFaqItem {
    readonly q: ReactNode;
    /** A plain answer gets the home page's quick-answer first line; rich content renders as given. */
    readonly a: ReactNode;
    readonly id?: string;
}

export interface FaqProps {
    readonly items: readonly KitFaqItem[];
    readonly headingLevel?: 2 | 3 | 4 | 'span';
    /** Two columns from 960px (the home page's), or one. */
    readonly columns?: 1 | 2;
    /** Plays the rows' entrance. Takes effect only inside a Room with `play`; elsewhere the rows simply show. */
    readonly play?: boolean;
}

function Answer({ a }: { a: ReactNode }) {
    if (typeof a !== 'string') return <div className="sk-faq-a-text">{a}</div>;
    const { lead, rest } = splitLead(a);
    return (
        <p className="sk-faq-a-text">
            <span className="sk-faq-lead">{lead}</span>
            {rest ? ` ${rest}` : null}
        </p>
    );
}

const PLUS = (
    <svg viewBox="0 0 16 16" width="16" height="16" focusable="false">
        <path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
);

/**
 * The home page's questions as native details: each question a heading inside its summary (Enter and Space open it,
 * find-in-page opens it, every answer is in the HTML for the FAQPage markup to match), any number open at once.
 */
export function Faq({ items, headingLevel = 3, columns = 2, play }: FaqProps) {
    const Question = (headingLevel === 'span' ? 'span' : `h${headingLevel}`) as 'h2' | 'h3' | 'h4' | 'span';
    const indexed = items.map((item, index) => ({ item, index }));
    const cols = (columns === 2 ? columnsOf(indexed) : [indexed]).filter((col) => col.length > 0);
    return (
        <div className="sk-faq" data-columns={columns} data-sk-play={play ? '' : undefined}>
            {cols.map((col, c) => (
                <div key={c} className="sk-faq-col">
                    {col.map(({ item, index }) => (
                        <details key={index} id={item.id} className={cx('sk-faq-item', play && 'sk-in')} style={play ? stagger(index * 0.6) : undefined}>
                            <summary className="sk-faq-q">
                                <Question className="sk-faq-q-text">{item.q}</Question>
                                <span className="sk-faq-key" aria-hidden="true">
                                    {PLUS}
                                </span>
                            </summary>
                            <div className="sk-faq-a">
                                <Answer a={item.a} />
                            </div>
                        </details>
                    ))}
                </div>
            ))}
        </div>
    );
}
