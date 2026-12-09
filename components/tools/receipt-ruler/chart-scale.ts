/**
 * Pure scale, tick, money formatting, and label collision arithmetic for inline
 * SVG tool charts in NP Hiring's "Receipt & Ruler" editorial tool suite.
 */

const NICE_MANTISSAS: readonly number[] = [1, 2, 2.5, 5];
const FLAT_RANGE_PAD = 0.1;
export const MAX_TICK_COUNT = 6;
const EXPONENT_TRIES = 5;
const MAX_FIXED_DECIMALS = 100;
const SIGNIFICANT_DIGITS = 15;
const CENTS_LIMIT = 1e15;
const COVER_NOISE = 1e-6;
const WHOLE_DOLLARS_FROM = 1_000;
const SHORT_FORM = /^-?\$(\d+(?:\.\d)?)([kMB])$/;
const SUFFIX_SIZE: Readonly<Record<string, number>> = { k: 1e3, M: 1e6, B: 1e9 };
const EDGE_TOLERANCE = 1e-6;
const INTER_ADVANCE = 0.58;

export type Scale = (value: number) => number;

export function linearScale(domain: readonly [number, number], range: readonly [number, number]): Scale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0;
  if (span === 0 || !Number.isFinite(span)) {
    const middle = (r0 + r1) / 2;
    return () => middle;
  }
  const k = (r1 - r0) / span;
  return (value: number) => r0 + (value - d0) * k;
}

function decimalsFor(mantissa: number, exponent: number): number {
  return Math.max(0, -exponent + (mantissa === 2.5 ? 1 : 0));
}

function clean(value: number, decimals: number): number {
  const rounded = decimals <= MAX_FIXED_DECIMALS ? Number(value.toFixed(decimals)) : Number(value.toPrecision(SIGNIFICANT_DIGITS));
  return rounded === 0 ? 0 : rounded;
}

function widenFlat(value: number): [number, number] {
  const pad = Math.abs(value) * FLAT_RANGE_PAD;
  if (pad === 0) return [value, value + 1];
  return [value - pad, value + pad];
}

function tickBudget(count: number): number {
  if (Number.isNaN(count)) return 2;
  return Math.min(MAX_TICK_COUNT, Math.max(2, Math.floor(count)));
}

function isDrawable(ticks: readonly number[]): boolean {
  return ticks.every((tick, i) => Number.isFinite(tick) && (i === 0 || tick > ticks[i - 1]));
}

function ticksForStep(lo: number, hi: number, mantissa: number, exponent: number, most: number): number[] | null {
  const step = mantissa * 10 ** exponent;
  if (!(step > 0) || !Number.isFinite(step)) return null;
  const first = Math.floor(lo / step + 1e-9);
  const last = Math.ceil(hi / step - 1e-9);
  const n = last - first + 1;
  if (!Number.isFinite(n) || n > most || n < 2) return null;
  const decimals = decimalsFor(mantissa, exponent);
  const ticks = Array.from({ length: n }, (_, i) => clean((first + i) * step, decimals));
  const noise = step * COVER_NOISE;
  return isDrawable(ticks) && ticks[0] <= lo + noise && ticks[n - 1] >= hi - noise ? ticks : null;
}

export function niceTicks(min: number, max: number, count: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  const most = tickBudget(count);
  let [lo, hi] = min <= max ? [min, max] : [max, min];
  if (lo === hi) [lo, hi] = widenFlat(lo);
  const span = hi - lo;
  if (!Number.isFinite(hi) || !Number.isFinite(lo) || !Number.isFinite(span) || !(span > 0)) return [];
  const roughExponent = Math.floor(Math.log10(span / most));
  const startExponent = Number.isFinite(roughExponent) ? roughExponent - 1 : Math.floor(Math.log10(span)) - 2;
  for (let turn = 0; turn < EXPONENT_TRIES; turn++) {
    for (const mantissa of NICE_MANTISSAS) {
      const ticks = ticksForStep(lo, hi, mantissa, startExponent + turn, most);
      if (ticks) return ticks;
    }
  }
  return [lo, hi].map((end) => (end === 0 ? 0 : end));
}

