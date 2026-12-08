'use client';

import { useState, useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  SALARY_CALC_EXPERIENCE_OPTIONS,
  SALARY_CALC_SETTING_OPTIONS,
  SALARY_CALC_SPECIALTY_OPTIONS,
} from '@/config/niche/stats';
import { brand } from '@/config/brand';
// A4: the footnote names the BLS vintage from STAT_SOURCES metadata rather
// than an undated "BLS wage data" — formatStatVintage is the pure helper
// from the shared provenance component (safe in this client bundle).
import { STAT_SOURCES } from '@/lib/stats-sources';
import { formatStatVintage } from '@/components/SalaryProvenance';
import { roundSalaryToNearestThousand } from '@/lib/salary-utils';
// The site's own icon family: a client component takes the frame and the
// one drawing it needs, never the lookup that holds every drawing.
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import { calculator } from '@/components/berry/icons/core';

interface StateSalary {
  state: string;
  stateCode: string;
  /** Gated median posted pay for the state (the engine's median tier: 5 or more employers). */
  medianSalary: number;
  /** Sample size behind that median, in employers (each counted once); rendered in the basis footnote. */
  employers: number;
}

/**
 * Review P9 #2f: the base figure's provenance travels WITH the number.
 *   - 'postings': the gated median of NP postings on this board
 *     (employers = sample size).
 *   - 'bls': the cited BLS OEWS national median — used only when the
 *     board's own pool fails the publishing gate, and the footnote then
 *     names BLS as the actual base (previously BLS was credited while
 *     never entering the computation).
 */
interface NationalBase {
  base: number;
  basis: 'postings' | 'bls';
  employers?: number;
}

interface Props {
  stateSalaries: StateSalary[];
  national: NationalBase;
}

/* Multiplier tables live in config/niche/stats.ts — option `value`
   strings are coupled to the useState defaults below. */
const EXPERIENCE_OPTIONS = SALARY_CALC_EXPERIENCE_OPTIONS;
const SETTING_OPTIONS = SALARY_CALC_SETTING_OPTIONS;
const SPECIALTY_OPTIONS = SALARY_CALC_SPECIALTY_OPTIONS;

/*
 * Berry Editorial (2026-12-08), the salary guide's calculator band: a white
 * instrument on the leaf ground. The questions at the left, on white
 * selects with a hairline; the answer at the right on a blush panel, the
 * estimate in the serif. The title takes the site's H2 size (--be-h2) and
 * the estimate is never larger than it. A factor that adds pay reads berry
 * and one that takes pay away reads muted plum (#6B4655, 6.6 to 1 on
 * blush), where a red that failed AA stood. Static CSS: no interpolation.
 */
const CALC_CSS = `
.sgx-calc {
  box-sizing: border-box;
  overflow: hidden;
  border-radius: 32px;
  background: #FFFFFF;
  box-shadow: 0 18px 40px rgba(35, 112, 78, 0.12);
}
.sgx-calc-head {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: clamp(24px, 2.4vw, 34px) clamp(22px, 2.6vw, 36px) 0;
}
.sgx-calc-mat {
  flex: 0 0 auto;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #DCEFE3;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  --bi-wash: #FFFFFF;
}
.sgx-calc-mat .bi { width: 44px; height: 44px; }
.sgx-calc-title {
  margin: 0;
  font-family: var(--font-heading);
  font-weight: 400;
  font-size: var(--be-h2);
  line-height: 1.1;
  letter-spacing: -0.015em;
  color: #3A1626;
  text-wrap: balance;
}
.sgx-calc-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}
.sgx-calc-inputs {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: clamp(22px, 2.4vw, 32px) clamp(22px, 2.6vw, 36px) clamp(26px, 2.6vw, 36px);
}
.sgx-calc-label {
  display: block;
  margin-bottom: 7px;
  font-size: 14px;
  font-weight: 700;
  color: #4E3440;
}
.sgx-calc-field { position: relative; }
.sgx-calc-field select {
  box-sizing: border-box;
  width: 100%;
  min-height: 50px;
  padding: 0 44px 0 16px;
  border-radius: 16px;
  border: 1px solid #E2CFC6;
  background: #FFFFFF;
  font-size: 16px;
  font-weight: 500;
  color: #3A1626;
  appearance: none;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.sgx-calc-field select:hover { border-color: #B8185F; background: #FFF8F2; }
.sgx-calc-field select:focus { outline: none; }
.sgx-calc-field select:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; border-color: #B8185F; }
.sgx-calc-chev {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  color: #6B4655;
  pointer-events: none;
}
.sgx-calc-result {
  display: flex;
  flex-direction: column;
  justify-content: center;
  margin: 0 clamp(14px, 1.6vw, 22px) clamp(14px, 1.6vw, 22px) 0;
  padding: clamp(24px, 2.6vw, 36px);
  border-radius: 26px;
  background: #FBE3EC;
}
.sgx-calc-kicker {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 700;
  color: #9C134F;
}
.sgx-calc-figure {
  margin-bottom: 6px;
  font-family: var(--font-heading);
  font-size: clamp(28px, 2.5vw, 40px);
  line-height: 1;
  letter-spacing: -0.02em;
  color: #3A1626;
}
.sgx-calc-range {
  margin: 0 0 20px;
  font-size: 15px;
  font-weight: 600;
  color: #6B4655;
}
.sgx-calc-rows {
  display: flex;
  flex-direction: column;
  border-top: 1px solid #EFC6D6;
}
.sgx-calc-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid #EFC6D6;
  font-size: 14.5px;
  color: #4E3440;
}
.sgx-calc-row strong { font-weight: 700; color: #3A1626; }
.sgx-calc-up { color: #9C134F; }
.sgx-calc-down { color: #6B4655; }
.sgx-calc-hourly {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  font-size: 14.5px;
  color: #4E3440;
}
.sgx-calc-hourly strong { font-family: var(--font-heading); font-weight: 400; font-size: 22px; color: #3A1626; }
.sgx-calc-foot {
  margin: 16px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: #6B4655;
}
@media (max-width: 768px) {
  .sgx-calc-body { grid-template-columns: minmax(0, 1fr); }
  .sgx-calc-result { margin: 0 14px 14px; }
}
@media (prefers-reduced-motion: reduce) {
  .sgx-calc-field select { transition: none; }
}
`;

