/**
 * The desk's other shared parts (desk.css). Server components (no script) except DeskRail, which is the kit's real
 * tab list and runs in the screen's client part.
 *
 *   DeskConsole  the glass panel on the band where figures stand, with an optional foot line.
 *   DeskTicket   a cream stub with notches on its sides: where an offer or a balance is stated as a fact, with its
 *                one action beside it.
 *   DeskSheet    the white sheet that holds the product's own rows, its heading block centred.
 *   DeskNote     a note standing on the band: news or a reason (a payment confirmed, no post to spend from, a limit
 *                reached), on cream with its own clay picture, a title, a sentence and one way on. Its tone is a
 *                tint, never a stripe.
 *   DeskEmpty    an empty or finished state on paper: a clay picture, a title, a sentence and the next step.
 *   DeskFoot     the quiet foot of a screen: help and the asks, on a deeper paper, never the point of the page.
 *   Padlock      the unlock's padlock, drawn so it can shake while an unlock runs.
 *   DeskDialogCard  a confirmation's card: its clay picture, a centred question and sentence, then the keys.
 *   DeskBulkBar  a selection risen from the foot of the screen: the count, a line, the keys (talent pool, Applicants).
 */
import Image from 'next/image';
import type { ReactNode, Ref } from 'react';
import { EmpCard } from '@/components/employer/ui';

export function DeskConsole({ foot, className, children, labelledBy, label }: { foot?: ReactNode; className?: string; children: ReactNode; labelledBy?: string; label?: string }) {
    const named = labelledBy || label;
    const Tag = named ? 'section' : 'div';
    return (
        <Tag className={className ? `dk-console ${className}` : 'dk-console'} aria-labelledby={labelledBy} aria-label={label}>
            {children}
            {foot ? <p className="dk-console-foot">{foot}</p> : null}
        </Tag>
    );
}

export interface DeskTicketProps {
    /** A word over the figure: "Your first post". */
    eyebrow: string;
    /** The figure: a price from config.ts, or a count. */
    figure: ReactNode;
    /** The figure it replaces, struck through. */
    was?: ReactNode;
    /** A chip beside it: "$100 off". */
    badge?: ReactNode;
    text?: ReactNode;
    /** The ticket's one action, and anything under it. */
    action: ReactNode;
    className?: string;
}

export function DeskTicket({ eyebrow, figure, was, badge, text, action, className }: DeskTicketProps) {
    return (
        <div className={className ? `dk-ticket ${className}` : 'dk-ticket'}>
            <div className="dk-ticket-body">
                <p className="dk-ticket-eyebrow">{eyebrow}</p>
                {figure !== null && figure !== undefined ? (
                    <p className="dk-ticket-figure">
                        <span className="dk-ticket-price ek-num">{figure}</span>
                        {was ? (
                            <>
                                {' '}
                                <span className="dk-ticket-was ek-num">
                                    <span className="ek-sr-only">instead of </span>
                                    {was}
                                </span>
                            </>
                        ) : null}
                        {badge ? <>{' '}<span className="dk-ticket-badge">{badge}</span></> : null}
                    </p>
                ) : null}
                {text ? <p className="dk-ticket-text">{text}</p> : null}
            </div>
            <div className="dk-ticket-action">{action}</div>
        </div>
    );
}

export interface DeskSheetProps {
    title: ReactNode;
    titleId: string;
    titleRef?: Ref<HTMLHeadingElement>;
    lede?: ReactNode;
    /** Controls under the heading (filters), centred with it. */
    tools?: ReactNode;
    className?: string;
    children: ReactNode;
}

export function DeskSheet({ title, titleId, titleRef, lede, tools, className, children }: DeskSheetProps) {
    return (
        <section className={className ? `dk-sheet ${className}` : 'dk-sheet'} aria-labelledby={titleId}>
            <div className="dk-sheet-head">
                <h2 ref={titleRef} id={titleId} tabIndex={-1} className="dk-sheet-title">
                    {title}
                </h2>
                {lede ? <p className="dk-sheet-lede ek-num">{lede}</p> : null}
                {tools}
            </div>
            {children}
        </section>
    );
}

export type DeskNoteTone = 'cream' | 'mint' | 'amber' | 'red';

export interface DeskNoteProps {
    /** A clay picture from public/illustrations; a note about a failure may go without. */
    art?: string | null;
    tone?: DeskNoteTone;
    title?: ReactNode;
    /** The note's sentence; or, without a title, the note's whole content (a kit notice, for instance). */
    children?: ReactNode;
    action?: ReactNode;
    className?: string;
}

