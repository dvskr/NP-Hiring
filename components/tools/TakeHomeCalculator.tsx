'use client';

/**
 * 1099 vs W-2 take-home calculator (P2 #4).
 *
 * All arithmetic lives in ./take-home-model.ts and all rates live in
 * ./federal-tax-model.ts — this component only collects inputs and renders.
 *
 * TRUTH RULES honoured here:
 *  - The starting numbers are PLACEHOLDERS, labelled as such in the UI. The
 *    two salary placeholders derive from config/niche/salary.ts (this board's
 *    typical W-2 band), never from an invented survey figure.
 *  - The tax-year model, its sources, and its exclusions render on the page
 *    (see AssumptionsPanel on the route) and come from the same module the
 *    math uses.
 *  - The tax year is the `taxYear` prop, chosen by the page on the server
 *    (taxModelYearFor). The label and the arithmetic both use it, so the
 *    server HTML, the hydrated state and the rest of the page agree on one
 *    year even while a visitor's clock is already past New Year.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { salaryConfig } from '@/config/niche/salary';
import { brand } from '@/config/brand';
import {
  FILING_STATUS_LABELS,
  type FilingStatus,
  type TaxModelYear,
} from './federal-tax-model';
import { computeTakeHome, type TakeHomeInputs } from './take-home-model';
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
import { TOOL_ACCENT, controlStyle, formatUsd, labelStyle, selectStyle } from './tool-theme';

const TYPICAL_BAND = salaryConfig.normalizer.typical;
const DEFAULT_W2_SALARY = Math.round((TYPICAL_BAND.min + TYPICAL_BAND.max) / 2);
const DEFAULT_HOURLY_RATE = Math.round(TYPICAL_BAND.max / salaryConfig.hoursPerYear);

const DEFAULTS: TakeHomeInputs = {
  filingStatus: 'single',
  hoursPerWeek: 40,
  paidDaysOff: 25,
  w2Salary: DEFAULT_W2_SALARY,
  w2EmployerMatchPct: 3,
  w2EmployeePremium: 2_400,
  contractHourlyRate: DEFAULT_HOURLY_RATE,
  contractBusinessExpenses: 6_000,
  contractHealthPremium: 9_000,
  contractRetirement: 6_000,
};

type NumericField = Exclude<keyof TakeHomeInputs, 'filingStatus'>;

interface FieldDef {
  key: NumericField;
  label: string;
  hint?: string;
  prefix?: string;
  suffix?: string;
  step: number;
}

const SHARED_FIELDS: readonly FieldDef[] = [
  { key: 'hoursPerWeek', label: 'Hours worked per week', suffix: 'hrs', step: 1 },
  {
    key: 'paidDaysOff',
    label: 'Days off per year',
    hint: 'PTO plus holidays. Paid on W-2. Unpaid on 1099, where it reduces billable hours.',
    suffix: 'days',
    step: 1,
  },
];

const W2_FIELDS: readonly FieldDef[] = [
  {
    key: 'w2Salary',
    label: 'Annual base salary',
    hint: 'Placeholder is this board’s typical band midpoint. Replace it with your offer.',
    prefix: '$',
    step: 1_000,
  },
  {
    key: 'w2EmployerMatchPct',
    label: 'Employer retirement match',
    hint: 'Percent of salary the employer contributes. Counted as money you keep.',
    suffix: '%',
    step: 0.5,
  },
  {
    key: 'w2EmployeePremium',
    label: 'Your health premium share',
    hint: 'Your annual payroll deduction for coverage. Treated as a pre-tax deduction.',
    prefix: '$',
    step: 100,
  },
];

const CONTRACT_FIELDS: readonly FieldDef[] = [
  {
    key: 'contractHourlyRate',
    label: 'Contract hourly rate',
    hint: 'Placeholder annualizes the top of this board’s typical band. Replace it with your rate.',
    prefix: '$',
    step: 1,
  },
  {
    key: 'contractBusinessExpenses',
    label: 'Deductible business expenses',
    hint: 'Annual total for malpractice, licensure, CME, equipment, and home office.',
    prefix: '$',
    step: 500,
  },
  {
    key: 'contractHealthPremium',
    label: 'Health insurance you buy',
    hint: 'Annual premium you pay yourself. Deducted above the line where income allows.',
    prefix: '$',
    step: 500,
  },
  {
    key: 'contractRetirement',
    label: 'Retirement you fund',
    hint: 'Annual cash into a SEP-IRA or solo 401(k). Counted as money you keep, not as a deduction.',
    prefix: '$',
    step: 500,
  },
];

function parseNumber(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

type RawFields = Record<NumericField, string>;

const NUMERIC_KEYS: NumericField[] = [
  'hoursPerWeek',
  'paidDaysOff',
  'w2Salary',
  'w2EmployerMatchPct',
  'w2EmployeePremium',
  'contractHourlyRate',
  'contractBusinessExpenses',
  'contractHealthPremium',
  'contractRetirement',
];

const DEFAULT_RAW: RawFields = NUMERIC_KEYS.reduce((acc, key) => {
  acc[key] = String(DEFAULTS[key]);
  return acc;
}, {} as RawFields);

export default function TakeHomeCalculator({ taxYear }: { taxYear: TaxModelYear }) {
  const [filingStatus, setFilingStatus] = useState<FilingStatus>(DEFAULTS.filingStatus);
  const [raw, setRaw] = useState<RawFields>(DEFAULT_RAW);

  const values: TakeHomeInputs = useMemo(() => {
    const parsed = NUMERIC_KEYS.reduce((acc, key) => {
      acc[key] = parseNumber(raw[key]);
      return acc;
    }, {} as Record<NumericField, number>);
    return { filingStatus, ...parsed };
  }, [filingStatus, raw]);

  const result = useMemo(() => computeTakeHome(values, taxYear), [values, taxYear]);

  const setNumeric = (key: NumericField, next: string) =>
    setRaw((prev) => ({ ...prev, [key]: next }));

  const reset = () => {
    setFilingStatus(DEFAULTS.filingStatus);
    setRaw(DEFAULT_RAW);
  };

  const contractAhead = result.netPositionDelta >= 0;

  const renderField = (field: FieldDef) => {
    const inputId = `takehome-${field.key}`;
    const hintId = field.hint ? `${inputId}-hint` : undefined;
    return (
      <div key={field.key}>
        <label htmlFor={inputId} style={labelStyle}>{field.label}</label>
        <div style={{ position: 'relative' }}>
          {field.prefix && (
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                fontSize: '15px',
                fontWeight: 600,
                color: '#64748B',
              }}
            >
              {field.prefix}
            </span>
          )}
          <input
            id={inputId}
            className="tool-control"
            type="number"
            inputMode="decimal"
            min={0}
            step={field.step}
            value={raw[field.key]}
            onChange={(e) => setNumeric(field.key, e.target.value)}
            aria-describedby={hintId}
            style={{
              ...controlStyle,
              paddingLeft: field.prefix ? '28px' : controlStyle.paddingLeft,
              paddingRight: field.suffix ? '52px' : controlStyle.paddingRight,
            }}
          />
          {field.suffix && (
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                right: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                fontSize: '13px',
                fontWeight: 600,
                color: '#64748B',
              }}
            >
              {field.suffix}
            </span>
          )}
        </div>
        {field.hint && (
          <p id={hintId} style={{ fontSize: '11.5px', color: '#6F6168', margin: '5px 0 0', lineHeight: 1.45 }}>
            {field.hint}
          </p>
        )}
      </div>
    );
  };

  const inputsPaper = (
    <form onSubmit={(e) => e.preventDefault()} aria-label="Take-home comparison inputs">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
        <div>
          <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
            Tax Year {taxYear} · Federal Model
          </span>
          <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 4px' }}>
            Your numbers
          </h2>
          <p style={{ fontSize: '12.5px', color: '#6F6168', margin: 0, lineHeight: 1.5 }}>
            Every field starts on a placeholder. Replace each one with the offers in front of you.
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          style={{
            flexShrink: 0,
            padding: '7px 14px',
            borderRadius: '999px',
            cursor: 'pointer',
            border: '1px solid #E5D7CE',
            background: '#FAF5F0',
            fontSize: '12px',
            fontWeight: 700,
            color: '#1F1A1D',
          }}
        >
          Reset
        </button>
      </div>

      <div style={{ marginBottom: '18px' }}>
        <label htmlFor="takehome-filing" style={labelStyle}>Filing status</label>
        <select
          id="takehome-filing"
          className="tool-control"
          value={filingStatus}
          onChange={(e) => setFilingStatus(e.target.value as FilingStatus)}
          style={selectStyle}
        >
          {(Object.keys(FILING_STATUS_LABELS) as FilingStatus[]).map((status) => (
            <option key={status} value={status}>{FILING_STATUS_LABELS[status]}</option>
          ))}
        </select>
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: '0 0 18px' }}>
        <legend style={{ fontSize: '12px', fontWeight: 800, color: '#6F6168', textTransform: 'uppercase', letterSpacing: '0.08em', padding: 0, marginBottom: '10px' }}>
          Both roles
        </legend>
        <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
          {SHARED_FIELDS.map(renderField)}
        </div>
      </fieldset>

      <fieldset style={{ border: 0, padding: 0, margin: '0 0 18px' }}>
        <legend style={{ fontSize: '12px', fontWeight: 800, color: '#4338CA', textTransform: 'uppercase', letterSpacing: '0.08em', padding: 0, marginBottom: '10px' }}>
          W-2 employee offer
        </legend>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {W2_FIELDS.map(renderField)}
        </div>
      </fieldset>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontSize: '12px', fontWeight: 800, color: '#B45309', textTransform: 'uppercase', letterSpacing: '0.08em', padding: 0, marginBottom: '10px' }}>
          1099 contract offer
        </legend>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {CONTRACT_FIELDS.map(renderField)}
        </div>
      </fieldset>
    </form>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow={contractAhead ? '1099 comes out ahead' : 'W-2 comes out ahead'}
      badge={<NpStamp label={contractAhead ? '1099 leads' : 'W-2 leads'} tone={contractAhead ? 'cautious' : 'employer'} />}
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(Math.abs(result.netPositionDelta))}
          unit="/ year spread"
          tone={contractAhead ? 'cautious' : 'employer'}
          verdict={
            <>
              Difference in <strong>net position</strong>: cash after federal tax and insurance, measured the same way on both sides, plus any retirement dollars an <em>employer</em> adds. Both columns work{' '}
              <strong>{Math.round(result.billableHours).toLocaleString('en-US')} hours</strong>.
              {result.breakEvenHourlyRate !== null && (
                <>
                  {' '}Break-even contract rate: <strong>{formatUsd(result.breakEvenHourlyRate)}/hr</strong>.
                </>
              )}
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'W-2 net position', value: formatUsd(result.w2.netPosition), note: `${formatUsd(result.w2EffectiveHourly)}/hr`, tone: !contractAhead ? 'employer' : undefined },
          { label: '1099 net position', value: formatUsd(result.contract.netPosition), note: `${formatUsd(result.contractEffectiveHourly)}/hr`, tone: contractAhead ? 'cautious' : undefined },
          {
            label: 'Break-even 1099 rate',
            value: result.breakEvenHourlyRate !== null ? `${formatUsd(result.breakEvenHourlyRate)}/hr` : 'n/a',
            note: 'Matches W-2 net',
          },
          { label: 'Billable hours / yr', value: Math.round(result.billableHours).toLocaleString('en-US'), note: `${values.paidDaysOff} days off` },
        ]}
      />

      <BreakdownBarList
        items={[
          {
            label: 'W-2 net position (cash + employer match)',
            value: Math.max(0, result.w2.netPosition),
            formatted: formatUsd(result.w2.netPosition),
            color: '#4338CA',
          },
          {
            label: '1099 net position (after tax, expenses & health)',
            value: Math.max(0, result.contract.netPosition),
            formatted: formatUsd(result.contract.netPosition),
            color: '#B45309',
          },
        ]}
      />

      <ShareableToolbar
        queryParams={{
          fs: filingStatus,
          w2: values.w2Salary,
          hr: values.contractHourlyRate,
        }}
        showPrint
        onReset={reset}
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', alignItems: 'start' }}>
        <NpReceiptSlip
          caption="W-2 Employee Ledger"
          lines={[
            { label: 'Gross salary', amount: result.w2.gross },
            { label: 'Health premium (pre-tax)', amount: -result.w2.employeePremium, tone: 'minus' },
            { label: 'FICA withheld', amount: -result.w2.payrollTax, tone: 'minus' },
            { label: 'Federal income tax', amount: -result.w2.federalTax, tone: 'minus' },
            { label: 'Cash after tax', amount: result.w2.cashAfterTax, kind: 'subtotal' },
            { label: 'Employer retirement match', amount: result.w2.employerMatch, tone: 'plus' },
            {
              label: 'W-2 net position',
              note: `${Math.round(result.w2.marginalRate * 100)}% marginal bracket · ${formatUsd(result.w2EffectiveHourly)}/hr`,
              amount: result.w2.netPosition,
              kind: 'total',
            },
          ]}
        />

        <NpReceiptSlip
          caption="1099 Contractor Ledger"
          lines={[
            { label: 'Gross contract income', amount: result.contract.gross },
            { label: 'Business expenses', amount: -result.contract.businessExpenses, tone: 'minus' },
            { label: 'Self-employment tax', amount: -result.contract.selfEmploymentTax, tone: 'minus' },
            { label: 'Federal income tax', amount: -result.contract.federalTax, tone: 'minus' },
            { label: 'Health insurance', amount: -result.contract.healthPremium, tone: 'minus' },
            {
              label: 'Cash after tax',
              note: `Includes ${formatUsd(result.contract.retirement)} self-funded retirement`,
              amount: result.contract.cashAfterTax,
              kind: 'subtotal',
            },
            {
              label: '1099 net position',
              note: `${Math.round(result.contract.marginalRate * 100)}% marginal bracket · ${formatUsd(result.contractEffectiveHourly)}/hr`,
              amount: result.contract.netPosition,
              kind: 'total',
            },
          ]}
        />
      </div>

      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)', gap: '20px', alignItems: 'start' }}>
        <NpReceiptSlip
          caption="Where the 1099 deductions land"
          lines={[
            { label: 'Net profit after business expenses', amount: result.contract.netProfit },
            { label: 'Half of self-employment tax deduction', amount: -result.contract.halfSeDeduction, tone: 'minus' },
            { label: 'Self-employed health premium deduction', amount: -result.contract.healthPremiumDeduction, tone: 'minus' },
            { label: 'Taxable income after standard deduction', amount: result.contract.taxableIncome, kind: 'total' },
          ]}
          foot={`Federal only, tax year ${taxYear}. State and local income tax are not included. Read the assumptions below before you rely on any figure here.`}
        />

        <div style={{ padding: '18px 20px', borderRadius: '18px', background: '#FAF5F0', border: '1px solid #ECE2DA' }}>
          <h3 className="font-lora" style={{ fontSize: '1.05rem', fontWeight: 700, color: '#1F1A1D', margin: '0 0 12px' }}>
            Find a real rate to enter
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {[
              { href: '/jobs/1099', label: '1099 roles' },
              { href: '/jobs/locum-tenens', label: 'Locum tenens' },
              { href: '/jobs/contract', label: 'Contract roles' },
              { href: '/jobs/per-diem', label: 'Per diem' },
              { href: '/salary-guide', label: `${brand.niche.short} salary guide` },
              { href: '/resources/1099-vs-w2', label: '1099 vs W2 guide' },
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
                  textDecoration: 'none',
                  background: '#FFFFFF',
                  border: '1px solid #E5D7CE',
                  color: TOOL_ACCENT,
                  fontSize: '12.5px',
                  fontWeight: 700,
                }}
              >
                {l.label} <ArrowRight size={12} />
              </Link>
            ))}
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
          figure: formatUsd(Math.abs(result.netPositionDelta)),
          label: contractAhead ? '1099 ahead / yr' : 'W-2 ahead / yr',
        }}
      />
    </div>
  );
}
