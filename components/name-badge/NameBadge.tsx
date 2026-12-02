import './name-badge.css';

/**
 * The name badge sticker of design A, "Hello, my name is" (owner's choice,
 * 2026-12-01): a berry card with HELLO and a small line on top, a white panel
 * in the middle and a plain berry strip at the foot, square corners, an
 * oxblood edge and a hard offset shadow, the home page's flat language.
 *
 * The sign in, sign up, forgot and reset password forms sit in its white
 * panel (components/auth/AuthLayout.tsx); the 404 page writes 404 there
 * (app/not-found.tsx). The words on top repeat what the page's heading says,
 * so they are hidden from assistive technology. Styles: name-badge.css.
 */
interface NameBadgeProps {
    /** The small words under HELLO: "Welcome back", "My name is". */
    kicker: string;
    children: React.ReactNode;
    /** A size or placement class from name-badge.css. */
    className?: string;
    /** The panel's own class (the 404 badge sets its number in it). */
    panelClassName?: string;
    /** The 404 badge is one picture to a screen reader: role="img" with a label. */
    role?: 'img';
    'aria-label'?: string;
}

export default function NameBadge({ kicker, children, className, panelClassName, role, 'aria-label': ariaLabel }: NameBadgeProps) {
    return (
        <div className={className ? `nb-badge ${className}` : 'nb-badge'} role={role} aria-label={ariaLabel}>
            <div className="nb-badge__top" aria-hidden="true">
                <span className="nb-badge__hello">Hello</span>
                <span className="nb-badge__kicker">{kicker}</span>
            </div>
            <div className={panelClassName ? `nb-badge__panel ${panelClassName}` : 'nb-badge__panel'}>{children}</div>
            <div className="nb-badge__foot" aria-hidden="true" />
        </div>
    );
}