export function DeskNote({ art, tone = 'cream', title, children, action, className }: DeskNoteProps) {
    return (
        <div className={className ? `dk-note ${className}` : 'dk-note'} data-tone={tone === 'cream' ? undefined : tone}>
            {art ? (
                <span className="dk-note-art" aria-hidden="true">
                    <Image src={art} alt="" width={80} height={80} sizes="80px" />
                </span>
            ) : null}
            <div className="dk-note-body">
                {title ? (
                    <>
                        <p className="dk-note-title">{title}</p>
                        {children ? <p className="dk-note-text">{children}</p> : null}
                    </>
                ) : (
                    children
                )}
            </div>
            {action ? <div className="dk-note-action">{action}</div> : null}
        </div>
    );
}

export interface DeskEmptyProps {
    art: string;
    title: ReactNode;
    /** The heading's level: an h2 where the state is a section's whole content, else a plain line. */
    as?: 'h2' | 'h3' | 'p';
    titleId?: string;
    children?: ReactNode;
    /** The next step: one key, or two. */
    action?: ReactNode;
    className?: string;
}

export function DeskEmpty({ art, title, as = 'p', titleId, children, action, className }: DeskEmptyProps) {
    const Title = as;
    return (
        <div className={className ? `dk-empty ${className}` : 'dk-empty'}>
            <span className="dk-empty-art" aria-hidden="true">
                <Image src={art} alt="" width={140} height={140} sizes="140px" />
            </span>
            <Title id={titleId} className="dk-empty-title">
                {title}
            </Title>
            {children ? <p className="dk-empty-text">{children}</p> : null}
            {action ? <div className="dk-empty-keys">{action}</div> : null}
        </div>
    );
}

export function DeskFoot({ label, children }: { label: string; children: ReactNode }) {
    return (
        <aside className="dk-foot" aria-label={label}>
            {children}
        </aside>
    );
}

/** The padlock of an unlock (decoration: the words beside it say what an unlock does). */
export function Padlock({ state }: { state: 'locked' | 'busy' }) {
    return (
        <span className="dk-lock" data-state={state} aria-hidden="true">
            <svg viewBox="0 0 56 56" width={56} height={56} focusable="false">
                <path className="dk-lock-shackle" d="M18 25v-6a10 10 0 0 1 20 0v6" fill="none" strokeWidth={5} strokeLinecap="round" />
                <rect className="dk-lock-body" x={11} y={24} width={34} height={25} rx={8} />
                <circle className="dk-lock-hole" cx={28} cy={35} r={3.6} />
                <rect className="dk-lock-hole" x={26.4} y={36} width={3.2} height={7} rx={1.6} />
            </svg>
        </span>
    );
}

export interface DeskDialogCardProps {
    /** A clay picture over the question. */
    art?: string | null;
    title: ReactNode;
    titleId: string;
    /** The sentence under the question. */
    text?: ReactNode;
    /** Fields, a notice: anything between the sentence and the keys. */
    children?: ReactNode;
    /** Cancel, then the action (EmpActions align="end" stack), as every employer dialog keeps them. */
    actions: ReactNode;
    className?: string;
}

/** A confirmation's card, for the site's Dialog: a zone itself, since a dialog opens outside the page. */
export function DeskDialogCard({ art, title, titleId, text, children, actions, className }: DeskDialogCardProps) {
    return (
        <EmpCard zone className={className ? `dk-dialog ${className}` : 'dk-dialog'}>
            <div className="ek-stack">
                {art ? (
                    <span className="dk-dialog-art" aria-hidden="true">
                        <Image src={art} alt="" width={96} height={96} sizes="96px" />
                    </span>
                ) : null}
                <h2 id={titleId} className="dk-dialog-title">
                    {title}
                </h2>
                {text ? <p className="dk-dialog-text">{text}</p> : null}
                {children}
                {actions}
            </div>
        </EmpCard>
    );
}

export interface DeskBulkBarProps {
    /** "3 selected". */
    count: ReactNode;
    /** What the bar's action would do or use, under the count. */
    line?: ReactNode;
    /** A name for the bar as a region; without one it is a plain group of controls (the screen announces the count). */
    label?: string;
    /** The bar's keys or its one field (give a field fieldClassName="dk-bulk-field", the warm key "dk-bulk-key", the
        way out "dk-bulk-clear"). */
    children: ReactNode;
    className?: string;
}

/**
 * The bulk bar: a selection risen from the foot of the screen, one part for the talent pool and Applicants (desk.css
 * .dk-bulk). The list's work area carries data-picking="true" while it shows, so the list leaves it room and a side
 * pane (.dk-pane) stops above it.
 */
export function DeskBulkBar({ count, line, label, children, className }: DeskBulkBarProps) {
    const body = (
        <>
            <div className="dk-bulk-words">
                <p className="dk-bulk-count">{count}</p>
                {line ? <p className="dk-bulk-line">{line}</p> : null}
            </div>
            <div className="dk-bulk-actions">{children}</div>
        </>
    );
    const classes = className ? `dk-bulk ${className}` : 'dk-bulk';
    return label ? (
        <section className={classes} aria-label={label}>
            {body}
        </section>
    ) : (
        <div className={classes}>{body}</div>
    );
}