function exactDecimals(value: number): number | null {
  for (let d = 0; d <= 2; d++) {
    if (Math.abs(Number(value.toFixed(d)) - value) < 1e-9) return d;
  }
  return null;
}

function scaled(amount: number, divisor: number, suffix: string, roughDecimals: number): string {
  const value = amount / divisor;
  const decimals = exactDecimals(value) ?? roughDecimals;
  return `${Number(value.toFixed(decimals))}${suffix}`;
}

function compactMagnitude(amount: number): string {
  const cents = amount < 1_000 ? Math.round(amount * 100) / 100 : amount;
  if (cents < 1_000) return Number.isInteger(cents) ? String(cents) : cents.toFixed(2);
  if (amount < 1_000_000) {
    const thousands = scaled(amount, 1_000, 'k', amount < 10_000 ? 1 : 0);
    if (parseFloat(thousands) < 1_000) return thousands;
  }
  if (amount < 1_000_000_000) {
    const millions = scaled(amount, 1_000_000, 'M', 1);
    if (parseFloat(millions) < 1_000) return millions;
  }
  return scaled(amount, 1_000_000_000, 'B', 1);
}

export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return '';
  const rounded = Math.abs(value) < CENTS_LIMIT ? Math.round(value * 100) / 100 : Math.round(value);
  return (rounded === 0 ? 0 : rounded).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function compactDollars(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  const body = compactMagnitude(Math.abs(amount));
  const isZero = Number(body.replace(/[^0-9.]/g, '')) === 0;
  return `${amount < 0 && !isZero ? '-' : ''}$${body}`;
}

export function shownDollars(amount: number): number {
  if (!Number.isFinite(amount)) return amount;
  const size = Math.abs(amount);
  const rounded = size >= WHOLE_DOLLARS_FROM ? Math.round(size) : Math.round(size * 100) / 100;
  return rounded === 0 ? 0 : Math.sign(amount) * rounded;
}

function readsBackAs(short: string, figure: number): boolean {
  const match = SHORT_FORM.exec(short);
  return match !== null && Math.abs(Number(match[1]) * SUFFIX_SIZE[match[2]] - Math.abs(figure)) < 0.5;
}

export function exactDollars(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  const figure = shownDollars(amount);
  const short = compactDollars(figure);
  if (Math.abs(figure) < WHOLE_DOLLARS_FROM || readsBackAs(short, figure)) return short;
  return `${figure < 0 ? '-' : ''}$${Math.abs(figure).toLocaleString('en-US')}`;
}

export function formatWholeDollars(amount: number): string {
  if (!Number.isFinite(amount)) return 'No value';
  const rounded = Math.round(amount);
  return `${rounded < 0 ? '−$' : '$'}${Math.abs(rounded).toLocaleString('en-US')}`;
}

interface SpreadOptions {
  readonly min?: number;
  readonly max?: number;
  readonly sizes?: readonly number[];
}

interface Cluster {
  readonly members: readonly number[];
  readonly offsets: readonly number[];
  readonly start: number;
}

const finiteOr = <T,>(value: number | undefined, fallback: T): number | T =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

function clampStart(cluster: Omit<Cluster, 'start'>, start: number, half: (i: number) => number, options: SpreadOptions): number {
  const first = cluster.members[0];
  const last = cluster.members[cluster.members.length - 1];
  const lastOffset = cluster.offsets[cluster.offsets.length - 1];
  const lo = options.min === undefined ? -Infinity : options.min + half(first);
  const hi = options.max === undefined ? Infinity : options.max - half(last) - lastOffset;
  return Math.max(Math.min(start, hi), lo);
}

function bestStart(members: readonly number[], offsets: readonly number[], positions: readonly number[]): number {
  const total = members.reduce((sum, member, k) => sum + positions[member] - offsets[k], 0);
  return total / members.length;
}

