/**
 * How much of an allowance is used: one way of counting everywhere, "used of
 * limit", in words and as a meter. Server component (no script).
 *
 *   <EmpUsageMeter label="Profile unlocks" used={3} limit={25} />
 *   <EmpUsageMeter label="Messages to candidates (InMails)" used={4} limit={25} verb="sent" href="/employer/candidates" />
 *
 * print "Profile unlocks: 3 of 25 used" and "Messages to candidates
 * (InMails): 4 of 25 sent". The limit comes from lib/config.ts, never typed.
 *
 * Without an allowance (a limit under 1) it prints nothing, so a screen never
 * reads "0 of 0": say what the reader can do instead, with an EmpNotice.
 */
import { EmpLink } from './Button';
import { cx } from './cx';
import { BarFill, wholeCount } from './ProgressLine';

export interface EmpUsageMeterProps {
    /** What is counted, in full: "Profile unlocks". */
    label: string;
    used: number;
    limit: number;
    /** The word after the count. "used" unless told ("sent" for messages). */
    verb?: string;
    /** Makes the name a link, to where the allowance is spent. */
    href?: string;
    className?: string;
}

export function EmpUsageMeter({ label, used, limit, verb = 'used', href, className }: EmpUsageMeterProps) {
    const max = wholeCount(limit);
    if (max < 1) return null;
    const now = Math.min(max, wholeCount(used));
    const count = `${now} of ${max}`;
    return (
        <div className={cx('ek-usage', className)} data-state={now >= max ? 'full' : undefined}>
            <p className="ek-usage-text">
                {href ? <EmpLink href={href}>{label}</EmpLink> : label}: <span className="ek-num">{count}</span> {verb}
            </p>
            <div className="ek-bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={now} aria-valuetext={`${count} ${verb}`}>
                <BarFill now={now} max={max} />
            </div>
        </div>
    );
}
