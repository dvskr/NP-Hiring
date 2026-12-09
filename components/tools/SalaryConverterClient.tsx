'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { BreakdownBarList, ShareableToolbar, SliderNumberField } from './ToolUiHelpers';
import {
  SHIFT_SCHEDULE_PRESETS,
  convertClinicianPay,
  type PayInputUnit,
  type ShiftSchedulePresetId,
} from './clinician-comp-models';
import {
  NpBigFigure,
  NpReceiptSlip,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, controlStyle, formatUsd, labelStyle, selectStyle } from './tool-theme';

export default function SalaryConverterClient() {
  const [presetId, setPresetId] = useState<ShiftSchedulePresetId>('3x12');
  const [amount, setAmount] = useState(72);
  const [unit, setUnit] = useState<PayInputUnit>('hourly');
  const [shiftsPerWeek, setShiftsPerWeek] = useState(3);
  const [hoursPerShift, setHoursPerShift] = useState(12);
  const [paidPtoWeeks, setPaidPtoWeeks] = useState(4);
  const [unpaidAdminHoursPerWeek, setUnpaidAdminHoursPerWeek] = useState(3);
  const [isHourlyUnpaidTimeOff, setIsHourlyUnpaidTimeOff] = useState(false);

  const applyPreset = (id: ShiftSchedulePresetId) => {
    setPresetId(id);
    const found = SHIFT_SCHEDULE_PRESETS.find((p) => p.id === id);
    if (found) {
      setShiftsPerWeek(found.shiftsPerWeek);
      setHoursPerShift(found.hoursPerShift);
    }
  };

  const res = useMemo(
    () =>
      convertClinicianPay({
        amount,
        unit,
        shiftsPerWeek,
        hoursPerShift,
        paidPtoWeeks,
        unpaidAdminHoursPerWeek,
        isHourlyUnpaidTimeOff,
      }),
    [amount, unit, shiftsPerWeek, hoursPerShift, paidPtoWeeks, unpaidAdminHoursPerWeek, isHourlyUnpaidTimeOff],
  );

  const dragPct =
    res.nominalHourlyRate > 0
      ? Math.max(0, Math.round(((res.nominalHourlyRate - res.trueWorkedHourlyRate) / res.nominalHourlyRate) * 100))
      : 0;

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          Shift &amp; Schedule Pay Math
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Convert hourly, per-shift, and annual pay
        </h2>
      </div>

      {/* Schedule Preset Chips */}
      <div>
        <span style={{ ...labelStyle, marginBottom: '8px' }}>Shift pattern preset</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {SHIFT_SCHEDULE_PRESETS.map((p) => {
            const active = presetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => applyPreset(p.id)}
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
      </div>

      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <div>
          <label htmlFor="scv-amount" style={labelStyle}>Pay amount ($)</label>
          <input
            id="scv-amount"
            className="tool-control"
            type="number"
            min={0}
            step="any"
            value={amount}
            onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
            style={controlStyle}
          />
        </div>
        <div>
          <label htmlFor="scv-unit" style={labelStyle}>Pay period</label>
          <select
            id="scv-unit"
            className="tool-control"
            value={unit}
            onChange={(e) => {
              const next = e.target.value as PayInputUnit;
              setUnit(next);
              if (next === 'annual' && amount < 1000) setAmount(135000);
              if (next === 'hourly' && amount > 1000) setAmount(70);
              if (next === 'shift' && (amount < 150 || amount > 5000)) setAmount(860);
            }}
            style={selectStyle}
          >
            <option value="hourly">Per Hour</option>
            <option value="shift">Per Shift</option>
            <option value="weekly">Per Week</option>
            <option value="biweekly">Biweekly (26/yr)</option>
            <option value="monthly">Per Month</option>
            <option value="annual">Annual Salary</option>
          </select>
        </div>
      </div>

      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="scv-shifts"
          label="Shifts per week"
          value={shiftsPerWeek}
          min={1}
          max={6}
          step={0.5}
          onChange={(v) => {
            setPresetId('custom');
            setShiftsPerWeek(v);
          }}
        />
        <SliderNumberField
          id="scv-hrs"
          label="Hours per shift"
          value={hoursPerShift}
          min={4}
          max={16}
          step={1}
          suffix="hrs"
          onChange={(v) => {
            setPresetId('custom');
            setHoursPerShift(v);
          }}
        />
      </div>

      <SliderNumberField
        id="scv-pto"
        label="Time off / PTO weeks per year"
        value={paidPtoWeeks}
        min={0}
        max={12}
        step={1}
        suffix="wks"
        onChange={setPaidPtoWeeks}
      />

      <SliderNumberField
        id="scv-chart"
        label="Unpaid charting / inbox hours per worked week"
        value={unpaidAdminHoursPerWeek}
        min={0}
        max={15}
        step={0.5}
        suffix="hrs/wk"
        onChange={setUnpaidAdminHoursPerWeek}
      />

      {(unit === 'hourly' || unit === 'shift' || unit === 'weekly') && (
        <label
          htmlFor="scv-unpaid-off"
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
            id="scv-unpaid-off"
            className="tool-control"
            type="checkbox"
            checked={isHourlyUnpaidTimeOff}
            onChange={(e) => setIsHourlyUnpaidTimeOff(e.target.checked)}
            style={{ width: '17px', height: '17px', accentColor: TOOL_ACCENT }}
          />
          <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#1F1A1D' }}>
            PRN / Per Diem / 1099 (weeks off are unpaid rather than paid PTO)
          </span>
        </label>
      )}
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow={`Annual Gross Pay · ${res.scheduledWeeklyHours} scheduled hrs/wk`}
      badge={<NpStamp label={isHourlyUnpaidTimeOff ? 'Unpaid time off' : 'Paid PTO'} tone={isHourlyUnpaidTimeOff ? 'cautious' : 'brand'} />}
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(res.annualGross)}
          unit="a year"
          tone="brand"
          verdict={
            <>
              Nominal scheduled rate: <strong>${res.nominalHourlyRate.toFixed(2)}/hr</strong>. Factoring{' '}
              {paidPtoWeeks} wks off and {Math.round(res.unpaidChartingAnnualDragHours)} unpaid charting hrs/yr, your true worked rate is{' '}
              <strong>${res.trueWorkedHourlyRate.toFixed(2)}/hr</strong>.
            </>
          }
        />
      </div>

      <NpReceiptSlip
        caption="Converted Pay Schedule"
        lines={[
          { label: 'Per hour (scheduled)', amount: `$${res.nominalHourlyRate.toFixed(2)}`, highlight: unit === 'hourly' },
          {
            label: 'True worked hourly',
            note: dragPct > 0 ? `${dragPct}% effective charting/schedule drag` : 'Matches nominal hourly rate',
            amount: `$${res.trueWorkedHourlyRate.toFixed(2)}`,
          },
          { label: `Per ${hoursPerShift}-hr shift`, amount: res.perShiftGross, highlight: unit === 'shift' },
          { label: 'Weekly gross', amount: res.weeklyGross, highlight: unit === 'weekly' },
          { label: 'Biweekly (26 paychecks)', amount: res.biweeklyGross, highlight: unit === 'biweekly' },
          { label: 'Monthly gross (12/yr)', amount: res.monthlyGross, highlight: unit === 'monthly' },
          { label: 'Annual gross salary', amount: res.annualGross, kind: 'total', highlight: unit === 'annual' },
        ]}
        foot="Gross pre-tax pay before federal, state, and FICA withholding."
      />

      <ShareableToolbar
        queryParams={{
          amt: amount,
          u: unit,
          sh: shiftsPerWeek,
          hr: hoursPerShift,
          pto: paidPtoWeeks,
          ch: unpaidAdminHoursPerWeek,
        }}
        showPrint
        onReset={() => {
          applyPreset('3x12');
          setAmount(72);
          setUnit('hourly');
          setPaidPtoWeeks(4);
          setUnpaidAdminHoursPerWeek(3);
          setIsHourlyUnpaidTimeOff(false);
        }}
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 1fr)', gap: '24px', alignItems: 'start' }}>
        <div>
          <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: '0 0 12px' }}>
            Annual Hours Breakdown
          </h3>
          <BreakdownBarList
            items={[
              {
                label: 'Direct clinical shift hours worked',
                value: res.actualClinicalHoursWorked,
                formatted: `${Math.round(res.actualClinicalHoursWorked).toLocaleString('en-US')} hrs`,
                color: '#BE185D',
              },
              {
                label: 'Uncompensated charting & inbox hours',
                value: res.unpaidChartingAnnualDragHours,
                formatted: `${Math.round(res.unpaidChartingAnnualDragHours).toLocaleString('en-US')} hrs`,
                color: '#D97706',
              },
            ]}
          />
        </div>

        <NpStatTileGrid
          items={[
            { label: 'Scheduled weekly hrs', value: `${res.scheduledWeeklyHours} hrs` },
            { label: 'Clinical hrs / yr', value: `${Math.round(res.actualClinicalHoursWorked).toLocaleString('en-US')}` },
            { label: 'Unpaid charting / yr', value: `${Math.round(res.unpaidChartingAnnualDragHours).toLocaleString('en-US')} hrs`, tone: res.unpaidChartingAnnualDragHours > 0 ? 'cautious' : 'good' },
            { label: 'True hourly rate', value: `$${res.trueWorkedHourlyRate.toFixed(2)}/hr`, tone: 'brand' },
          ]}
        />
      </div>

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <Link
          href="/tools/1099-vs-w2-calculator"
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
          Calculate after-tax take-home <ArrowRight size={15} />
        </Link>
        <Link
          href="/jobs"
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
          Browse open roles <ArrowRight size={14} />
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
          figure: formatUsd(res.annualGross),
          label: `$${res.trueWorkedHourlyRate.toFixed(2)}/hr true rate`,
        }}
      />
    </div>
  );
}
