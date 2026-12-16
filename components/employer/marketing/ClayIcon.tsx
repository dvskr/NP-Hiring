/**
 * The employer pages' clay icons (owner, 2026-12-12, on line icons in tinted squares: "why are these not custom
 * icons?"): one clay object per idea, made for these pages in one style, transparent and square
 * (public/illustrations/employer, 512px, sharp up to 256px).
 *
 * Decorative: each stands beside words that say the same, so its alt is empty and a screen reader skips it. It is
 * drawn at the size given and loads lazily, as everything below the opening of a page should. Server component.
 */
import Image from 'next/image';

export type EmployerIconName =
    | 'alert-email'
    | 'analytics'
    | 'closed-job-signpost'
    | 'days-live'
    | 'featured'
    | 'featured-grid'
    | 'first-in-order'
    | 'job-search'
    | 'messages'
    | 'plan'
    | 'post-pack'
    | 'price-tag'
    | 'profile-unlock'
    | 'single-post';

/** Where an icon's file is served from. */
export function employerIconSrc(name: EmployerIconName): string {
    return `/illustrations/employer/icon-${name}.webp`;
}

export interface ClayIconProps {
    readonly name: EmployerIconName;
    /** The side it is drawn at, in CSS px. */
    readonly size: number;
    readonly className?: string;
}

export function ClayIcon({ name, size, className }: ClayIconProps) {
    return (
        <Image
            src={employerIconSrc(name)}
            alt=""
            width={size}
            height={size}
            loading="lazy"
            className={className ? `emk-clay ${className}` : 'emk-clay'}
        />
    );
}
