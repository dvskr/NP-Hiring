'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Download, Plus, Trash2 } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { BreakdownBarList, ShareableToolbar, SliderNumberField, ZeroPhiBanner } from './ToolUiHelpers';
import {
  CERTIFICATION_BOARD_RULES,
  ROTATION_DOMAINS,
  computeClinicalHoursProgress,
  formatClinicalHoursCsv,
  type ClinicalLogEntry,
  type RotationDomain,
} from './clinician-regulatory-models';
import {
  NpBigFigure,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, controlStyle, labelStyle, selectStyle } from './tool-theme';

const STORAGE_KEY = 'npClinicalHoursLogV1';

const SAMPLE_ENTRIES: ClinicalLogEntry[] = [
  {
    id: 'sample-1',
    dateIso: '2026-09-14',
    domain: 'Adult & Chronic Care',
    siteLabel: 'Community Family Health Center',
    preceptorInitials: 'M.R.',
    directHours: 136,
  },
  {
    id: 'sample-2',
    dateIso: '2026-10-05',
    domain: 'Pediatrics & Adolescent',
    siteLabel: 'Metro Pediatric Associates',
    preceptorInitials: 'A.K.',
    directHours: 84,
  },
  {
    id: 'sample-3',
    dateIso: '2026-10-26',
    domain: "Women's Health & Perinatal",
    siteLabel: 'Regional Women’s Clinic',
    preceptorInitials: 'S.L.',
    directHours: 64,
  },
  {
    id: 'sample-4',
    dateIso: '2026-11-12',
    domain: 'Geriatrics & Complex Care',
    siteLabel: 'Senior Care Outpatient Group',
    preceptorInitials: 'D.T.',
    directHours: 72,
  },
];

const TARGET_PRESETS = [
  { label: '500 hrs (MSN Min)', hours: 500 },
  { label: '750 hrs (Extended)', hours: 750 },
  { label: '1,000 hrs (DNP)', hours: 1000 },
] as const;

