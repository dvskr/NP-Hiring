'use client';

/**
 * Employer salary-benchmark picker (P2 #17) — public, aggregate-only.
 *
 * Receives already-aggregated rows from the server component; it never sees
 * per-employer data. See ./benchmark-model.ts for the public-safety rules:
 * each employer counts once, a row publishes its median at
 * BENCHMARK_MIN_EMPLOYERS employers and its 25th to 75th percentile range at
 * BENCHMARK_FULL_MIN_EMPLOYERS. A median-tier row has null quartiles, so the
 * range bar and the offer standing render only at the full tier.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BarChart3, Info } from 'lucide-react';
import { brand } from '@/config/brand';
import {
  BENCHMARK_FULL_MIN_EMPLOYERS,
  BENCHMARK_MIN_EMPLOYERS,
  classifyOffer,
  parseOfferInput,
  type BenchmarkRow,
  type OfferStanding,
} from './benchmark-model';
// Pure (no Prisma): safe in this client bundle.
import { ONE_EMPLOYER_NOTE } from '@/lib/salary-report/stats';
import ToolStyles from './ToolStyles';
import './np-tools-editorial.css';
import {
  NpBigFigure,
  NpRangeBar,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
  type NpTone,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, clayCard, controlStyle, formatUsd, labelStyle, selectStyle } from './tool-theme';

interface Props {
  national: BenchmarkRow | null;
  states: readonly BenchmarkRow[];
  /** Rendered above the controls; the host page owns the section heading. */
  compact?: boolean;
}

const STANDING_META: Record<OfferStanding, { label: string; tone: NpTone; bg: string; color: string; note: string }> = {
  below: {
    label: 'Below the market range',
    tone: 'poor',
    bg: '#FFF1F2',
    color: '#9F1239',
    note: 'Your figure sits under the 25th percentile of posted pay here. Expect a smaller and slower applicant pool, and be ready to justify the gap with schedule, autonomy, or support.',
  },
  competitive: {
    label: 'Inside the market range',
    tone: 'good',
    bg: '#F0FDFA',
    color: '#0B5D56',
    note: 'Your figure sits between the 25th and 75th percentiles of posted pay here, the band most candidates are seeing from other employers.',
  },
  above: {
    label: 'Above the market range',
    tone: 'employer',
    bg: '#EEF2FF',
    color: '#3730A3',
    note: 'Your figure sits above the 75th percentile of posted pay here. That is a genuine recruiting advantage. State the number in the posting so it does the work.',
  },
};

function stateSlug(state: string): string {
  return state.toLowerCase().replace(/\s+/g, '-');
}

