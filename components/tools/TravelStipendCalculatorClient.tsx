'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { BreakdownBarList, ShareableToolbar, SliderNumberField } from './ToolUiHelpers';
import {
  GSA_DESTINATION_PRESETS,
  computeTravelStipend,
  evaluateIrsTaxHome,
} from './clinician-comp-models';
import { FILING_STATUS_LABELS, type FilingStatus, type TaxModelYear } from './federal-tax-model';
import {
  NpBigFigure,
  NpReceiptSlip,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, formatUsd, labelStyle, selectStyle } from './tool-theme';

/**
 * `taxYear` is the tax year the page names in its method notes, chosen by the
 * page on the server (taxModelYearFor). The federal tax figures here use that
 * same year's tables, so the page and the calculator agree on one year.
 */
export default function TravelStipendCalculatorClient({
  nicheShort = 'NP',
  taxYear,
}: {
  nicheShort?: string;
  taxYear: TaxModelYear;
}) {
  const [filingStatus, setFilingStatus] = useState<FilingStatus>('single');
  const [presetId, setPresetId] = useState<string>('mid-metro');
  const [taxedHourlyRate, setTaxedHourlyRate] = useState(58);
  const [weeklyHours, setWeeklyHours] = useState(40);
  const [dailyLodgingStipend, setDailyLodgingStipend] = useState(165);
  const [dailyMieStipend, setDailyMieStipend] = useState(80);
  const [stipendDaysPerWeek, setStipendDaysPerWeek] = useState(7);
  const [assignmentWeeksPerYear, setAssignmentWeeksPerYear] = useState(46);
  const [monthlyDuplicatedHousingCost, setMonthlyDuplicatedHousingCost] = useState(1850);
  const [roundTripTravelReimbursement, setRoundTripTravelReimbursement] = useState(1200);
  const [permanentW2ComparisonSalary, setPermanentW2ComparisonSalary] = useState(135000);

  // IRS 3-factor + 12-month screener
  const [regularWorkAtTaxHome, setRegularWorkAtTaxHome] = useState(true);
  const [duplicatedLivingExpenses, setDuplicatedLivingExpenses] = useState(true);
  const [hasNotAbandonedHistoricalHome, setHasNotAbandonedHistoricalHome] = useState(true);
  const [underOneYearAtSingleLocation, setUnderOneYearAtSingleLocation] = useState(true);

  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const hr = Number(p.get('hr'));
      if (Number.isFinite(hr) && hr > 0) setTaxedHourlyRate(hr);
      const wh = Number(p.get('wh'));
      if (Number.isFinite(wh) && wh > 0) setWeeklyHours(wh);
      const lod = Number(p.get('lod'));
      if (Number.isFinite(lod) && lod >= 0) setDailyLodgingStipend(lod);
      const mie = Number(p.get('mie'));
      if (Number.isFinite(mie) && mie >= 0) setDailyMieStipend(mie);
      const wks = Number(p.get('wks'));
      if (Number.isFinite(wks) && wks >= 1 && wks <= 52) setAssignmentWeeksPerYear(wks);
      const dup = Number(p.get('dup'));
      if (Number.isFinite(dup) && dup >= 0) setMonthlyDuplicatedHousingCost(dup);
      const perm = Number(p.get('perm'));
      if (Number.isFinite(perm) && perm > 0) setPermanentW2ComparisonSalary(perm);
    } catch {
      // Ignore invalid URL query params
    }
  }, []);

  const taxHomeResult = useMemo(
    () =>
      evaluateIrsTaxHome({
        regularWorkAtTaxHome,
        duplicatedLivingExpenses,
        hasNotAbandonedHistoricalHome,
        underOneYearAtSingleLocation,
      }),
    [regularWorkAtTaxHome, duplicatedLivingExpenses, hasNotAbandonedHistoricalHome, underOneYearAtSingleLocation],
  );

  const result = useMemo(
    () =>
      computeTravelStipend({
        filingStatus,
        taxedHourlyRate,
        weeklyHours,
        dailyLodgingStipend: taxHomeResult.eligibleForTaxFreeStipends ? dailyLodgingStipend : 0,
        dailyMieStipend: taxHomeResult.eligibleForTaxFreeStipends ? dailyMieStipend : 0,
        stipendDaysPerWeek,
        assignmentWeeksPerYear,
        monthlyDuplicatedHousingCost,
        roundTripTravelReimbursement: taxHomeResult.eligibleForTaxFreeStipends ? roundTripTravelReimbursement : 0,
        permanentW2ComparisonSalary,
      }, taxYear),
    [
      filingStatus,
      taxedHourlyRate,
      weeklyHours,
      dailyLodgingStipend,
      dailyMieStipend,
      stipendDaysPerWeek,
      assignmentWeeksPerYear,
      monthlyDuplicatedHousingCost,
      roundTripTravelReimbursement,
      permanentW2ComparisonSalary,
      taxHomeResult.eligibleForTaxFreeStipends,
      taxYear,
    ],
  );

  const handlePresetChange = (id: string) => {
    setPresetId(id);
    const found = GSA_DESTINATION_PRESETS.find((g) => g.id === id);
    if (found) {
      setDailyLodgingStipend(found.dailyLodging);
      setDailyMieStipend(found.dailyMie);
    }
  };

  const handleReset = () => {
    setFilingStatus('single');
    handlePresetChange('mid-metro');
    setTaxedHourlyRate(58);
    setWeeklyHours(40);
    setStipendDaysPerWeek(7);
    setAssignmentWeeksPerYear(46);
    setMonthlyDuplicatedHousingCost(1850);
    setRoundTripTravelReimbursement(1200);
    setPermanentW2ComparisonSalary(135000);
    setRegularWorkAtTaxHome(true);
    setDuplicatedLivingExpenses(true);
    setHasNotAbandonedHistoricalHome(true);
    setUnderOneYearAtSingleLocation(true);
  };

  const breakdownItems = [
    {
      label: 'Annual taxed W-2 base wages',
      value: result.annualTaxedWages,
      formatted: formatUsd(result.annualTaxedWages),
      color: '#BE185D',
      sublabel: `${assignmentWeeksPerYear} wks × ${formatUsd(result.weeklyTaxedPay)}/wk`,
    },
    {
      label: 'Annual tax-free GSA lodging & M&IE stipends',
      value: result.annualTaxFreeStipends,
      formatted: formatUsd(result.annualTaxFreeStipends),
      color: '#0F766E',
      sublabel: taxHomeResult.eligibleForTaxFreeStipends ? 'Exempt when tax home qualifies' : 'Zeroed (tax home disqualified)',
    },
    {
      label: 'Travel net take-home (after federal tax & primary-home housing)',
      value: Math.max(0, result.travelNetTakeHomeAfterHousing),
      formatted: formatUsd(result.travelNetTakeHomeAfterHousing),
      color: '#4338CA',
    },
    {
      label: 'Permanent W-2 net take-home (after federal & FICA tax)',
      value: Math.max(0, result.permanentW2NetTakeHome),
      formatted: formatUsd(result.permanentW2NetTakeHome),
      color: '#6F6168',
      sublabel: `${formatUsd(permanentW2ComparisonSalary)} gross`,
    },
  ];

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          FY2026 GSA Per Diem &amp; Tax Home
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Assignment pay &amp; stipend inputs
        </h2>
      </div>

      <div className="tool-pair" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <div>
          <label htmlFor="tsc-preset" style={labelStyle}>FY2026 GSA destination tier</label>
          <select
            id="tsc-preset"
            className="tool-control"
            value={presetId}
            onChange={(e) => handlePresetChange(e.target.value)}
            style={selectStyle}
          >
            {GSA_DESTINATION_PRESETS.map((g) => (
              <option key={g.id} value={g.id}>{g.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="tsc-filing" style={labelStyle}>Federal tax filing status</label>
          <select
            id="tsc-filing"
            className="tool-control"
            value={filingStatus}
            onChange={(e) => setFilingStatus(e.target.value as FilingStatus)}
            style={selectStyle}
          >
            {(Object.keys(FILING_STATUS_LABELS) as FilingStatus[]).map((fs) => (
              <option key={fs} value={fs}>{FILING_STATUS_LABELS[fs]}</option>
            ))}
          </select>
        </div>
      </div>

      <SliderNumberField
        id="tsc-hourly"
        label="Taxed W-2 hourly base rate"
        value={taxedHourlyRate}
        min={20}
        max={130}
        step={1}
        prefix="$"
        suffix="/hr"
        onChange={setTaxedHourlyRate}
      />
      <SliderNumberField
        id="tsc-wh"
        label="Weekly clinical hours"
        value={weeklyHours}
        min={24}
        max={60}
        step={2}
        suffix="hrs/wk"
        onChange={setWeeklyHours}
      />
      <div className="tool-pair" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="tsc-lodging"
          label="Daily lodging stipend"
          value={dailyLodgingStipend}
          min={0}
          max={400}
          step={5}
          prefix="$"
          suffix="/day"
          onChange={setDailyLodgingStipend}
        />
        <SliderNumberField
          id="tsc-mie"
          label="Daily M&IE stipend"
          value={dailyMieStipend}
          min={0}
          max={120}
          step={2}
          prefix="$"
          suffix="/day"
          onChange={setDailyMieStipend}
        />
      </div>
      <div className="tool-pair" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="tsc-days"
          label="Stipend days per week"
          value={stipendDaysPerWeek}
          min={3}
          max={7}
          step={1}
          suffix="days"
          onChange={setStipendDaysPerWeek}
        />
        <SliderNumberField
          id="tsc-weeks"
          label="Assignment weeks per year"
          value={assignmentWeeksPerYear}
          min={13}
          max={50}
          step={1}
          suffix="wks"
          onChange={setAssignmentWeeksPerYear}
        />
      </div>
      <SliderNumberField
        id="tsc-dup"
        label="Monthly primary-home mortgage or lease (duplicated housing)"
        value={monthlyDuplicatedHousingCost}
        min={0}
        max={5000}
        step={50}
        prefix="$"
        suffix="/mo"
        hint="Maintaining a permanent primary residence while paying assignment housing justifies tax-free GSA stipends."
        onChange={setMonthlyDuplicatedHousingCost}
      />
      <SliderNumberField
        id="tsc-travel"
        label="Annual tax-free travel / mileage reimbursement"
        value={roundTripTravelReimbursement}
        min={0}
        max={5000}
        step={100}
        prefix="$"
        onChange={setRoundTripTravelReimbursement}
      />
      <SliderNumberField
        id="tsc-perm"
        label="Permanent staff W-2 salary to compare against"
        value={permanentW2ComparisonSalary}
        min={90000}
        max={240000}
        step={2500}
        prefix="$"
        suffix="/yr"
        onChange={setPermanentW2ComparisonSalary}
      />
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow="Blended Gross Hourly Equivalent"
      badge={
        <NpStamp
          label={taxHomeResult.eligibleForTaxFreeStipends ? 'Tax-free eligible' : 'Taxable stipends'}
          tone={taxHomeResult.eligibleForTaxFreeStipends ? 'good' : 'poor'}
        />
      }
    >
      <div aria-live="polite">
        <NpBigFigure
          value={`$${result.blendedGrossHourly.toFixed(2)}`}
          unit={`/hr (${formatUsd(result.weeklyGrossBlended)}/wk gross)`}
          tone={result.netAdvantageOverPerm >= 0 ? 'brand' : 'cautious'}
          verdict={
            <>
              Matches a permanent W-2 salary of <strong>{formatUsd(result.equivalentPermW2GrossNeeded)}</strong>.
              Net after-tax advantage vs {formatUsd(permanentW2ComparisonSalary)} staff role:{' '}
              <strong>
                {result.netAdvantageOverPerm >= 0 ? '+' : ''}
                {formatUsd(result.netAdvantageOverPerm)}/yr
              </strong>.
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'Weekly taxed pay', value: formatUsd(result.weeklyTaxedPay) },
          { label: 'Weekly untaxed stipend', value: formatUsd(result.weeklyTaxFreeStipend), tone: taxHomeResult.eligibleForTaxFreeStipends ? 'good' : 'poor' },
          { label: 'Equiv. perm W-2 gross', value: formatUsd(result.equivalentPermW2GrossNeeded) },
          {
            label: 'Net vs perm W-2',
            value: `${result.netAdvantageOverPerm >= 0 ? '+' : ''}${formatUsd(result.netAdvantageOverPerm)}`,
            tone: result.netAdvantageOverPerm >= 0 ? 'good' : 'poor',
          },
        ]}
      />

      {result.lowTaxedBaseWarning && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '14px',
            background: '#FFFBEB',
            border: '1px solid #FDE68A',
            fontSize: '12.5px',
            color: '#92400E',
            lineHeight: 1.5,
          }}
        >
          <strong>IRS wage-recharacterization caution:</strong> Taxed hourly rates below $35/hr for an advanced
          practice clinician can attract IRS scrutiny if stipends are used to disguise base wages.
        </div>
      )}

      <BreakdownBarList items={breakdownItems} />

      <ShareableToolbar
        queryParams={{
          hr: taxedHourlyRate,
          wh: weeklyHours,
          lod: dailyLodgingStipend,
          mie: dailyMieStipend,
          wks: assignmentWeeksPerYear,
          dup: monthlyDuplicatedHousingCost,
          perm: permanentW2ComparisonSalary,
        }}
        onReset={handleReset}
        showPrint
        printLabel="Print stipend breakdown"
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.1fr)', gap: '24px', alignItems: 'start' }}>
        <NpReceiptSlip
          caption="Annual Travel Net Cash Ledger"
          lines={[
            { label: 'Annual taxed W-2 wages', amount: result.annualTaxedWages },
            { label: 'Tax-free GSA stipends + travel', amount: result.annualTaxFreeStipends, tone: 'plus' },
            { label: 'Annual gross travel package', amount: result.annualGrossPackage, kind: 'subtotal' },
            { label: 'Est. federal income + FICA tax', note: 'Assessed on taxed base only', amount: -result.estimatedFederalAndFicaTax, tone: 'minus' },
            { label: 'Duplicated primary-home housing', note: 'During assignment months', amount: -result.annualDuplicatedHousingOutlay, tone: 'minus' },
            {
              label: 'Net cash after federal tax & housing',
              note: `vs ${formatUsd(result.permanentW2NetTakeHome)} perm W-2 net`,
              amount: result.travelNetTakeHomeAfterHousing,
              kind: 'total',
            },
          ]}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={19} color={TOOL_ACCENT} aria-hidden="true" />
            <h3 className="font-lora" style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1F1A1D', margin: 0 }}>
              IRS 3-factor tax-home &amp; 12-month screener
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              {
                id: 'tsc-th-work',
                checked: regularWorkAtTaxHome,
                onChange: setRegularWorkAtTaxHome,
                text: 'Factor 1: You perform a meaningful portion of work or maintain PRN clinical ties in your home area.',
              },
              {
                id: 'tsc-th-dup',
                checked: duplicatedLivingExpenses,
                onChange: setDuplicatedLivingExpenses,
                text: 'Factor 2: You incur substantial ongoing mortgage or fair-market lease expenses at your primary home while away.',
              },
              {
                id: 'tsc-th-hist',
                checked: hasNotAbandonedHistoricalHome,
                onChange: setHasNotAbandonedHistoricalHome,
                text: 'Factor 3: You have not abandoned your historical home (driver license, voter registration, regular return visits).',
              },
              {
                id: 'tsc-th-yr',
                checked: underOneYearAtSingleLocation,
                onChange: setUnderOneYearAtSingleLocation,
                text: '12-Month Rule: Assignment at this metro area is realistically expected to last 12 months or less.',
              },
            ].map((item) => (
              <label
                key={item.id}
                htmlFor={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: '#FAF5F0',
                  border: '1px solid #ECE2DA',
                  fontSize: '13px',
                  color: '#3F353A',
                  cursor: 'pointer',
                  lineHeight: 1.45,
                }}
              >
                <input
                  id={item.id}
                  className="tool-control"
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  style={{ marginTop: '2px', width: '16px', height: '16px', accentColor: TOOL_ACCENT, flexShrink: 0 }}
                />
                <span>{item.text}</span>
              </label>
            ))}
          </div>

          <div
            style={{
              padding: '14px 16px',
              borderRadius: '14px',
              background: taxHomeResult.eligibleForTaxFreeStipends ? '#F0FDFA' : '#FFF1F2',
              border: taxHomeResult.eligibleForTaxFreeStipends ? '1px solid #99F6E4' : '1px solid #FECDD3',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '13.5px', color: taxHomeResult.eligibleForTaxFreeStipends ? '#0B5D56' : '#9F1239', marginBottom: '4px' }}>
              {taxHomeResult.eligibleForTaxFreeStipends ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
              {taxHomeResult.statusHeadline}
            </div>
            <p style={{ fontSize: '12.5px', color: '#3F353A', margin: 0, lineHeight: 1.55 }}>
              {taxHomeResult.explanation}
            </p>
          </div>
        </div>
      </div>

      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '14px', borderTop: '1px solid #ECE2DA' }}>
        <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#3F353A' }}>
          Compare live per diem, contract, and permanent {nicheShort} openings
        </span>
        <Link
          href="/jobs"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '10px 18px',
            borderRadius: '999px',
            background: TOOL_ACCENT,
            color: '#FFFFFF',
            fontSize: '13px',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Browse {nicheShort} jobs <ArrowRight size={14} />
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
          figure: `$${result.blendedGrossHourly.toFixed(2)}/hr`,
          label: `${formatUsd(result.weeklyGrossBlended)}/wk gross`,
        }}
      />
    </div>
  );
}
