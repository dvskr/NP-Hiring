/**
 * Something that opens: words most readers do not need at once (how a score
 * is worked out, what a post already includes). Server component (no script).
 *
 *   <EmpDetails summary="How we score">
 *     <p className="ek-body">We compare the resume and the screening answers with your post.</p>
 *   </EmpDetails>
 *
 * A native details element: it opens with a tap, Enter or Space, a screen
 * reader says whether it is open, and the browser's find-in-page looks inside
 * it. Its summary is a 44px target with a visible focus outline.
 *
 * Never hide a next step or an error in one.
 */
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './cx';

export interface EmpDetailsProps {
    /** The line that is always shown, and the thing to press. */
    summary: ReactNode;
    /** The state it starts in. Closed unless told. */
    defaultOpen?: boolean;
    className?: string;
    children: ReactNode;
}

export function EmpDetails({ summary, defaultOpen = false, className, children }: EmpDetailsProps) {
    return (
        <details className={cx('ek-details', className)} open={defaultOpen || undefined}>
            <summary className="ek-details-summary">
                <span>{summary}</span>
                <ChevronDown size={18} aria-hidden className="ek-details-icon" />
            </summary>
            <div className="ek-details-body">{children}</div>
        </details>
    );
}
