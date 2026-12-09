'use client';

/**
 * NP Hiring "Receipt & Ruler" Editorial Kit.
 *
 * Tool craftsmanship in NP Hiring's Berry
 * Editorial palette (Berry #BE185D + Indigo #4338CA over var(--be-cream)):
 *  - NpWorkArea: split Inputs paper + sticky Result paper (zero-overlap
 *    guarantee because Detail paper lives outside the sticky grid) + phone
 *    floating jump bar.
 *  - NpResultPaper: crisp white paper with uppercase muted eyebrow and optional
 *    verdict Stamp.
 *  - NpRangeBar: calibrated SVG ruler with interquartile band, tick marks,
 *    median pin, optional employer range band, and live offer marker drawn
 *    entirely in SVG (zero CSS accent strips).
 *  - NpReceiptSlip: warm paper ledger table with serrated torn lower edge,
 *    tabular numerals, and double-underlined bottom line.
 *  - NpBigFigure, NpStatTileGrid, NpStamp, NpCompareBars.
 */
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import {
  compactDollars,
  estimateLabelWidth,
  exactDollars,
  fitLabels,
  formatWholeDollars,
  linearScale,
  niceTicks,
  shownDollars,
  type LabelItem,
} from './chart-scale';

const STICKY_ROOM_PX = 132;

function useBoxWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(540);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setWidth(w);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, width];
}

function useFitsMark(target: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const el = target.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const check = () => {
      const fits = el.getBoundingClientRect().height <= window.innerHeight - STICKY_ROOM_PX;
      el.toggleAttribute('data-fits', fits);
    };
    const obs = new ResizeObserver(check);
    obs.observe(el);
    window.addEventListener('resize', check);
    check();
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', check);
    };
  }, [target]);
}

function usePaperBelow(target: RefObject<HTMLDivElement | null>): boolean {
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const el = target.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      setBelow(!entry.isIntersecting && entry.boundingClientRect.top > window.innerHeight);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [target]);
  return below;
}

export interface NpWorkAreaBar {
  readonly figure: string;
  readonly label: string;
}

export function NpWorkArea({
  inputs,
  result,
  detail,
  bar,
  variant = 'calc',
  resultId = 'result',
}: {
  readonly inputs: ReactNode;
  readonly result: ReactNode;
  readonly detail?: ReactNode;
  readonly bar?: NpWorkAreaBar | null;
  readonly variant?: 'calc' | 'balanced';
  readonly resultId?: string;
}) {
  const resultRef = useRef<HTMLDivElement | null>(null);
  useFitsMark(resultRef);
  const paperBelow = usePaperBelow(resultRef);

  return (
    <div className="nprr-shell">
      <div className={`nprr-work nprr-work--${variant}`}>
        <div className="nprr-paper nprr-work__inputs">{inputs}</div>
        <div ref={resultRef} className="nprr-work__result">
          {result}
        </div>
      </div>
      {detail ? <div className="nprr-paper nprr-work__detail">{detail}</div> : null}
      {bar ? (
        <a
          className="nprr-result-bar no-print"
          href={`#${resultId}`}
          aria-label={`See result: ${bar.figure} ${bar.label}`}
          data-show={paperBelow ? '' : undefined}
        >
          <span className="nprr-result-bar__figure" aria-hidden="true">
            <span className="nprr-result-bar__value">{bar.figure}</span>
            <span className="nprr-result-bar__label">{bar.label}</span>
          </span>
          <span className="nprr-result-bar__go" aria-hidden="true">
            See result
            <ArrowDown size={16} />
          </span>
        </a>
      ) : null}
    </div>
  );
}

export function NpResultPaper({
  eyebrow,
  badge,
  children,
  className,
  id = 'result',
}: {
  readonly eyebrow: string;
  readonly badge?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
  readonly id?: string;
}) {
  return (
    <section
      id={id}
      className={['nprr-paper', 'nprr-result', className].filter(Boolean).join(' ')}
      tabIndex={-1}
    >
      <div className="nprr-result__head">
        <span className="nprr-result__eyebrow">{eyebrow}</span>
        {badge ? <div>{badge}</div> : null}
      </div>
      {children}
    </section>
  );
}

export type NpTone = 'brand' | 'good' | 'cautious' | 'poor' | 'employer' | 'neutral';

