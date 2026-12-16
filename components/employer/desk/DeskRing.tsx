/**
 * The ring that counts: one drawing for every figure an employer screen shows as a ring (desk.css .dk-ring). One
 * size (64px), one stroke (6px), one gap between segments, whatever the screen.
 *
 *   DeskGauge       an allowance (profile unlocks, messages to candidates, plan slots): one segment per unlock or
 *                   message while it is short enough to count, else one arc; the number left in the middle and the
 *                   words beside it ("22 of 25 unlocks left"). Its figures are the talent pool's rule
 *                   (search/workspace.ts gaugeFigures), so every screen counts the same way. A meter for a screen
 *                   reader, its words the value.
 *   DeskDial        a count (applicants waiting, unread replies): the number in the middle, the ring filled by the
 *                   share the count is of a whole, or full when there is no whole.
 *   DeskStepsRing   a checklist's progress: one segment per step, the done ones filled; the page's progress bar.
 *   DeskRingFace    the ring alone, for a scene that draws its own (the dashboard's sample).
 *
 * The figures come from records only; the ring draws them, nothing more. Server components (no script).
 */
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { gaugeFigures } from './tokens';

const SIZE = 64;
const STROKE = 6;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** The gap between two segments, in pixels along the ring. */
const SEGMENT_GAP = 2.2;

export type DeskRingTone = 'apricot' | 'mint' | 'cream';
/** On the band (glass track, light fill) or on paper (sand track, teal or apricot fill). */
export type DeskRingSurface = 'stage' | 'paper';

function Segments({ count, on }: { count: number; on: number }) {
    const length = CIRCUMFERENCE / count;
    const dash = Math.max(0.6, length - SEGMENT_GAP);
    return (
        <>
            {Array.from({ length: count }, (_, i) => (
                <circle
                    key={i}
                    className="dk-ring-seg"
                    data-on={i < on ? 'true' : 'false'}
                    style={{ '--s': i } as CSSProperties}
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={RADIUS}
                    strokeWidth={STROKE}
                    strokeDasharray={`${dash} ${CIRCUMFERENCE}`}
                    transform={`rotate(${-90 + (360 / count) * i} ${SIZE / 2} ${SIZE / 2})`}
                />
            ))}
        </>
    );
}

function Arc({ fraction }: { fraction: number }) {
    const clamped = Math.max(0, Math.min(1, fraction));
    return (
        <>
            <circle className="dk-ring-track" cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} strokeWidth={STROKE} />
            {clamped > 0 ? (
                <circle
                    className="dk-ring-arc"
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={RADIUS}
                    strokeWidth={STROKE}
                    strokeDasharray={CIRCUMFERENCE}
                    strokeDashoffset={CIRCUMFERENCE * (1 - clamped)}
                    transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                />
            ) : null}
        </>
    );
}

export interface DeskRingFaceProps {
    tone: DeskRingTone;
    surface?: DeskRingSurface;
    /** The figure in the middle; null draws the ring alone. */
    figure: ReactNode;
    /** Segments while a short allowance is counted, else an arc of this fraction. */
    segments?: { count: number; on: number } | null;
    fraction?: number;
    empty?: boolean;
    quiet?: boolean;
    /** A meter's accessible value, or nothing: the words beside the ring then carry it. */
    meter?: { label: string; valueText: string; now: number; max: number } | null;
    /** The ring's place in its row, for the entrance's stagger. */
    index?: number;
}

export function DeskRingFace({ tone, surface = 'stage', figure, segments = null, fraction = 0, empty = false, quiet = false, meter = null, index }: DeskRingFaceProps) {
    const a11y = meter
        ? { role: 'meter', 'aria-label': meter.label, 'aria-valuetext': meter.valueText, 'aria-valuemin': 0, 'aria-valuemax': meter.max, 'aria-valuenow': meter.now }
        : { 'aria-hidden': true };
    return (
        <span
            className="dk-ring"
            data-tone={tone}
            data-surface={surface === 'paper' ? 'paper' : undefined}
            data-empty={empty ? 'true' : undefined}
            data-quiet={quiet ? 'true' : undefined}
            style={index !== undefined ? ({ '--i': index } as CSSProperties) : undefined}
            {...a11y}
        >
            <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} aria-hidden="true" focusable="false">
                {segments ? <Segments count={segments.count} on={segments.on} /> : <Arc fraction={fraction} />}
            </svg>
            {figure !== null ? (
                // Keyed by its value, so a figure that changes rolls in again.
                <span className="dk-ring-num" key={String(figure)} aria-hidden="true">
                    {figure}
                </span>
            ) : null}
        </span>
    );
}

