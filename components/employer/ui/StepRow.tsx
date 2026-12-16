/**
 * A checklist row with a real done state. Server components (no script).
 *
 *   <EmpStepList label="Set up">
 *     <EmpStepRow done title="Easy Apply is on" action={{ label: 'Change', href: editHref }}>
 *       Candidates apply on PMHNP Hiring.
 *     </EmpStepRow>
 *     <EmpStepRow done={false} title="Add screening questions" action={{ label: 'Add questions', href: questionsHref }}>
 *       Ask up to five questions before someone applies.
 *     </EmpStepRow>
 *   </EmpStepList>
 *
 * A done row says "Done" in words beside a check, and its action, if it has
 * one, is drawn as plain words: a finished step never competes with an open
 * one. An open row gets an outlined button, and a screen reader hears "To
 * do" before its title. A row is never a solid button: the page's one
 * primary action lives elsewhere (EmpNextSteps, or the page header).
 *
 * A row that does not apply is left out, not greyed.
 */
import { Check, CircleCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { EmpButtonLink } from './Button';
import { cx } from './cx';
import { EmpPill } from './StatusPill';
import type { EmpLinkAction } from './types';

export interface EmpStepListProps {
    /** The list's name for a screen reader: "Set up". */
    label: string;
    className?: string;
    /** EmpStepRow elements. */
    children: ReactNode;
}

export function EmpStepList({ label, className, children }: EmpStepListProps) {
    return (
        <ul className={cx('ek-steps', className)} aria-label={label}>
            {children}
        </ul>
    );
}

export interface EmpStepRowProps {
    done: boolean;
    /** The row's title. It may change once the step is done ("Easy Apply is on"). */
    title: string;
    /** One sentence built from the facts. */
    children?: ReactNode;
    /** Where the row leads: outlined while open, plain words once done. A row with nowhere to go passes none, or null. */
    action?: EmpLinkAction | null;
    /** Controls of the row's own, where one link is not enough. */
    trailing?: ReactNode;
    className?: string;
}

export function EmpStepRow({ done, title, children, action, trailing, className }: EmpStepRowProps) {
    return (
        <li className={cx('ek-step', className)} data-state={done ? 'done' : 'todo'}>
            {/* An open ring while to do; a check in it once done. */}
            <span className="ek-step-mark" aria-hidden="true">
                {done ? <Check size={16} aria-hidden /> : null}
            </span>
            <div className="ek-step-body">
                <p className="ek-step-title">
                    {done ? null : <span className="ek-sr-only">To do: </span>}
                    {title}
                </p>
                {children ? <p className="ek-small ek-muted">{children}</p> : null}
            </div>
            {done || action || trailing ? (
                <div className="ek-step-trailing">
                    {done ? (
                        <EmpPill tone="teal" icon={<CircleCheck size={14} aria-hidden />}>
                            Done
                        </EmpPill>
                    ) : null}
                    {action ? (
                        <EmpButtonLink href={action.href} size="sm" variant={done ? 'ghost' : 'secondary'}>
                            {action.label}
                        </EmpButtonLink>
                    ) : null}
                    {trailing}
                </div>
            ) : null}
        </li>
    );
}
