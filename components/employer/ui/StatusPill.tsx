/**
 * States, as the employer UI kit draws them: a tint, a full border, an icon
 * and a word. Never a glyph character, never a dot, never colour alone.
 * Server components (no script).
 *
 *   <EmpStatusPill status="paused" />
 *   <EmpPill tone="teal" icon={<LockOpen size={14} aria-hidden />}>Unlocked</EmpPill>
 *
 * EmpStatusPill knows the seven states of a post. EmpPill draws any other
 * state the same way; its icon is not optional.
 */
import { Archive, Ban, CalendarX2, CircleCheck, CirclePause, CreditCard, FilePenLine, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './cx';
import type { EmpTone } from './types';

export interface EmpPillProps {
    tone?: EmpTone;
    /** The icon beside the word. Hidden from a screen reader, which reads the word. */
    icon: ReactNode;
    className?: string;
    /** The word, or two. */
    children: ReactNode;
}

export function EmpPill({ tone = 'neutral', icon, className, children, ...rest }: EmpPillProps) {
    return (
        <span className={cx('ek-pill', className)} data-tone={tone} {...rest}>
            <span className="ek-pill-icon" aria-hidden="true">
                {icon}
            </span>
            {children}
        </span>
    );
}

/** The states a post can be in, in the order a post moves through them. */
export const EMP_POST_STATUSES = ['live', 'paused', 'ended', 'unpaid', 'removed', 'archived', 'draft'] as const;

export type EmpPostStatus = (typeof EMP_POST_STATUSES)[number];

interface StatusLook {
    readonly word: string;
    readonly tone: EmpTone;
    readonly Icon: LucideIcon;
}

/** Each state has its own word and its own icon, so no two are told apart by their tint. */
const STATUS_LOOK: Readonly<Record<EmpPostStatus, StatusLook>> = {
    live: { word: 'Live', tone: 'teal', Icon: CircleCheck },
    paused: { word: 'Paused', tone: 'amber', Icon: CirclePause },
    ended: { word: 'Ended', tone: 'neutral', Icon: CalendarX2 },
    unpaid: { word: 'Unpaid', tone: 'amber', Icon: CreditCard },
    removed: { word: 'Removed', tone: 'red', Icon: Ban },
    archived: { word: 'Archived', tone: 'neutral', Icon: Archive },
    draft: { word: 'Draft', tone: 'neutral', Icon: FilePenLine },
};

export interface EmpStatusPillProps {
    status: EmpPostStatus;
    className?: string;
}

export function EmpStatusPill({ status, className }: EmpStatusPillProps) {
    const { word, tone, Icon } = STATUS_LOOK[status];
    return (
        <EmpPill tone={tone} icon={<Icon size={14} aria-hidden />} className={className} data-status={status}>
            {word}
        </EmpPill>
    );
}
