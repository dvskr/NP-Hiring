'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { brand } from '@/config/brand';
import ToolStyles from './ToolStyles';
import { BreakdownBarList, ShareableToolbar, SliderNumberField } from './ToolUiHelpers';
import { computeVacancyCost, type VacancyCostInputs } from './employer-ops-models';
import {
  NpBigFigure,
  NpReceiptSlip,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, formatUsd } from './tool-theme';

interface Props {
  defaultAnnualSalary: number;
}

export default function CostOfVacancyCalculatorClient({ defaultAnnualSalary }: Props) {
  const defaults: VacancyCostInputs = {
    completedVisitsPerDay: 16,
    netCollectionPerVisit: 135,
    clinicalDaysPerWeek: 4.5,
    vacancyCalendarDays: 75,
    annualBaseSalary: defaultAnnualSalary,
    benefitsAndPayrollLoadPct: 22,
    locumDailyRate: 1150,
    locumDaysCoveredPct: 0,
    locumProductivityPct: 85,
  };

  const [inputs, setInputs] = useState<VacancyCostInputs>(defaults);
  const update = <K extends keyof VacancyCostInputs>(key: K, val: VacancyCostInputs[K]) =>
    setInputs((prev) => ({ ...prev, [key]: val }));

  const res = useMemo(() => computeVacancyCost(inputs), [inputs]);

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: '#4338CA', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          Editable Clinic Inputs
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Unfilled {brand.niche.short} seat &amp; locum bridge
        </h2>
      </div>

      <SliderNumberField
        id="vac-visits"
        label="Completed patient visits per clinical day"
        value={inputs.completedVisitsPerDay}
        min={4}
        max={36}
        step={1}
        suffix="visits"
        onChange={(v) => update('completedVisitsPerDay', v)}
      />
      <SliderNumberField
        id="vac-collection"
        label="Net collected revenue per completed visit"
        value={inputs.netCollectionPerVisit}
        min={50}
        max={350}
        step={5}
        prefix="$"
        hint="Actual cash collected after payer contractual adjustments, not billed charges."
        onChange={(v) => update('netCollectionPerVisit', v)}
      />
      <SliderNumberField
        id="vac-days-wk"
        label="Clinical days per week"
        value={inputs.clinicalDaysPerWeek}
        min={1}
        max={6}
        step={0.5}
        suffix="days/wk"
        onChange={(v) => update('clinicalDaysPerWeek', v)}
      />
      <SliderNumberField
        id="vac-cal-days"
        label="Total calendar days seat stays unfilled"
        value={inputs.vacancyCalendarDays}
        min={15}
        max={180}
        step={5}
        suffix="days"
        hint="Include recruiting, notice period, state licensure, and payer credentialing lead time."
        onChange={(v) => update('vacancyCalendarDays', v)}
      />
      <SliderNumberField
        id="vac-salary"
        label="Planned annual base salary"
        value={inputs.annualBaseSalary}
        min={80000}
        max={240000}
        step={1000}
        prefix="$"
        onChange={(v) => update('annualBaseSalary', v)}
      />
      <SliderNumberField
        id="vac-load"
        label="Benefits, FICA & malpractice load (%)"
        value={inputs.benefitsAndPayrollLoadPct}
        min={0}
        max={40}
        step={1}
        suffix="%"
        onChange={(v) => update('benefitsAndPayrollLoadPct', v)}
      />

      <div style={{ paddingTop: '12px', borderTop: '1px solid #ECE2DA' }}>
        <div style={{ fontSize: '12px', fontWeight: 800, color: '#6F6168', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '10px' }}>
          Optional Locum Tenens Bridge
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <SliderNumberField
            id="vac-locum-pct"
            label="Share of vacant shifts covered by locum (%)"
            value={inputs.locumDaysCoveredPct}
            min={0}
            max={100}
            step={10}
            suffix="%"
            onChange={(v) => update('locumDaysCoveredPct', v)}
          />
          {inputs.locumDaysCoveredPct > 0 && (
            <>
              <SliderNumberField
                id="vac-locum-rate"
                label="All-in locum daily agency invoice"
                value={inputs.locumDailyRate}
                min={600}
                max={2400}
                step={50}
                prefix="$"
                onChange={(v) => update('locumDailyRate', v)}
              />
              <SliderNumberField
                id="vac-locum-prod"
                label="Locum visit throughput vs permanent clinician (%)"
                value={inputs.locumProductivityPct}
                min={50}
                max={110}
                step={5}
                suffix="%"
                onChange={(v) => update('locumProductivityPct', v)}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow={`Net Clinic Vacancy Impact · ${inputs.vacancyCalendarDays} Days`}
      badge={<NpStamp label={`${formatUsd(res.dailyNetBleed)} / day bleed`} tone="poor" />}
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(res.netVacancyLossNoLocum)}
          unit="net lost margin"
          tone="poor"
          verdict={
            <>
              <strong>{Math.round(res.totalVisitsUnfilled).toLocaleString('en-US')} unserved patient visits</strong> across{' '}
              {Math.round(res.clinicalWorkdaysMissed)} missed clinic days ({formatUsd(res.dailyNetBleed)} net bleed per calendar day after subtracting saved compensation).
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'Foregone gross collections', value: formatUsd(res.grossCollectionsForegone), tone: 'poor' },
          { label: 'Saved salary + load', value: formatUsd(res.savedSalaryAndBenefits), tone: 'good' },
          { label: 'Missed patient visits', value: Math.round(res.totalVisitsUnfilled).toLocaleString('en-US') },
          { label: 'Daily net bleed', value: `${formatUsd(res.dailyNetBleed)}/day`, tone: 'cautious' },
        ]}
      />

      {inputs.locumDaysCoveredPct > 0 && (
        <div style={{ padding: '14px 16px', borderRadius: '14px', background: '#EEF2FF', border: '1px solid #C7D2FE' }}>
          <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#3730A3', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '4px' }}>
            Locum Bridge Scenario ({inputs.locumDaysCoveredPct}% coverage)
          </div>
          <p style={{ fontSize: '13px', color: '#1F1A1D', margin: 0, lineHeight: 1.55 }}>
            Recovering <strong>{Math.round(res.locumVisitsRecovered)} visits</strong> ({formatUsd(res.locumCollectionsRecovered)}) against{' '}
            <strong>{formatUsd(res.locumTotalSpend)}</strong> in locum spend leaves a net vacancy cost of{' '}
            <strong>{formatUsd(res.netPositionWithLocum)}</strong> (
            {res.locumNetAdvantage >= 0
              ? `saves ${formatUsd(res.locumNetAdvantage)} vs leaving the panel uncovered`
              : `costs ${formatUsd(Math.abs(res.locumNetAdvantage))} more in direct cash, though preserves patient panel retention`}
            ).
          </p>
        </div>
      )}

      <BreakdownBarList
        items={res.milestones.map((m) => ({
          label: `${m.days} calendar days unfilled`,
          sublabel: `${m.lostPatientVisits.toLocaleString('en-US')} missed visits`,
          value: Math.max(0, m.netRevenueLostNoLocum),
          formatted: formatUsd(m.netRevenueLostNoLocum),
          color: m.days >= 90 ? '#BE123C' : '#BE185D',
        }))}
      />

      <ShareableToolbar
        queryParams={{
          v: inputs.completedVisitsPerDay,
          c: inputs.netCollectionPerVisit,
          d: inputs.vacancyCalendarDays,
          s: inputs.annualBaseSalary,
          loc: inputs.locumDaysCoveredPct,
        }}
        showPrint
        printLabel="Print CFO summary"
        onReset={() => setInputs(defaults)}
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <NpReceiptSlip
        caption={`${inputs.vacancyCalendarDays}-Day Vacancy Financial Impact Receipt`}
        lines={[
          {
            label: 'Foregone gross collections',
            note: `${Math.round(res.totalVisitsUnfilled).toLocaleString('en-US')} missed visits × ${formatUsd(inputs.netCollectionPerVisit)}/visit`,
            amount: res.grossCollectionsForegone,
            tone: 'minus',
          },
          {
            label: 'Unpaid salary, payroll & benefits offset',
            note: `${inputs.vacancyCalendarDays} days of ${formatUsd(inputs.annualBaseSalary)} + ${inputs.benefitsAndPayrollLoadPct}% load`,
            amount: -res.savedSalaryAndBenefits,
            tone: 'plus',
          },
          {
            label: 'Net clinic vacancy impact (no locum)',
            note: `${formatUsd(res.dailyNetBleed)} per calendar day`,
            amount: res.netVacancyLossNoLocum,
            kind: 'total',
          },
        ]}
      />

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <Link
          href="/post-job"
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
          Post your {brand.niche.short} role now <ArrowRight size={15} />
        </Link>
        <Link
          href="/tools/cost-per-hire-calculator"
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
          Compare recruiting channel fees <ArrowRight size={14} />
        </Link>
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
          figure: formatUsd(res.netVacancyLossNoLocum),
          label: `${inputs.vacancyCalendarDays}d net bleed`,
        }}
      />
    </div>
  );
}
