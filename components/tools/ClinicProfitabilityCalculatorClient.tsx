'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { brand } from '@/config/brand';
import ToolStyles from './ToolStyles';
import { BreakdownBarList, ShareableToolbar, SliderNumberField } from './ToolUiHelpers';
import { computeClinicProfitability, type ClinicProfitabilityInputs } from './employer-ops-models';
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
  defaultW2Base: number;
}

export default function ClinicProfitabilityCalculatorClient({ defaultW2Base }: Props) {
  const defaults: ClinicProfitabilityInputs = {
    scheduledVisitsPerDay: 18,
    noShowPct: 10,
    clinicalDaysPerWeek: 4.5,
    workingWeeksPerYear: 47,
    netCollectionPerVisit: 135,
    w2BaseSalary: defaultW2Base,
    benefitsAndPayrollPct: 22,
    annualCmeAndMalpractice: 6000,
    contractorClinicianSplitPct: 65,
    collaboratingMdMonthlyRetainer: 1000,
    monthlySupportAndEhrOverhead: 2200,
  };

  const [inputs, setInputs] = useState<ClinicProfitabilityInputs>(defaults);
  const set = <K extends keyof ClinicProfitabilityInputs>(k: K, v: ClinicProfitabilityInputs[K]) =>
    setInputs((prev) => ({ ...prev, [k]: v }));

  const res = useMemo(() => computeClinicProfitability(inputs), [inputs]);
  const w2Profitable = res.w2AnnualNetMargin >= 0;
  const w2Leads = res.w2AnnualNetMargin >= res.split1099AnnualNetMargin;

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: '#4338CA', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          Editable Clinic Unit Economics
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          {brand.niche.short} seat volume, collections &amp; cost
        </h2>
      </div>

      <h3 style={{ fontSize: '12px', fontWeight: 800, color: '#6F6168', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '2px 0 0' }}>
        1. Patient Volume &amp; Collections
      </h3>
      <SliderNumberField
        id="cp-visits"
        label="Scheduled visits per clinic day"
        value={inputs.scheduledVisitsPerDay}
        min={6}
        max={36}
        step={1}
        suffix="visits"
        onChange={(v) => set('scheduledVisitsPerDay', v)}
      />
      <SliderNumberField
        id="cp-noshow"
        label="No-show & late-cancellation rate (%)"
        value={inputs.noShowPct}
        min={0}
        max={35}
        step={1}
        suffix="%"
        onChange={(v) => set('noShowPct', v)}
      />
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="cp-days"
          label="Clinic days / wk"
          value={inputs.clinicalDaysPerWeek}
          min={1}
          max={6}
          step={0.5}
          onChange={(v) => set('clinicalDaysPerWeek', v)}
        />
        <SliderNumberField
          id="cp-weeks"
          label="Working weeks / yr"
          value={inputs.workingWeeksPerYear}
          min={36}
          max={52}
          step={1}
          onChange={(v) => set('workingWeeksPerYear', v)}
        />
      </div>
      <SliderNumberField
        id="cp-col"
        label="Net collection per completed visit"
        value={inputs.netCollectionPerVisit}
        min={55}
        max={350}
        step={5}
        prefix="$"
        onChange={(v) => set('netCollectionPerVisit', v)}
      />

      <h3 style={{ fontSize: '12px', fontWeight: 800, color: '#6F6168', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '8px 0 0', paddingTop: '12px', borderTop: '1px solid #ECE2DA' }}>
        2. W-2 Compensation vs 1099 Split &amp; Support Costs
      </h3>
      <SliderNumberField
        id="cp-w2base"
        label="W-2 annual base salary"
        value={inputs.w2BaseSalary}
        min={85000}
        max={230000}
        step={1000}
        prefix="$"
        onChange={(v) => set('w2BaseSalary', v)}
      />
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="cp-load"
          label="Payroll & benefits (%)"
          value={inputs.benefitsAndPayrollPct}
          min={8}
          max={38}
          step={1}
          suffix="%"
          onChange={(v) => set('benefitsAndPayrollPct', v)}
        />
        <SliderNumberField
          id="cp-cme"
          label="CME + Malpractice / yr"
          value={inputs.annualCmeAndMalpractice}
          min={0}
          max={20000}
          step={500}
          prefix="$"
          onChange={(v) => set('annualCmeAndMalpractice', v)}
        />
      </div>
      <SliderNumberField
        id="cp-split"
        label="Alternative 1099 clinician share of collections (%)"
        value={inputs.contractorClinicianSplitPct}
        min={40}
        max={85}
        step={1}
        suffix="%"
        hint={`Clinic retains ${100 - inputs.contractorClinicianSplitPct}% of collections to cover overhead and margin.`}
        onChange={(v) => set('contractorClinicianSplitPct', v)}
      />
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="cp-mdfee"
          label="Collaborating MD / mo"
          value={inputs.collaboratingMdMonthlyRetainer}
          min={0}
          max={4000}
          step={100}
          prefix="$"
          hint="Set to zero in full-practice states."
          onChange={(v) => set('collaboratingMdMonthlyRetainer', v)}
        />
        <SliderNumberField
          id="cp-overhead"
          label="Seat EHR / MA / room / mo"
          value={inputs.monthlySupportAndEhrOverhead}
          min={0}
          max={12000}
          step={200}
          prefix="$"
          onChange={(v) => set('monthlySupportAndEhrOverhead', v)}
        />
      </div>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow="W-2 Employed Seat Contribution Margin"
      badge={
        <NpStamp
          label={w2Profitable ? (w2Leads ? 'W-2 highest margin' : '1099 split leads') : 'Below break-even'}
          tone={w2Profitable ? 'good' : 'poor'}
        />
      }
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(res.w2AnnualNetMargin)}
          unit={`/ yr (${res.w2MarginPct.toFixed(1)}% margin)`}
          tone={w2Profitable ? 'good' : 'poor'}
          verdict={
            <>
              From <strong>{formatUsd(res.grossAnnualCollections)}</strong> gross seat collections across{' '}
              <strong>{Math.round(res.completedVisitsPerYear).toLocaleString('en-US')} completed visits/yr</strong> ({res.completedVisitsPerDay.toFixed(1)}/day).
              Break-even sits at <strong>{res.w2BreakEvenCompletedVisitsPerDay.toFixed(1)} visits/day</strong> on W-2 vs{' '}
              <strong>{formatUsd(res.split1099AnnualNetMargin)}</strong>/yr on a {inputs.contractorClinicianSplitPct}/{100 - inputs.contractorClinicianSplitPct} split.
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'Gross collections', value: formatUsd(res.grossAnnualCollections), note: `${res.completedVisitsPerDay.toFixed(1)} visits/day` },
          { label: 'W-2 net margin', value: formatUsd(res.w2AnnualNetMargin), note: `${formatUsd(res.w2MonthlyNetMargin)}/mo`, tone: w2Profitable ? 'good' : 'poor' },
          { label: `1099 (${inputs.contractorClinicianSplitPct}%) margin`, value: formatUsd(res.split1099AnnualNetMargin), note: `${res.split1099MarginPct.toFixed(1)}% margin`, tone: 'employer' },
          { label: 'W-2 break-even pace', value: `${res.w2BreakEvenCompletedVisitsPerDay.toFixed(1)} / day`, note: 'Completed visits' },
        ]}
      />

      <BreakdownBarList
        maxOverride={Math.max(1, res.grossAnnualCollections)}
        items={[
          {
            label: 'Clinician base + payroll/benefits + CME/malpractice',
            value: res.w2TotalClinicianCost,
            formatted: formatUsd(res.w2TotalClinicianCost),
            color: '#4338CA',
          },
          {
            label: 'Collaborating MD retainer + seat EHR/support overhead',
            value: res.annualFixedPracticeSupportCost,
            formatted: formatUsd(res.annualFixedPracticeSupportCost),
            color: '#6F6168',
          },
          {
            label: res.w2AnnualNetMargin >= 0 ? 'Net clinic contribution margin (W-2)' : 'Net clinic deficit (W-2)',
            value: Math.abs(res.w2AnnualNetMargin),
            formatted: formatUsd(res.w2AnnualNetMargin),
            color: res.w2AnnualNetMargin >= 0 ? '#0F766E' : '#BE123C',
          },
        ]}
      />

      <ShareableToolbar
        queryParams={{
          v: inputs.scheduledVisitsPerDay,
          ns: inputs.noShowPct,
          col: inputs.netCollectionPerVisit,
          w2: inputs.w2BaseSalary,
          sp: inputs.contractorClinicianSplitPct,
        }}
        showPrint
        printLabel="Print P&L summary"
        onReset={() => setInputs(defaults)}
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', alignItems: 'start' }}>
        <NpReceiptSlip
          caption="W-2 Employed Seat P&L"
          lines={[
            { label: 'Projected gross annual collections', amount: res.grossAnnualCollections },
            { label: 'W-2 loaded clinician cost', note: `Base + ${inputs.benefitsAndPayrollPct}% load + CME/malpractice`, amount: -res.w2TotalClinicianCost, tone: 'minus' },
            { label: 'Collaborating MD + seat EHR/support', amount: -res.annualFixedPracticeSupportCost, tone: 'minus' },
            {
              label: 'W-2 annual net contribution margin',
              note: `${formatUsd(res.w2MonthlyNetMargin)}/mo · Break-even ${res.w2BreakEvenCompletedVisitsPerDay.toFixed(1)} visits/day`,
              amount: res.w2AnnualNetMargin,
              kind: 'total',
            },
          ]}
        />

        <NpReceiptSlip
          caption={`1099 Split Seat P&L (${inputs.contractorClinicianSplitPct}% / ${100 - inputs.contractorClinicianSplitPct}%)`}
          lines={[
            { label: 'Projected gross annual collections', amount: res.grossAnnualCollections },
            { label: `Clinician ${inputs.contractorClinicianSplitPct}% split payout`, amount: -res.split1099ClinicianPayout, tone: 'minus' },
            { label: 'Collaborating MD + seat EHR/support', amount: -res.annualFixedPracticeSupportCost, tone: 'minus' },
            {
              label: '1099 split annual net contribution margin',
              note: `${formatUsd(res.split1099MonthlyNetMargin)}/mo · Break-even ${res.split1099BreakEvenCompletedVisitsPerDay.toFixed(1)} visits/day`,
              amount: res.split1099AnnualNetMargin,
              kind: 'total',
            },
          ]}
        />
      </div>

      <p style={{ fontSize: '13.5px', color: '#3F353A', margin: 0, lineHeight: 1.6 }}>
        {res.completedVisitsPerDay >= res.w2BreakEvenCompletedVisitsPerDay
          ? `Every completed visit above ${res.w2BreakEvenCompletedVisitsPerDay.toFixed(1)}/day contributes ${formatUsd(inputs.netCollectionPerVisit)} directly to practice operating margin.`
          : `Current volume sits ${(res.w2BreakEvenCompletedVisitsPerDay - res.completedVisitsPerDay).toFixed(1)} completed visits/day short of covering W-2 loaded cost plus seat overhead; a 1099 split lowers fixed ramp risk while panels fill.`}
      </p>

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
          Post this {brand.niche.short} role <ArrowRight size={15} />
        </Link>
        <Link
          href="/tools/incident-to-roi-calculator"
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
          Check Medicare 85% vs 100% incident-to <ArrowRight size={14} />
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
          figure: formatUsd(res.w2AnnualNetMargin),
          label: `${res.w2MarginPct.toFixed(1)}% W-2 margin`,
        }}
      />
    </div>
  );
}
