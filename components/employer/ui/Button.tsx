/**
 * Buttons and links of the employer UI kit.
 *
 *   <EmpButton onClick={save} loading={saving}>Save changes</EmpButton>
 *   <EmpButtonLink href="/employer/candidates" variant="secondary">Open the talent pool</EmpButtonLink>
 *   <EmpIconButton label="Dismiss" icon={<X size={18} />} onClick={dismiss} />
 *   <EmpLink href="/employer/settings">Settings</EmpLink>
 *
 * Four looks: `primary` (solid teal, one per view), `secondary` (white with a
 * teal outline), `ghost` (words only) and `danger` (the red panel colours).
 * Two sizes: 48px, and `sm` at 44px. A label may wrap.
 *
 * A busy button (`loading`) keeps its label, says aria-busy and takes no
 * press; it stays in the tab order, so focus is not thrown back to the top of
 * the page. A disabled button keeps its size and reads at 60 percent.
 *
 * Server pages can render every part here: none holds state, and a button
 * carries a click handler only when it is given one or is busy.
 */
import Link from 'next/link';
import { Clock } from 'lucide-react';
import type { ComponentPropsWithoutRef, MouseEvent, ReactNode, Ref } from 'react';
import { cx } from './cx';

export type EmpButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type EmpButtonSize = 'md' | 'sm';

interface EmpButtonLook {
    variant?: EmpButtonVariant;
    size?: EmpButtonSize;
    /** Full width. */
    block?: boolean;
    /** An icon before the label. Hidden from a screen reader, which reads the label. */
    icon?: ReactNode;
    /** An icon after the label (an arrow, a chevron). */
    trailingIcon?: ReactNode;
}

function lookProps({ variant = 'primary', size = 'md', block = false }: EmpButtonLook) {
    return {
        'data-variant': variant,
        'data-size': size === 'md' ? undefined : size,
        'data-block': block ? '' : undefined,
    };
}

function ButtonIcon({ children }: { children: ReactNode }) {
    return (
        <span className="ek-btn-icon" aria-hidden="true">
            {children}
        </span>
    );
}

/** What a busy button does with a press: nothing, and no form is submitted. */
function swallowPress(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
}

export type EmpButtonProps = EmpButtonLook &
    Omit<ComponentPropsWithoutRef<'button'>, 'className'> & {
        /** Busy: keeps its label, sets aria-busy and takes no press. */
        loading?: boolean;
        className?: string;
        ref?: Ref<HTMLButtonElement>;
    };

export function EmpButton({ variant, size, block, icon, trailingIcon, loading = false, type = 'button', className, onClick, children, ...rest }: EmpButtonProps) {
    const lead = loading ? <Clock size={18} aria-hidden /> : icon;
    return (
        <button type={type} {...rest} className={cx('ek-btn', className)} {...lookProps({ variant, size, block })} aria-busy={loading || undefined} onClick={loading ? swallowPress : onClick}>
            {lead ? <ButtonIcon>{lead}</ButtonIcon> : null}
            {children}
            {trailingIcon ? <ButtonIcon>{trailingIcon}</ButtonIcon> : null}
        </button>
    );
}

interface AnchorProps extends Omit<ComponentPropsWithoutRef<'a'>, 'href' | 'target' | 'rel'> {
    href: string;
    newTab: boolean;
    external: boolean;
    prefetch?: boolean;
}

/** One anchor for every link in the kit: the app's own Link, a plain anchor, or a new tab that says so. */
function Anchor({ href, newTab, external, prefetch, children, ...rest }: AnchorProps) {
    if (newTab) {
        return (
            <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
                {children}
                <span className="ek-sr-only"> (opens in a new tab)</span>
            </a>
        );
    }
    if (external) {
        return (
            <a href={href} {...rest}>
                {children}
            </a>
        );
    }
    return (
        <Link href={href} prefetch={prefetch} {...rest}>
            {children}
        </Link>
    );
}

interface EmpLinkTarget {
    href: string;
    /** Opens a new tab, drops the referrer, and tells a screen reader so. */
    newTab?: boolean;
    /** A plain anchor, for an address outside the app (a file, a mailto, another site in the same tab). */
    external?: boolean;
    prefetch?: boolean;
    className?: string;
}

export type EmpButtonLinkProps = EmpButtonLook & EmpLinkTarget & Omit<ComponentPropsWithoutRef<'a'>, 'href' | 'target' | 'rel' | 'className'>;

/** A link drawn as a button: for an action that goes somewhere. */
export function EmpButtonLink({ variant, size, block, icon, trailingIcon, newTab = false, external = false, className, children, ...rest }: EmpButtonLinkProps) {
    return (
        <Anchor {...rest} newTab={newTab} external={external} className={cx('ek-btn', className)} {...lookProps({ variant, size, block })}>
            {icon ? <ButtonIcon>{icon}</ButtonIcon> : null}
            {children}
            {trailingIcon ? <ButtonIcon>{trailingIcon}</ButtonIcon> : null}
        </Anchor>
    );
}

export type EmpLinkProps = EmpLinkTarget &
    Omit<ComponentPropsWithoutRef<'a'>, 'href' | 'target' | 'rel' | 'className'> & {
        /** A link that stands by itself, not inside a sentence: it becomes a 44px target. */
        standalone?: boolean;
    };

/** A text link: teal and underlined, so colour is never the only sign. */
export function EmpLink({ newTab = false, external = false, standalone = false, className, children, ...rest }: EmpLinkProps) {
    return (
        <Anchor {...rest} newTab={newTab} external={external} className={cx('ek-link', className)} data-standalone={standalone ? '' : undefined}>
            {children}
        </Anchor>
    );
}

export type EmpIconButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'aria-label' | 'className'> & {
    /** The button's name: what it does, in a word or two. */
    label: string;
    icon: ReactNode;
    className?: string;
    ref?: Ref<HTMLButtonElement>;
};

/** A 44px button that holds only an icon. Its name is not optional. */
export function EmpIconButton({ label, icon, type = 'button', className, ...rest }: EmpIconButtonProps) {
    return (
        <button type={type} {...rest} className={cx('ek-icon-btn', className)} aria-label={label}>
            <ButtonIcon>{icon}</ButtonIcon>
        </button>
    );
}

export interface EmpActionsProps {
    /** Push the buttons to the far side. */
    align?: 'start' | 'end';
    /** Under 480px, give each button its own row. */
    stack?: boolean;
    className?: string;
    children: ReactNode;
}

/** A row of buttons, 12px apart, that wraps. */
export function EmpActions({ align = 'start', stack = false, className, children }: EmpActionsProps) {
    return (
        <div className={cx('ek-actions', className)} data-align={align === 'end' ? 'end' : undefined} data-stack={stack ? '' : undefined}>
            {children}
        </div>
    );
}