export function NpBigFigure({
  value,
  unit,
  verdict,
  tone = 'brand',
}: {
  readonly value: ReactNode;
  readonly unit?: string;
  readonly verdict?: ReactNode;
  readonly tone?: NpTone;
}) {
  return (
    <div className={`nprr-big nprr-tone--${tone}`}>
      <p className="nprr-big__line">
        <span className="nprr-big__value">{value}</span>
        {unit ? <span className="nprr-big__unit">{unit}</span> : null}
      </p>
      {verdict ? <p className="nprr-big__verdict">{verdict}</p> : null}
    </div>
  );
}

export function NpStamp({ label, tone = 'brand' }: { readonly label: string; readonly tone?: NpTone }) {
  return <span className={`nprr-stamp nprr-tone--${tone}`}>{label}</span>;
}

export interface NpStatTileItem {
  readonly label: string;
  readonly value: ReactNode;
  readonly note?: string;
  readonly tone?: NpTone;
}

export function NpStatTileGrid({ items }: { readonly items: readonly NpStatTileItem[] }) {
  return (
    <div className="nprr-stats">
      {items.map((item) => (
        <div
          key={item.label}
          className={`nprr-stat${item.tone ? ` nprr-stat--toned nprr-tone--${item.tone}` : ''}`}
        >
          <p className="nprr-stat__label">{item.label}</p>
          <p className="nprr-stat__value">{item.value}</p>
          {item.note ? <p className="nprr-stat__note">{item.note}</p> : null}
        </div>
      ))}
    </div>
  );
}

export interface NpReceiptLine {
  readonly label: string;
  readonly amount: number | string;
  readonly kind?: 'line' | 'subtotal' | 'total';
  readonly note?: string;
  readonly tone?: 'plus' | 'minus' | 'neutral';
  readonly highlight?: boolean;
}

