/**
 * The page shell of the employer UI kit. Server components (no script).
 *
 *   <EmpPage>
 *     <EmpPageHeader eyebrow="Post checklist" title="Your post is live." lede="..." />
 *     <EmpSection title="Set up">...</EmpSection>
 *   </EmpPage>
 *
 * EmpPage is the column: 1120px wide (720px when `narrow`), 16px gutters
 * that grow to 24px, 32px between its sections. It is a plain block, never a
 * main landmark: the site's layout already supplies the one a page may have.
 *
 * EmpPageHeader prints the screen's one h1. Code can move focus to it after a
 * step or a result (pass `titleRef`); it draws no ring when it does.
 *
 * EmpSection is a section named by its own heading, an h2 unless told.
 */
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useId, type ReactNode, type Ref } from 'react';
import { EmpActions } from './Button';
import { cx } from './cx';
import type { EmpLinkAction } from './types';

export interface EmpPageProps {
    /** `narrow` is a reading column, for a form or a checklist. */
    width?: 'page' | 'narrow';
    className?: string;
    children: ReactNode;
}

export function EmpPage({ width = 'page', className, children }: EmpPageProps) {
    return (
        <div className={cx('ek-page', className)} data-width={width === 'narrow' ? 'narrow' : undefined}>
            {children}
        </div>
    );
}

export interface EmpPageHeaderProps {
    title: ReactNode;
    /** A short line over the title that says where the reader is. */
    eyebrow?: ReactNode;
    /** One or two sentences under the title. */
    lede?: ReactNode;
    /** The page's buttons. On a phone each takes its own row. */
    actions?: ReactNode;
    /** The way back, over the title. */
    back?: EmpLinkAction;
    /** The mark of the state the screen is about, over the title (EmpStateMark). */
    mark?: ReactNode;
    /** `display` is one step larger, for a moment the screen is about ("Your post is live."). */
    size?: 'page' | 'display';
    titleId?: string;
    /** For moving focus to the heading after a step or a result. */
    titleRef?: Ref<HTMLHeadingElement>;
    className?: string;
}

export function EmpPageHeader({ title, eyebrow, lede, actions, back, mark, size = 'page', titleId, titleRef, className }: EmpPageHeaderProps) {
    return (
        <header className={cx('ek-page-header', className)}>
            {back ? (
                <Link href={back.href} className="ek-back">
                    <ArrowLeft size={16} aria-hidden />
                    {back.label}
                </Link>
            ) : null}
            <div className="ek-page-header-row">
                <div className="ek-page-header-text">
                    {mark ? <div className="ek-page-header-mark">{mark}</div> : null}
                    {eyebrow ? <p className="ek-eyebrow">{eyebrow}</p> : null}
                    <h1 ref={titleRef} id={titleId} tabIndex={-1} className="ek-h1" data-size={size === 'display' ? 'display' : undefined}>
                        {title}
                    </h1>
                    {lede ? <p className="ek-lede">{lede}</p> : null}
                </div>
                {actions ? <EmpActions stack>{actions}</EmpActions> : null}
            </div>
        </header>
    );
}

export interface EmpSectionProps {
    title: ReactNode;
    /** A small line under the title. */
    description?: ReactNode;
    /** What sits across from the title: a link, a small button. */
    actions?: ReactNode;
    /** An h2 unless the section sits inside another. */
    headingLevel?: 2 | 3;
    id?: string;
    className?: string;
    children: ReactNode;
}

export function EmpSection({ title, description, actions, headingLevel = 2, id, className, children }: EmpSectionProps) {
    const headingId = useId();
    const Heading = headingLevel === 3 ? 'h3' : 'h2';
    return (
        <section id={id} className={cx('ek-section', className)} aria-labelledby={headingId}>
            <div className="ek-section-head">
                <div className="ek-section-head-text">
                    <Heading id={headingId} className="ek-h2">
                        {title}
                    </Heading>
                    {description ? <p className="ek-small ek-muted">{description}</p> : null}
                </div>
                {actions ? <EmpActions>{actions}</EmpActions> : null}
            </div>
            {children}
        </section>
    );
}
