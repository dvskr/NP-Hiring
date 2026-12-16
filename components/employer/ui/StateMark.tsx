/**
 * The mark of a state a whole screen is about: a round tinted tile with an
 * icon, set over the headline that names the state. Server component (no
 * script).
 *
 *   <EmpPageHeader
 *     mark={<EmpStateMark tone="teal" icon={<CircleCheck size={26} />} />}
 *     title="Your post is live."
 *   />
 *
 * Use it once on a screen whose whole job is to say what happened: a payment
 * confirmed or refused, a post that is not live. A state inside a list or a
 * card is an EmpStatusPill or an EmpPill instead.
 *
 * It is decoration for the headline, which carries the words: a screen
 * reader skips it. A tint and a full border, as every state in the kit.
 */
import type { ReactNode } from 'react';
import { cx } from './cx';
import type { EmpTone } from './types';

export interface EmpStateMarkProps {
    tone?: EmpTone;
    /** A lucide icon, 26px. */
    icon: ReactNode;
    className?: string;
}

export function EmpStateMark({ tone = 'neutral', icon, className }: EmpStateMarkProps) {
    return (
        <span className={cx('ek-mark', className)} data-tone={tone} aria-hidden="true">
            {icon}
        </span>
    );
}
