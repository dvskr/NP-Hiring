'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { BreakdownBarList, ShareableToolbar, SliderNumberField, ZeroPhiBanner } from './ToolUiHelpers';
import {
  CMS_WRVU_TABLE,
  WRVU_SPECIALTY_PRESETS,
  computeWrvuCompensation,
  type WrvuSpecialtyPresetId,
} from './clinical-coding-models';
import {
  NpBigFigure,
  NpReceiptSlip,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, controlStyle, formatUsd } from './tool-theme';

export default function WrvuCalculatorClient() {
  const initialPreset = WRVU_SPECIALTY_PRESETS[0];
  const [presetId, setPresetId] = useState<WrvuSpecialtyPresetId>(initialPreset.id);
  const [dailyCounts, setDailyCounts] = useState<Record<string, number>>({ ...initialPreset.dailyCounts });
  const [clinicalDaysPerWeek, setClinicalDaysPerWeek] = useState(initialPreset.clinicalDaysPerWeek);
  const [workingWeeksPerYear, setWorkingWeeksPerYear] = useState(initialPreset.workingWeeksPerYear);
  const [baseSalary, setBaseSalary] = useState(128000);
  const [wrvuThreshold, setWrvuThreshold] = useState(4200);
  const [conversionRate, setConversionRate] = useState(28);

  const selectPreset = (id: WrvuSpecialtyPresetId) => {
    const found = WRVU_SPECIALTY_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPresetId(id);
    setDailyCounts({ ...found.dailyCounts });
    setClinicalDaysPerWeek(found.clinicalDaysPerWeek);
    setWorkingWeeksPerYear(found.workingWeeksPerYear);
  };

  const res = useMemo(
    () =>
      computeWrvuCompensation({
        dailyCounts,
        clinicalDaysPerWeek,
        workingWeeksPerYear,
        baseSalary,
        annualWrvuThreshold: wrvuThreshold,
        conversionRatePerWrvu: conversionRate,
      }),
    [dailyCounts, clinicalDaysPerWeek, workingWeeksPerYear, baseSalary, wrvuThreshold, conversionRate],
  );

  const bonusTriggered = res.annualProductivityBonus > 0;

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <ZeroPhiBanner text="Aggregate daily CPT counts run locally in your browser. Never enter patient identifiers or chart numbers." />

      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          CMS CY2026 Work RVU Schedule
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Specialty preset &amp; contract terms
        </h2>
      </div>

      {/* Specialty Presets */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {WRVU_SPECIALTY_PRESETS.map((p) => {
          const active = p.id === presetId;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={active}
              onClick={() => selectPreset(p.id)}
              style={{
                padding: '7px 12px',
                borderRadius: '10px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                border: active ? '1.5px solid #BE185D' : '1px solid #E5D7CE',
                background: active ? '#FDF2F8' : '#FAF5F0',
                color: active ? '#9D174D' : '#3F353A',
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="wrvu-days"
          label="Clinical days / wk"
          value={clinicalDaysPerWeek}
          min={1}
          max={6}
          step={0.5}
          onChange={setClinicalDaysPerWeek}
        />
        <SliderNumberField
          id="wrvu-weeks"
          label="Working weeks / yr"
          value={workingWeeksPerYear}
          min={36}
          max={52}
          step={1}
          onChange={setWorkingWeeksPerYear}
        />
      </div>

      <SliderNumberField
        id="wrvu-base"
        label="Annual base salary"
        value={baseSalary}
        min={80000}
        max={230000}
        step={1000}
        prefix="$"
        onChange={setBaseSalary}
      />

      <SliderNumberField
        id="wrvu-thresh"
        label="Annual wRVU bonus threshold"
        value={wrvuThreshold}
        min={1500}
        max={8500}
        step={100}
        suffix="wRVUs"
        hint="Contracted annual wRVU floor before productivity bonus dollars kick in."
        onChange={setWrvuThreshold}
      />

      <SliderNumberField
        id="wrvu-rate"
        label="Bonus conversion factor ($ per wRVU above threshold)"
        value={conversionRate}
        min={10}
        max={65}
        step={1}
        prefix="$"
        onChange={setConversionRate}
      />

      <div>
        <h3 style={{ fontSize: '13px', fontWeight: 800, color: '#1F1A1D', margin: '4px 0 8px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Daily Encounters &amp; Procedures by CPT Code
        </h3>
        <div style={{ maxHeight: '420px', overflowY: 'auto', border: '1px solid #E5D7CE', borderRadius: '14px', background: '#FAF5F0' }}>
          <table className="wrvu-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #E5D7CE', background: '#FFFFFF', position: 'sticky', top: 0, zIndex: 1 }}>
                <th style={{ textAlign: 'left', padding: '9px 12px', fontWeight: 800, color: '#3F353A' }}>CPT</th>
                <th style={{ textAlign: 'left', padding: '9px 8px', fontWeight: 800, color: '#3F353A' }}>Description</th>
                <th style={{ textAlign: 'right', padding: '9px 8px', fontWeight: 800, color: '#3F353A' }}>wRVU</th>
                <th style={{ textAlign: 'right', padding: '9px 12px', fontWeight: 800, color: TOOL_ACCENT }}>Per Day</th>
              </tr>
            </thead>
            <tbody>
              {CMS_WRVU_TABLE.map((row) => {
                const qty = dailyCounts[row.cpt] ?? 0;
                const inputId = `wrvu-cpt-${row.cpt}`;
                return (
                  <tr
                    key={row.cpt}
                    style={{
                      borderBottom: '1px solid #ECE2DA',
                      background: qty > 0 ? '#FDF2F8' : 'transparent',
                    }}
                  >
                    <td style={{ padding: '7px 12px', fontWeight: 800, color: '#1F1A1D', fontVariantNumeric: 'tabular-nums' }}>
                      <label htmlFor={inputId} style={{ cursor: 'pointer' }}>{row.cpt}</label>
                    </td>
                    <td style={{ padding: '7px 8px', color: '#3F353A', lineHeight: 1.35 }}>{row.label}</td>
                    <td style={{ padding: '7px 8px', textAlign: 'right', fontWeight: 700, color: '#6F6168', fontVariantNumeric: 'tabular-nums' }}>
                      {row.wrvu.toFixed(2)}
                    </td>
                    <td style={{ padding: '6px 12px', textAlign: 'right', width: '92px' }}>
                      <input
                        id={inputId}
                        className="tool-control"
                        type="number"
                        min={0}
                        max={60}
                        step={0.5}
                        aria-label={`Daily count for CPT ${row.cpt}`}
                        value={qty}
                        onChange={(e) => {
                          const next = Math.max(0, Number(e.target.value) || 0);
                          setDailyCounts((prev) => ({ ...prev, [row.cpt]: next }));
                        }}
                        style={{
                          ...controlStyle,
                          padding: '6px 8px',
                          fontSize: '13px',
                          textAlign: 'right',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow="Projected Total Annual Cash Compensation"
      badge={<NpStamp label={bonusTriggered ? 'Bonus triggered' : 'Below threshold'} tone={bonusTriggered ? 'good' : 'cautious'} />}
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(res.totalAnnualCashComp)}
          unit="a year"
          tone={bonusTriggered ? 'brand' : 'neutral'}
          verdict={
            <>
              <strong>{Math.round(res.annualWrvus).toLocaleString('en-US')} annual wRVUs</strong> ({res.dailyWrvus.toFixed(1)} wRVUs/day across{' '}
              {res.dailyEncounters.toFixed(1)} daily codes) yields{' '}
              <strong>{formatUsd(res.annualProductivityBonus)}</strong> productivity bonus above your {wrvuThreshold.toLocaleString('en-US')} threshold.
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'Annual wRVUs', value: Math.round(res.annualWrvus).toLocaleString('en-US'), note: `${res.dailyWrvus.toFixed(1)} / day` },
          { label: 'Bonus-eligible wRVUs', value: Math.round(res.bonusEligibleWrvus).toLocaleString('en-US'), note: `Above ${wrvuThreshold.toLocaleString('en-US')}`, tone: bonusTriggered ? 'good' : undefined },
          { label: 'Blended $/wRVU', value: `$${res.effectiveDollarsPerWrvu.toFixed(2)}`, note: 'Total cash / wRVU' },
          { label: 'Threshold pace', value: `${res.breakEvenDailyEncountersForThreshold.toFixed(1)} / day`, note: `${res.averageWrvuPerEncounter.toFixed(2)} avg wRVU` },
        ]}
      />

      <NpReceiptSlip
        caption="Annual Cash Compensation Receipt"
        lines={[
          { label: 'Guaranteed base salary', amount: baseSalary },
          {
            label: 'Productivity bonus above threshold',
            note: `${Math.round(res.bonusEligibleWrvus).toLocaleString('en-US')} bonus wRVUs × $${conversionRate}/wRVU`,
            amount: res.annualProductivityBonus,
            tone: bonusTriggered ? 'plus' : 'neutral',
          },
          {
            label: 'Projected total annual cash',
            note: `Effective blended rate: $${res.effectiveDollarsPerWrvu.toFixed(2)} per total wRVU`,
            amount: res.totalAnnualCashComp,
            kind: 'total',
          },
        ]}
      />

      <ShareableToolbar
        queryParams={{
          preset: presetId,
          base: baseSalary,
          thr: wrvuThreshold,
          rate: conversionRate,
        }}
        showPrint
        onReset={() => {
          selectPreset('family-practice');
          setBaseSalary(128000);
          setWrvuThreshold(4200);
          setConversionRate(28);
        }}
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: 0 }}>
        Compensation Mix &amp; Break-Even Volume
      </h3>

      <BreakdownBarList
        items={[
          {
            label: 'Guaranteed base salary',
            value: baseSalary,
            formatted: formatUsd(baseSalary),
            color: '#4338CA',
          },
          {
            label: `wRVU bonus (${Math.round(res.bonusEligibleWrvus).toLocaleString('en-US')} wRVUs × $${conversionRate})`,
            value: res.annualProductivityBonus,
            formatted: formatUsd(res.annualProductivityBonus),
            color: '#BE185D',
          },
        ]}
      />

      <p style={{ fontSize: '13.5px', color: '#3F353A', margin: 0, lineHeight: 1.6 }}>
        <strong>Break-even volume for bonus:</strong> At your average of{' '}
        <strong>{res.averageWrvuPerEncounter.toFixed(2)} wRVU per code</strong>, you hit the{' '}
        {wrvuThreshold.toLocaleString('en-US')} threshold at{' '}
        <strong>{res.breakEvenDailyEncountersForThreshold.toFixed(1)} encounters/day</strong>. Effective blended rate:{' '}
        <strong>${res.effectiveDollarsPerWrvu.toFixed(2)} per total wRVU</strong>.
      </p>

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <Link
          href="/tools/em-coding-calculator"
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
          Check 99213 vs 99214 E/M rules <ArrowRight size={15} />
        </Link>
        <Link
          href="/tools/offer-analyzer"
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
          Benchmark total cash offer <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );

  return (
    <div>
      <ToolStyles />
      <NpWorkArea
        variant="balanced"
        inputs={inputsPaper}
        result={resultPaper}
        detail={detailPaper}
        bar={{
          figure: formatUsd(res.totalAnnualCashComp),
          label: `${Math.round(res.annualWrvus).toLocaleString('en-US')} wRVUs/yr`,
        }}
      />
    </div>
  );
}
