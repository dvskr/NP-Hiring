'use client';

/**
 * Private-practice revenue projector (P3 #6a) — client widget.
 *
 * Every default comes from ./practice-revenue-model.ts, which mirrors the
 * revenue model published on /resources/private-practice-guide. The two inputs
 * the guide has no figure for (no-show rate, fixed annual costs) start at zero
 * and are labelled "your assumption" in the UI.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Info } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { ShareableToolbar } from './ToolUiHelpers';
import {
  NpBigFigure,
  NpReceiptSlip,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, controlStyle, formatUsd, formatUsdK, labelStyle, selectStyle } from './tool-theme';
import {
  DEFAULT_SCENARIO_KEY,
  GUIDE_MODEL,
  GUIDE_SCENARIOS,
  PRACTICE_GUIDE_PATH,
  guideBand,
  oneMoreVisitPerWeek,
  presetFor,
  project,
  sensitivity,
  type ProjectorInputs,
  type SensitivityRow,
} from './practice-revenue-model';

type InputDraft = Record<keyof ProjectorInputs, string>;

const DEFAULT_SCENARIO =
  GUIDE_SCENARIOS.find((scenario) => scenario.key === DEFAULT_SCENARIO_KEY) ?? GUIDE_SCENARIOS[0];

function toDraft(inputs: ProjectorInputs): InputDraft {
  return {
    visitsPerWeek: String(inputs.visitsPerWeek),
    weeksPerYear: String(inputs.weeksPerYear),
    collectedPerVisit: String(inputs.collectedPerVisit),
    overheadPct: String(Math.round(inputs.overheadPct * 10) / 10),
    noShowPct: String(inputs.noShowPct),
    fixedAnnualCosts: String(inputs.fixedAnnualCosts),
  };
}

const num = (raw: string): number => {
  const parsed = Number.parseFloat(raw.replace(/[^0-9.]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

function fromDraft(draft: InputDraft): ProjectorInputs {
  return {
    visitsPerWeek: num(draft.visitsPerWeek),
    weeksPerYear: num(draft.weeksPerYear),
    collectedPerVisit: num(draft.collectedPerVisit),
    overheadPct: num(draft.overheadPct),
    noShowPct: num(draft.noShowPct),
    fixedAnnualCosts: num(draft.fixedAnnualCosts),
  };
}

const pctLabel = (step: number): string => `${step > 0 ? '+' : ''}${Math.round(step * 100)}%`;
const trim = (value: number): string => String(Math.round(value * 10) / 10);

function driverValueLabel(driver: SensitivityRow['driver'], value: number): string {
  if (driver === 'collectedPerVisit') return formatUsd(value);
  if (driver === 'overheadPct') return `${trim(value)}% of collections`;
  return `${trim(value)} visits/wk`;
}

interface FieldProps {
  id: string;
  label: string;
  hint: string;
  value: string;
  prefix?: string;
  suffix?: string;
  step?: number;
  onChange: (next: string) => void;
}

function NumberField({ id, label, hint, value, prefix, suffix, step = 1, onChange }: FieldProps) {
  const hintId = `${id}-hint`;
  return (
    <div>
      <label htmlFor={id} style={labelStyle}>{label}</label>
      <div style={{ position: 'relative' }}>
        {prefix && (
          <span aria-hidden="true" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', fontSize: '15px', fontWeight: 600, color: '#6F6168' }}>
            {prefix}
          </span>
        )}
        <input
          id={id}
          className="tool-control"
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          value={value}
          aria-describedby={hintId}
          onChange={(event) => onChange(event.target.value)}
          style={{
            ...controlStyle,
            paddingLeft: prefix ? '28px' : '14px',
            paddingRight: suffix ? '36px' : '14px',
          }}
        />
        {suffix && (
          <span aria-hidden="true" style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', fontSize: '14px', fontWeight: 600, color: '#6F6168' }}>
            {suffix}
          </span>
        )}
      </div>
      <p id={hintId} style={{ fontSize: '11.5px', color: '#6F6168', margin: '5px 0 0', lineHeight: 1.45 }}>
        {hint}
      </p>
    </div>
  );
}

export default function PracticeRevenueProjector() {
  const [scenarioKey, setScenarioKey] = useState(DEFAULT_SCENARIO.key);
  const [draft, setDraft] = useState<InputDraft>(() => toDraft(presetFor(DEFAULT_SCENARIO)));

  const scenario = GUIDE_SCENARIOS.find((s) => s.key === scenarioKey) ?? DEFAULT_SCENARIO;
  const inputs = useMemo(() => fromDraft(draft), [draft]);
  const result = useMemo(() => project(inputs), [inputs]);
  const rows = useMemo(() => sensitivity(inputs), [inputs]);
  const perExtraVisit = useMemo(() => oneMoreVisitPerWeek(inputs), [inputs]);
  const band = useMemo(() => guideBand(scenario), [scenario]);

  const overheadRow = rows.find((row) => row.driver === 'overheadPct');
  const overheadUp = overheadRow?.points[overheadRow.points.length - 1];

  const set = (key: keyof InputDraft) => (next: string) =>
    setDraft((current) => ({ ...current, [key]: next }));

  const applyScenario = (key: string) => {
    const next = GUIDE_SCENARIOS.find((s) => s.key === key);
    if (!next) return;
    setScenarioKey(key);
    setDraft(toDraft(presetFor(next)));
  };

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '13px 15px', borderRadius: '14px', background: '#FFFBEB', border: '1px solid #FDE68A' }}>
        <AlertTriangle size={16} color="#B45309" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
        <p style={{ fontSize: '12.5px', color: '#78350F', margin: 0, lineHeight: 1.55 }}>
          <strong>Illustration of arithmetic, not a financial projection.</strong> It multiplies volume and
          per-visit collections and subtracts overhead. Check the sensitivity table below to see how much the
          answer moves when assumptions shift.
        </p>
      </div>

      <div>
        <label htmlFor="practice-scenario" style={labelStyle}>Start from a published scenario</label>
        <select
          id="practice-scenario"
          className="tool-control"
          value={scenarioKey}
          onChange={(event) => applyScenario(event.target.value)}
          style={selectStyle}
        >
          {GUIDE_SCENARIOS.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
      </div>

      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: '14px' }}>
        <NumberField
          id="practice-visits"
          label="Scheduled visits per week"
          hint={`Guide band for ${scenario.label.toLowerCase()}: ${scenario.visitsPerWeek.min} to ${scenario.visitsPerWeek.max}.`}
          value={draft.visitsPerWeek}
          onChange={set('visitsPerWeek')}
        />
        <NumberField
          id="practice-weeks"
          label="Working weeks per year"
          hint={`Guide default: ${GUIDE_MODEL.workingWeeksPerYear}, allowing six weeks off.`}
          value={draft.weeksPerYear}
          onChange={set('weeksPerYear')}
        />
        <NumberField
          id="practice-collected"
          label="Collected per completed visit"
          hint={`Guide planning inputs: $${GUIDE_MODEL.insuranceCollectedPerVisit} insurance, $${GUIDE_MODEL.cashCollectedPerVisit} cash-pay.`}
          value={draft.collectedPerVisit}
          prefix="$"
          step={5}
          onChange={set('collectedPerVisit')}
        />
        <NumberField
          id="practice-overhead"
          label="Overhead, share of collections"
          hint={`Guide band: ${Math.round(scenario.overhead.min * 100)} to ${Math.round(scenario.overhead.max * 100)}%.`}
          value={draft.overheadPct}
          suffix="%"
          onChange={set('overheadPct')}
        />
        <NumberField
          id="practice-noshow"
          label="No-shows and late cancellations"
          hint="Your assumption. Starts at 0."
          value={draft.noShowPct}
          suffix="%"
          onChange={set('noShowPct')}
        />
        <NumberField
          id="practice-fixed"
          label="Fixed annual costs on top"
          hint="Your assumption (lease, EHR, billing). Starts at 0."
          value={draft.fixedAnnualCosts}
          prefix="$"
          step={1000}
          onChange={set('fixedAnnualCosts')}
        />
      </div>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow="Modelled Net Before Tax"
      badge={<NpStamp label={`${Math.round(result.totalCostPctOfGross)}% total costs`} tone="brand" />}
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(result.netBeforeTax)}
          unit="pre-tax / yr"
          tone="brand"
          verdict={
            <>
              From {Math.round(result.completedVisits).toLocaleString('en-US')} completed visits and{' '}
              <strong>{formatUsd(result.grossCollections)}</strong> of gross collections, less{' '}
              {formatUsd(result.totalCosts)} of costs ({Math.round(result.totalCostPctOfGross)}% of collections).
              Before self-employment and income tax.
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'Gross collections', value: formatUsd(result.grossCollections) },
          { label: 'Net per visit', value: formatUsd(result.netPerCompletedVisit), tone: 'good' },
          { label: '+1 visit / wk worth', value: formatUsd(perExtraVisit), note: 'Per year' },
        ]}
      />

      <NpReceiptSlip
        caption="Annual Practice P&L Receipt"
        lines={[
          { label: 'Gross collections', note: `${Math.round(result.completedVisits).toLocaleString('en-US')} completed visits`, amount: result.grossCollections },
          { label: 'Variable overhead', note: `${trim(inputs.overheadPct)}% of collections`, amount: -result.overheadCost, tone: 'minus' },
          { label: 'Fixed annual costs', amount: -result.fixedCosts, tone: 'minus' },
          { label: 'Modelled net before tax', note: `${formatUsd(result.netPerCompletedVisit)} per completed visit`, amount: result.netBeforeTax, kind: 'total' },
        ]}
      />

      <ShareableToolbar
        queryParams={{ s: scenarioKey, v: inputs.visitsPerWeek, c: inputs.collectedPerVisit }}
        showPrint
        onReset={() => applyScenario(DEFAULT_SCENARIO.key)}
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', gap: '9px', alignItems: 'flex-start', padding: '14px 16px', borderRadius: '14px', background: '#FAF5F0', border: '1px solid #ECE2DA' }}>
        <Info size={15} color="#6F6168" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
        <p style={{ fontSize: '12.5px', color: '#5A4A42', margin: 0, lineHeight: 1.6 }}>
          Our{' '}
          <Link href={PRACTICE_GUIDE_PATH} className="tool-link" style={{ color: TOOL_ACCENT, fontWeight: 700, textDecoration: 'none' }}>
            private practice guide
          </Link>{' '}
          publishes {scenario.label.toLowerCase()} as {formatUsdK(band.grossMin)} to {formatUsdK(band.grossMax)}{' '}
          gross and {formatUsdK(band.netMin)} to {formatUsdK(band.netMax)} net, pairing its lowest volume with
          its highest overhead and vice versa. The figure above is a single point inside that method.
        </p>
      </div>

      <div>
        <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: '0 0 6px' }}>
          How wrong can this be?
        </h3>
        <p style={{ fontSize: '12.5px', color: '#5A4A42', margin: '0 0 14px', lineHeight: 1.55 }}>
          Each row moves one input and holds the rest. The column headings are moves relative to the value you
          entered, <strong>not percentage points</strong>.
          {overheadRow && overheadUp && overheadRow.baseValue > 0 && (
            <>
              {' '}On your {trim(overheadRow.baseValue)}% overhead share, the{' '}
              {pctLabel(overheadUp.step)} column is {trim(overheadUp.value)}% of collections, not{' '}
              {trim(overheadRow.baseValue + overheadUp.step * 100)}%.
            </>
          )}
          {' '}The largest swing is the number to verify first.
        </p>

        <div style={{ overflowX: 'auto' }}>
          <table className="phone-stack" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '520px' }}>
            <caption style={{ captionSide: 'bottom', textAlign: 'left', fontSize: '11.5px', color: '#6F6168', paddingTop: '8px' }}>
              Modelled net before tax when one input moves and the others hold.
            </caption>
            <thead>
              <tr style={{ borderBottom: '1px solid #E5D7CE' }}>
                <th scope="col" style={{ textAlign: 'left', padding: '9px 10px 9px 0', fontWeight: 700, color: '#3F353A' }}>Input</th>
                {rows[0]?.points.map((point) => (
                  <th key={point.step} scope="col" style={{ textAlign: 'right', padding: '9px 10px', fontWeight: 700, color: '#3F353A' }}>
                    {pctLabel(point.step)}
                  </th>
                ))}
                <th scope="col" style={{ textAlign: 'right', padding: '9px 0 9px 10px', fontWeight: 700, color: TOOL_ACCENT }}>Swing</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.driver} style={{ borderBottom: '1px solid #ECE2DA' }}>
                  <th scope="row" style={{ textAlign: 'left', padding: '10px 10px 10px 0', fontWeight: 700, color: '#1F1A1D' }}>
                    {row.label}
                    <span style={{ display: 'block', fontWeight: 600, fontSize: '11px', color: '#6F6168' }}>
                      you entered {driverValueLabel(row.driver, row.baseValue)}
                    </span>
                  </th>
                  {row.points.map((point) => (
                    <td key={point.step} data-label={pctLabel(point.step)} style={{ textAlign: 'right', padding: '10px', color: '#5A4A42', fontVariantNumeric: 'tabular-nums' }}>
                      {formatUsdK(point.net)}
                      <span style={{ display: 'block', fontSize: '11px', color: '#6F6168' }}>
                        at {driverValueLabel(row.driver, point.value)}
                      </span>
                    </td>
                  ))}
                  <td data-label="Swing" style={{ textAlign: 'right', padding: '10px 0 10px 10px', fontWeight: 800, color: '#9D174D', fontVariantNumeric: 'tabular-nums' }}>
                    {formatUsdK(row.swing)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p style={{ fontSize: '13px', color: '#3F353A', margin: 0, lineHeight: 1.55, padding: '13px 15px', borderRadius: '14px', background: '#FAF5F0', border: '1px solid #ECE2DA' }}>
        One more scheduled visit a week, all else equal, is worth{' '}
        <strong>{formatUsd(perExtraVisit)}</strong> a year at these inputs.
      </p>

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '9px' }}>
        <Link href={PRACTICE_GUIDE_PATH} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '999px', background: TOOL_ACCENT, color: '#FFFFFF', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}>
          Read the full startup guide <ArrowRight size={14} />
        </Link>
        <Link href="/tools/1099-vs-w2-calculator" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '999px', background: '#EEF2FF', color: '#4338CA', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}>
          What comes off after tax <ArrowRight size={14} />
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
          figure: formatUsd(result.netBeforeTax),
          label: 'modelled net / yr',
        }}
      />
    </div>
  );
}
