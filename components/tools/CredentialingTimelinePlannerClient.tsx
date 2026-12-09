'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Download } from 'lucide-react';
import { brand } from '@/config/brand';
import ToolStyles from './ToolStyles';
import { ShareableToolbar, SliderNumberField } from './ToolUiHelpers';
import {
  buildCredentialingIcs,
  computeCredentialingTimeline,
  type CredentialingInputs,
} from './employer-ops-models';
import {
  NpBigFigure,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, controlStyle, labelStyle } from './tool-theme';

export default function CredentialingTimelinePlannerClient() {
  const defaults: CredentialingInputs = {
    targetGoLiveIso: '2027-03-01',
    alreadyLicensedInState: false,
    needsHospitalPrivileges: false,
    stateBonDays: 35,
    deaAndCsrDays: 21,
    caqhAndMalpracticeDays: 14,
    payerPanelingDays: 75,
    hospitalPrivilegingDays: 90,
    ehrAndOnboardingDays: 14,
  };

  const [inputs, setInputs] = useState<CredentialingInputs>(defaults);
  const set = <K extends keyof CredentialingInputs>(k: K, v: CredentialingInputs[K]) =>
    setInputs((prev) => ({ ...prev, [k]: v }));

  const plan = useMemo(() => computeCredentialingTimeline(inputs), [inputs]);
  const totalSpan = Math.max(1, plan.totalLeadTimeCalendarDays);

  const downloadIcs = () => {
    const ics = buildCredentialingIcs(plan, `${brand.niche.short} Onboarding`);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `np-credentialing-golive-${plan.targetGoLiveIso}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: '#4338CA', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          Reverse Go-Live Gantt Planner
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Target first billable patient day
        </h2>
      </div>

      <div>
        <label htmlFor="cred-golive" style={labelStyle}>Target first billable patient day</label>
        <input
          id="cred-golive"
          className="tool-control"
          type="date"
          value={inputs.targetGoLiveIso}
          onChange={(e) => set('targetGoLiveIso', e.target.value)}
          style={controlStyle}
        />
      </div>

      <label
        htmlFor="cred-licensed"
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
          id="cred-licensed"
          className="tool-control"
          type="checkbox"
          checked={inputs.alreadyLicensedInState}
          onChange={(e) => set('alreadyLicensedInState', e.target.checked)}
          style={{ width: '17px', height: '17px', accentColor: TOOL_ACCENT }}
        />
        <span style={{ fontSize: '13px', fontWeight: 600, color: '#1F1A1D' }}>
          Candidate already holds active in-state APRN license
        </span>
      </label>

      <label
        htmlFor="cred-hosp"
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
          id="cred-hosp"
          className="tool-control"
          type="checkbox"
          checked={inputs.needsHospitalPrivileges}
          onChange={(e) => set('needsHospitalPrivileges', e.target.checked)}
          style={{ width: '17px', height: '17px', accentColor: TOOL_ACCENT }}
        />
        <span style={{ fontSize: '13px', fontWeight: 600, color: '#1F1A1D' }}>
          Role requires hospital or ASC medical-staff privileging
        </span>
      </label>

      {!inputs.alreadyLicensedInState && (
        <SliderNumberField
          id="cred-bon"
          label="State BON endorsement / initial APRN processing (days)"
          value={inputs.stateBonDays}
          min={7}
          max={120}
          step={1}
          suffix="days"
          hint="Enter your state board’s current processing turnaround."
          onChange={(v) => set('stateBonDays', v)}
        />
      )}

      <SliderNumberField
        id="cred-caqh"
        label="NPI taxonomy, CAQH attestation & malpractice COI (days)"
        value={inputs.caqhAndMalpracticeDays}
        min={3}
        max={45}
        step={1}
        suffix="days"
        onChange={(v) => set('caqhAndMalpracticeDays', v)}
      />

      <SliderNumberField
        id="cred-dea"
        label="Federal DEA & state CSR registration (days)"
        value={inputs.deaAndCsrDays}
        min={0}
        max={75}
        step={1}
        suffix="days"
        onChange={(v) => set('deaAndCsrDays', v)}
      />

      <SliderNumberField
        id="cred-payer"
        label="PECOS, Medicaid & commercial payer enrollment (days)"
        value={inputs.payerPanelingDays}
        min={15}
        max={150}
        step={5}
        suffix="days"
        hint="Replace with your slowest major payer’s current roster turnaround."
        onChange={(v) => set('payerPanelingDays', v)}
      />

      {inputs.needsHospitalPrivileges && (
        <SliderNumberField
          id="cred-priv"
          label="Hospital MEC & Governing Board privileging (days)"
          value={inputs.hospitalPrivilegingDays}
          min={30}
          max={180}
          step={5}
          suffix="days"
          onChange={(v) => set('hospitalPrivilegingDays', v)}
        />
      )}

      <SliderNumberField
        id="cred-ehr"
        label="EHR build, EPCS token & clinical orientation (days)"
        value={inputs.ehrAndOnboardingDays}
        min={3}
        max={45}
        step={1}
        suffix="days"
        onChange={(v) => set('ehrAndOnboardingDays', v)}
      />
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow="Latest Safe Signed-Offer Date"
      badge={<NpStamp label={`${plan.totalLeadTimeCalendarDays} days lead`} tone="employer" />}
    >
      <div aria-live="polite">
        <NpBigFigure
          value={plan.latestOfferSignIso}
          unit="sign by"
          tone="brand"
          verdict={
            <>
              Total critical-path lead time: <strong>{plan.totalLeadTimeCalendarDays} calendar days</strong> before your{' '}
              <strong>{plan.targetGoLiveIso}</strong> target go-live date. Add recruiting time on top to decide when to post the role.
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'Sign offer by', value: plan.latestOfferSignIso, tone: 'brand' },
          { label: 'Target go-live', value: plan.targetGoLiveIso, tone: 'good' },
          { label: 'Critical path', value: `${plan.totalLeadTimeCalendarDays} days` },
          { label: 'Active tracks', value: `${plan.milestones.length} tracks` },
        ]}
      />

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        <button
          type="button"
          onClick={downloadIcs}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 16px',
            borderRadius: '999px',
            border: 'none',
            background: TOOL_ACCENT,
            color: '#FFFFFF',
            fontSize: '12.5px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <Download size={14} /> Export .ics Calendar
        </button>
        <ShareableToolbar
          queryParams={{
            date: inputs.targetGoLiveIso,
            lic: inputs.alreadyLicensedInState ? 1 : 0,
            hosp: inputs.needsHospitalPrivileges ? 1 : 0,
            pay: inputs.payerPanelingDays,
          }}
          showPrint
          onReset={() => setInputs(defaults)}
        />
      </div>
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: 0 }}>
        Reverse-Gantt Credentialing Schedule
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {plan.milestones.map((m) => {
          const leftPct = Math.max(0, ((totalSpan - m.offsetStartDaysBeforeGoLive) / totalSpan) * 100);
          const widthPct = Math.max(6, (m.durationDays / totalSpan) * 100);
          return (
            <div
              key={m.id}
              style={{
                padding: '14px 16px',
                borderRadius: '16px',
                background: '#FAF5F0',
                border: m.criticalPath ? '1.5px solid #FBCFE8' : '1px solid #ECE2DA',
              }}
            >
              <div className="tool-milestone" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', marginBottom: '6px' }}>
                <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#1F1A1D' }}>
                  {m.label}
                  {m.criticalPath && (
                    <span style={{ marginLeft: '8px', fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#FDF2F8', border: '1px solid #FBCFE8', color: '#9D174D' }}>
                      Critical path
                    </span>
                  )}
                </span>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#5A4A42', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                  {m.startIso} to {m.endIso} ({m.durationDays}d)
                </span>
              </div>

              <div style={{ position: 'relative', height: '10px', borderRadius: '999px', background: '#EDE3DA', overflow: 'hidden', marginBottom: '7px' }}>
                <div
                  style={{
                    position: 'absolute',
                    left: `${Math.min(94, leftPct)}%`,
                    width: `${Math.min(100 - Math.min(94, leftPct), widthPct)}%`,
                    height: '100%',
                    borderRadius: '999px',
                    background: m.criticalPath ? '#BE185D' : '#4338CA',
                  }}
                />
              </div>

              <p style={{ fontSize: '12px', color: '#5A4A42', margin: 0, lineHeight: 1.45 }}>{m.note}</p>
            </div>
          );
        })}
      </div>

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <Link href="/post-job" style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '11px 18px', borderRadius: '999px', background: TOOL_ACCENT, color: '#FFFFFF', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}>
          Start recruiting ahead of deadline <ArrowRight size={15} />
        </Link>
        <Link href="/tools/licensure-checker" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '11px 16px', borderRadius: '999px', background: '#FAF5F0', border: '1px solid #E5D7CE', color: '#1F1A1D', fontSize: '13px', fontWeight: 700, textDecoration: 'none' }}>
          Check state licensure rules <ArrowRight size={14} />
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
          figure: plan.latestOfferSignIso,
          label: `${plan.totalLeadTimeCalendarDays}d lead`,
        }}
      />
    </div>
  );
}
