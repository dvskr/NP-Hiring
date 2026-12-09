'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { BreakdownBarList, ShareableToolbar, SliderNumberField } from './ToolUiHelpers';
import {
  NON_COMPETE_STATE_RULES,
  computeTailCoverage,
} from './clinician-regulatory-models';
import {
  NpBigFigure,
  NpReceiptSlip,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, formatUsd, labelStyle, selectStyle } from './tool-theme';

export default function TailCoverageCalculatorClient({ nicheShort = 'NP' }: { nicheShort?: string }) {
  const [selectedState, setSelectedState] = useState('Texas');
  const [policyType, setPolicyType] = useState<'claims_made' | 'occurrence'>('claims_made');
  const [yearsOnPolicy, setYearsOnPolicy] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [matureAnnualPremium, setMatureAnnualPremium] = useState(5200);
  const [tailMultiplier, setTailMultiplier] = useState(2.0);
  const [employerPaysTailPct, setEmployerPaysTailPct] = useState(0);
  const [contractBuyoutOrRelocationCost, setContractBuyoutOrRelocationCost] = useState(5000);
  const [marginalTaxRatePct, setMarginalTaxRatePct] = useState(32);

  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const st = p.get('state');
      if (st && NON_COMPETE_STATE_RULES.some((r) => r.state.toLowerCase() === st.toLowerCase())) {
        const match = NON_COMPETE_STATE_RULES.find((r) => r.state.toLowerCase() === st.toLowerCase());
        if (match) setSelectedState(match.state);
      }
      const pt = p.get('pt');
      if (pt === 'claims_made' || pt === 'occurrence') setPolicyType(pt);
      const yr = Number(p.get('yr'));
      if ([1, 2, 3, 4, 5].includes(yr)) setYearsOnPolicy(yr as 1 | 2 | 3 | 4 | 5);
      const prem = Number(p.get('prem'));
      if (Number.isFinite(prem) && prem >= 0) setMatureAnnualPremium(prem);
      const mult = Number(p.get('mult'));
      if (Number.isFinite(mult) && mult >= 0.5 && mult <= 4) setTailMultiplier(mult);
      const emp = Number(p.get('emp'));
      if (Number.isFinite(emp) && emp >= 0 && emp <= 100) setEmployerPaysTailPct(emp);
      const buy = Number(p.get('buy'));
      if (Number.isFinite(buy) && buy >= 0) setContractBuyoutOrRelocationCost(buy);
    } catch {
      // Ignore malformed query params
    }
  }, []);

  const stateRule = useMemo(
    () => NON_COMPETE_STATE_RULES.find((r) => r.state === selectedState) ?? NON_COMPETE_STATE_RULES[0],
    [selectedState],
  );

  const result = useMemo(
    () =>
      computeTailCoverage({
        policyType,
        matureAnnualPremium,
        yearsOnPolicy,
        tailMultiplier,
        employerPaysTailPct,
        contractBuyoutOrRelocationCost,
        marginalTaxRatePct,
      }),
    [policyType, matureAnnualPremium, yearsOnPolicy, tailMultiplier, employerPaysTailPct, contractBuyoutOrRelocationCost, marginalTaxRatePct],
  );

  const handleReset = () => {
    setSelectedState('Texas');
    setPolicyType('claims_made');
    setYearsOnPolicy(3);
    setMatureAnnualPremium(5200);
    setTailMultiplier(2.0);
    setEmployerPaysTailPct(0);
    setContractBuyoutOrRelocationCost(5000);
    setMarginalTaxRatePct(32);
  };

  const stateTone =
    stateRule.status === 'broad_statutory_ban'
      ? 'good'
      : stateRule.status === 'healthcare_restricted_or_threshold'
        ? 'cautious'
        : 'neutral';

  const badgePalette =
    stateRule.status === 'broad_statutory_ban'
      ? { bg: '#F0FDFA', border: '#99F6E4', text: '#0B5D56' }
      : stateRule.status === 'healthcare_restricted_or_threshold'
        ? { bg: '#FFFBEB', border: '#FDE68A', text: '#92400E' }
        : { bg: '#FAF5F0', border: '#E5D7CE', text: '#3F353A' };

  const bars = [
    {
      label: 'Gross extended reporting (tail) endorsement invoice',
      value: result.grossTailPremium,
      formatted: formatUsd(result.grossTailPremium),
      color: '#4338CA',
      sublabel: policyType === 'occurrence' ? 'Occurrence policy needs no tail' : `${tailMultiplier.toFixed(2)}x step-adjusted base`,
    },
    {
      label: 'Outgoing employer covered tail share',
      value: result.employerCoveredDollars,
      formatted: formatUsd(result.employerCoveredDollars),
      color: '#0F766E',
      sublabel: `${employerPaysTailPct}% employer share`,
    },
    {
      label: 'Your after-tax exit cost (unpaid tail + buyout/clawback)',
      value: result.totalAfterTaxExitCost,
      formatted: formatUsd(result.totalAfterTaxExitCost),
      color: '#B45309',
    },
    {
      label: 'Grossed-up signing bonus counter-ask at next job',
      value: result.grossedUpSigningBonusCounterAsk,
      formatted: formatUsd(result.grossedUpSigningBonusCounterAsk),
      color: '#BE185D',
      sublabel: `At ${marginalTaxRatePct}% marginal tax withholding`,
    },
  ];

  const stateSlug = selectedState.toLowerCase().replace(/\s+/g, '-');

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          Exit Cost &amp; Non-Compete Lookup
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Policy terms &amp; practice state
        </h2>
      </div>

      <div>
        <label htmlFor="tcc-state" style={labelStyle}>Practice jurisdiction</label>
        <select
          id="tcc-state"
          className="tool-control"
          value={selectedState}
          onChange={(e) => setSelectedState(e.target.value)}
          style={selectStyle}
        >
          {NON_COMPETE_STATE_RULES.map((r) => (
            <option key={r.state} value={r.state}>
              {r.state} ({r.badgeLabel})
            </option>
          ))}
        </select>
      </div>

      <div className="tool-pair" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <div>
          <label htmlFor="tcc-policy" style={labelStyle}>Malpractice policy type</label>
          <select
            id="tcc-policy"
            className="tool-control"
            value={policyType}
            onChange={(e) => setPolicyType(e.target.value as 'claims_made' | 'occurrence')}
            style={selectStyle}
          >
            <option value="claims_made">Claims-Made (Requires Tail / Nose)</option>
            <option value="occurrence">Occurrence (No Tail Required)</option>
          </select>
        </div>
        <div>
          <label htmlFor="tcc-years" style={labelStyle}>Policy year at exit</label>
          <select
            id="tcc-years"
            className="tool-control"
            value={yearsOnPolicy}
            disabled={policyType === 'occurrence'}
            onChange={(e) => setYearsOnPolicy(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
            style={{ ...selectStyle, opacity: policyType === 'occurrence' ? 0.55 : 1 }}
          >
            <option value={1}>Year 1 (35% step factor)</option>
            <option value={2}>Year 2 (60% step factor)</option>
            <option value={3}>Year 3 (80% step factor)</option>
            <option value={4}>Year 4 (92% step factor)</option>
            <option value={5}>Year 5+ Mature (100% factor)</option>
          </select>
        </div>
      </div>

      <SliderNumberField
        id="tcc-prem"
        label="Mature annual malpractice premium"
        value={matureAnnualPremium}
        min={1500}
        max={18000}
        step={250}
        prefix="$"
        suffix="/yr"
        hint="Outpatient primary care policies are often lower than acute care, neonatal, emergency, or procedural policies."
        onChange={setMatureAnnualPremium}
      />

      {policyType === 'claims_made' && (
        <>
          <SliderNumberField
            id="tcc-mult"
            label="Carrier tail endorsement multiplier (typically 1.5x to 2.5x)"
            value={tailMultiplier}
            min={1.5}
            max={2.5}
            step={0.05}
            suffix="x"
            onChange={setTailMultiplier}
          />
          <SliderNumberField
            id="tcc-emp"
            label="Share of tail paid by outgoing employer"
            value={employerPaysTailPct}
            min={0}
            max={100}
            step={5}
            suffix="%"
            onChange={setEmployerPaysTailPct}
          />
        </>
      )}

      <SliderNumberField
        id="tcc-buyout"
        label="Unvested sign-on clawback, CME repayment, or buyout"
        value={contractBuyoutOrRelocationCost}
        min={0}
        max={50000}
        step={500}
        prefix="$"
        onChange={setContractBuyoutOrRelocationCost}
      />

      <SliderNumberField
        id="tcc-tax"
        label="Combined marginal tax rate on a new signing bonus"
        value={marginalTaxRatePct}
        min={15}
        max={48}
        step={1}
        suffix="%"
        hint="Supplemental bonuses are typically withheld at 22% federal plus FICA and state income tax."
        onChange={setMarginalTaxRatePct}
      />
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow="Next-Job Signing Bonus Counter-Ask"
      badge={<NpStamp label={stateRule.badgeLabel} tone={stateTone} />}
    >
      <div aria-live="polite">
        <NpBigFigure
          value={formatUsd(result.grossedUpSigningBonusCounterAsk)}
          unit="pre-tax sign-on ask"
          tone="brand"
          verdict={
            <>
              Pre-tax sign-on bonus required from your incoming employer (or nose/prior-acts assumption) so your after-tax
              proceeds cover <strong>{formatUsd(result.totalAfterTaxExitCost)}</strong> in unpaid tail and contract exit costs.
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'Current yr premium', value: formatUsd(result.estimatedCurrentAnnualPremium) },
          { label: 'Your unpaid tail bill', value: formatUsd(result.clinicianOutOfPocketTail), tone: result.clinicianOutOfPocketTail > 0 ? 'poor' : 'good' },
          { label: 'Total after-tax exit cost', value: formatUsd(result.totalAfterTaxExitCost), tone: 'cautious' },
        ]}
      />

      <BreakdownBarList items={bars} />

      <ShareableToolbar
        queryParams={{
          state: selectedState,
          pt: policyType,
          yr: yearsOnPolicy,
          prem: matureAnnualPremium,
          mult: tailMultiplier,
          emp: employerPaysTailPct,
          buy: contractBuyoutOrRelocationCost,
        }}
        onReset={handleReset}
        showPrint
        printLabel="Print exit & tail summary"
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="tool-two-col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.1fr)', gap: '24px', alignItems: 'start' }}>
        <NpReceiptSlip
          caption="Exit & Buyout Counter-Ask Receipt"
          lines={[
            { label: 'Gross tail endorsement invoice', amount: result.grossTailPremium },
            { label: 'Outgoing employer covered share', amount: -result.employerCoveredDollars, tone: 'plus' },
            { label: 'Your out-of-pocket tail bill', amount: result.clinicianOutOfPocketTail, kind: 'subtotal' },
            { label: 'Sign-on clawback / contract buyout', amount: contractBuyoutOrRelocationCost },
            { label: 'Total after-tax exit outlay', amount: result.totalAfterTaxExitCost, kind: 'subtotal' },
            {
              label: 'Grossed-up signing bonus counter-ask',
              note: `Adjusted for ${marginalTaxRatePct}% supplemental tax withholding`,
              amount: result.grossedUpSigningBonusCounterAsk,
              kind: 'total',
            },
          ]}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              padding: '16px 18px',
              borderRadius: '16px',
              background: badgePalette.bg,
              border: `1px solid ${badgePalette.border}`,
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '13.5px', fontWeight: 800, color: badgePalette.text, marginBottom: '6px' }}>
              {stateRule.status === 'broad_statutory_ban' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              {selectedState}: {stateRule.badgeLabel}
            </div>
            <p style={{ fontSize: '13px', color: '#1F1A1D', lineHeight: 1.6, margin: 0 }}>
              {stateRule.summary}
            </p>
          </div>

          <div style={{ padding: '16px 18px', borderRadius: '16px', background: '#FAF5F0', border: '1px solid #ECE2DA', fontSize: '13px', color: '#3F353A', lineHeight: 1.6 }}>
            <strong>Contract negotiation tip:</strong> Ask your incoming clinic or hospital whether their carrier can
            attach <strong>prior-acts (nose) coverage</strong> back to your current retroactive date. Nose coverage is
            often cheaper for the incoming group than reimbursing a standalone tail endorsement.
          </div>

          <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#3F353A' }}>
              Explore active {nicheShort} roles in {selectedState}
            </span>
            <Link
              href={`/jobs/state/${stateSlug}`}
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
              View {selectedState} jobs <ArrowRight size={14} />
            </Link>
          </div>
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
          figure: formatUsd(result.grossedUpSigningBonusCounterAsk),
          label: 'Signing bonus ask',
        }}
      />
    </div>
  );
}
