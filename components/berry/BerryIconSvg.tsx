import type { ReactNode } from 'react';

interface BerryIconSvgProps {
    /** One drawing from components/berry/icons/. */
    children: ReactNode;
    /** Width and height in CSS pixels. The drawings are made for 40 to 120. */
    size?: number;
    className?: string;
    /** Give a title only when the icon stands alone, with no words beside it. */
    title?: string;
}

/**
 * The frame every icon of the site's own "ink and wash" family is shown in.
 *
 * A client component ('use client') imports this frame and the one drawing it
 * needs, so its bundle carries that drawing and not the whole family:
 *
 *   import BerryIconSvg from '@/components/berry/BerryIconSvg';
 *   import { bell } from '@/components/berry/icons/core';
 *   <BerryIconSvg size={72}>{bell}</BerryIconSvg>
 *
 * A server component can use BerryIcon instead, which looks a drawing up by
 * name (tests/regressions/berry-icons.test.ts keeps client files off it).
 *
 * Colours come from the --bi-* variables (app/globals.css), so the element
 * holding the icon can re-theme it, for example a white wash on a tinted
 * tile: style={{ '--bi-wash': '#FFFFFF' }}.
 */
export default function BerryIconSvg({ children, size = 64, className, title }: BerryIconSvgProps) {
    return (
        <svg
            className={className ? `bi ${className}` : 'bi'}
            width={size}
            height={size}
            viewBox="0 0 64 64"
            role={title ? 'img' : undefined}
            aria-hidden={title ? undefined : true}
            focusable="false"
        >
            {title ? <title>{title}</title> : null}
            {children}
        </svg>
    );
}