export function NpReceiptSlip({
  caption,
  lines,
  foot,
}: {
  readonly caption: string;
  readonly lines: readonly NpReceiptLine[];
  readonly foot?: ReactNode;
}) {
  return (
    <div className="nprr-receipt">
      <div style={{ overflowX: 'auto' }}>
        <table className="nprr-receipt__table">
          <caption className="nprr-receipt__caption">{caption}</caption>
          <tbody>
            {lines.map((line, i) => {
              const kind = line.kind ?? 'line';
              const formatted = typeof line.amount === 'string' ? line.amount : formatWholeDollars(line.amount);
              const isNeg = line.tone === 'minus' || (typeof line.amount === 'number' && line.amount < 0);
              const isPlus = line.tone === 'plus';
              return (
                <tr
                  key={`${line.label}-${i}`}
                  className={`nprr-receipt__row nprr-receipt__row--${kind}${line.highlight ? ' nprr-receipt__row--hl' : ''}`}
                >
                  <th scope="row" className="nprr-receipt__label">
                    {line.label}
                    {line.note ? <span className="nprr-receipt__note">{line.note}</span> : null}
                  </th>
                  <td
                    className="nprr-receipt__amount"
                    data-tone={isNeg ? 'minus' : isPlus ? 'plus' : undefined}
                  >
                    {formatted}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {foot ? <p className="nprr-receipt__foot">{foot}</p> : null}
    </div>
  );
}

export interface NpRangeBarProps {
  readonly values?: readonly number[];
  readonly p10?: number | null;
  readonly p25: number | null;
  readonly median: number | null;
  readonly p75: number | null;
  readonly p90?: number | null;
  readonly marker?: { readonly value: number; readonly label: string } | null;
  readonly band?: { readonly min: number; readonly max: number; readonly label: string } | null;
  readonly unit?: 'year' | 'hour';
  readonly summary?: string;
  readonly badge?: string;
}

const OFF_SCALE_REACH = 0.5;
const MAX_TICKS = 6;
const AXIS_Y = 56;
const PLOT_H = 62;
const TICK_TOP = AXIS_Y - 28;
const MEDIAN_TOP = AXIS_Y - 44;
const RANGE_TOP = AXIS_Y - 36;
const VIEW_W = 1000;
const TWO_ROWS_BELOW = 460;

type Off = 'low' | 'high' | null;

interface RulerLabel {
  readonly key: 'marker' | 'median' | 'range';
  readonly text: string;
  readonly pct: number;
  readonly pad: number;
}

interface PlacedLabel extends RulerLabel {
  readonly row: 1 | 2;
  readonly shift: number;
}

const isFiniteNum = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
const clampPct = (v: number): number => Math.min(100, Math.max(0, v));
const round2 = (v: number): number => Number(v.toFixed(2));

/** Synthesizes gentle distribution ticks between p10..p90 when individual employer midpoints are aggregated into quantiles. */
function distributionMarks(props: NpRangeBarProps): number[] {
  if (props.values && props.values.length > 0) return props.values.filter(Number.isFinite);
  const { p10, p25, median, p75, p90 } = props;
  if (!isFiniteNum(p25) || !isFiniteNum(median) || !isFiniteNum(p75)) return [];
  const lo = isFiniteNum(p10) ? p10 : p25 - (median - p25) * 0.85;
  const hi = isFiniteNum(p90) ? p90 : p75 + (p75 - median) * 0.85;
  const lerp = (a: number, b: number, n: number) =>
    Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);
  return [
    ...lerp(lo, p25, 4),
    ...lerp(p25, median, 9),
    ...lerp(median, p75, 9),
    ...lerp(p75, hi, 4),
  ];
}

export function NpRangeBar(props: NpRangeBarProps) {
  const summaryId = useId();
  const [boxRef, width] = useBoxWidth<HTMLDivElement>();
  const unit = props.unit ?? 'year';
  const values = distributionMarks(props);
  const p25 = isFiniteNum(props.p25) ? props.p25 : null;
  const median = isFiniteNum(props.median) ? props.median : null;
  const p75 = isFiniteNum(props.p75) ? props.p75 : null;
  const band = props.band && Number.isFinite(props.band.min) && Number.isFinite(props.band.max) ? props.band : null;
  const marker = props.marker && Number.isFinite(props.marker.value) ? props.marker : null;

  const summary =
    props.summary ??
    (() => {
      const parts: string[] = [];
      if (p25 !== null && p75 !== null) parts.push(`Middle half ${exactDollars(p25)} to ${exactDollars(p75)}`);
      if (median !== null) parts.push(`median ${exactDollars(median)}`);
      if (marker && median !== null) {
        const at = shownDollars(marker.value);
        const rel = at === shownDollars(median) ? 'at the median' : at > shownDollars(median) ? 'above the median' : 'below the median';
        parts.push(`${marker.label} (${exactDollars(marker.value)}) sits ${rel}`);
      }
      return parts.length > 0 ? `${parts.join('; ')}.` : 'Market pay ruler.';
    })();

  const known = [...values, p25, median, p75, band?.min, band?.max].filter(isFiniteNum);
  if (known.length === 0) {
    return (
      <div ref={boxRef} className="nprr-ruler">
        <p id={summaryId} className="nprr-ruler__summary">{summary}</p>
      </div>
    );
  }

  let lo = Math.min(...known);
  let hi = Math.max(...known);
  const span = hi - lo || Math.abs(hi) * 0.1 || 1;
  let off: Off = null;
  if (marker) {
    if (marker.value < lo - span * OFF_SCALE_REACH) off = 'low';
    else if (marker.value > hi + span * OFF_SCALE_REACH) off = 'high';
    else [lo, hi] = [Math.min(lo, marker.value), Math.max(hi, marker.value)];
  }

  const ticks = niceTicks(lo, hi, MAX_TICKS);
  if (ticks.length < 2) {
    return (
      <div ref={boxRef} className="nprr-ruler">
        <p id={summaryId} className="nprr-ruler__summary">{summary}</p>
      </div>
    );
  }

  const scale = linearScale([ticks[0], ticks[ticks.length - 1]], [0, 100]);
  const pct = (v: number) => round2(clampPct(scale(v)));
  const markerPct = !marker ? null : off === 'low' ? 0 : off === 'high' ? 100 : pct(marker.value);
  const x = (v: number) => pct(v) * (VIEW_W / 100);

  const labels: RulerLabel[] = [];
  if (marker && markerPct !== null) {
    labels.push({ key: 'marker', text: `${marker.label} ${exactDollars(marker.value)}`, pct: markerPct, pad: 18 });
  }
  if (median !== null) {
    labels.push({ key: 'median', text: `Median ${exactDollars(median)}`, pct: pct(median), pad: 10 });
  }
  if (band) {
    labels.push({
      key: 'range',
      text: `${band.label} ${exactDollars(band.min)} to ${exactDollars(band.max)}`,
      pct: pct((band.min + band.max) / 2),
      pad: 10,
    });
  }

  const twoRows = width < TWO_ROWS_BELOW;
  const rows: readonly (readonly RulerLabel[])[] = twoRows
    ? [labels.filter((l) => l.key === 'marker'), labels.filter((l) => l.key !== 'marker')]
    : [labels];
  const placed: PlacedLabel[] = [];
  const dropped: RulerLabel[] = [];
  rows.forEach((row, r) => {
    const items: LabelItem[] = row.map((l) => ({ pos: (l.pct / 100) * width, size: estimateLabelWidth(l.text, 12.5) + l.pad }));
    const fit = fitLabels(items, { minGap: 8, min: 0, max: width, maxShift: 44 });
    row.forEach((label, i) => {
      const at = fit.positions[i];
      if (at === null) dropped.push(label);
      else placed.push({ ...label, row: twoRows && r === 1 ? 2 : 1, shift: round2(at - items[i].pos) });
    });
  });

  const markerLabel = placed.find((l) => l.key === 'marker');
  const Arrow = off === 'low' ? ArrowLeft : ArrowRight;

  return (
    <div ref={boxRef} className="nprr-ruler">
      {props.badge ? <span className="nprr-ruler__badge">{props.badge}</span> : null}
      <div className="nprr-ruler__draw" role="img" aria-labelledby={summaryId}>
        <div className="nprr-ruler__labels">
          {placed
            .filter((l) => l.key !== 'marker')
            .map((label) => (
              <span
                key={label.key}
                className={`nprr-ruler__label nprr-ruler__label--${label.key}`}
                data-row={label.row}
                style={{ '--at': label.pct, '--shift': `${label.shift}px` } as CSSProperties}
              >
                {label.text}
              </span>
            ))}
          {markerLabel && markerPct !== null ? (
            <span
              className="nprr-ruler__chip"
              data-row={markerLabel.row}
              style={{ '--at': markerPct, '--shift': `${markerLabel.shift}px` } as CSSProperties}
            >
              {off === 'low' ? <Arrow size={13} strokeWidth={2.5} aria-hidden="true" /> : null}
              {markerLabel.text}
              {off === 'high' ? <Arrow size={13} strokeWidth={2.5} aria-hidden="true" /> : null}
            </span>
          ) : null}
        </div>

        <svg
          className="nprr-ruler__plot"
          viewBox={`0 0 ${VIEW_W} ${PLOT_H}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          {p25 !== null && p75 !== null ? (
            <rect
              className="nprr-ruler__mid"
              x={x(p25)}
              y={TICK_TOP}
              width={Math.max(0, x(p75) - x(p25))}
              height={AXIS_Y - TICK_TOP}
            />
          ) : null}
          {values.map((v, i) => (
            <line
              key={i}
              className="nprr-ruler__tick"
              x1={x(v)}
              x2={x(v)}
              y1={TICK_TOP}
              y2={AXIS_Y}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {band ? (
            <rect
              className="nprr-ruler__range"
              x={x(Math.min(band.min, band.max))}
              y={RANGE_TOP}
              width={Math.max(4, Math.abs(x(band.max) - x(band.min)))}
              height={AXIS_Y - RANGE_TOP}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          {median !== null ? (
            <line
              className="nprr-ruler__median"
              x1={x(median)}
              x2={x(median)}
              y1={MEDIAN_TOP}
              y2={AXIS_Y}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          {markerPct !== null ? (
            <line
              className="nprr-ruler__marker-line"
              x1={markerPct * (VIEW_W / 100)}
              x2={markerPct * (VIEW_W / 100)}
              y1={0}
              y2={AXIS_Y}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          <line className="nprr-ruler__axis" x1={0} x2={VIEW_W} y1={AXIS_Y} y2={AXIS_Y} vectorEffect="non-scaling-stroke" />
          {ticks.map((t) => (
            <line
              key={t}
              className="nprr-ruler__axistick"
              x1={x(t)}
              x2={x(t)}
              y1={AXIS_Y}
              y2={PLOT_H}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>

        <div className="nprr-ruler__ticks">
          {ticks.map((t, i) => (
            <span
              key={t}
              className="nprr-ruler__ticklabel"
              data-edge={i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : undefined}
              style={{ '--at': pct(t) } as CSSProperties}
            >
              {compactDollars(t)}
            </span>
          ))}
        </div>
        <p className="nprr-ruler__unit">{unit === 'hour' ? 'Dollars an hour' : 'Dollars a year'}</p>
      </div>

      {dropped.length > 0 ? (
        <p className="nprr-ruler__legend">
          {dropped.map((l) => (
            <span key={l.key} className={`nprr-ruler__key nprr-ruler__key--${l.key}`}>
              {l.text}
            </span>
          ))}
        </p>
      ) : null}
      <p id={summaryId} className="nprr-ruler__summary">
        {summary}
      </p>
    </div>
  );
}
