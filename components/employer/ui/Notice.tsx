/**
 * A notice in the page, where the thing it is about is. Server components
 * (no script).
 *
 *   <EmpNotice
 *     tone="error"
 *     title="Applicants did not load"
 *     action={<EmpButton variant="secondary" size="sm" onClick={retry}>Try again</EmpButton>}
 *   >
 *     Nothing was changed. Try again.
 *   </EmpNotice>
 *
 * The title says what happened. The sentence under it says what is safe and
 * what to do next. At most one action.
 *
 * A failure (`error`) is an alert: a screen reader hears it at once. Every
 * other tone is a status, heard when the reader pauses. For words that were
 * on the page from the start and are not news, pass role="note".
 *
 * Never a native alert box, and never the server's own error code.
 */
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';
import { cx } from './cx';

export type EmpNoticeTone = 'info' | 'success' | 'warning' | 'error';

/** Each tone has its own icon, so no two are told apart by their tint. */
const TONE_ICON: Readonly<Record<EmpNoticeTone, LucideIcon>> = {
    info: Info,
    success: CircleCheck,
    warning: TriangleAlert,
    error: CircleAlert,
};

export interface EmpNoticeProps {
    tone?: EmpNoticeTone;
    /** What happened, in a few words. */
    title: ReactNode;
    /** What is safe, and what to do next: one or two sentences. */
    children?: ReactNode;
    /** The one thing to do: a single button or link. */
    action?: ReactElement;
    /** An alert for a failure and a status for the rest, unless told. `note` is not announced. */
    role?: 'status' | 'alert' | 'note';
    id?: string;
    className?: string;
}

export function EmpNotice({ tone = 'info', title, children, action, role, id, className }: EmpNoticeProps) {
    const Icon = TONE_ICON[tone];
    return (
        <div id={id} className={cx('ek-notice', className)} data-tone={tone} role={role ?? (tone === 'error' ? 'alert' : 'status')}>
            <span className="ek-notice-icon" aria-hidden="true">
                <Icon size={18} aria-hidden />
            </span>
            <div className="ek-notice-body">
                <p className="ek-notice-title">{title}</p>
                {children ? <p className="ek-notice-text">{children}</p> : null}
            </div>
            {action ? <div className="ek-notice-action">{action}</div> : null}
        </div>
    );
}

export interface EmpAnnounceProps {
    /** What just happened: "Link copied". Empty until there is something to say. */
    message: string;
}

/**
 * A line only a screen reader gets, for a result the eye can already see (a
 * link copied, a status changed). Keep it on the page from the start and
 * change its message: a region that arrives together with its words is often
 * not read.
 */
export function EmpAnnounce({ message }: EmpAnnounceProps) {
    return (
        <p className="ek-sr-only" role="status" aria-live="polite" aria-atomic="true">
            {message}
        </p>
    );
}
