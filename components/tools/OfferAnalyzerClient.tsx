'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { brand } from '@/config/brand';
import type { StateSalarySnapshot } from '@/lib/tools-salary-data';
import ToolStyles from './ToolStyles';
import { ShareableToolbar, SliderNumberField } from './ToolUiHelpers';
import { gradeClinicianOffer, type OfferAnalyzerInputs } from './clinician-comp-models';
import {
  NpBigFigure,
  NpRangeBar,
  NpReceiptSlip,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, formatUsd, labelStyle, selectStyle } from './tool-theme';

interface Props {
  states: readonly StateSalarySnapshot[];
  nationalMedian: number;
}

function formatOrdinal(n: number): string {
  const v = Math.round(n);
  const mod100 = v % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${v}th`;
  switch (v % 10) {
    case 1: return `${v}st`;
    case 2: return `${v}nd`;
    case 3: return `${v}rd`;
    default: return `${v}th`;
  }
}

export default function OfferAnalyzerClient({ states, nationalMedian }: Props) {
  const [selectedState, setSelectedState] = useState('Texas');
  const defaults: OfferAnalyzerInputs = {
    baseSalary: 132000,
    annualBonus: 5000,
    signOnBonus: 5000,
    signOnCommitmentYears: 2,
    ptoDays: 20,
    cmeDollars: 2500,
    yearsExperience: 3,
    hasUnpaidCall: false,
    unpaidChartingHoursPerWeek: 3,
  };
  const [inputs, setInputs] = useState<OfferAnalyzerInputs>(defaults);
  const set = <K extends keyof OfferAnalyzerInputs>(k: K, v: OfferAnalyzerInputs[K]) =>
    setInputs((prev) => ({ ...prev, [k]: v }));

  const stateRow = useMemo(
    () => states.find((s) => s.state === selectedState) ?? states[0],
    [states, selectedState],
  );

  const result = useMemo(
    () =>
      gradeClinicianOffer(
        inputs,
        {
          state: stateRow.state,
          liveMedian: stateRow.liveMedian,
          liveP25: stateRow.liveP25,
          liveP75: stateRow.liveP75,
          liveEmployers: stateRow.liveEmployers,
          blsMedian: stateRow.blsMedian,
          blsP10: stateRow.blsP10,
          blsP25: stateRow.blsP25,
          blsP75: stateRow.blsP75,
          blsP90: stateRow.blsP90,
        },
        nationalMedian,
      ),
    [inputs, stateRow, nationalMedian],
  );

  const recurringCash = inputs.baseSalary + inputs.annualBonus;
  const annualizedSignOn = Math.round(inputs.signOnBonus / Math.max(1, inputs.signOnCommitmentYears));
  const tone =
    result.estimatedPercentile >= 60
      ? 'good'
      : result.estimatedPercentile >= 35
        ? 'brand'
        : 'cautious';

  const sourceLabel =
    stateRow.liveMedian !== null
      ? `Live postings (${stateRow.liveEmployers} employers)`
      : 'BLS May 2025 benchmark';

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          Live Market Offer Grader
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Enter your written {brand.niche.short} offer
        </h2>
      </div>

      <div>
        <label htmlFor="oa-state" style={labelStyle}>Practice state / jurisdiction</label>
        <select
          id="oa-state"
          className="tool-control"
          value={selectedState}
          onChange={(e) => setSelectedState(e.target.value)}
          style={selectStyle}
        >
          {states.map((s) => (
            <option key={s.state} value={s.state}>{s.state}</option>
          ))}
        </select>
      </div>

      <SliderNumberField
        id="oa-base"
        label="Offered annual base salary"
        value={inputs.baseSalary}
        min={75000}
        max={240000}
        step={1000}
        prefix="$"
        onChange={(v) => set('baseSalary', v)}
      />

      <SliderNumberField
        id="oa-bonus"
        label="Expected annual wRVU / quality bonus"
        value={inputs.annualBonus}
        min={0}
        max={60000}
        step={500}
        prefix="$"
        onChange={(v) => set('annualBonus', v)}
      />

      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="oa-signon"
          label="Sign-on bonus"
          value={inputs.signOnBonus}
          min={0}
          max={40000}
          step={500}
          prefix="$"
          onChange={(v) => set('signOnBonus', v)}
        />
        <SliderNumberField
          id="oa-commit"
          label="Clawback yrs"
          value={inputs.signOnCommitmentYears}
          min={1}
          max={4}
          step={1}
          suffix="yrs"
          onChange={(v) => set('signOnCommitmentYears', v)}
        />
      </div>

      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="oa-pto"
          label="Paid time off (days/yr)"
          value={inputs.ptoDays}
          min={0}
          max={45}
          step={1}
          suffix="days"
          onChange={(v) => set('ptoDays', v)}
        />
        <SliderNumberField
          id="oa-cme"
          label="Annual CME stipend"
          value={inputs.cmeDollars}
          min={0}
          max={8000}
          step={250}
          prefix="$"
          onChange={(v) => set('cmeDollars', v)}
        />
      </div>

      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="oa-exp"
          label="Years as licensed NP"
          value={inputs.yearsExperience}
          min={0}
          max={20}
          step={1}
          suffix="yrs"
          onChange={(v) => set('yearsExperience', v)}
        />
        <SliderNumberField
          id="oa-chart"
          label="Unpaid charting / wk"
          value={inputs.unpaidChartingHoursPerWeek}
          min={0}
          max={15}
          step={1}
          suffix="hrs"
          onChange={(v) => set('unpaidChartingHoursPerWeek', v)}
        />
      </div>

      <label
        htmlFor="oa-call"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '12px 14px',
          borderRadius: '12px',
          background: '#FAF5F0',
          border: '1px solid #E5D7CE',
          cursor: 'pointer',
        }}
      >
        <input
          id="oa-call"
          className="tool-control"
          type="checkbox"
          checked={inputs.hasUnpaidCall}
          onChange={(e) => set('hasUnpaidCall', e.target.checked)}
          style={{ width: '17px', height: '17px', accentColor: TOOL_ACCENT }}
        />
        <span style={{ fontSize: '13px', fontWeight: 600, color: '#1F1A1D' }}>
          Includes uncompensated evening or weekend call rotation
        </span>
      </label>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow={`${selectedState} Market Standing · ~${formatOrdinal(result.estimatedPercentile)} Percentile`}
      badge={<NpStamp label={result.tierLabel} tone={tone} />}
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(recurringCash)}
          unit="recurring cash / yr"
          tone={tone}
          verdict={
            <>
              Your base + recurring bonus sits{' '}
              <strong>
                {result.gapToMedian >= 0
                  ? `${formatUsd(result.gapToMedian)} above`
                  : `${formatUsd(Math.abs(result.gapToMedian))} below`}
              </strong>{' '}
              the {selectedState} median of <strong>{formatUsd(result.anchorMedian)}</strong>. True worked rate:{' '}
              <strong>${result.trueHourlyRate.toFixed(2)}/hr</strong>.
            </>
          }
        />
      </div>

      <NpRangeBar
        p10={stateRow.blsP10}
        p25={result.anchorP25}
        median={result.anchorMedian}
        p75={result.anchorP75}
        p90={stateRow.blsP90}
        marker={{ value: recurringCash, label: 'Your offer' }}
        badge={sourceLabel}
        unit="year"
        summary={`${selectedState} middle half runs ${formatUsd(result.anchorP25)} to ${formatUsd(result.anchorP75)}, median ${formatUsd(result.anchorMedian)}. Your recurring cash (${formatUsd(recurringCash)}) lands near the ${formatOrdinal(result.estimatedPercentile)} percentile.`}
      />

      <NpStatTileGrid
        items={[
          { label: `${selectedState} median`, value: formatUsd(result.anchorMedian), note: sourceLabel },
          { label: 'Middle half (25th to 75th)', value: `${formatUsd(result.anchorP25)} to ${formatUsd(result.anchorP75)}` },
          { label: 'True worked hourly', value: `$${result.trueHourlyRate.toFixed(2)}/hr`, note: 'Incl. unpaid charting', tone },
          { label: 'Total cash + CME', value: formatUsd(result.totalPackageValue), note: 'Incl. annualized sign-on' },
        ]}
      />

      <ShareableToolbar
        queryParams={{
          st: selectedState,
          base: inputs.baseSalary,
          bon: inputs.annualBonus,
          exp: inputs.yearsExperience,
          pto: inputs.ptoDays,
        }}
        showPrint
        onReset={() => {
          setSelectedState('Texas');
          setInputs(defaults);
        }}
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.15fr)', gap: '24px', alignItems: 'start' }}>
        <NpReceiptSlip
          caption="Annualized Offer Receipt"
          lines={[
            { label: 'Offered annual base salary', amount: inputs.baseSalary },
            { label: 'Expected annual wRVU / quality bonus', amount: inputs.annualBonus, tone: inputs.annualBonus > 0 ? 'plus' : 'neutral' },
            { label: 'Recurring cash compensation', amount: recurringCash, kind: 'subtotal' },
            {
              label: 'Annualized sign-on bonus',
              note: `${formatUsd(inputs.signOnBonus)} spread over ${inputs.signOnCommitmentYears}-yr commitment`,
              amount: annualizedSignOn,
              tone: annualizedSignOn > 0 ? 'plus' : 'neutral',
            },
            { label: 'Annual CME stipend', amount: inputs.cmeDollars, tone: inputs.cmeDollars > 0 ? 'plus' : 'neutral' },
            {
              label: 'Total annualized cash + CME value',
              note: `True worked rate: $${result.trueHourlyRate.toFixed(2)}/hr (${inputs.ptoDays} PTO days, ${inputs.unpaidChartingHoursPerWeek} unpaid charting hrs/wk)`,
              amount: result.totalPackageValue,
              kind: 'total',
            },
          ]}
          foot={`Benchmarked against ${selectedState} (${sourceLabel}) and national median ${formatUsd(nationalMedian)}.`}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: '0 0 12px' }}>
              Tailored Counter-Offer Talking Points
            </h3>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {result.negotiationLevers.map((line) => (
                <li
                  key={line}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '12px 14px',
                    borderRadius: '14px',
                    background: '#FAF5F0',
                    border: '1px solid #ECE2DA',
                    fontSize: '13.5px',
                    color: '#3F353A',
                    lineHeight: 1.55,
                  }}
                >
                  <CheckCircle2 size={16} color={TOOL_ACCENT} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <Link
              href={`/jobs/state/${stateRow.slug}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '11px 18px',
                borderRadius: '999px',
                background: TOOL_ACCENT,
                color: '#FFFFFF',
                fontSize: '13.5px',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Browse open {selectedState} {brand.niche.short} jobs <ArrowRight size={15} />
            </Link>
            <Link
              href="/tools/total-comp-comparator"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '11px 16px',
                borderRadius: '999px',
                background: '#FAF5F0',
                border: '1px solid #E5D7CE',
                color: '#1F1A1D',
                fontSize: '13px',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Compare against a second offer <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div>
      <ToolStyles />
      <NpWorkArea
        inputs={inputsPaper}
        result={resultPaper}
        detail={detailPaper}
        bar={{
          figure: formatUsd(recurringCash),
          label: `${formatOrdinal(result.estimatedPercentile)} pct in ${selectedState}`,
        }}
      />
    </div>
  );
}
