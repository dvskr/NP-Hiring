/**
 * A filter chip: a toggle that says whether it is on (aria-pressed), 44px
 * tall. On is a tint, a teal edge and a check mark, so it never depends on
 * colour alone.
 *
 *   <EmpChip pressed={remoteOnly} onClick={() => setRemoteOnly(!remoteOnly)}>Remote</EmpChip>
 *
 * The page holds the state. For a state that is only shown, use EmpPill.
 */
import { Check } from 'lucide-react';
import type { ComponentPropsWithoutRef, Ref } from 'react';
import { cx } from './cx';

export type EmpChipProps = Omit<ComponentPropsWithoutRef<'button'>, 'aria-pressed' | 'className'> & {
    pressed: boolean;
    className?: string;
    ref?: Ref<HTMLButtonElement>;
};

export function EmpChip({ pressed, type = 'button', className, children, ...rest }: EmpChipProps) {
    return (
        <button type={type} {...rest} className={cx('ek-chip', className)} aria-pressed={pressed}>
            {pressed ? <Check size={16} aria-hidden /> : null}
            {children}
        </button>
    );
}
