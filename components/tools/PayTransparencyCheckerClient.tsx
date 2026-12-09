'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { brand } from '@/config/brand';
import type { StateSalarySnapshot } from '@/lib/tools-salary-data';
import ToolStyles from './ToolStyles';
import { ShareableToolbar, SliderNumberField, saveDraftAndOpenPostJob } from './ToolUiHelpers';
import {
  PAY_TRANSPARENCY_JURISDICTIONS,
  evaluatePayTransparency,
  type PayTransparencyTier,
} from './employer-ops-models';
import {
  NpBigFigure,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, controlStyle, formatUsd, labelStyle, selectStyle } from './tool-theme';

interface Props {
  states: readonly StateSalarySnapshot[];
}

export default function PayTransparencyCheckerClient({ states }: Props) {
  const [selectedState, setSelectedState] = useState('Colorado');
  const [headcount, setHeadcount] = useState(25);
  const [workMode, setWorkMode] = useState<'In-Person' | 'Hybrid' | 'Remote'>('In-Person');
  const [remoteNationwide, setRemoteNationwide] = useState(true);
  const [tableFilter, setTableFilter] = useState<'all' | PayTransparencyTier | 'history_ban'>('all');
  const [searchText, setSearchText] = useState('');

  const verdict = useMemo(
    () =>
      evaluatePayTransparency({
        state: selectedState,
        employerHeadcount: headcount,
        workMode,
        remoteNationwide,
      }),
    [selectedState, headcount, workMode, remoteNationwide],
  );

  const market = useMemo(
    () => states.find((s) => s.state === selectedState) ?? null,
    [states, selectedState],
  );

  const suggestedMin = market?.liveP25 ?? market?.blsP25 ?? 118000;
  const suggestedMax = market?.liveP75 ?? market?.blsP75 ?? 154000;

  const filteredTable = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return PAY_TRANSPARENCY_JURISDICTIONS.filter((r) => {
      if (tableFilter === 'history_ban' && r.salaryHistoryBan !== 'statewide_ban') return false;
      if (tableFilter !== 'all' && tableFilter !== 'history_ban' && r.tier !== tableFilter) return false;
      if (q && !`${r.state} ${r.stateCode} ${r.effectiveLabel}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tableFilter, searchText]);

  const postingRequiredCount = useMemo(
    () => PAY_TRANSPARENCY_JURISDICTIONS.filter((r) => r.tier === 'posting_required').length,
    [],
  );

  const handleOpenPostJob = () => {
    saveDraftAndOpenPostJob({
      title: `${brand.niche.long} (${selectedState})`,
      location: workMode === 'Remote' ? `Remote (${selectedState})` : selectedState,
      mode: workMode,
      jobType: 'Full-Time',
      salaryPeriod: 'annual',
      salaryMin: suggestedMin,
      salaryMax: suggestedMax,
      benefits: ['Health Insurance', 'Dental & Vision', 'PTO / Vacation', 'CME Allowance', 'Malpractice Coverage', '401k / Retirement'],
    });
  };

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: '#4338CA', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          Interactive Compliance Check
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Job posting location &amp; employer size
        </h2>
      </div>

      <div>
        <label htmlFor="pt-state" style={labelStyle}>Primary job state / jurisdiction</label>
        <select
          id="pt-state"
          className="tool-control"
          value={selectedState}
          onChange={(e) => setSelectedState(e.target.value)}
          style={selectStyle}
        >
          {PAY_TRANSPARENCY_JURISDICTIONS.map((r) => (
            <option key={r.state} value={r.state}>{r.state} ({r.stateCode})</option>
          ))}
        </select>
      </div>

      <SliderNumberField
        id="pt-headcount"
        label="Total organization employee headcount"
        value={headcount}
        min={1}
        max={200}
        step={1}
        suffix="staff"
        hint="State pay-transparency thresholds range from 1+ (CO, DC, MD) up to 50+ (HI)."
        onChange={setHeadcount}
      />

      <div>
        <label htmlFor="pt-mode" style={labelStyle}>Work arrangement</label>
        <select
          id="pt-mode"
          className="tool-control"
          value={workMode}
          onChange={(e) => setWorkMode(e.target.value as 'In-Person' | 'Hybrid' | 'Remote')}
          style={selectStyle}
        >
          <option value="In-Person">In-Person clinic / hospital</option>
          <option value="Hybrid">Hybrid</option>
          <option value="Remote">100% Remote telehealth</option>
        </select>
      </div>

      {workMode === 'Remote' && (
        <label
          htmlFor="pt-remote-nat"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            padding: '12px 14px',
            borderRadius: '12px',
            background: '#FAF5F0',
            border: '1px solid #E5D7CE',
            cursor: 'pointer',
          }}
        >
          <input
            id="pt-remote-nat"
            className="tool-control"
            type="checkbox"
            checked={remoteNationwide}
            onChange={(e) => setRemoteNationwide(e.target.checked)}
            style={{ width: '17px', height: '17px', marginTop: '2px', accentColor: TOOL_ACCENT }}
          />
          <span style={{ fontSize: '12.5px', color: '#3F353A', lineHeight: 1.5 }}>
            <strong>Open to multi-state / nationwide remote applicants:</strong> Triggers the strictest-state rule because candidates in CO, WA, CA, NY, or MD may apply.
          </span>
        </label>
      )}
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow={`Pay Transparency Verdict · ${verdict.rule.effectiveLabel}`}
      badge={
        <NpStamp
          label={verdict.mustPublishRangeNow ? 'Range required in ad' : 'Disclosure check'}
          tone={verdict.mustPublishRangeNow ? 'brand' : 'employer'}
        />
      }
    >
      <div aria-live="polite">
        <NpBigFigure
          value={verdict.mustPublishRangeNow ? 'Required' : 'Check Rule'}
          unit={selectedState}
          tone={verdict.mustPublishRangeNow ? 'brand' : 'employer'}
          verdict={
            <>
              <strong>{verdict.headline}.</strong> {verdict.rule.summary}
            </>
          }
        />
      </div>

      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {verdict.checklist.map((line) => (
          <li
            key={line}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '9px',
              padding: '10px 13px',
              borderRadius: '12px',
              background: '#FAF5F0',
              border: '1px solid #ECE2DA',
              fontSize: '13px',
              color: '#1F1A1D',
              lineHeight: 1.5,
            }}
          >
            <CheckCircle2 size={15} color="#0F766E" style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{line}</span>
          </li>
        ))}
      </ul>

      <NpStatTileGrid
        items={[
          { label: `${selectedState} 25th to 75th band`, value: `${formatUsd(suggestedMin)} to ${formatUsd(suggestedMax)}`, tone: 'brand' },
          ...(market?.liveMedian !== null && market?.liveMedian !== undefined
            ? [{ label: `Live median (${market.liveEmployers} emp.)`, value: formatUsd(market.liveMedian) }]
            : []),
          ...(market?.blsMedian !== null && market?.blsMedian !== undefined
            ? [{ label: 'BLS May 2025 median', value: formatUsd(market.blsMedian) }]
            : []),
        ]}
      />

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <button
          type="button"
          onClick={handleOpenPostJob}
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
          Use this compliant band in Post a Job <ArrowRight size={14} />
        </button>
        <ShareableToolbar
          queryParams={{ state: selectedState, emp: headcount, mode: workMode, nat: remoteNationwide ? 1 : 0 }}
          showPrint
          onReset={() => {
            setSelectedState('Colorado');
            setHeadcount(25);
            setWorkMode('In-Person');
            setRemoteNationwide(true);
          }}
        />
      </div>
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'end', gap: '12px' }}>
        <div>
          <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: '0 0 8px' }}>
            All 51 Jurisdictions: 2026 to 2027 Pay Transparency &amp; Salary-History Matrix
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
            {[
              { id: 'all' as const, label: 'All (51)' },
              { id: 'posting_required' as const, label: `Posting Range Required (${postingRequiredCount})` },
              { id: 'upcoming_posting_law' as const, label: 'Enacted Upcoming (2027)' },
              { id: 'milestone_disclosure' as const, label: 'Interview / Request Disclosure' },
              { id: 'history_ban' as const, label: 'Statewide Salary-History Ban' },
            ].map((chip) => {
              const active = tableFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTableFilter(chip.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '999px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: active ? '1.5px solid #BE185D' : '1px solid #E5D7CE',
                    background: active ? '#FDF2F8' : '#FAF5F0',
                    color: active ? '#9D174D' : '#3F353A',
                  }}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ minWidth: '220px' }}>
          <label htmlFor="pt-table-search" style={labelStyle}>Filter state</label>
          <input
            id="pt-table-search"
            className="tool-control"
            type="search"
            placeholder="Search state..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ ...controlStyle, padding: '9px 12px', fontSize: '13.5px' }}
          />
        </div>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '680px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #E5D7CE', textAlign: 'left' }}>
              <th style={{ padding: '9px 10px', color: '#3F353A', fontWeight: 800 }}>Jurisdiction</th>
              <th style={{ padding: '9px 10px', color: '#3F353A', fontWeight: 800 }}>Job Ad Range Rule</th>
              <th style={{ padding: '9px 10px', color: '#3F353A', fontWeight: 800 }}>Headcount Floor</th>
              <th style={{ padding: '9px 10px', color: '#3F353A', fontWeight: 800 }}>Benefits in Ad</th>
              <th style={{ padding: '9px 10px', color: '#3F353A', fontWeight: 800 }}>Salary-History Ban</th>
            </tr>
          </thead>
          <tbody>
            {filteredTable.map((row) => (
              <tr
                key={row.state}
                onClick={() => setSelectedState(row.state)}
                style={{
                  borderBottom: '1px solid #ECE2DA',
                  cursor: 'pointer',
                  background: row.state === selectedState ? '#FDF2F8' : 'transparent',
                }}
              >
                <td style={{ padding: '10px', fontWeight: 800, color: '#1F1A1D' }}>
                  {row.state} ({row.stateCode})
                </td>
                <td style={{ padding: '10px', color: '#3F353A' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '3px 9px',
                      borderRadius: '999px',
                      fontSize: '11px',
                      fontWeight: 700,
                      background:
                        row.tier === 'posting_required'
                          ? '#FDF2F8'
                          : row.tier === 'upcoming_posting_law'
                            ? '#FFFBEB'
                            : row.tier === 'milestone_disclosure'
                              ? '#EEF2FF'
                              : '#FAF5F0',
                      color:
                        row.tier === 'posting_required'
                          ? '#9D174D'
                          : row.tier === 'upcoming_posting_law'
                            ? '#92400E'
                            : row.tier === 'milestone_disclosure'
                              ? '#3730A3'
                              : '#5A4A42',
                    }}
                  >
                    {row.effectiveLabel}
                  </span>
                </td>
                <td style={{ padding: '10px', color: '#5A4A42', fontVariantNumeric: 'tabular-nums' }}>
                  {row.minEmployees > 0 ? `${row.minEmployees}+ employees` : 'n/a'}
                </td>
                <td style={{ padding: '10px', color: '#5A4A42' }}>
                  {row.requiresBenefitsInPost ? 'Required' : 'Optional'}
                </td>
                <td style={{ padding: '10px', color: '#5A4A42' }}>
                  {row.salaryHistoryBan === 'statewide_ban'
                    ? 'Statewide ban'
                    : row.salaryHistoryBan === 'public_employers_only'
                      ? 'Public agencies'
                      : 'No statewide ban'}
                </td>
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
          figure: verdict.mustPublishRangeNow ? 'Required' : 'Check Rule',
          label: selectedState,
        }}
      />
    </div>
  );
}
