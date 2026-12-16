/**
 * The band and its head: the one opening of every signed-in employer screen (desk.css .dk-stage, .dk-head). A deep
 * teal band with the clay picture standing on a pool of light, the eyebrow, the screen's one h1 and its lede on the
 * centre line, the screen's keys under them, and whatever the screen puts on the band below (a console of figures, a
 * job card, a note, the search). The way back sits at the band's top left, in the band's own ink.
 *
 *   <EmpPage className="dk-page ...">
 *     <DeskBand art="/illustrations/employer/desk-hero.webp" eyebrow="Sample Clinic" title="Employer dashboard">
 *       ...the screen's console
 *     </DeskBand>
 *   </EmpPage>
 *
 * DeskBand is DeskStage holding a DeskHead; a screen that must build the band in two parts (a client part around a
 * server head) uses the two. The h1 takes focus from code after a step or a result (titleRef) and draws no ring.
 *
 * Server components (no script). The words are the caller's; nothing here is copy.
 */
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useId, type ReactNode, type Ref } from 'react';

export interface DeskStageProps {
    /** The id of the head's h1, which names the band for a screen reader. */
    labelledBy?: string;
    /** A tab rail stands on the band's lower edge (DeskRail): the band leaves it room. */
    rail?: boolean;
    /** The inbox's band, one step smaller, so the thread has the room. */
    size?: 'page' | 'compact';
    className?: string;
    /** For a test or a state the screen's own sheet reads (loading, empty, ready). */
    state?: string;
    children: ReactNode;
}

export function DeskStage({ labelledBy, rail = false, size = 'page', className, state, children }: DeskStageProps) {
    return (
        <section
            className={className ? `dk-stage ${className}` : 'dk-stage'}
            aria-labelledby={labelledBy}
            data-rail={rail ? 'true' : undefined}
            data-size={size === 'compact' ? 'compact' : undefined}
            data-state={state}
        >
            {children}
        </section>
    );
}

export interface DeskBack {
    href: string;
    label: string;
}

export interface DeskHeadProps {
    /** A clay picture from public/illustrations (square, transparent). */
    art?: string | null;
    /** In the picture's place, something that is not a picture: a person's token (the candidate profile). */
    figure?: ReactNode;
    /** Where the reader is: the area of the product, or the company's name on the dashboard. */
    eyebrow?: ReactNode;
    title: ReactNode;
    /** Beside the title, on its line: a count in words ("2 unread"). */
    titleAside?: ReactNode;
    lede?: ReactNode;
    /** The way back, at the band's top left. */
    back?: DeskBack;
    /** The screen's keys, centred under the lede. */
    actions?: ReactNode;
    /** One step larger, for a moment the screen is about ("Your post is live."). */
    display?: boolean;
    titleId?: string;
    titleRef?: Ref<HTMLHeadingElement>;
}

export function DeskHead({ art, figure, eyebrow, title, titleAside, lede, back, actions, display = false, titleId, titleRef }: DeskHeadProps) {
    const heading = (
        <h1 id={titleId} ref={titleRef} tabIndex={-1} className="dk-title" data-size={display ? 'display' : undefined}>
            {title}
        </h1>
    );
    return (
        <>
            {back ? (
                <Link href={back.href} className="dk-back">
                    <ArrowLeft size={16} aria-hidden />
                    {back.label}
                </Link>
            ) : null}
            <header className="dk-head">
                {art ? (
                    <span className="dk-head-art" aria-hidden="true">
                        <Image src={art} alt="" width={124} height={124} sizes="124px" priority />
                    </span>
                ) : null}
                {!art && figure ? <span className="dk-head-figure">{figure}</span> : null}
                {eyebrow ? <p className="dk-eyebrow">{eyebrow}</p> : null}
                {titleAside ? (
                    <div className="dk-titleline">
                        {heading}
                        {titleAside}
                    </div>
                ) : (
                    heading
                )}
                {lede ? <p className="dk-lede">{lede}</p> : null}
                {actions ? <div className="dk-keys">{actions}</div> : null}
            </header>
        </>
    );
}

export interface DeskBandProps extends Omit<DeskHeadProps, 'titleId'>, Omit<DeskStageProps, 'labelledBy' | 'children'> {
    titleId?: string;
    /** What stands on the band under its head. */
    children?: ReactNode;
}

/** The band with its head: the usual way to open a screen. */
export function DeskBand({ rail, size, className, state, titleId, children, ...head }: DeskBandProps) {
    const ownId = useId();
    const headingId = titleId ?? ownId;
    return (
        <DeskStage labelledBy={headingId} rail={rail} size={size} className={className} state={state}>
            <DeskHead {...head} titleId={headingId} />
            {children}
        </DeskStage>
    );
}

export interface DeskSectionHeadProps {
    eyebrow?: ReactNode;
    title: ReactNode;
    lede?: ReactNode;
    id?: string;
    level?: 2 | 3;
    /** A small clay picture over the eyebrow. */
    art?: ReactNode;
    className?: string;
}

/** A heading block on the paper under the band: eyebrow, title and lede on the centre line. */
export function DeskSectionHead({ eyebrow, title, lede, id, level = 2, art, className }: DeskSectionHeadProps) {
    const Heading = level === 3 ? 'h3' : 'h2';
    return (
        <div className={className ? `dk-section-head ${className}` : 'dk-section-head'}>
            {art}
            {eyebrow ? <p className="dk-section-eyebrow">{eyebrow}</p> : null}
            <Heading id={id} className="dk-section-title">
                {title}
            </Heading>
            {lede ? <p className="dk-section-lede">{lede}</p> : null}
        </div>
    );
}
