'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckSquare, ShieldAlert } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { BreakdownBarList, ShareableToolbar, SliderNumberField } from './ToolUiHelpers';
import {
  INCIDENT_TO_COMPLIANCE_RULES,
  computeIncidentToRoi,
  type IncidentToInputs,
} from './employer-ops-models';
import {
  NpBigFigure,
  NpReceiptSlip,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, formatUsd } from './tool-theme';

export default function IncidentToRoiCalculatorClient() {
  const defaults: IncidentToInputs = {
    annualTotalVisits: 3800,
    medicarePayerSharePct: 35,
    medicarePhysicianFeeScheduleAllowed: 132,
    commercialFollows85SharePct: 15,
    commercialPhysicianAllowed: 155,
    compliantQualifyingVisitsPct: 45,
    mdSupervisionHoursPerWeek: 2,
    mdHourlyCost: 145,
    workingWeeksPerYear: 47,
  };

  const [inputs, setInputs] = useState<IncidentToInputs>(defaults);
  const [checkedRules, setCheckedRules] = useState<Record<number, boolean>>({
    0: true,
    1: true,
    2: true,
    3: true,
    4: true,
  });

  const set = <K extends keyof IncidentToInputs>(k: K, v: IncidentToInputs[K]) =>
    setInputs((prev) => ({ ...prev, [k]: v }));

  const res = useMemo(() => computeIncidentToRoi(inputs), [inputs]);
  const allRulesChecked = INCIDENT_TO_COMPLIANCE_RULES.every((_, idx) => checkedRules[idx]);
  const positiveLift = res.netAnnualLiftAfterSupervision >= 0;

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: '#4338CA', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          CMS 42 CFR 410.26 Care-Team Model
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          85% direct NPI vs 100% incident-to
        </h2>
      </div>

      <SliderNumberField
        id="inc-visits"
        label="Annual completed clinician visits"
        value={inputs.annualTotalVisits}
        min={800}
        max={7500}
        step={100}
        suffix="visits/yr"
        onChange={(v) => set('annualTotalVisits', v)}
      />
      <SliderNumberField
        id="inc-med-pct"
        label="Medicare fee-for-service / Medicare Advantage share (%)"
        value={inputs.medicarePayerSharePct}
        min={0}
        max={90}
        step={5}
        suffix="%"
        onChange={(v) => set('medicarePayerSharePct', v)}
      />
      <SliderNumberField
        id="inc-med-pfs"
        label="100% Medicare Physician Fee Schedule allowed per visit"
        value={inputs.medicarePhysicianFeeScheduleAllowed}
        min={65}
        max={260}
        step={2}
        prefix="$"
        hint={`At 85% direct NPI billing, each visit reimburses ${formatUsd(inputs.medicarePhysicianFeeScheduleAllowed * 0.85)}.`}
        onChange={(v) => set('medicarePhysicianFeeScheduleAllowed', v)}
      />
      <SliderNumberField
        id="inc-comm85"
        label="Commercial payer share that mirrors 85% / incident-to (%)"
        value={inputs.commercialFollows85SharePct}
        min={0}
        max={60}
        step={5}
        suffix="%"
        hint="Only enter commercial plans whose provider manual explicitly permits incident-to."
        onChange={(v) => set('commercialFollows85SharePct', v)}
      />
      <SliderNumberField
        id="inc-comm-pfs"
        label="Commercial physician allowed per visit"
        value={inputs.commercialPhysicianAllowed}
        min={80}
        max={320}
        step={5}
        prefix="$"
        onChange={(v) => set('commercialPhysicianAllowed', v)}
      />
      <SliderNumberField
        id="inc-qual-pct"
        label="Share of visits meeting ALL incident-to rules (%)"
        value={inputs.compliantQualifyingVisitsPct}
        min={0}
        max={90}
        step={5}
        suffix="%"
        hint="Established patient + established MD plan + no new problem + MD physically in office suite."
        onChange={(v) => set('compliantQualifyingVisitsPct', v)}
      />
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <SliderNumberField
          id="inc-md-hrs"
          label="MD supervision hrs/wk"
          value={inputs.mdSupervisionHoursPerWeek}
          min={0}
          max={12}
          step={0.5}
          onChange={(v) => set('mdSupervisionHoursPerWeek', v)}
        />
        <SliderNumberField
          id="inc-md-cost"
          label="MD hourly cost ($)"
          value={inputs.mdHourlyCost}
          min={80}
          max={300}
          step={5}
          prefix="$"
          onChange={(v) => set('mdHourlyCost', v)}
        />
      </div>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow="Net Annual Revenue Lift (After MD Supervision)"
      badge={
        <NpStamp
          label={allRulesChecked ? (positiveLift ? 'Net positive ROI' : 'Supervision exceeds lift') : 'Compliance gate open'}
          tone={!allRulesChecked ? 'cautious' : positiveLift ? 'good' : 'poor'}
        />
      }
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(res.netAnnualLiftAfterSupervision)}
          unit="/ yr net lift"
          tone={positiveLift ? 'good' : 'poor'}
          verdict={
            <>
              Gross 15% fee-schedule recapture of <strong>{formatUsd(res.grossIncidentToLift)}</strong> across{' '}
              <strong>{Math.round(res.qualifyingIncidentToMedicareVisits).toLocaleString('en-US')} qualifying Medicare visits</strong>{' '}
              (plus eligible commercial encounters), less <strong>{formatUsd(res.annualMdSupervisionCost)}</strong> in physician supervision time.
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'Gross 15% recapture', value: formatUsd(res.grossIncidentToLift), tone: 'good' },
          { label: 'MD supervision cost', value: formatUsd(res.annualMdSupervisionCost), tone: 'cautious' },
          { label: 'Qualifying Medicare visits', value: Math.round(res.qualifyingIncidentToMedicareVisits).toLocaleString('en-US') },
        ]}
      />

      <BreakdownBarList
        items={[
          {
            label: '100% Direct NPI Billing (85% Medicare PFS)',
            value: res.allDirect85Revenue,
            formatted: formatUsd(res.allDirect85Revenue),
            color: '#6F6168',
          },
          {
            label: 'Hybrid Compliant Incident-To + Direct Billing',
            value: res.hybridCompliantIncidentToRevenue,
            formatted: formatUsd(res.hybridCompliantIncidentToRevenue),
            color: '#BE185D',
          },
        ]}
      />

      <ShareableToolbar
        queryParams={{
          vis: inputs.annualTotalVisits,
          med: inputs.medicarePayerSharePct,
          q: inputs.compliantQualifyingVisitsPct,
          mdh: inputs.mdSupervisionHoursPerWeek,
        }}
        showPrint
        onReset={() => setInputs(defaults)}
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.15fr)', gap: '24px', alignItems: 'start' }}>
        <NpReceiptSlip
          caption="Annual Incident-To ROI Ledger"
          lines={[
            { label: '100% Direct NPI revenue (85% PFS)', amount: res.allDirect85Revenue },
            { label: 'Gross 15% incident-to fee-schedule lift', amount: res.grossIncidentToLift, tone: 'plus' },
            { label: 'Hybrid gross reimbursement', amount: res.hybridCompliantIncidentToRevenue, kind: 'subtotal' },
            { label: 'Annual MD direct-supervision time cost', amount: -res.annualMdSupervisionCost, tone: 'minus' },
            { label: 'Net annual lift after supervision', amount: res.netAnnualLiftAfterSupervision, kind: 'total' },
          ]}
        />

        <div
          style={{
            padding: '18px',
            borderRadius: '16px',
            background: allRulesChecked ? '#F0FDFA' : '#FFFBEB',
            border: allRulesChecked ? '1px solid #99F6E4' : '1px solid #FDE68A',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            {allRulesChecked ? <CheckSquare size={17} color="#0B5D56" /> : <ShieldAlert size={17} color="#B45309" />}
            <h3 className="font-lora" style={{ fontSize: '1.05rem', fontWeight: 700, color: '#1F1A1D', margin: 0 }}>
              CMS 42 CFR 410.26 Compliance Gate
            </h3>
          </div>
          <p style={{ fontSize: '12.5px', color: '#3F353A', margin: '0 0 12px', lineHeight: 1.5 }}>
            Uncheck any condition that is NOT met on an encounter; whenever even one rule fails, CMS requires billing directly under the rendering clinician’s NPI at 85%.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {INCIDENT_TO_COMPLIANCE_RULES.map((rule, idx) => {
              const cbId = `inc-rule-${idx}`;
              return (
                <label
                  key={rule.title}
                  htmlFor={cbId}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '9px',
                    padding: '9px 11px',
                    borderRadius: '10px',
                    background: '#FFFFFF',
                    border: '1px solid #ECE2DA',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    id={cbId}
                    className="tool-control"
                    type="checkbox"
                    checked={Boolean(checkedRules[idx])}
                    onChange={(e) => setCheckedRules((prev) => ({ ...prev, [idx]: e.target.checked }))}
                    style={{ width: '16px', height: '16px', marginTop: '2px', accentColor: TOOL_ACCENT }}
                  />
                  <span style={{ fontSize: '12px', color: '#1F1A1D', lineHeight: 1.48 }}>
                    <strong>{rule.title}:</strong> {rule.detail}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <Link href="/post-job" style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '11px 18px', borderRadius: '999px', background: TOOL_ACCENT, color: '#FFFFFF', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}>
          Hire for your care team <ArrowRight size={15} />
        </Link>
        <Link href="/tools/clinic-profitability-calculator" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '11px 16px', borderRadius: '999px', background: '#FAF5F0', border: '1px solid #E5D7CE', color: '#1F1A1D', fontSize: '13px', fontWeight: 700, textDecoration: 'none' }}>
          Full seat P&amp;L modeler <ArrowRight size={14} />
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
          figure: formatUsd(res.netAnnualLiftAfterSupervision),
          label: 'net annual lift',
        }}
      />
    </div>
  );
}
