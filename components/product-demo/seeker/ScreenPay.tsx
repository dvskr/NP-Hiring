'use client';

import { useState } from 'react';
import { Calculator } from 'lucide-react';
import type { SeekerScreenProps } from './types';

function formatDollars(n: number): string {
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

export function ScreenPay({ sample }: SeekerScreenProps) {
  const bench = sample.payBenchmark;
  const [segment, setSegment] = useState<'state' | 'national'>('state');
  const [offer, setOffer] = useState<number>(bench.defaultOffer);

  const low = segment === 'state' ? bench.stateLow : bench.nationalLow;
  const median = segment === 'state' ? bench.stateMedian : bench.nationalMedian;
  const high = segment === 'state' ? bench.stateHigh : bench.nationalHigh;

  const scaleMin = Math.round(low * 0.78);
  const scaleMax = Math.round(high * 1.22);
  const pctOfScale = (v: number) => Math.max(4, Math.min(96, ((v - scaleMin) / (scaleMax - scaleMin)) * 100));

  const percentile = Math.max(
    10,
    Math.min(95, Math.round(50 + ((offer - median) / Math.max(1, high - low)) * 50)),
  );

  const verdict =
    offer >= high
      ? 'Above the top quartile of posted ranges'
      : offer >= median
        ? 'Above the posted market median'
        : offer >= low
          ? 'Inside the middle half of posted pay'
          : 'Below the lower quartile of posted ranges';

  return (
    <div className="sd-screen">
      <div className="sd-topbar">
        <div>
          <h3 className="sd-title">Benchmark an offer against posted pay</h3>
          <p className="sd-sub">
            Compare any salary against live employer postings, beside {bench.freeToolsCount} free career tools.
          </p>
        </div>
        <div className="sd-row" role="group" aria-label="Comparison market">
          <button
            type="button"
            className="sd-pill"
            data-active={segment === 'state'}
            onClick={() => setSegment('state')}
          >
            {bench.stateName}
          </button>
          <button
            type="button"
            className="sd-pill"
            data-active={segment === 'national'}
            onClick={() => setSegment('national')}
          >
            All states (national)
          </button>
        </div>
      </div>

      <div className="sd-grid-2">
        <div className="sd-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="sd-field">
            <label className="sd-label" htmlFor="sd-offer-input">Your annual offer (USD)</label>
            <input
              id="sd-offer-input"
              type="number"
              step={2500}
              min={40000}
              max={500000}
              className="sd-input"
              value={offer}
              onChange={(e) => setOffer(Number(e.target.value) || bench.defaultOffer)}
            />
          </div>

          <div className="sd-row">
            {bench.presets.map((preset) => (
              <button
                key={preset}
                type="button"
                className="sd-pill"
                data-active={offer === preset}
                onClick={() => setOffer(preset)}
              >
                {formatDollars(preset)}
              </button>
            ))}
          </div>

          <div className="sd-card sd-card--soft" style={{ padding: '10px 12px' }}>
            <p className="sd-label" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Calculator size={13} aria-hidden="true" /> Included in free tools
            </p>
            <p className="sd-job-meta" style={{ marginTop: 4 }}>
              Offer analyzer, hourly to salary converter, W2 vs 1099 take-home, and RVU / productivity worksheets.
            </p>
          </div>
        </div>

        <div className="sd-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="sd-row" style={{ justifyContent: 'space-between' }}>
            <span className="sd-badge">{segment === 'state' ? bench.stateName : 'National posted pay'}</span>
            <span className="sd-badge sd-badge--ok">Around {percentile}th percentile</span>
          </div>

          <h4 className="sd-title" style={{ fontSize: 22 }}>{formatDollars(offer)} / year</h4>
          <p className="sd-sub" style={{ margin: 0 }}>{verdict}.</p>

          <div className="sd-range-bar" aria-label="Posted pay distribution">
            <div
              className="sd-range-band"
              style={{
                left: `${pctOfScale(low)}%`,
                width: `${Math.max(8, pctOfScale(high) - pctOfScale(low))}%`,
              }}
            />
            <div className="sd-range-marker" style={{ left: `${pctOfScale(offer)}%` }}>
              You
            </div>
          </div>

          <div className="sd-grid-equal" style={{ gap: 8 }}>
            <div className="sd-metric" style={{ padding: '9px 11px' }}>
              <p className="sd-metric-val" style={{ fontSize: 17 }}>{formatDollars(median)}</p>
              <p className="sd-metric-lbl">Posted median</p>
            </div>
            <div className="sd-metric" style={{ padding: '9px 11px' }}>
              <p className="sd-metric-val" style={{ fontSize: 15 }}>
                {formatDollars(low)} to {formatDollars(high)}
              </p>
              <p className="sd-metric-lbl">Middle half ({bench.samplePostingsCount} employers)</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