function spreadLabels(positions: readonly number[], minGap: number, options: SpreadOptions = {}): number[] {
  const bounds: SpreadOptions = {
    min: finiteOr(options.min, undefined),
    max: finiteOr(options.max, undefined),
    sizes: options.sizes,
  };
  const { sizes } = bounds;
  const gapBase = finiteOr(minGap, 0);
  const half = (i: number) => (sizes ? finiteOr(sizes[i], 0) / 2 : 0);
  const gap = (a: number, b: number) => gapBase + half(a) + half(b);
  const order = positions
    .map((_, i) => i)
    .filter((i) => Number.isFinite(positions[i]))
    .sort((a, b) => positions[a] - positions[b] || a - b);

  const clusters: Cluster[] = [];
  for (const index of order) {
    let current: Cluster = { members: [index], offsets: [0], start: 0 };
    current = { ...current, start: clampStart(current, positions[index], half, bounds) };
    while (clusters.length > 0) {
      const previous = clusters[clusters.length - 1];
      const previousLast = previous.members[previous.members.length - 1];
      const previousEnd = previous.start + previous.offsets[previous.offsets.length - 1];
      const needed = gap(previousLast, current.members[0]);
      if (previousEnd + needed <= current.start + 1e-9) break;
      clusters.pop();
      const shift = previous.offsets[previous.offsets.length - 1] + needed;
      const members = [...previous.members, ...current.members];
      const offsets = [...previous.offsets, ...current.offsets.map((o) => o + shift)];
      const merged = { members, offsets };
      current = { ...merged, start: clampStart(merged, bestStart(members, offsets, positions), half, bounds) };
    }
    clusters.push(current);
  }

  const out = positions.slice();
  for (const cluster of clusters) {
    cluster.members.forEach((member, k) => {
      out[member] = cluster.start + cluster.offsets[k];
    });
  }
  return out;
}

export interface LabelItem {
  readonly pos: number;
  readonly size: number;
}

export interface FitOptions {
  readonly minGap: number;
  readonly min: number;
  readonly max: number;
  readonly maxShift: number;
}

export interface FitResult {
  readonly positions: readonly (number | null)[];
  readonly dropped: readonly number[];
}

export function fitLabels(items: readonly LabelItem[], rawOptions: FitOptions): FitResult {
  const options: FitOptions = {
    minGap: finiteOr(rawOptions.minGap, 0),
    min: finiteOr(rawOptions.min, -Infinity),
    max: finiteOr(rawOptions.max, Infinity),
    maxShift: Number.isNaN(rawOptions.maxShift) ? Infinity : rawOptions.maxShift,
  };
  let active = items
    .map((_, i) => i)
    .filter((i) => Number.isFinite(items[i].pos) && Number.isFinite(items[i].size));
  for (;;) {
    const spread = spreadLabels(
      active.map((i) => items[i].pos),
      options.minGap,
      { min: options.min, max: options.max, sizes: active.map((i) => items[i].size) },
    );
    const trouble = active.filter((i, k) => {
      const half = items[i].size / 2;
      const outside = spread[k] - half < options.min - EDGE_TOLERANCE || spread[k] + half > options.max + EDGE_TOLERANCE;
      return outside || Math.abs(spread[k] - items[i].pos) > options.maxShift + EDGE_TOLERANCE;
    });
    if (trouble.length === 0) {
      const positions = items.map((_, i) => {
        const k = active.indexOf(i);
        return k === -1 ? null : spread[k];
      });
      const dropped = items.map((_, i) => i).filter((i) => !active.includes(i));
      return { positions, dropped };
    }
    const leastImportant = Math.max(...trouble);
    active = active.filter((i) => i !== leastImportant);
  }
}

export function estimateLabelWidth(text: string, fontPx: number): number {
  return text.length * fontPx * INTER_ADVANCE;
}