/**
 * Review P9 #2f: every displayed figure rounds to the nearest $1,000 —
 * "$188,221" claimed a precision no posting median possesses.
 */
function formatSalary(n: number): string {
  return '$' + roundSalaryToNearestThousand(n).toLocaleString('en-US');
}

/**
 * A factor's effect on the estimate, its sign before the dollar sign:
 * "+$7,000" and "-$7,000", never "$-7,000". The size rounds as a positive
 * figure, so a cut and a raise of the same size print the same number.
 */
function formatImpact(n: number): string {
  const sign = n > 0 ? '+' : n < 0 ? '-' : '';
  return sign + formatSalary(Math.abs(n));
}

export default function SalaryCalculator({ stateSalaries, national }: Props) {
  const [selectedState, setSelectedState] = useState('');
  const [experience, setExperience] = useState('mid');
  const [setting, setSetting] = useState('outpatient');
  const [specialty, setSpecialty] = useState('general');

  const result = useMemo(() => {
    // Base salary: the state's gated posting median, else the national base
    // (gated national median, or the cited BLS OEWS median as fallback).
    const stateData = stateSalaries.find(s => s.state === selectedState);
    const baseSalary = stateData ? stateData.medianSalary : national.base;

    const expMult = EXPERIENCE_OPTIONS.find(e => e.value === experience)?.multiplier || 1;
    const setMult = SETTING_OPTIONS.find(s => s.value === setting)?.multiplier || 1;
    const specMult = SPECIALTY_OPTIONS.find(s => s.value === specialty)?.multiplier || 1;

    const estimated = baseSalary * expMult * setMult * specMult;
    const low = estimated * 0.90;
    const high = estimated * 1.10;

    // Breakdown: how much each factor adds
    const baseContrib = baseSalary;
    const expContrib = baseSalary * (expMult - 1);
    const setContrib = baseSalary * expMult * (setMult - 1);
    const specContrib = baseSalary * expMult * setMult * (specMult - 1);

    return {
      estimated: Math.round(estimated),
      low: Math.round(low),
      high: Math.round(high),
      baseSalary: Math.round(baseContrib),
      expImpact: Math.round(expContrib),
      setImpact: Math.round(setContrib),
      specImpact: Math.round(specContrib),
      stateName: stateData?.state || 'National',
      stateCode: stateData?.stateCode || 'US',
      // Basis of the base figure, for the honest footnote below.
      basis: stateData ? ('postings' as const) : national.basis,
      basisCount: stateData ? stateData.employers : national.employers,
    };
  }, [selectedState, experience, setting, specialty, stateSalaries, national]);

  return (
    <div className="sgx-calc">
      <style>{CALC_CSS}</style>
      {/* Header */}
      <div className="sgx-calc-head">
        <span className="sgx-calc-mat"><BerryIconSvg size={44}>{calculator}</BerryIconSvg></span>
        <h2 className="sgx-calc-title">{brand.niche.short} Salary Calculator</h2>
      </div>

      <div className="sgx-calc-body">
        {/* LEFT: Inputs */}
        <div className="sgx-calc-inputs">

          {/* State */}
          <div>
            <label htmlFor="sal-state" className="sgx-calc-label">
              State
            </label>
            <div className="sgx-calc-field">
              <select
                id="sal-state"
                value={selectedState}
                onChange={e => setSelectedState(e.target.value)}
              >
                <option value="">National median</option>
                {stateSalaries.map(s => (
                  <option key={s.state} value={s.state}>{s.state} ({s.stateCode})</option>
                ))}
              </select>
              <ChevronDown size={18} aria-hidden="true" className="sgx-calc-chev" />
            </div>
          </div>

          {/* Experience */}
          <div>
            <label htmlFor="sal-experience" className="sgx-calc-label">
              Experience Level
            </label>
            <div className="sgx-calc-field">
              <select id="sal-experience" value={experience} onChange={e => setExperience(e.target.value)}>
                {EXPERIENCE_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <ChevronDown size={18} aria-hidden="true" className="sgx-calc-chev" />
            </div>
          </div>

          {/* Setting */}
          <div>
            <label htmlFor="sal-setting" className="sgx-calc-label">
              Practice Setting
            </label>
            <div className="sgx-calc-field">
              <select id="sal-setting" value={setting} onChange={e => setSetting(e.target.value)}>
                {SETTING_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <ChevronDown size={18} aria-hidden="true" className="sgx-calc-chev" />
            </div>
          </div>

          {/* Specialty */}
          <div>
            <label htmlFor="sal-specialty" className="sgx-calc-label">
              Specialty
            </label>
            <div className="sgx-calc-field">
              <select id="sal-specialty" value={specialty} onChange={e => setSpecialty(e.target.value)}>
                {SPECIALTY_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <ChevronDown size={18} aria-hidden="true" className="sgx-calc-chev" />
            </div>
          </div>

        </div>

        {/* RIGHT: Results */}
        <div className="sgx-calc-result">
          {/* Main number */}
          <p className="sgx-calc-kicker">
            Estimated Annual Salary
          </p>
          <div className="sgx-calc-figure">
            {formatSalary(result.estimated)}
          </div>
          <p className="sgx-calc-range">
            Range: {formatSalary(result.low)} to {formatSalary(result.high)}
          </p>

          {/* Breakdown */}
          <div className="sgx-calc-rows">
            <div className="sgx-calc-row">
              <span>Base ({result.stateName})</span>
              <strong>{formatSalary(result.baseSalary)}</strong>
            </div>
            {result.expImpact !== 0 && (
              <div className="sgx-calc-row">
                <span>Experience</span>
                <strong className={result.expImpact > 0 ? 'sgx-calc-up' : 'sgx-calc-down'}>
                  {formatImpact(result.expImpact)}
                </strong>
              </div>
            )}
            {result.setImpact !== 0 && (
              <div className="sgx-calc-row">
                <span>Setting</span>
                <strong className={result.setImpact > 0 ? 'sgx-calc-up' : 'sgx-calc-down'}>
                  {formatImpact(result.setImpact)}
                </strong>
              </div>
            )}
            {result.specImpact !== 0 && (
              <div className="sgx-calc-row">
                <span>Specialty</span>
                <strong className={result.specImpact > 0 ? 'sgx-calc-up' : 'sgx-calc-down'}>
                  {formatImpact(result.specImpact)}
                </strong>
              </div>
            )}
          </div>

          {/* Hourly */}
          <div className="sgx-calc-hourly">
            <span>Hourly equivalent</span>
            <strong>
              {/* Whole dollars, NOT the $1k rounding (which would zero it out) */}
              ~${Math.round(roundSalaryToNearestThousand(result.estimated) / 2080)}/hr
            </strong>
          </div>

          {/* Audit P0 #22 + review P9 #2f: no fabricated posting counts, and
              the footnote names the ACTUAL base — BLS is credited only when
              BLS actually enters the computation. The multipliers remain
              editorial estimates and say so. */}
          <p className="sgx-calc-foot">
            {result.basis === 'postings' ? (
              <>* Estimate based on the median posted pay across {result.basisCount ?? 'the'} employers that disclose pay in {result.stateName === 'National' ? '' : `${result.stateName} `}live job postings on {brand.name}, each employer counted once. </>
            ) : (
              <>* Base: BLS OEWS national median wage ({formatStatVintage(STAT_SOURCES.npMedianWageBls.asOf)} release). Too few disclosed-salary postings were available to use board data. </>
            )}
            Experience, setting, and specialty multipliers are {brand.name}&apos;s editorial estimates, not survey data. Figures are rounded to the nearest $1,000; actual salaries vary by employer.
          </p>
        </div>
      </div>
    </div>
  );
}
