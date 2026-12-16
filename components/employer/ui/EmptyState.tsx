/**
 * Nothing here yet: a still picture if you have one, a title, one sentence
 * and at most one next step. Server component (no script).
 *
 *   <EmpEmptyState
 *     title="No applicants yet"
 *     action={<EmpButtonLink href={checklistHref} variant="secondary">Open checklist</EmpButtonLink>}
 *   >
 *     While you wait, reach candidates who have not applied.
 *   </EmpEmptyState>
 *
 * The sentence wraps at 46 characters a line. An empty state is not an error:
 * when a load fails, say so with an EmpNotice and offer a retry.
 */
import type { ReactElement, ReactNode } from 'react';
import { cx } from './cx';

export interface EmpEmptyStateProps {
    title: string;
    /** One sentence: what will appear here, or what to do meanwhile. */
    children: ReactNode;
    /** The one next step: a single button or link. */
    action?: ReactElement;
    /** A still picture. Decoration: a screen reader skips it. No mascot on a signed-in screen. */
    picture?: ReactElement;
    /** An h3 unless the empty state is the first thing under the page's h1. */
    headingLevel?: 2 | 3 | 4;
    className?: string;
}

const HEADINGS = { 2: 'h2', 3: 'h3', 4: 'h4' } as const;

export function EmpEmptyState({ title, children, action, picture, headingLevel = 3, className }: EmpEmptyStateProps) {
    const Heading = HEADINGS[headingLevel];
    return (
        <div className={cx('ek-empty', className)}>
            {picture ? (
                <div className="ek-empty-picture" aria-hidden="true">
                    {picture}
                </div>
            ) : null}
            <Heading className="ek-title">{title}</Heading>
            <p className="ek-empty-text">{children}</p>
            {action ? <div className="ek-empty-action">{action}</div> : null}
        </div>
    );
}