export interface DeskGaugeProps {
    /** What is counted: "Profile unlocks". */
    label: string;
    used: number;
    /** Null or below zero: no limit. Zero: nothing to show, and the gauge draws nothing. */
    limit: number | null;
    tone: DeskRingTone;
    surface?: DeskRingSurface;
    /** The words for what is left: "22 of 25 unlocks left". */
    leftLine: (left: number, limit: number) => string;
    /** With no limit: the figure in the ring and the words ("∞", "No limit"; or the count used). */
    noLimit?: { figure: ReactNode; line: string };
    /** Where the allowance is spent: the label becomes its link. */
    href?: string;
    /** Beside the ring (a console) or over its words (the dashboard's instruments). */
    layout?: 'row' | 'stack';
    /** A list item when the gauges are a list. */
    as?: 'div' | 'li';
    index?: number;
}

/** An allowance as a ring; nothing when there is none to show (a limit of 0). */
export function DeskGauge({ label, used, limit, tone, surface = 'stage', leftLine, noLimit = { figure: '∞', line: 'No limit' }, href, layout = 'row', as = 'div', index = 0 }: DeskGaugeProps) {
    const figures = gaugeFigures({ used, limit: limit === null ? -1 : limit });
    if (!figures) return null;
    const counted = !figures.unlimited && figures.left !== null && figures.limit !== null;
    const left = figures.left ?? 0;
    const words = counted ? leftLine(left, figures.limit as number) : noLimit.line;
    const Tag = as;
    return (
        <Tag className="dk-gauge" data-layout={layout} data-surface={surface === 'paper' ? 'paper' : undefined} style={{ '--i': index } as CSSProperties}>
            <DeskRingFace
                tone={tone}
                surface={surface}
                figure={counted ? left : noLimit.figure}
                segments={counted && figures.segments ? { count: figures.segments, on: left } : null}
                fraction={figures.fraction}
                empty={counted && left === 0}
                meter={counted ? { label, valueText: words, now: left, max: figures.limit as number } : null}
                index={index}
            />
            <span className="dk-gauge-words">
                {href ? (
                    <Link href={href} className="dk-stage-link dk-gauge-label">
                        {label}
                    </Link>
                ) : (
                    <span className="dk-gauge-label">{label}</span>
                )}
                {/* A real space: the name and the figure are two phrases to a reader and to a copy. */}
                {' '}
                <span className="dk-gauge-line">{words}</span>
            </span>
        </Tag>
    );
}

export interface DeskDialProps {
    label: string;
    /** The count, or null when it is not known (the ring then stands empty, with no figure). */
    value: number | null;
    /** The share of a whole the count is (waiting of all applications), else a full ring. */
    fraction?: number;
    tone: DeskRingTone;
    line: string;
    /** The way to the page where the count is worked through. */
    action?: ReactNode;
    index?: number;
}

/** A count as a ring, in the instruments' stacked layout. A list item: the instruments are a list. */
export function DeskDial({ label, value, fraction, tone, line, action, index = 0 }: DeskDialProps) {
    const quiet = value === 0 || value === null;
    return (
        <li className="dk-gauge" data-layout="stack" style={{ '--i': index } as CSSProperties}>
            <DeskRingFace tone={tone} figure={value} fraction={value === null ? 0 : fraction ?? (value > 0 ? 1 : 0)} quiet={quiet} index={index} />
            <span className="dk-gauge-words">
                <span className="dk-gauge-label">{label}</span>{' '}
                <span className="dk-gauge-line">{line}</span>{' '}
                {action}
            </span>
        </li>
    );
}

export interface DeskStepsRingProps {
    done: number;
    total: number;
    /** Said with the count: "1 of 3 steps done". */
    valueText: string;
    /** What the bar measures, for a screen reader. */
    label: string;
}

/** A checklist's progress as a ring of steps, on paper; nothing without counted steps. */
export function DeskStepsRing({ done, total, valueText, label }: DeskStepsRingProps) {
    if (total < 1) return null;
    const now = Math.max(0, Math.min(total, done));
    return (
        <span
            className="dk-ring"
            data-size="steps"
            data-surface="paper"
            data-tone="mint"
            role="progressbar"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={now}
            aria-valuetext={valueText}
            data-complete={now === total ? 'true' : undefined}
        >
            <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" focusable="false">
                <Segments count={total} on={now} />
            </svg>
            <span className="dk-ring-steps" aria-hidden="true">
                <span className="dk-ring-steps-done">{now}</span>{' '}
                <span className="dk-ring-steps-of">of {total} done</span>
            </span>
        </span>
    );
}
