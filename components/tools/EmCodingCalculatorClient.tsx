'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { ShareableToolbar, SliderNumberField, ZeroPhiBanner } from './ToolUiHelpers';
import {
  MDM_DATA_OPTIONS,
  MDM_PROBLEMS_OPTIONS,
  MDM_RISK_OPTIONS,
  computeEmLevel,
  type EmPatientType,
  type MdmComplexity,
  type MdmElementOption,
} from './clinical-coding-models';
import {
  NpBigFigure,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT } from './tool-theme';

function MdmColumn({
  heading,
  options,
  value,
  onSelect,
}: {
  heading: string;
  options: readonly MdmElementOption[];
  value: MdmComplexity;
  onSelect: (lvl: MdmComplexity) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <h4 style={{ fontSize: '12px', fontWeight: 800, color: '#6F6168', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        {heading}
      </h4>
      {options.map((opt) => {
        const active = opt.level === value;
        return (
          <button
            key={opt.level}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(opt.level)}
            style={{
              textAlign: 'left',
              padding: '12px 13px',
              borderRadius: '14px',
              cursor: 'pointer',
              border: active ? '2px solid #BE185D' : '1px solid #E5D7CE',
              background: active ? '#FDF2F8' : '#FFFFFF',
              transition: 'all 0.15s ease',
            }}
          >
            <div style={{ fontSize: '12.5px', fontWeight: 800, color: active ? '#9D174D' : '#1F1A1D', marginBottom: '3px' }}>
              {opt.title}
            </div>
            <div style={{ fontSize: '11.5px', color: '#5A4A42', lineHeight: 1.42 }}>{opt.examples}</div>
          </button>
        );
      })}
    </div>
  );
}

export default function EmCodingCalculatorClient() {
  const [patientType, setPatientType] = useState<EmPatientType>('established');
  const [problems, setProblems] = useState<MdmComplexity>('moderate');
  const [data, setData] = useState<MdmComplexity>('low');
  const [risk, setRisk] = useState<MdmComplexity>('moderate');
  const [totalMinutes, setTotalMinutes] = useState(26);

  const res = useMemo(
    () => computeEmLevel({ patientType, problems, data, risk, totalMinutes }),
    [patientType, problems, data, risk, totalMinutes],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <ToolStyles />

      {/* Crisp Editorial Verdict Paper */}
      <NpResultPaper
        eyebrow={`Supported Outpatient E/M Code · ${res.recommendedMethod}`}
        badge={<NpStamp label={`${res.recommendedWrvu.toFixed(2)} CMS wRVU`} tone="brand" />}
      >
        <ZeroPhiBanner text="Educational 2023+ AMA outpatient E/M leveling matrix. Runs 100% in your browser; never enter patient names, MRNs, or clinical text." />

        <div aria-live="polite">
          <NpBigFigure
            value={res.recommendedCode}
            unit={`${res.recommendedWrvu.toFixed(2)} CMS wRVU`}
            tone="brand"
            verdict={
              <>
                Under AMA 2023+ outpatient E/M guidelines, select the level supported by <strong>either</strong>{' '}
                2-of-3 Medical Decision Making ({res.mdmCode}, {res.mdmOverallComplexity}) <strong>or</strong> Total Time on the date of the encounter ({res.timeCode ?? 'below time floor'}).
              </>
            }
          />
        </div>

        <NpStatTileGrid
          items={[
            { label: 'By 2-of-3 MDM', value: res.mdmCode, note: `${res.mdmOverallComplexity} (${res.mdmWrvu.toFixed(2)} wRVU)` },
            { label: `By Total Time (${res.timeMinutes}m)`, value: res.timeCode ?? 'n/a', note: res.timeCode ? `${res.timeWrvu.toFixed(2)} wRVU` : 'Use MDM' },
            { label: 'Patient Type', value: patientType === 'established' ? 'Established' : 'New', note: patientType === 'established' ? '99212 to 99215' : '99202 to 99205' },
          ]}
        />

        <ShareableToolbar
          queryParams={{ pt: patientType, p: problems, d: data, r: risk, m: totalMinutes }}
          showPrint
          onReset={() => {
            setPatientType('established');
            setProblems('moderate');
            setData('low');
            setRisk('moderate');
            setTotalMinutes(26);
          }}
        />
      </NpResultPaper>

      {/* Main Interactive Paper */}
      <div className="nprr-paper" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'established' as const, label: 'Established Patient (99212 to 99215)' },
            { id: 'new' as const, label: 'New Patient (99202 to 99205)' },
          ].map((tab) => {
            const active = patientType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPatientType(tab.id)}
                style={{
                  padding: '9px 16px',
                  borderRadius: '12px',
                  fontSize: '13.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: active ? '2px solid #BE185D' : '1px solid #E5D7CE',
                  background: active ? '#FDF2F8' : '#FAF5F0',
                  color: active ? '#9D174D' : '#3F353A',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 3-Column MDM Matrix */}
        <div>
          <h3 className="font-lora" style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1F1A1D', margin: '0 0 12px' }}>
            Method A · Medical Decision Making (Highest Level Met by at Least 2 of 3 Elements)
          </h3>
          <div className="tool-three-col" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
            <MdmColumn heading="1. Problems Addressed" options={MDM_PROBLEMS_OPTIONS} value={problems} onSelect={setProblems} />
            <MdmColumn heading="2. Data Reviewed & Analyzed" options={MDM_DATA_OPTIONS} value={data} onSelect={setData} />
            <MdmColumn heading="3. Risk of Morbidity" options={MDM_RISK_OPTIONS} value={risk} onSelect={setRisk} />
          </div>
        </div>

        {/* Total Time Slider */}
        <div style={{ padding: '18px 20px', borderRadius: '16px', background: '#FAF5F0', border: '1px solid #ECE2DA' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            <Clock size={16} color={TOOL_ACCENT} />
            <h3 className="font-lora" style={{ fontSize: '1.05rem', fontWeight: 700, color: '#1F1A1D', margin: 0 }}>
              Method B · Total Clinician Time on Date of Encounter
            </h3>
          </div>
          <SliderNumberField
            id="em-minutes"
            label="Total same-calendar-day clinician minutes (pre-charting, exam, counseling, orders, care coordination, note)"
            value={totalMinutes}
            min={5}
            max={105}
            step={1}
            suffix="min"
            hint={res.nextTimeTierHint}
            onChange={setTotalMinutes}
          />
          {(res.prolongedCommercial99417Units > 0 || res.prolongedMedicareG2212Units > 0) && (
            <div style={{ marginTop: '10px', padding: '10px 13px', borderRadius: '12px', background: '#F0FDFA', border: '1px solid #99F6E4', fontSize: '12.5px', color: '#0B5D56', fontWeight: 700 }}>
              Prolonged Services Threshold Reached: Commercial CPT 99417 = {res.prolongedCommercial99417Units} unit(s) · Medicare HCPCS G2212 = {res.prolongedMedicareG2212Units} unit(s).
            </div>
          )}
        </div>

        <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <Link
            href="/tools/wrvu-calculator"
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
            Model annual wRVU bonus impact <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}
