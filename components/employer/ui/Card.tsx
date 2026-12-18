/**
 * Surfaces of the employer UI kit. Server components (no script).
 *
 * EmpCard is the site's white clay card (components/ui/white-clay.ts): white,
 * a large radius, a hairline and one soft shadow under it.
 *
 *   <EmpCard as="section" aria-labelledby={titleId}>
 *     <EmpCardHeader title="Outpatient Family NP" titleId={titleId} trailing={<EmpStatusPill status="live" />} />
 *     ...
 *   </EmpCard>
 *
 * EmpPanel is a tinted block with a full 1px border, for a part of a card
 * that needs setting apart. One level of card only: a card inside a card
 * lies flat, so use a panel there.
 *
 * A dialog opens outside the page's zone. Give its card `zone`, and the parts
 * inside it work as they do on the page.
 */
import type { ReactNode } from 'react';
import { WHITE_CLAY_CLASS } from '@/components/ui/white-clay';
import { cx } from './cx';
import { EMP_ZONE_CLASS } from './EmpZone';
import type { EmpTone } from './types';

export interface EmpCardProps {
    as?: 'div' | 'section' | 'article' | 'li' | 'aside';
    /** 24px (16px on a phone) unless told: `sm` is 16px, `none` leaves the padding to the content. */
    pad?: 'md' | 'sm' | 'none';
    /** Makes the card a zone itself, for a card that opens in a dialog. */
    zone?: boolean;
    className?: string;
    id?: string;
    'aria-label'?: string;
    'aria-labelledby'?: string;
    children: ReactNode;
}

export function EmpCard({ as: Tag = 'div', pad = 'md', zone = false, className, children, ...rest }: EmpCardProps) {
    return (
        <Tag {...rest} className={cx(zone && EMP_ZONE_CLASS, WHITE_CLAY_CLASS, 'ek-card', className)} data-pad={pad === 'md' ? undefined : pad}>
            {children}
        </Tag>
    );
}

export interface EmpCardHeaderProps {
    title: ReactNode;
    /** A small line over the title: a date, a kind. */
    eyebrow?: ReactNode;
    /** A small line under the title. */
    detail?: ReactNode;
    /** What sits across from the title: a status pill, a small control. */
    trailing?: ReactNode;
    /** The title's heading level. An h3 unless the card stands under an h1 directly. */
    titleAs?: 'h2' | 'h3' | 'h4';
    titleId?: string;
    className?: string;
}

/** A card's first row: a real heading that wraps, and room across from it. */
export function EmpCardHeader({ title, eyebrow, detail, trailing, titleAs: Title = 'h3', titleId, className }: EmpCardHeaderProps) {
    return (
        <div className={cx('ek-card-head', className)}>
            <div className="ek-card-head-text">
                {eyebrow ? <p className="ek-eyebrow">{eyebrow}</p> : null}
                <Title id={titleId} className="ek-title">
                    {title}
                </Title>
                {detail ? <p className="ek-small ek-muted">{detail}</p> : null}
            </div>
            {trailing ? <div className="ek-card-head-trailing">{trailing}</div> : null}
        </div>
    );
}

export interface EmpPanelProps {
    tone?: EmpTone;
    as?: 'div' | 'section' | 'aside';
    className?: string;
    id?: string;
    'aria-label'?: string;
    'aria-labelledby'?: string;
    children: ReactNode;
}

export function EmpPanel({ tone = 'neutral', as: Tag = 'div', className, children, ...rest }: EmpPanelProps) {
    return (
        <Tag {...rest} className={cx('ek-panel', className)} data-tone={tone}>
            {children}
        </Tag>
    );
}
