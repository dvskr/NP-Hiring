'use client';

/**
 * Cost-of-living adjusted city-vs-city salary comparator (P2 #5).
 *
 * All arithmetic lives in ./col-model.ts, which uses the same adjustment
 * formula as the pSEO aggregation cron. This component collects two city
 * selections and renders nominal vs real-terms pay side by side.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, ArrowRight, Building2 } from 'lucide-react';
import { brand } from '@/config/brand';
import type { CityOption } from './city-picker-data';
import { NATIONAL_COL_INDEX, compareCities } from './col-model';
import ToolStyles from './ToolStyles';
import { BreakdownBarList, ShareableToolbar } from './ToolUiHelpers';
import {
  NpBigFigure,
  NpReceiptSlip,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, formatUsd, labelStyle, selectStyle } from './tool-theme';

interface Props {
  options: readonly CityOption[];
  defaultPair: readonly [string, string] | null;
}

function stateSlug(state: string): string {
  return state.toLowerCase().replace(/\s+/g, '-');
}

/** The figure's basis with its n: the employers behind the median, each counted once. */
function basisLabel(option: CityOption): string {
  const employers = `${option.sample.toLocaleString('en-US')} ${option.sample === 1 ? 'employer' : 'employers'}`;
  const scope = option.basis === 'city' ? option.name : option.state;
  return `${scope} median across ${employers} that disclose pay`;
}