/** "7 employers": the figure's n, each employer counted once. */
function employerCount(n: number): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? 'employer' : 'employers'}`;
}

/** The row's 25th to 75th percentile range, or null below the full tier. */
function quartileRange(row: BenchmarkRow): { p25: number; p75: number } | null {
  return row.p25 !== null && row.p75 !== null ? { p25: row.p25, p75: row.p75 } : null;
}

export default function EmployerBenchmarkPicker({ national, states, compact = false }: Props) {
  const [scope, setScope] = useState('');
  const [offer, setOffer] = useState('');

  const row = useMemo<BenchmarkRow | null>(() => {
    if (!scope) return national;
    return states.find((s) => s.scope === scope) ?? national;
  }, [scope, states, national]);

  const offerValue = useMemo(() => parseOfferInput(offer), [offer]);

  const standing = row && offerValue ? classifyOffer(offerValue, row) : null;

  if (!row) {
    return (
      <div style={{ ...clayCard, padding: '32px 26px', textAlign: 'center' }}>
        <p style={{ fontSize: '15px', fontWeight: 700, color: '#1F1A1D', margin: '0 0 6px' }}>
          Not enough posted pay data to publish a benchmark yet
        </p>
        <p style={{ fontSize: '13.5px', color: '#5A4A42', margin: 0, lineHeight: 1.6 }}>
          A median appears once at least {BENCHMARK_MIN_EMPLOYERS} employers disclose pay, each counted once
          however many postings it has.
        </p>
      </div>
    );
  }

  const range = quartileRange(row);
  const scopeName = row.scope === 'National' ? 'all states' : row.scope;
  const stampMeta = standing ? STANDING_META[standing] : null;

  const controls = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: '#4338CA', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          Employer Pay Benchmark
        </span>
        <h2 className="font-lora" style={{ fontSize: compact ? '1.15rem' : '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Compare your planned pay range
        </h2>
      </div>

      <div>
        <label htmlFor="benchmark-state" style={labelStyle}>State</label>
        <select
          id="benchmark-state"
          className="tool-control"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          style={selectStyle}
        >
          <option value="">All states (national)</option>
          {states.map((s) => (
            <option key={s.scope} value={s.scope}>{s.scope}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="benchmark-offer" style={labelStyle}>Your planned salary (optional)</label>
        <div style={{ position: 'relative' }}>
          <span aria-hidden="true" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', fontSize: '15px', fontWeight: 600, color: '#6F6168' }}>$</span>
          <input
            id="benchmark-offer"
            className="tool-control"
            type="number"
            inputMode="decimal"
            min={0}
            step={1000}
            placeholder="e.g. 130000"
            value={offer}
            onChange={(e) => setOffer(e.target.value)}
            style={{ ...controlStyle, paddingLeft: '28px' }}
          />
        </div>
      </div>

      {/* Method note */}
      <div style={{ display: 'flex', gap: '9px', alignItems: 'flex-start', padding: '14px 16px', borderRadius: '14px', background: '#FAF5F0', border: '1px solid #ECE2DA' }}>
        <Info size={15} color="#6F6168" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
        <p style={{ fontSize: '12.5px', color: '#5A4A42', margin: 0, lineHeight: 1.55 }}>
          Aggregates only. {ONE_EMPLOYER_NOTE} A state appears once at least {BENCHMARK_MIN_EMPLOYERS} employers
          there disclose pay, and its 25th to 75th percentile range once at least {BENCHMARK_FULL_MIN_EMPLOYERS}{' '}
          do. Listings whose pay was inferred rather than posted are left out. This is posted pay, not accepted
          offers or total compensation.
        </p>
      </div>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow={`Median posted salary · ${scopeName}`}
      badge={
        stampMeta ? (
          <NpStamp label={stampMeta.label} tone={stampMeta.tone} />
        ) : (
          <NpStamp label={employerCount(row.employers)} tone="employer" />
        )
      }
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(row.median)}
          unit="median / yr"
          tone={stampMeta ? stampMeta.tone : 'employer'}
          verdict={
            range ? (
              <>
                Middle of the market: <strong>{formatUsd(range.p25)} to {formatUsd(range.p75)}</strong> (25th to
                75th percentile), across {employerCount(row.employers)} that disclose pay on{' '}
                {row.postings.toLocaleString('en-US')} published {brand.niche.short} postings.
              </>
            ) : (
              <>
                Median across {employerCount(row.employers)} that disclose pay on{' '}
                {row.postings.toLocaleString('en-US')} published {brand.niche.short} postings. The 25th to 75th
                percentile range appears once at least {BENCHMARK_FULL_MIN_EMPLOYERS} employers disclose pay.
              </>
            )
          }
        />
      </div>

      {range && (
        <NpRangeBar
          p25={range.p25}
          median={row.median}
          p75={range.p75}
          marker={offerValue ? { value: offerValue, label: 'Planned pay' } : null}
          unit="year"
          badge={`${employerCount(row.employers)} · ${row.postings.toLocaleString('en-US')} postings`}
          summary={`${scopeName} posted pay middle half runs ${formatUsd(range.p25)} to ${formatUsd(range.p75)}, median ${formatUsd(row.median)}.`}
        />
      )}

      {range && (
        <NpStatTileGrid
          items={[
            { label: '25th percentile', value: formatUsd(range.p25) },
            { label: 'Market median', value: formatUsd(row.median), tone: 'employer' },
            { label: '75th percentile', value: formatUsd(range.p75) },
            { label: 'Employers', value: row.employers.toLocaleString('en-US'), note: `${row.postings.toLocaleString('en-US')} postings` },
          ]}
        />
      )}

      {standing && (
        <div style={{ padding: '14px 16px', borderRadius: '14px', background: STANDING_META[standing].bg, border: '1px solid #ECE2DA' }}>
          <p style={{ fontSize: '13.5px', fontWeight: 800, color: STANDING_META[standing].color, margin: '0 0 4px' }}>
            {formatUsd(offerValue as number)}: {STANDING_META[standing].label}
          </p>
          <p style={{ fontSize: '13px', color: '#3F353A', margin: 0, lineHeight: 1.55 }}>{STANDING_META[standing].note}</p>
        </div>
      )}

      {!standing && offerValue !== null && !range && (
        <div style={{ padding: '14px 16px', borderRadius: '14px', background: '#FAF5F0', border: '1px solid #ECE2DA' }}>
          <p style={{ fontSize: '13.5px', fontWeight: 800, color: '#1F1A1D', margin: '0 0 4px' }}>
            {formatUsd(offerValue)}: no market range to compare with yet
          </p>
          <p style={{ fontSize: '13px', color: '#5A4A42', margin: 0, lineHeight: 1.55 }}>
            {row.scope === 'National'
              ? <>The national 25th to 75th percentile range appears once at least {BENCHMARK_FULL_MIN_EMPLOYERS} employers disclose pay.</>
              : <>The 25th to 75th percentile range for {row.scope} appears once at least {BENCHMARK_FULL_MIN_EMPLOYERS} employers there disclose pay.</>}
            {' '}Until then, the median above is the reference point.
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '9px' }}>
        <Link
          href="/post-job"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '999px', background: TOOL_ACCENT, color: '#FFFFFF', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}
        >
          Post a role with this range <ArrowRight size={14} />
        </Link>
        {row.scope !== 'National' && (
          <Link
            href={`/salary-guide/${stateSlug(row.scope)}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '999px', background: '#EEF2FF', color: '#4338CA', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}
          >
            {row.scope} pay detail <ArrowRight size={14} />
          </Link>
        )}
        <Link
          href="/for-employers/resources/how-to-hire"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '999px', background: '#FAF5F0', border: '1px solid #E5D7CE', color: '#1F1A1D', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}
        >
          <BarChart3 size={14} aria-hidden="true" /> Hiring guide
        </Link>
      </div>
    </NpResultPaper>
  );

  return (
    <div className="nptl nptl-embed">
      <ToolStyles />
      <NpWorkArea
        inputs={controls}
        result={resultPaper}
        bar={{
          figure: formatUsd(row.median),
          label: `${scopeName} median`,
        }}
      />
    </div>
  );
}
