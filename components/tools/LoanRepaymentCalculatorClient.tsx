'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { BreakdownBarList, ShareableToolbar, SliderNumberField } from './ToolUiHelpers';
import {
  NHSC_AWARD_AMOUNTS,
  computeLoanStrategies,
  type NhscTierKey,
} from './clinician-comp-models';
import { FILING_STATUS_LABELS, type FilingStatus, type TaxModelYear } from './federal-tax-model';
import {
  NpBigFigure,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, formatUsd, labelStyle, selectStyle } from './tool-theme';

/**
 * `taxYear` is chosen by the page on the server (taxModelYearFor) and the
 * federal tax figures here use that year's tables, so the server HTML and
 * the hydrated state compute with the same year across New Year.
 */
export default function LoanRepaymentCalculatorClient({
  nicheShort = 'NP',
  taxYear,
}: {
  nicheShort?: string;
  taxYear: TaxModelYear;
}) {
  const [loanBalance, setLoanBalance] = useState(115000);
  const [interestRatePct, setInterestRatePct] = useState(6.5);
  const [filingStatus, setFilingStatus] = useState<FilingStatus>('single');
  const [nonprofitOrFqhcSalary, setNonprofitOrFqhcSalary] = useState(126000);
  const [privateClinicSalary, setPrivateClinicSalary] = useState(148000);
  const [nhscTier, setNhscTier] = useState<NhscTierKey>('fullTimeHighHpsa');
  const [annualSalaryGrowthPct, setAnnualSalaryGrowthPct] = useState(3);

  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const bal = Number(p.get('bal'));
      if (Number.isFinite(bal) && bal >= 0) setLoanBalance(bal);
      const rate = Number(p.get('rate'));
      if (Number.isFinite(rate) && rate >= 0 && rate <= 20) setInterestRatePct(rate);
      const fqhc = Number(p.get('fqhc'));
      if (Number.isFinite(fqhc) && fqhc > 0) setNonprofitOrFqhcSalary(fqhc);
      const priv = Number(p.get('priv'));
      if (Number.isFinite(priv) && priv > 0) setPrivateClinicSalary(priv);
      const tier = p.get('tier') as NhscTierKey | null;
      if (tier && tier in NHSC_AWARD_AMOUNTS) setNhscTier(tier);
    } catch {
      // Ignore malformed URL params
    }
  }, []);

  const strategies = useMemo(
    () =>
      computeLoanStrategies({
        loanBalance,
        interestRatePct,
        filingStatus,
        nonprofitOrFqhcSalary,
        privateClinicSalary,
        nhscTier,
        annualSalaryGrowthPct,
      }, taxYear),
    [loanBalance, interestRatePct, filingStatus, nonprofitOrFqhcSalary, privateClinicSalary, nhscTier, annualSalaryGrowthPct, taxYear],
  );

  const ranked = useMemo(
    () => [...strategies].sort((a, b) => b.tenYearNetCashAfterDebtAndTax - a.tenYearNetCashAfterDebtAndTax),
    [strategies],
  );
  const best = ranked[0];
  const runnerUp = ranked[1];
  const leadOverSecond = best && runnerUp ? best.tenYearNetCashAfterDebtAndTax - runnerUp.tenYearNetCashAfterDebtAndTax : 0;

  const handleReset = () => {
    setLoanBalance(115000);
    setInterestRatePct(6.5);
    setFilingStatus('single');
    setNonprofitOrFqhcSalary(126000);
    setPrivateClinicSalary(148000);
    setNhscTier('fullTimeHighHpsa');
    setAnnualSalaryGrowthPct(3);
  };

  const barColors: Record<string, string> = {
    pslf: '#BE185D',
    nhsc: '#0F766E',
    'nurse-corps': '#4338CA',
    'private-payoff': '#6F6168',
  };

  const bars = strategies.map((s) => ({
    label: s.label,
    value: Math.max(0, s.tenYearNetCashAfterDebtAndTax),
    formatted: formatUsd(s.tenYearNetCashAfterDebtAndTax),
    color: barColors[s.id],
    sublabel: s.forgivenOrAwardedPrincipal > 0 ? `${formatUsd(s.forgivenOrAwardedPrincipal)} forgiven/awarded` : '0 forgiven',
  }));

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          10-Year Debt &amp; Payoff Model
        </span>
        <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
          Loan balance &amp; employer scenarios
        </h2>
      </div>

      <SliderNumberField
        id="lrc-balance"
        label="Total qualifying student loan balance"
        value={loanBalance}
        min={10000}
        max={300000}
        step={2500}
        prefix="$"
        onChange={setLoanBalance}
      />
      <SliderNumberField
        id="lrc-rate"
        label="Weighted average loan interest rate"
        value={interestRatePct}
        min={2}
        max={10}
        step={0.1}
        suffix="%"
        onChange={setInterestRatePct}
      />

      <div className="tool-pair" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <div>
          <label htmlFor="lrc-filing" style={labelStyle}>Tax filing status</label>
          <select
            id="lrc-filing"
            className="tool-control"
            value={filingStatus}
            onChange={(e) => setFilingStatus(e.target.value as FilingStatus)}
            style={selectStyle}
          >
            {(Object.keys(FILING_STATUS_LABELS) as FilingStatus[]).map((fs) => (
              <option key={fs} value={fs}>{FILING_STATUS_LABELS[fs]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="lrc-nhsc-tier" style={labelStyle}>HRSA NHSC HPSA award tier</label>
          <select
            id="lrc-nhsc-tier"
            className="tool-control"
            value={nhscTier}
            onChange={(e) => setNhscTier(e.target.value as NhscTierKey)}
            style={selectStyle}
          >
            <option value="fullTimeHighHpsa">
              Full-Time High-Need Primary Care ({formatUsd(NHSC_AWARD_AMOUNTS.fullTimeHighHpsa)})
            </option>
            <option value="fullTimeStandardHpsa">
              Full-Time Standard HPSA ({formatUsd(NHSC_AWARD_AMOUNTS.fullTimeStandardHpsa)})
            </option>
            <option value="halfTimeStandardHpsa">
              Half-Time HPSA ({formatUsd(NHSC_AWARD_AMOUNTS.halfTimeStandardHpsa)})
            </option>
          </select>
        </div>
      </div>

      <SliderNumberField
        id="lrc-fqhc"
        label="501(c)(3) hospital / FQHC / HPSA starting salary"
        value={nonprofitOrFqhcSalary}
        min={90000}
        max={210000}
        step={2000}
        prefix="$"
        suffix="/yr"
        onChange={setNonprofitOrFqhcSalary}
      />
      <SliderNumberField
        id="lrc-private"
        label="Private clinic / for-profit starting salary"
        value={privateClinicSalary}
        min={95000}
        max={250000}
        step={2000}
        prefix="$"
        suffix="/yr"
        onChange={setPrivateClinicSalary}
      />
      <SliderNumberField
        id="lrc-growth"
        label="Annual salary merit growth assumption"
        value={annualSalaryGrowthPct}
        min={0}
        max={6}
        step={0.5}
        suffix="%/yr"
        onChange={setAnnualSalaryGrowthPct}
      />
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow="Highest 10-Year Net Wealth Pathway"
      badge={best ? <NpStamp label={`+${formatUsd(leadOverSecond)} lead`} tone="good" /> : undefined}
    >
      {best && (
        <div aria-live="polite">
          <NpBigFigure
            value={formatUsd(best.tenYearNetCashAfterDebtAndTax)}
            unit="10-yr net cash"
            tone="brand"
            verdict={
              <>
                <strong>{best.label}</strong> leads #2 by <strong>{formatUsd(leadOverSecond)}</strong> over 10 years.{' '}
                {best.note}
              </>
            }
          />
        </div>
      )}

      {best && (
        <NpStatTileGrid
          items={[
            { label: 'Forgiven / awarded', value: formatUsd(best.forgivenOrAwardedPrincipal), tone: best.forgivenOrAwardedPrincipal > 0 ? 'good' : undefined },
            { label: 'Out-of-pocket debt paid', value: formatUsd(best.totalOutOfPocketLoanPaid) },
            { label: '10-yr gross earnings', value: formatUsd(best.tenYearGrossEarnings) },
          ]}
        />
      )}

      <BreakdownBarList items={bars} />

      <ShareableToolbar
        queryParams={{
          bal: loanBalance,
          rate: interestRatePct,
          fqhc: nonprofitOrFqhcSalary,
          priv: privateClinicSalary,
          tier: nhscTier,
        }}
        onReset={handleReset}
        showPrint
        printLabel="Print 10-year comparison"
      />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: 0 }}>
        Side-by-side 10-year cash &amp; tax breakdown
      </h3>

      <div style={{ overflowX: 'auto' }}>
        <table className="phone-stack phone-stack-inset" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #E5D7CE', textAlign: 'left', color: '#6F6168' }}>
              <th style={{ padding: '10px 8px' }}>Repayment strategy</th>
              <th style={{ padding: '10px 8px', textAlign: 'right' }}>10-yr gross pay</th>
              <th style={{ padding: '10px 8px', textAlign: 'right' }}>Est. federal + FICA</th>
              <th style={{ padding: '10px 8px', textAlign: 'right' }}>Out-of-pocket debt paid</th>
              <th style={{ padding: '10px 8px', textAlign: 'right' }}>Forgiven / award</th>
              <th style={{ padding: '10px 8px', textAlign: 'right' }}>Award tax hit</th>
              <th style={{ padding: '10px 8px', textAlign: 'right' }}>10-yr net cash</th>
            </tr>
          </thead>
          <tbody>
            {strategies.map((s) => {
              const isWinner = best?.id === s.id;
              return (
                <tr
                  key={s.id}
                  style={{
                    borderBottom: '1px solid #ECE2DA',
                    background: isWinner ? '#FDF2F8' : 'transparent',
                  }}
                >
                  <td style={{ padding: '11px 8px', fontWeight: 700, color: '#1F1A1D' }}>
                    {s.label}
                  </td>
                  <td data-label="10-yr gross pay" style={{ padding: '11px 8px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {formatUsd(s.tenYearGrossEarnings)}
                  </td>
                  <td data-label="Est. federal + FICA" style={{ padding: '11px 8px', textAlign: 'right', color: '#9F1239', fontVariantNumeric: 'tabular-nums' }}>
                    {formatUsd(-s.tenYearFederalTax)}
                  </td>
                  <td data-label="Out-of-pocket debt paid" style={{ padding: '11px 8px', textAlign: 'right', color: '#92400E', fontVariantNumeric: 'tabular-nums' }}>
                    {formatUsd(-s.totalOutOfPocketLoanPaid)}
                  </td>
                  <td data-label="Forgiven / award" style={{ padding: '11px 8px', textAlign: 'right', color: '#0B5D56', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {formatUsd(s.forgivenOrAwardedPrincipal)}
                  </td>
                  <td data-label="Award tax hit" style={{ padding: '11px 8px', textAlign: 'right', color: s.awardTaxCost > 0 ? '#9F1239' : '#6F6168', fontVariantNumeric: 'tabular-nums' }}>
                    {s.awardTaxCost > 0 ? formatUsd(-s.awardTaxCost) : 'None (Tax-free)'}
                  </td>
                  <td data-label="10-yr net cash" style={{ padding: '11px 8px', textAlign: 'right', fontWeight: 800, color: '#1F1A1D', fontVariantNumeric: 'tabular-nums' }}>
                    {formatUsd(s.tenYearNetCashAfterDebtAndTax)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '12px', borderTop: '1px solid #ECE2DA' }}>
        <span style={{ fontSize: '13px', color: '#5A4A42' }}>
          Compare real FQHC, hospital-system, and private-practice {nicheShort} salaries on our job board.
        </span>
        <Link
          href="/jobs"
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
          Browse {nicheShort} openings <ArrowRight size={14} />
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
        bar={best ? { figure: formatUsd(best.tenYearNetCashAfterDebtAndTax), label: best.label } : null}
      />
    </div>
  );
}