function CityReceiptColumn({ option, adjusted }: { option: CityOption; adjusted: number }) {
  const vsNatPct = Math.round(option.col - NATIONAL_COL_INDEX);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <NpReceiptSlip
        caption={`${option.name}, ${option.state}`}
        lines={[
          { label: 'Posted median salary', amount: option.nominal },
          {
            label: 'Cost-of-living index',
            note: `${vsNatPct > 0 ? '+' : ''}${vsNatPct}% vs national average (${NATIONAL_COL_INDEX})`,
            amount: String(option.col),
          },
          {
            label: 'Worth in national-average dollars',
            note: basisLabel(option),
            amount: adjusted,
            kind: 'total',
          },
        ]}
      />
      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {option.jobsHref && (
          <Link
            href={option.jobsHref}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '7px 14px',
              borderRadius: '999px',
              background: '#FDF2F8',
              border: '1px solid #FBCFE8',
              color: TOOL_ACCENT,
              fontSize: '12px',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            Jobs in {option.name} <ArrowRight size={11} />
          </Link>
        )}
        <Link
          href={`/salary-guide/${stateSlug(option.state)}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '7px 14px',
            borderRadius: '999px',
            background: '#EEF2FF',
            border: '1px solid #C7D2FE',
            color: '#4338CA',
            fontSize: '12px',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          {option.state} pay <ArrowRight size={11} />
        </Link>
      </div>
    </div>
  );
}

export default function CostOfLivingComparator({ options, defaultPair }: Props) {
  const [slugA, setSlugA] = useState(defaultPair ? defaultPair[0] : '');
  const [slugB, setSlugB] = useState(defaultPair ? defaultPair[1] : '');

  const bySlug = useMemo(() => new Map(options.map((o) => [o.slug, o])), [options]);

  const grouped = useMemo(() => {
    const groups = new Map<string, CityOption[]>();
    for (const option of options) {
      const bucket = groups.get(option.state);
      if (bucket) bucket.push(option);
      else groups.set(option.state, [option]);
    }
    return [...groups.entries()];
  }, [options]);

  const cityA = bySlug.get(slugA);
  const cityB = bySlug.get(slugB);

  const comparison = useMemo(() => {
    if (!cityA || !cityB) return null;
    return compareCities(
      { basis: { nominal: cityA.nominal, basis: cityA.basis, sample: cityA.sample }, colIndex: cityA.col },
      { basis: { nominal: cityB.nominal, basis: cityB.basis, sample: cityB.sample }, colIndex: cityB.col },
    );
  }, [cityA, cityB]);

  const renderPicker = (id: string, label: string, value: string, onChange: (v: string) => void) => (
    <div>
      <label htmlFor={id} style={labelStyle}>{label}</label>
      <select
        id={id}
        className="tool-control"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={selectStyle}
      >
        <option value="">Choose a city…</option>
        {grouped.map(([state, cities]) => (
          <optgroup key={state} label={state}>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}, {c.stateCode}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );

  const swap = () => {
    setSlugA(slugB);
    setSlugB(slugA);
  };

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          Real Purchasing Power
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Compare two {brand.niche.short} markets
        </h2>
      </div>

      {renderPicker('col-city-a', 'Compare this city', slugA, setSlugA)}

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={swap}
          aria-label="Swap the two cities"
          className="tool-control"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '8px 16px',
            borderRadius: '999px',
            cursor: 'pointer',
            border: '1px solid #E5D7CE',
            background: '#FAF5F0',
            color: '#1F1A1D',
            fontSize: '12.5px',
            fontWeight: 700,
          }}
        >
          <ArrowLeftRight size={15} aria-hidden="true" />
          Swap cities
        </button>
      </div>

      {renderPicker('col-city-b', 'Against this city', slugB, setSlugB)}
    </div>
  );

  const resultPaper = !comparison || !cityA || !cityB ? (
    <NpResultPaper eyebrow="Purchasing Power Result">
      <div style={{ padding: '28px 16px', textAlign: 'center' }}>
        <span
          style={{
            width: '52px',
            height: '52px',
            borderRadius: '14px',
            margin: '0 auto 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#FAF5F0',
            color: '#6F6168',
          }}
          aria-hidden="true"
        >
          <Building2 size={24} />
        </span>
        <p style={{ fontSize: '15px', fontWeight: 700, color: '#6F6168', margin: 0 }}>
          Pick two cities to compare real-terms pay
        </p>
      </div>
    </NpResultPaper>
  ) : (
    <NpResultPaper
      eyebrow={
        comparison.reversesOnAdjustment
          ? 'The bigger salary is the smaller paycheck'
          : comparison.realDelta >= 0
            ? `${cityB.name} goes further`
            : `${cityA.name} goes further`
      }
      badge={
        <NpStamp
          label={comparison.reversesOnAdjustment ? 'COL reversal' : `${comparison.realDelta >= 0 ? '+' : '−'}${Math.abs(Math.round(comparison.realDeltaPct))}% real`}
          tone={comparison.reversesOnAdjustment ? 'cautious' : 'good'}
        />
      }
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(Math.abs(comparison.realDelta))}
          unit={`real-terms spread (${comparison.realDelta >= 0 ? '+' : '−'}${Math.abs(Math.round(comparison.realDeltaPct))}%)`}
          tone={comparison.reversesOnAdjustment ? 'cautious' : 'good'}
          verdict={
            <>
              Posted pay differs by {formatUsd(Math.abs(comparison.nominalDelta))}
              {comparison.nominalDelta === 0
                ? ''
                : comparison.nominalDelta > 0
                  ? ` in ${cityB.name}’s favor`
                  : ` in ${cityA.name}’s favor`}
              . Once cost of living is applied, <strong>{comparison.realDelta >= 0 ? cityB.name : cityA.name}</strong> comes out ahead.
              To match {cityA.name} purchasing power, a {cityB.name} offer needs <strong>{formatUsd(comparison.matchingSalaryInB)}</strong>.
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: `${cityA.name} real value`, value: formatUsd(comparison.a.adjusted), note: `COL ${cityA.col}`, tone: comparison.realDelta < 0 ? 'good' : undefined },
          { label: `${cityB.name} real value`, value: formatUsd(comparison.b.adjusted), note: `COL ${cityB.col}`, tone: comparison.realDelta >= 0 ? 'good' : undefined },
          { label: `Match salary in ${cityB.name}`, value: formatUsd(comparison.matchingSalaryInB), note: `Matches ${cityA.name}` },
        ]}
      />

      <BreakdownBarList
        items={[
          {
            label: `${cityA.name}, ${cityA.stateCode} (COL-adjusted)`,
            value: comparison.a.adjusted,
            formatted: formatUsd(comparison.a.adjusted),
            color: '#4338CA',
            sublabel: `Posted ${formatUsd(cityA.nominal)} · Index ${cityA.col}`,
          },
          {
            label: `${cityB.name}, ${cityB.stateCode} (COL-adjusted)`,
            value: comparison.b.adjusted,
            formatted: formatUsd(comparison.b.adjusted),
            color: '#0F766E',
            sublabel: `Posted ${formatUsd(cityB.nominal)} · Index ${cityB.col}`,
          },
        ]}
      />

      <ShareableToolbar
        queryParams={{ a: slugA, b: slugB }}
        showPrint
        onReset={
          defaultPair
            ? () => {
                setSlugA(defaultPair[0]);
                setSlugB(defaultPair[1]);
              }
            : undefined
        }
      />
    </NpResultPaper>
  );

  const detailPaper = comparison && cityA && cityB ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', alignItems: 'start' }}>
        <CityReceiptColumn option={cityA} adjusted={comparison.a.adjusted} />
        <CityReceiptColumn option={cityB} adjusted={comparison.b.adjusted} />
      </div>

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {[
          { href: '/salary-guide', label: `${brand.niche.short} salary guide` },
          { href: '/jobs/locations', label: 'Browse by location' },
          { href: '/tools/1099-vs-w2-calculator', label: '1099 vs W-2 calculator' },
          { href: '/tools/licensure-checker', label: 'Licensure checker' },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '8px 14px',
              borderRadius: '999px',
              background: '#FAF5F0',
              border: '1px solid #E5D7CE',
              color: '#1F1A1D',
              fontSize: '12.5px',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            {l.label} <ArrowRight size={12} />
          </Link>
        ))}
      </div>
    </div>
  ) : null;

  return (
    <div>
      <ToolStyles />
      <NpWorkArea
        inputs={inputsPaper}
        result={resultPaper}
        detail={detailPaper}
        bar={
          comparison && cityA && cityB
            ? {
                figure: formatUsd(Math.abs(comparison.realDelta)),
                label: comparison.realDelta >= 0 ? `${cityB.name} ahead` : `${cityA.name} ahead`,
              }
            : null
        }
      />
    </div>
  );
}
