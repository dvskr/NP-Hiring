/**
 * Loading, in the shape of what is coming: still blocks for the eye and one
 * status line for a screen reader. Server components (no script).
 *
 *   <EmpSkeletonRows label="Loading applicants" rows={4} />
 *   <EmpSkeletonCards label="Loading your posts" />
 *
 *   <EmpSkeleton label="Loading analytics">
 *     <EmpSkeletonBlock shape="line" width="40%" />
 *     <EmpSkeletonBlock height={180} />
 *   </EmpSkeleton>
 *
 * Give the shapes the layout and height of the content, so nothing jumps when
 * it arrives. The shapes do not move: nothing in the zone loops. A load that
 * fails is an EmpNotice with a retry, never a skeleton left standing and
 * never an empty list.
 */
import type { CSSProperties, ReactNode } from 'react';
import { EmpCard } from './Card';
import { cx } from './cx';

export interface EmpSkeletonProps {
    /** What is loading, for a screen reader: "Loading applicants". */
    label: string;
    className?: string;
    /** The shapes. */
    children: ReactNode;
}

export function EmpSkeleton({ label, className, children }: EmpSkeletonProps) {
    return (
        <div className={cx('ek-skeleton', className)}>
            <div className="ek-skeleton-shapes" aria-hidden="true">
                {children}
            </div>
            {/* Outside the hidden shapes, or nobody would hear it. */}
            <span className="ek-sr-only" role="status">
                {label}
            </span>
        </div>
    );
}

export type EmpSkeletonShape = 'block' | 'line' | 'circle' | 'pill';

export interface EmpSkeletonBlockProps {
    /** `line` is a line of text, `circle` a picture, `pill` a button or a pill, `block` anything else. */
    shape?: EmpSkeletonShape;
    /** A number is pixels; a string is any CSS length ("60%"). */
    width?: number | string;
    height?: number | string;
    className?: string;
}

export function EmpSkeletonBlock({ shape = 'block', width, height, className }: EmpSkeletonBlockProps) {
    const size: CSSProperties | undefined = width === undefined && height === undefined ? undefined : { width, height };
    return <span className={cx('ek-bone', className)} data-shape={shape} style={size} />;
}

/** How many shapes a preset draws: a whole number from 0 to 12. */
function howMany(value: number): number {
    return Number.isFinite(value) ? Math.min(12, Math.max(0, Math.floor(value))) : 0;
}

export interface EmpSkeletonRowsProps {
    label: string;
    /** Three unless told. */
    rows?: number;
    className?: string;
}

/** A list on its way: rows with a picture and two lines each. */
export function EmpSkeletonRows({ label, rows = 3, className }: EmpSkeletonRowsProps) {
    return (
        <EmpSkeleton label={label} className={className}>
            {Array.from({ length: howMany(rows) }, (_, index) => (
                <div key={index} className="ek-bone-row">
                    <EmpSkeletonBlock shape="circle" width={40} height={40} />
                    <div className="ek-bone-lines">
                        <EmpSkeletonBlock shape="line" width="45%" />
                        <EmpSkeletonBlock shape="line" width="70%" />
                    </div>
                </div>
            ))}
        </EmpSkeleton>
    );
}

export interface EmpSkeletonCardsProps {
    label: string;
    /** Two unless told. */
    cards?: number;
    className?: string;
}

/** Cards on their way: a title, two lines and a button each. */
export function EmpSkeletonCards({ label, cards = 2, className }: EmpSkeletonCardsProps) {
    return (
        <EmpSkeleton label={label} className={className}>
            {Array.from({ length: howMany(cards) }, (_, index) => (
                <EmpCard key={index}>
                    <div className="ek-stack">
                        <EmpSkeletonBlock shape="line" width="40%" />
                        <EmpSkeletonBlock shape="line" width="85%" />
                        <EmpSkeletonBlock shape="line" width="60%" />
                        <EmpSkeletonBlock shape="pill" width={140} height={44} />
                    </div>
                </EmpCard>
            ))}
        </EmpSkeleton>
    );
}
