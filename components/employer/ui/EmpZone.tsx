/**
 * The employer zone: the element every part of the employer UI kit must sit
 * inside. It carries the kit's tokens (the class `emp`, see employer.css) and
 * loads the kit's two sheets and the site's white clay card rules, once.
 *
 * The zone itself draws nothing and sets nothing but tokens, so wrapping a
 * page in it changes nothing until the page uses a part. app/employer and
 * app/post-job wrap their pages in their layouts; a page outside both wraps
 * itself:
 *
 *   <EmpZone>
 *     <EmpPage>...</EmpPage>
 *   </EmpZone>
 *
 * A dialog opens in a portal, outside the page's zone. Make the dialog's card
 * a zone itself with `<EmpCard zone>`, or give any element EMP_ZONE_CLASS.
 */
import type { ReactNode } from 'react';
import { WHITE_CLAY_CSS, WHITE_CLAY_STYLE_HREF } from '@/components/ui/white-clay';
import { cx } from './cx';
import './employer.css';
import './employer-parts.css';

/** The class that makes an element a zone. */
export const EMP_ZONE_CLASS = 'emp';

export interface EmpZoneProps {
    /** The zone's element. A div unless the page needs another. */
    as?: 'div' | 'section' | 'article' | 'aside';
    className?: string;
    id?: string;
    children: ReactNode;
}

export function EmpZone({ as: Tag = 'div', className, id, children }: EmpZoneProps) {
    return (
        <>
            {/* React hoists this and keeps one copy, however many zones a page holds. */}
            <style href={WHITE_CLAY_STYLE_HREF} precedence="default">
                {WHITE_CLAY_CSS}
            </style>
            <Tag id={id} className={cx(EMP_ZONE_CLASS, className)}>
                {children}
            </Tag>
        </>
    );
}
