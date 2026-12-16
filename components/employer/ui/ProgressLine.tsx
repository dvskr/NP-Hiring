/**
 * Progress through a short list of steps: a 10px bar and its count beside it
 * as words. Server component (no script).
 *
 *   <EmpProgressLine label="Post checklist" done={1} total={3} />
 *
 * prints "1 of 3 steps done". The bar is a real progressbar for a screen
 * reader, named by `label`; the words carry the same count for everyone, so
 * the bar's colour never has to. With nothing to count it prints nothing.
 */
import type { CSSProperties } from 'react';
import { cx } from './cx';

/** A count as a whole number that is never negative. */
export function wholeCount(value: number): number {
    return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

/** The fill of a bar, `now` out of `max`. The stylesheet reads how full it is from --ek-p (0 to 1). */
export function BarFill({ now, max }: { now: number; max: number }) {
    const full = max > 0 ? Math.min(1, Math.max(0, now / max)) : 0;
    const place = { '--ek-p': Math.round(full * 10000) / 10000 } as CSSProperties;
    return <span className="ek-bar-fill" style={place} />;
}

export interface EmpProgressLineProps {
    /** What the bar measures, for a screen reader: "Post checklist". */
    label: string;
    done: number;
    total: number;
    /** What is being counted. "steps" unless told. */
    unit?: string;
    className?: string;
}

export function EmpProgressLine({ label, done, total, unit = 'steps', className }: EmpProgressLineProps) {
    const max = wholeCount(total);
    if (max < 1) return null;
    const now = Math.min(max, wholeCount(done));
    return (
        <div className={cx('ek-progress', className)}>
            <div className="ek-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={now}>
                <BarFill now={now} max={max} />
            </div>
            <p className="ek-progress-text ek-num">
                {now} of {max} {unit} done
            </p>
        </div>
    );
}
