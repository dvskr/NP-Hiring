'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { brand } from '@/config/brand';
import ToolStyles from './ToolStyles';
import { ShareableToolbar } from './ToolUiHelpers';
import {
  PRESCRIPTIVE_AUTHORITY_RULES,
  type Schedule2Pathway,
} from './clinician-regulatory-models';
import {
  NpBigFigure,
  NpResultPaper,
  NpStamp,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, controlStyle, labelStyle, selectStyle } from './tool-theme';

export default function PrescriptiveAuthorityCheckerClient() {
  const [selectedState, setSelectedState] = useState('Texas');
  const [filterMode, setFilterMode] = useState<'all' | 'csr_required' | Schedule2Pathway>('all');
  const [search, setSearch] = useState('');

  const active = useMemo(
    () => PRESCRIPTIVE_AUTHORITY_RULES.find((r) => r.state === selectedState) ?? PRESCRIPTIVE_AUTHORITY_RULES[0],
    [selectedState],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PRESCRIPTIVE_AUTHORITY_RULES.filter((r) => {
      if (filterMode === 'csr_required' && !r.separateStateCsrRequired) return false;
      if (filterMode !== 'all' && filterMode !== 'csr_required' && r.schedule2Pathway !== filterMode) return false;
      if (q && !`${r.state} ${r.authorityLabel} ${r.stateCsrAgencyLabel}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [filterMode, search]);

  const stateSlug = active.state.toLowerCase().replace(/\s+/g, '-');
  const csrCount = useMemo(
    () => PRESCRIPTIVE_AUTHORITY_RULES.filter((r) => r.separateStateCsrRequired).length,
    [],
  );

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          51-Jurisdiction Prescribing Lookup
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Select state &amp; review federal DEA baseline
        </h2>
      </div>

      <div>
        <label htmlFor="pa-state" style={labelStyle}>Select state or DC</label>
        <select
          id="pa-state"
          className="tool-control"
          value={selectedState}
          onChange={(e) => setSelectedState(e.target.value)}
          style={selectStyle}
        >
          {PRESCRIPTIVE_AUTHORITY_RULES.map((r) => (
            <option key={r.state} value={r.state}>{r.state}</option>
          ))}
        </select>
      </div>

      <div style={{ padding: '16px 18px', borderRadius: '16px', background: '#EEF2FF', border: '1px solid #C7D2FE' }}>
        <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#3730A3', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '8px' }}>
          Federal DEA &amp; MATE Act Baseline (Nationwide)
        </div>
        <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#1E1B4B', lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <li>
            <strong>DEA Registration + State Tie:</strong> Every state where you prescribe controlled substances (including via telehealth) requires a federal DEA registration tied to a practice address and active prescriptive authority in that state.
          </li>
          <li>
            <strong>8-Hour MATE Act Training:</strong> Initial DEA applicants and renewals must attest to completing 8 hours of training on opioid or other substance-use disorders.
          </li>
          <li>
            <strong>Telehealth Controlled Substances:</strong> Under a DEA final rule effective January 1, 2027, DEA-registered practitioners can keep prescribing Schedule II to V controlled substances by audio-video visit without a prior in-person evaluation through August 15, 2027. After that date, this generally requires a DEA special registration, or an application filed by August 15, 2027, with Schedule II limited to the advanced registration. A special registrant also needs a State Telemedicine Registration for each patient state.
          </li>
        </ul>
        <p style={{ margin: '10px 0 0', fontSize: '11.5px', color: '#3730A3' }}>
          General information, not legal advice.
        </p>
      </div>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow={`AANP Tier · ${active.authorityLabel}`}
      badge={
        <NpStamp
          label={active.separateStateCsrRequired ? 'Separate state CSR' : 'No separate CSR'}
          tone={active.separateStateCsrRequired ? 'cautious' : 'good'}
        />
      }
    >
      <div aria-live="polite">
        <NpBigFigure
          value={active.state}
          unit={active.authorityLabel}
          tone="brand"
          verdict={
            <>
              <strong>Schedule II to V Pathway:</strong> {active.scheduleSummary}
            </>
          }
        />
      </div>

      <div style={{ padding: '14px 16px', borderRadius: '14px', background: '#FAF5F0', border: '1px solid #ECE2DA', fontSize: '13px', color: '#3F353A', lineHeight: 1.58 }}>
        <strong>State Controlled-Substance Registration:</strong> {active.stateCsrAgencyLabel}
      </div>

      <div style={{ padding: '14px 16px', borderRadius: '14px', background: '#FAF5F0', border: '1px solid #ECE2DA', fontSize: '13px', color: '#3F353A', lineHeight: 1.58 }}>
        <strong>Practice Environment in {active.state}:</strong> {active.practiceDetails}
      </div>

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <Link href={`/jobs/state/${stateSlug}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 16px', borderRadius: '999px', background: TOOL_ACCENT, color: '#FFFFFF', fontSize: '13px', fontWeight: 700, textDecoration: 'none' }}>
          Browse {active.state} {brand.niche.short} jobs <ArrowRight size={14} />
        </Link>
        <Link href={`/blog/np-license-${stateSlug}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 15px', borderRadius: '999px', background: '#FAF5F0', border: '1px solid #E5D7CE', color: '#1F1A1D', fontSize: '13px', fontWeight: 700, textDecoration: 'none' }}>
          {active.state} licensure guide <ArrowRight size={14} />
        </Link>
        <Link href="/tools/licensure-checker" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 15px', borderRadius: '999px', background: '#EEF2FF', color: '#4338CA', fontSize: '13px', fontWeight: 700, textDecoration: 'none' }}>
          Multi-state planner <ArrowRight size={14} />
        </Link>
      </div>

      <ShareableToolbar
        queryParams={{ state: selectedState }}
        showPrint
        onReset={() => {
          setSelectedState('Texas');
          setFilterMode('all');
          setSearch('');
        }}
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'end', gap: '12px' }}>
        <div>
          <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: '0 0 8px' }}>
            Compare All 51 Jurisdictions Side by Side
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
            {[
              { id: 'all' as const, label: 'All (51)' },
              { id: 'independent_upon_licensure' as const, label: 'Day-One Independent' },
              { id: 'independent_after_transition' as const, label: 'Independent After Transition' },
              { id: 'csr_required' as const, label: `Separate State CSR (${csrCount})` },
              { id: 'schedule_2_specific_limits' as const, label: 'Schedule II Specific Limits' },
            ].map((chip) => {
              const on = filterMode === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilterMode(chip.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '999px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: on ? '1.5px solid #BE185D' : '1px solid #E5D7CE',
                    background: on ? '#FDF2F8' : '#FAF5F0',
                    color: on ? '#9D174D' : '#3F353A',
                  }}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ minWidth: '210px' }}>
          <label htmlFor="pa-search" style={labelStyle}>Filter jurisdiction</label>
          <input
            id="pa-search"
            className="tool-control"
            type="search"
            placeholder="Search state or agency..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...controlStyle, padding: '8px 12px', fontSize: '13.5px' }}
          />
        </div>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '680px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #E5D7CE', textAlign: 'left' }}>
              <th style={{ padding: '9px 10px', fontWeight: 800, color: '#3F353A' }}>Jurisdiction</th>
              <th style={{ padding: '9px 10px', fontWeight: 800, color: '#3F353A' }}>AANP Tier</th>
              <th style={{ padding: '9px 10px', fontWeight: 800, color: '#3F353A' }}>Separate State CSR</th>
              <th style={{ padding: '9px 10px', fontWeight: 800, color: '#3F353A' }}>Controlled-Substance Summary</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr
                key={row.state}
                onClick={() => setSelectedState(row.state)}
                style={{
                  borderBottom: '1px solid #ECE2DA',
                  cursor: 'pointer',
                  background: row.state === selectedState ? '#FDF2F8' : 'transparent',
                }}
              >
                <td style={{ padding: '10px', fontWeight: 800, color: '#1F1A1D', whiteSpace: 'nowrap' }}>
                  <ShieldCheck size={13} color={TOOL_ACCENT} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'text-bottom' }} />
                  {row.state}
                </td>
                <td style={{ padding: '10px', color: '#3F353A', whiteSpace: 'nowrap' }}>{row.authorityLabel}</td>
                <td style={{ padding: '10px', color: row.separateStateCsrRequired ? '#92400E' : '#0B5D56', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {row.separateStateCsrRequired ? 'Yes (separate CSR/CDS)' : 'No'}
                </td>
                <td style={{ padding: '10px', color: '#5A4A42', lineHeight: 1.45 }}>{row.scheduleSummary}</td>
              </tr>
            ))}
          </tbody>
        </table>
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
          figure: active.state,
          label: active.authorityLabel,
        }}
      />
    </div>
  );
}
