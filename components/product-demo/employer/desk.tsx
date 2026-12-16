/**
 * The employer desk inside the demo window (2026-12-15): the one set of parts
 * every real employer screen now stands on (components/employer/desk), drawn
 * again here at the window's size so the seven places read as one product,
 * the way the real screens do. The mint band edge to edge across the screen,
 * the centred head with its clay picture, the solid white console on the band,
 * the ring that counts, the person token (the site's one avatar, with the
 * person's clay tone in its shadow), the cream ticket, the white sheet with its
 * centred head, the page's tab rail on the band's lower edge, a dialog card,
 * the status pill and the stamps.
 *
 * Plain functions that return markup, with no hooks of their own, so every
 * control a screen draws stays in that screen's own tree (the tour tests walk
 * it). The figures they draw are the screen's sample; the counting rule is the
 * real one (gaugeFigures, tokenTone from components/employer/search/
 * workspace.ts, pure). The band's title is a paragraph, never a heading: the
 * page around the demo has its own. Styles in employer-desk.css.
 */
import Image from 'next/image';
import type { CSSProperties, ReactNode } from 'react';
import { ArrowLeft, CalendarX2, Check, CircleCheck, CirclePause } from 'lucide-react';
import { AVATAR_PX, avatarDrawing } from '@/components/avatars/drawing';
import '@/components/avatars/person-avatar.css';
import { gaugeFigures, tokenTone } from '@/components/employer/desk/tokens';

// ─── The band and its head ────────────────────────────────────────────────

export interface BandSpec {
    /** A clay picture from public/illustrations. */
    readonly art: string;
    readonly eyebrow?: ReactNode;
    readonly title: ReactNode;
    /** Beside the title on its line: a count in words ("1 unread"). */
    readonly titleAside?: ReactNode;
    readonly lede?: ReactNode;
    /** The way back at the band's top left, as a button the screen wires (the real one is a link). */
    readonly back?: ReactNode;
    /** The screen's keys under the lede. */
    readonly keys?: ReactNode;
    /** One step larger, for the moment a screen is about ("Your post is live."). */
    readonly display?: boolean;
    /** A tab rail stands on the band's lower edge: the band leaves it room. */
    readonly rail?: boolean;
    /** What stands on the band under its head: a console, a pipeline, a search. */
    readonly children?: ReactNode;
    readonly className?: string;
}

/** The mint band with its centred head: the opening of every employer screen. */
export function band({ art, eyebrow, title, titleAside, lede, back, keys, display = false, rail = false, children, className }: BandSpec): ReactNode {
    const heading = (
        <p className="edk-title" data-size={display ? 'display' : undefined}>
            {title}
        </p>
    );
    return (
        <div className={className ? `edk-band ${className}` : 'edk-band'} data-rail={rail ? '' : undefined}>
            {back}
            <div className="edk-head">
                <span className="edk-head-art" aria-hidden>
                    <Image src={art} alt="" width={64} height={64} sizes="64px" loading="eager" />
                </span>
                {eyebrow ? <p className="edk-eyebrow">{eyebrow}</p> : null}
                {titleAside ? (
                    <div className="edk-titleline">
                        {heading}
                        {titleAside}
                    </div>
                ) : (
                    heading
                )}
                {lede ? <p className="edk-lede">{lede}</p> : null}
                {keys ? <div className="edk-keys">{keys}</div> : null}
            </div>
            {children}
        </div>
    );
}

/** The way back at the band's top left: the real screen's link, here a button that opens the place it names. */
export function backKey(label: string, onClick: () => void): ReactNode {
    return (
        <button type="button" className="edk-back" onClick={onClick}>
            <ArrowLeft size={15} aria-hidden /> {label}
        </button>
    );
}

/** The white console standing on the band, where figures stand, with an optional foot line. */
export function consolePanel(children: ReactNode, options: { foot?: ReactNode; className?: string } = {}): ReactNode {
    return (
        <div className={options.className ? `edk-console ${options.className}` : 'edk-console'}>
            {children}
            {options.foot ? <p className="edk-console-foot">{options.foot}</p> : null}
        </div>
    );
}

// ─── The ring that counts ─────────────────────────────────────────────────

export type RingTone = 'apricot' | 'mint' | 'cream';