export default function ClinicalHoursTrackerClient({ nicheShort = 'NP' }: { nicheShort?: string }) {
  const [targetHours, setTargetHours] = useState(500);
  const [plannedWeeklyHours, setPlannedWeeklyHours] = useState(16);
  const [entries, setEntries] = useState<ClinicalLogEntry[]>(SAMPLE_ENTRIES);
  const [hydrated, setHydrated] = useState(false);

  const [dateIso, setDateIso] = useState('2026-11-26');
  const [domain, setDomain] = useState<RotationDomain>('Adult & Chronic Care');
  const [siteLabel, setSiteLabel] = useState('');
  const [preceptorInitials, setPreceptorInitials] = useState('');
  const [directHours, setDirectHours] = useState(12);

  const [ceLogged, setCeLogged] = useState(30);
  const [pharmCeLogged, setPharmCeLogged] = useState(12);
  const [practiceHoursLogged, setPracticeHoursLogged] = useState(650);
  const [mateActComplete, setMateActComplete] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.entries)) setEntries(parsed.entries);
        if (parsed && typeof parsed.targetHours === 'number' && parsed.targetHours >= 100) setTargetHours(parsed.targetHours);
        if (parsed && typeof parsed.plannedWeeklyHours === 'number' && parsed.plannedWeeklyHours >= 1) setPlannedWeeklyHours(parsed.plannedWeeklyHours);
      }
      const params = new URLSearchParams(window.location.search);
      const t = Number(params.get('target'));
      if (Number.isFinite(t) && t >= 100 && t <= 2000) setTargetHours(t);
      const w = Number(params.get('wk'));
      if (Number.isFinite(w) && w >= 1 && w <= 60) setPlannedWeeklyHours(w);
    } catch {
      // Ignore storage parse failures
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ targetHours, plannedWeeklyHours, entries }));
    } catch {
      // Ignore quota errors
    }
  }, [hydrated, targetHours, plannedWeeklyHours, entries]);

  const progress = useMemo(
    () => computeClinicalHoursProgress(entries, targetHours, plannedWeeklyHours),
    [entries, targetHours, plannedWeeklyHours],
  );

  const handleAddShift = () => {
    const cleanHours = Math.max(0.5, Number(directHours) || 0);
    const nextEntry: ClinicalLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dateIso: dateIso || '2026-11-26',
      domain,
      siteLabel: siteLabel.trim() || 'Outpatient Clinical Site',
      preceptorInitials: preceptorInitials.trim().slice(0, 8) || 'N/A',
      directHours: Math.round(cleanHours * 10) / 10,
    };
    setEntries((prev) => [nextEntry, ...prev]);
    setSiteLabel('');
    setPreceptorInitials('');
  };

  const handleDelete = (id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
  };

  const handleDownloadCsv = () => {
    const csv = formatClinicalHoursCsv(entries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${nicheShort.toLowerCase()}-clinical-rotation-hours.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setTargetHours(500);
    setPlannedWeeklyHours(16);
    setEntries(SAMPLE_ENTRIES);
    setCeLogged(30);
    setPharmCeLogged(12);
    setPracticeHoursLogged(650);
    setMateActComplete(false);
  };

  const domainBars = ROTATION_DOMAINS.map((d) => ({
    label: d,
    value: progress.byDomain[d],
    formatted: `${progress.byDomain[d]} hrs`,
    color: '#BE185D',
    sublabel:
      progress.loggedDirectHours > 0
        ? `${Math.round((progress.byDomain[d] / progress.loggedDirectHours) * 100)}% of logged`
        : '0%',
  }));

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <ZeroPhiBanner text="Rotation entries save only in your browser localStorage. Log generic clinic names and preceptor initials only. Never type patient names, dates of birth, or medical record numbers." />

      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          Program Target &amp; Rotation Log
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 10px' }}>
          Direct clinical hours &amp; weekly pace
        </h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {TARGET_PRESETS.map((preset) => {
            const active = targetHours === preset.hours;
            return (
              <button
                key={preset.hours}
                type="button"
                onClick={() => setTargetHours(preset.hours)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: active ? '1.5px solid #BE185D' : '1px solid #E5D7CE',
                  background: active ? '#FDF2F8' : '#FAF5F0',
                  color: active ? '#9D174D' : '#3F353A',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <SliderNumberField
        id="cht-target"
        label="Program direct clinical hours target"
        value={targetHours}
        min={100}
        max={1500}
        step={25}
        suffix="hrs"
        hint="ANCC and AANPCB require at least 500 faculty-supervised direct hours; DNP tracks typically require 1,000."
        onChange={setTargetHours}
      />

      <SliderNumberField
        id="cht-weekly"
        label="Planned clinical preceptorship pace"
        value={plannedWeeklyHours}
        min={4}
        max={40}
        step={2}
        suffix="hrs/wk"
        hint="Used to project remaining clinical weeks."
        onChange={setPlannedWeeklyHours}
      />

      <div className="no-print" style={{ paddingTop: '14px', borderTop: '1px solid #ECE2DA', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h3 className="font-lora" style={{ fontSize: '1.05rem', fontWeight: 700, color: '#1F1A1D', margin: 0 }}>
          Log a rotation shift or term block
        </h3>

        <div className="tool-pair" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div>
            <label htmlFor="cht-date" style={labelStyle}>Date or term end</label>
            <input id="cht-date" className="tool-control" type="date" value={dateIso} onChange={(e) => setDateIso(e.target.value)} style={controlStyle} />
          </div>
          <div>
            <label htmlFor="cht-hours" style={labelStyle}>Direct patient hours</label>
            <input id="cht-hours" className="tool-control" type="number" min={0.5} max={500} step={0.5} value={directHours} onChange={(e) => setDirectHours(Number(e.target.value))} style={controlStyle} />
          </div>
        </div>

        <div>
          <label htmlFor="cht-domain" style={labelStyle}>Population / rotation domain</label>
          <select id="cht-domain" className="tool-control" value={domain} onChange={(e) => setDomain(e.target.value as RotationDomain)} style={selectStyle}>
            {ROTATION_DOMAINS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <div className="tool-pair" style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '12px' }}>
          <div>
            <label htmlFor="cht-site" style={labelStyle}>Clinic or hospital unit label</label>
            <input id="cht-site" className="tool-control" type="text" placeholder="e.g., Valley Family Practice" value={siteLabel} onChange={(e) => setSiteLabel(e.target.value)} style={controlStyle} />
          </div>
          <div>
            <label htmlFor="cht-preceptor" style={labelStyle}>Preceptor initials</label>
            <input id="cht-preceptor" className="tool-control" type="text" maxLength={8} placeholder="e.g., J.D." value={preceptorInitials} onChange={(e) => setPreceptorInitials(e.target.value)} style={controlStyle} />
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            onClick={handleAddShift}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '10px 18px',
              borderRadius: '999px',
              border: 'none',
              background: TOOL_ACCENT,
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Plus size={15} /> Add clinical hours
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={entries.length === 0}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '10px 16px',
              borderRadius: '999px',
              border: '1px solid #E5D7CE',
              background: '#FAF5F0',
              color: '#1F1A1D',
              fontSize: '13px',
              fontWeight: 700,
              cursor: entries.length === 0 ? 'not-allowed' : 'pointer',
              opacity: entries.length === 0 ? 0.5 : 1,
            }}
          >
            <Download size={15} /> Export CSV log
          </button>
        </div>
      </div>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow={`Direct Clinical Hours Progress · ${progress.completionPct}% Complete`}
      badge={
        <NpStamp
          label={progress.loggedDirectHours >= 500 ? '500-hr gate cleared' : `${Math.max(0, 500 - progress.loggedDirectHours)} hrs to 500`}
          tone={progress.loggedDirectHours >= 500 ? 'good' : 'cautious'}
        />
      }
    >
      <div aria-live="polite">
        <NpBigFigure
          value={progress.loggedDirectHours.toLocaleString()}
          unit={`of ${progress.targetTotalHours.toLocaleString()} hrs`}
          tone={progress.completionPct >= 100 ? 'good' : 'brand'}
          verdict={
            <>
              <strong>{progress.remainingHours} hrs remaining</strong> (~{progress.estimatedWeeksToFinish} clinical weeks at {plannedWeeklyHours} hrs/wk).
            </>
          }
        />
      </div>

      <div style={{ height: '12px', borderRadius: '999px', background: '#EDE3DA', overflow: 'hidden' }}>
        <div
          style={{
            width: `${Math.min(100, progress.completionPct)}%`,
            height: '100%',
            borderRadius: '999px',
            background: progress.completionPct >= 100 ? '#0F766E' : TOOL_ACCENT,
            transition: 'width 0.3s ease',
          }}
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'Remaining', value: `${progress.remainingHours} hrs` },
          { label: 'Est. weeks left', value: `${progress.estimatedWeeksToFinish} wks` },
          {
            label: '500-hr board gate',
            value: progress.loggedDirectHours >= 500 ? 'Cleared' : `${Math.max(0, 500 - progress.loggedDirectHours)} hrs`,
            tone: progress.loggedDirectHours >= 500 ? 'good' : 'cautious',
          },
        ]}
      />

      <div>
        <h3 style={{ fontSize: '12px', fontWeight: 800, color: '#6F6168', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 10px' }}>
          Hours by Population &amp; Specialty Domain
        </h3>
        <BreakdownBarList items={domainBars} maxOverride={Math.max(150, ...domainBars.map((d) => d.value))} />
      </div>

      <ShareableToolbar
        queryParams={{ target: targetHours, wk: plannedWeeklyHours }}
        onReset={handleReset}
        showPrint
        printLabel="Print rotation summary"
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Saved Rotation Log Table */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: 0 }}>
            Saved rotation log ({entries.length} {entries.length === 1 ? 'entry' : 'entries'})
          </h3>
          {entries.length > 0 && (
            <button
              type="button"
              className="no-print"
              onClick={() => setEntries([])}
              style={{ background: 'none', border: 'none', color: '#9F1239', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
            >
              Clear all entries
            </button>
          )}
        </div>

        {entries.length === 0 ? (
          <p style={{ fontSize: '13.5px', color: '#5A4A42', margin: 0 }}>
            No shifts logged yet. Add your first clinical rotation block above or click Reset to restore sample entries.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="phone-stack" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #E5D7CE', textAlign: 'left', color: '#6F6168' }}>
                  <th style={{ padding: '9px 8px' }}>Date</th>
                  <th style={{ padding: '9px 8px' }}>Domain</th>
                  <th style={{ padding: '9px 8px' }}>Clinical site</th>
                  <th style={{ padding: '9px 8px' }}>Preceptor</th>
                  <th style={{ padding: '9px 8px', textAlign: 'right' }}>Direct hrs</th>
                  <th className="no-print" style={{ padding: '9px 8px', width: '44px' }} aria-label="Remove" />
                </tr>
              </thead>
              <tbody>
                {entries.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #ECE2DA' }}>
                    <td style={{ padding: '10px 8px', fontVariantNumeric: 'tabular-nums', color: '#3F353A' }}>{item.dateIso}</td>
                    <td data-label="Domain" style={{ padding: '10px 8px', fontWeight: 600, color: '#1F1A1D' }}>{item.domain}</td>
                    <td data-label="Clinical site" style={{ padding: '10px 8px', color: '#5A4A42' }}>{item.siteLabel}</td>
                    <td data-label="Preceptor" style={{ padding: '10px 8px', color: '#5A4A42' }}>{item.preceptorInitials}</td>
                    <td data-label="Direct hrs" style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 800, color: '#1F1A1D', fontVariantNumeric: 'tabular-nums' }}>
                      {item.directHours}
                    </td>
                    <td className="no-print" style={{ padding: '10px 8px', textAlign: 'right' }}>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label={`Delete ${item.siteLabel} entry`}
                        style={{ background: 'transparent', border: 'none', color: '#6F6168', cursor: 'pointer', padding: '4px' }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ANCC vs AANPCB 5-Year Recertification Planner */}
      <div style={{ paddingTop: '20px', borderTop: '1px solid #ECE2DA', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div>
          <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: '0 0 4px' }}>
            ANCC vs AANPCB initial certification &amp; 5-year renewal planner
          </h3>
          <p style={{ fontSize: '13px', color: '#5A4A42', margin: 0 }}>
            Compare national board rules and check your 5-year continuing education plus DEA MATE Act readiness.
          </p>
        </div>

        <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          {CERTIFICATION_BOARD_RULES.map((b) => {
            const ceReady = ceLogged >= b.renewalCeHours;
            const pharmReady = pharmCeLogged >= b.pharmacologyCeHours;
            const pracReady = b.board === 'ANCC' ? true : practiceHoursLogged >= 1000;
            const allReady = ceReady && pharmReady && pracReady;
            return (
              <div
                key={b.board}
                style={{
                  borderRadius: '16px',
                  padding: '18px 20px',
                  background: '#FAF5F0',
                  border: allReady ? '1.5px solid #99F6E4' : '1px solid #ECE2DA',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <span className="font-lora" style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1F1A1D' }}>{b.board}</span>
                  <NpStamp label={allReady ? '5-Yr CE Met' : 'In Progress'} tone={allReady ? 'good' : 'cautious'} />
                </div>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: TOOL_ACCENT, marginBottom: '8px' }}>
                  {b.credentials} · {b.fullName}
                </div>
                <p style={{ fontSize: '12.5px', color: '#5A4A42', lineHeight: 1.55, margin: '0 0 10px' }}>{b.focusSummary}</p>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#3F353A', lineHeight: 1.6 }}>
                  <li><strong>Initial grad direct hours:</strong> {b.minimumDirectGradHours} supervised hours min</li>
                  <li><strong>5-year CE total:</strong> {b.renewalCeHours} CH ({Math.max(0, b.renewalCeHours - ceLogged)} remaining)</li>
                  <li><strong>Pharmacology CE:</strong> {b.pharmacologyCeHours} CH ({Math.max(0, b.pharmacologyCeHours - pharmCeLogged)} remaining)</li>
                  <li><strong>Renewal pathway:</strong> {b.practiceHoursOption}</li>
                </ul>
              </div>
            );
          })}
        </div>

        <div className="tool-three-col" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
          <SliderNumberField id="cht-ce" label="Total CE contact hours logged" value={ceLogged} min={0} max={120} step={1} suffix="CH" onChange={setCeLogged} />
          <SliderNumberField id="cht-pharm" label="Pharmacology CE hours logged" value={pharmCeLogged} min={0} max={50} step={1} suffix="CH" onChange={setPharmCeLogged} />
          <SliderNumberField id="cht-prac" label="5-year clinical practice hours" value={practiceHoursLogged} min={0} max={2500} step={50} suffix="hrs" onChange={setPracticeHoursLogged} />
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            padding: '13px 16px',
            borderRadius: '14px',
            background: mateActComplete ? '#F0FDFA' : '#FFFBEB',
            border: mateActComplete ? '1px solid #99F6E4' : '1px solid #FDE68A',
          }}
        >
          <label htmlFor="cht-mate" style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '13px', color: '#1F1A1D', fontWeight: 600 }}>
            <input
              id="cht-mate"
              className="tool-control"
              type="checkbox"
              checked={mateActComplete}
              onChange={(e) => setMateActComplete(e.target.checked)}
              style={{ width: '17px', height: '17px', accentColor: TOOL_ACCENT }}
            />
            Completed federal 8-hour DEA MATE Act substance-use disorder training (one-time requirement for DEA initial or renewal registration)
          </label>
          {mateActComplete && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 700, color: '#0B5D56' }}>
              <CheckCircle2 size={15} /> DEA MATE satisfied
            </span>
          )}
        </div>

        <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <span style={{ fontSize: '13px', color: '#5A4A42' }}>
            Graduating soon? Explore new-graduate friendly fellowships and outpatient clinics.
          </span>
          <Link
            href="/jobs/new-grad"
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
            Browse new-grad {nicheShort} jobs <ArrowRight size={14} />
          </Link>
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
          figure: `${progress.loggedDirectHours} hrs`,
          label: `${progress.completionPct}% of ${progress.targetTotalHours}h`,
        }}
      />
    </div>
  );
}