export interface RingSpec {
    readonly tone: RingTone;
    /** On the band (the mint ground) or on paper (sand track, teal or apricot fill). */
    readonly surface?: 'band' | 'paper';
    /** The figure in the middle; null draws the ring alone. */
    readonly figure: ReactNode;
    /** One segment per unit while the allowance is short enough to count, else an arc of `fraction`. */
    readonly segments?: { readonly count: number; readonly on: number } | null;
    readonly fraction?: number;
    readonly empty?: boolean;
    readonly quiet?: boolean;
    /** 64 everywhere on a screen; the window's top bar carries a small one; the checklist's steps ring a larger one. */
    readonly size?: 'md' | 'sm' | 'steps';
    readonly index?: number;
}

const RING_PX = { md: 64, sm: 40, steps: 84 } as const;
const STROKE_PX = { md: 6, sm: 4, steps: 7 } as const;
const GAP_PX = { md: 2.2, sm: 1.5, steps: 4 } as const;

/** The ring alone, as the desk draws it (components/employer/desk/DeskRing.tsx DeskRingFace). A picture: words beside it carry the figure. */
export function ring({ tone, surface = 'band', figure, segments = null, fraction = 0, empty = false, quiet = false, size = 'md', index }: RingSpec): ReactNode {
    const px = RING_PX[size];
    const stroke = STROKE_PX[size];
    const radius = (px - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const centre = px / 2;
    const clamped = Math.max(0, Math.min(1, fraction));
    let marks: ReactNode;
    if (segments && segments.count > 0) {
        const length = circumference / segments.count;
        const dash = Math.max(0.6, length - GAP_PX[size]);
        marks = Array.from({ length: segments.count }, (_, i) => (
            <circle
                key={i}
                className="edk-ring-seg"
                data-on={i < segments.on ? 'true' : 'false'}
                cx={centre}
                cy={centre}
                r={radius}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${circumference}`}
                transform={`rotate(${-90 + (360 / segments.count) * i} ${centre} ${centre})`}
            />
        ));
    } else {
        marks = (
            <>
                <circle className="edk-ring-track" cx={centre} cy={centre} r={radius} strokeWidth={stroke} />
                {clamped > 0 ? (
                    <circle
                        className="edk-ring-arc"
                        cx={centre}
                        cy={centre}
                        r={radius}
                        strokeWidth={stroke}
                        strokeDasharray={circumference}
                        strokeDashoffset={circumference * (1 - clamped)}
                        transform={`rotate(-90 ${centre} ${centre})`}
                    />
                ) : null}
            </>
        );
    }
    return (
        <span
            className="edk-ring"
            data-tone={tone}
            data-surface={surface === 'paper' ? 'paper' : undefined}
            data-size={size === 'md' ? undefined : size}
            data-empty={empty ? 'true' : undefined}
            data-quiet={quiet ? 'true' : undefined}
            style={index !== undefined ? ({ '--i': index } as CSSProperties) : undefined}
            aria-hidden
        >
            <svg viewBox={`0 0 ${px} ${px}`} width={px} height={px} focusable="false">
                {marks}
            </svg>
            {figure !== null ? (
                // Keyed by its value, so a figure that changes rolls in again.
                <span className="edk-ring-num" key={String(figure)}>
                    {figure}
                </span>
            ) : null}
        </span>
    );
}

export interface GaugeSpec {
    /** What is counted: "Profile unlocks". */
    readonly label: string;
    readonly used: number;
    readonly limit: number;
    readonly tone: RingTone;
    /** The words for what is left, the real screen's own ("22 of 25 unlocks left"). */
    readonly leftLine: (left: number, limit: number) => string;
    readonly surface?: 'band' | 'paper';
    /** Beside the ring (a console, the top bar) or over its words (the dashboard's instruments). */
    readonly layout?: 'row' | 'stack';
    readonly size?: 'md' | 'sm';
    readonly index?: number;
}

/** An allowance as a ring and its words, counted by what is left (DeskGauge, by gaugeFigures). A meter for a screen reader. */
export function gauge({ label, used, limit, tone, leftLine, surface = 'band', layout = 'row', size = 'md', index = 0 }: GaugeSpec): ReactNode {
    const figures = gaugeFigures({ used, limit });
    if (!figures || figures.left === null || figures.limit === null) return null;
    const left = figures.left;
    const words = leftLine(left, figures.limit);
    return (
        <span
            className="edk-gauge"
            data-layout={layout}
            data-surface={surface === 'paper' ? 'paper' : undefined}
            role="meter"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={figures.limit}
            aria-valuenow={left}
            aria-valuetext={words}
        >
            {ring({
                tone,
                surface,
                size,
                figure: left,
                segments: figures.segments ? { count: figures.segments, on: left } : null,
                fraction: figures.fraction,
                empty: left === 0,
                index,
            })}
            <span className="edk-gauge-words">
                <span className="edk-gauge-label">{label}</span>{' '}
                <span className="edk-gauge-line">{words}</span>
            </span>
        </span>
    );
}

export interface DialSpec {
    readonly label: string;
    /** The count, shown only above zero: at zero the ring stands quiet and its words say so. */
    readonly value: number;
    /** The share of a whole the count is, else a full ring. */
    readonly fraction?: number;
    readonly tone: RingTone;
    readonly line: string;
    /** The way to the place where the count is worked through. */
    readonly action?: ReactNode;
    readonly index?: number;
}

/** A count as a ring over its words, as the dashboard's instruments draw one (DeskDial). */
export function dial({ label, value, fraction, tone, line, action, index = 0 }: DialSpec): ReactNode {
    const shown = value > 0 ? value : null;
    return (
        <span className="edk-gauge" data-layout="stack">
            {ring({ tone, figure: shown, fraction: shown === null ? 0 : fraction ?? 1, quiet: shown === null, index })}
            <span className="edk-gauge-words">
                <span className="edk-gauge-label">{label}</span> <span className="edk-gauge-line">{line}</span> {action}
            </span>
        </span>
    );
}

// ─── People ───────────────────────────────────────────────────────────────

export type TokenSize = 'xs' | 'sm' | 'md' | 'pick' | 'lg';

/**
 * A person as the site's one avatar (PersonToken): the clay avatar, the person's clay tone in its soft shadow.
 * Decoration. Drawn as PersonAvatar draws it (its .pa ring and sizes), but through next/image at the size it is
 * shown, so a 30px token is sent a 30px picture rather than the 256px source, and eagerly, so nothing pops in.
 */
export function person(id: string, avatarKey: string | null, size: TokenSize = 'md'): ReactNode {
    const drawing = avatarDrawing({ seed: id, avatarKey });
    const px = AVATAR_PX[size];
    return (
        <span className="edk-person" data-tone={tokenTone(id)} data-size={size === 'md' ? undefined : size} aria-hidden>
            <span className="pa" data-size={size} data-kind={drawing.kind}>
                <Image className="pa-img" src={drawing.src} alt="" width={px} height={px} loading="eager" />
            </span>
        </span>
    );
}

/** The class a head takes to be tinted by its person (the pane's, the thread's, the composer's). */
export function tonedBy(id: string): { className: string; 'data-tone': number } {
    return { className: 'edk-toned', 'data-tone': tokenTone(id) };
}

// ─── Surfaces on paper ────────────────────────────────────────────────────

export interface SheetSpec {
    readonly title: ReactNode;
    readonly lede?: ReactNode;
    /** Controls under the heading, centred with it. */
    readonly tools?: ReactNode;
    readonly children: ReactNode;
    readonly className?: string;
}

/** The white sheet that holds the product's own rows, its head centred (DeskSheet). */
export function sheet({ title, lede, tools, children, className }: SheetSpec): ReactNode {
    return (
        <div className={className ? `edk-sheet ${className}` : 'edk-sheet'}>
            <div className="edk-sheet-head">
                <p className="edk-sheet-title">{title}</p>
                {lede ? <p className="edk-sheet-lede">{lede}</p> : null}
                {tools}
            </div>
            {children}
        </div>
    );
}

/** A heading block on the paper under the band: title and lede on the centre line (DeskSectionHead). */
export function sectionHead(title: ReactNode, lede?: ReactNode): ReactNode {
    return (
        <div className="edk-section-head">
            <p className="edk-section-title">{title}</p>
            {lede ? <p className="edk-section-lede">{lede}</p> : null}
        </div>
    );
}

export interface TicketSpec {
    readonly eyebrow: string;
    readonly figure: ReactNode;
    readonly was?: ReactNode;
    readonly badge?: ReactNode;
    readonly text?: ReactNode;
    readonly action: ReactNode;
}

/** A cream stub with notches on its sides: where an offer is a fact, with its one action (DeskTicket). */
export function ticket({ eyebrow, figure, was, badge, text, action }: TicketSpec): ReactNode {
    return (
        <div className="edk-ticket">
            <div className="edk-ticket-body">
                <p className="edk-ticket-eyebrow">{eyebrow}</p>
                <p className="edk-ticket-figure">
                    <span className="edk-ticket-price">{figure}</span>
                    {was ? (
                        <>
                            {' '}
                            <span className="edk-ticket-was">
                                <span className="edk-sr">instead of </span>
                                {was}
                            </span>
                        </>
                    ) : null}
                    {badge ? <> <span className="edk-ticket-badge">{badge}</span></> : null}
                </p>
                {text ? <p className="edk-ticket-text">{text}</p> : null}
            </div>
            <div className="edk-ticket-action">{action}</div>
        </div>
    );
}

// ─── The page's own tab rail, on the band's lower edge ────────────────────

export interface RailItem<Id extends string> {
    readonly id: Id;
    readonly label: string;
    readonly count?: number;
    /** The tour's mark on this tab. */
    readonly tour?: string;
}

/**
 * The white pill track on the band's lower edge (DeskRail): the chosen tab filled with the band's deep teal, a count
 * in a chip. Buttons in a group inside the window (the window's places are its own tabs).
 */
export function railTabs<Id extends string>(label: string, items: readonly RailItem<Id>[], value: Id, onPick: (id: Id) => void): ReactNode {
    return (
        <div className="edk-rail">
            <div className="edk-rail-track" role="group" aria-label={label}>
                {items.map((item) => (
                    <button key={item.id} type="button" className="edk-tab" aria-pressed={item.id === value} data-tour={item.tour} onClick={() => onPick(item.id)}>
                        {item.label}
                        {item.count !== undefined ? <span className="edk-tab-count">{item.count}</span> : null}
                    </button>
                ))}
            </div>
        </div>
    );
}

// ─── Small marks ──────────────────────────────────────────────────────────

export type PostState = 'live' | 'paused' | 'ended';

const STATE_LOOK: Readonly<Record<PostState, { word: string; tone: string; icon: ReactNode }>> = {
    live: { word: 'Live', tone: 'teal', icon: <CircleCheck size={14} aria-hidden /> },
    paused: { word: 'Paused', tone: 'apricot', icon: <CirclePause size={14} aria-hidden /> },
    ended: { word: 'Ended', tone: 'neutral', icon: <CalendarX2 size={14} aria-hidden /> },
};

/** A post's state as the kit's pill draws it (EmpStatusPill): an icon and its word, in its tone. */
export function statePill(state: PostState): ReactNode {
    const look = STATE_LOOK[state];
    return (
        <span className="edk-pill" data-tone={look.tone}>
            {look.icon}
            {look.word}
        </span>
    );
}

/** A pill with an icon, in a tone: the kit's EmpPill. */
export function pill(tone: 'teal' | 'apricot' | 'neutral' | 'violet', icon: ReactNode, words: ReactNode): ReactNode {
    return (
        <span className="edk-pill" data-tone={tone}>
            {icon}
            {words}
        </span>
    );
}

/** The checklist's stamps: Done (a check), Optional, You get. */
export function stamp(kind: 'done' | 'optional' | 'gain', words: string): ReactNode {
    return (
        <span className="edk-stamp" data-kind={kind}>
            {kind === 'done' ? <Check size={12} strokeWidth={3} aria-hidden /> : null}
            {words}
        </span>
    );
}

// ─── A dialog inside the window ───────────────────────────────────────────

export interface DialogSpec {
    readonly art?: string;
    readonly title: ReactNode;
    readonly text?: ReactNode;
    readonly children?: ReactNode;
    /** Cancel, then the action, as every employer dialog keeps them. */
    readonly actions: ReactNode;
    readonly labelId: string;
}

/**
 * A confirmation's card (DeskDialogCard) on a layer over the screen it belongs to: the real dialog opens over the
 * page, this one over the window's screen, and the screen under it is inert while it shows.
 */
export function dialogLayer({ art, title, text, children, actions, labelId }: DialogSpec): ReactNode {
    return (
        <div className="edk-layer">
            <div className="edk-dialog" role="dialog" aria-labelledby={labelId}>
                {art ? (
                    <span className="edk-dialog-art" aria-hidden>
                        <Image src={art} alt="" width={96} height={96} sizes="96px" />
                    </span>
                ) : null}
                <p id={labelId} className="edk-dialog-title">
                    {title}
                </p>
                {text ? <p className="edk-dialog-text">{text}</p> : null}
                {children}
                <div className="edk-dialog-keys">{actions}</div>
            </div>
        </div>
    );
}

/** A clay picture, sized: a coin, a note's picture, an empty state's. Decoration. */
export function clay(src: string, px: number, className?: string): ReactNode {
    return (
        <span className={className} aria-hidden>
            <Image src={src} alt="" width={px} height={px} sizes={`${px}px`} loading="eager" />
        </span>
    );
}
