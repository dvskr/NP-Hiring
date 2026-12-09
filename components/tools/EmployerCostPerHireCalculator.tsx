'use client';

/**
 * Employer cost-per-hire calculator (P3 #6b) — client widget.
 *
 * The only pre-filled prices are ours, and they come from lib/config via
 * ./cost-per-hire-model.ts. Every alternative channel starts empty and reports
 * "not comparable" until the employer enters their own numbers.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Info, ShieldCheck } from 'lucide-react';
import { brand } from '@/config/brand';
import ToolStyles from './ToolStyles';
import { ShareableToolbar } from './ToolUiHelpers';
import { parsePlainAmount } from './parse-amount';
import {
  NpBigFigure,
  NpResultPaper,
  NpStamp,
  NpStatTileGrid,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT, controlStyle, formatUsd, labelStyle, selectStyle } from './tool-theme';
import {
  FIRST_YEAR_BASE_SOURCE,
  FLAT_FEE_COST_PER_DAY,
  FLAT_FEE_PRICING,
  FREE_POST_SCOPE_NOTE,
  INTRO_PRICE_SCOPE_NOTE,
  RENEWAL_SCOPE_NOTE,
  compareChannels,
  defaultInputs,
  flatFeeCostPerHire,
  flatFeeModeOptions,
  flatFeeSpend,
  offeredFlatFeeMode,
  perPostRenewalPrices,
  rankByCostPerHire,
  type CostPerHireInputs,
  type FlatFeeMode,
  type PricingPhase,
} from './cost-per-hire-model';

type NumericKey = Exclude<keyof CostPerHireInputs, 'useIntroPrice' | 'flatFeeMode'>;
type Draft = Record<NumericKey, string>;

function toDraft(inputs: CostPerHireInputs): Draft {
  return {
    roles: String(inputs.roles),
    renewalsPerRole: String(inputs.renewalsPerRole),
    hiresPerRole: String(inputs.hiresPerRole),
    flatFeeApplicantsPerRole: String(inputs.flatFeeApplicantsPerRole),
    flatFeeTimeToFillDays: String(inputs.flatFeeTimeToFillDays),
    cpcSpendPerRole: String(inputs.cpcSpendPerRole),
    cpcApplicantsPerRole: String(inputs.cpcApplicantsPerRole),
    cpcTimeToFillDays: String(inputs.cpcTimeToFillDays),
    agencyFeePct: String(inputs.agencyFeePct),
    firstYearBase: String(inputs.firstYearBase),
    agencyTimeToFillDays: String(inputs.agencyTimeToFillDays),
    dailyVacancyCost: String(inputs.dailyVacancyCost),
  };
}

const EMPTY_VALUE = 'n/a';
const num = (raw: string): number => parsePlainAmount(raw) ?? 0;

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  value: string;
  prefix?: string;
  suffix?: string;
  step?: number;
  onChange: (next: string) => void;
}

function NumberField({ id, label, hint, value, prefix, suffix, step = 1, onChange }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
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
          style={{ ...controlStyle, paddingLeft: prefix ? '28px' : '14px', paddingRight: suffix ? '46px' : '14px' }}
        />
        {suffix && (
          <span aria-hidden="true" style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', fontSize: '13px', fontWeight: 600, color: '#6F6168' }}>
            {suffix}
          </span>
        )}
      </div>
      {hint && (
        <p id={hintId} style={{ fontSize: '11.5px', color: '#6F6168', margin: '5px 0 0', lineHeight: 1.45 }}>
          {hint}
        </p>
      )}
    </div>
  );
}

const groupHeading = {
  fontSize: '12px',
  fontWeight: 800,
  color: '#6F6168',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.08em',
  margin: '0 0 6px',
};

const groupNote = {
  fontSize: '12.5px',
  color: '#5A4A42',
  margin: '0 0 12px',
  lineHeight: 1.5,
};

const twoCol = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
  gap: '12px',
} as const;

interface EmployerCostPerHireCalculatorProps {
  phase: PricingPhase;
}

export default function EmployerCostPerHireCalculator({ phase }: EmployerCostPerHireCalculatorProps) {
  const promoPhase = phase === 'promo';
  const modeOptions = flatFeeModeOptions(phase);
  const [draft, setDraft] = useState<Draft>(() => toDraft(defaultInputs(phase)));
  const [selectedMode, setSelectedMode] = useState<FlatFeeMode>(() => defaultInputs(phase).flatFeeMode);
  const flatFeeMode = offeredFlatFeeMode(selectedMode, phase);
  const [useIntroPrice, setUseIntroPrice] = useState(() => defaultInputs(phase).useIntroPrice);

  const inputs = useMemo<CostPerHireInputs>(
    () => ({
      roles: num(draft.roles),
      renewalsPerRole: num(draft.renewalsPerRole),
      flatFeeMode,
      useIntroPrice,
      hiresPerRole: num(draft.hiresPerRole),
      flatFeeApplicantsPerRole: num(draft.flatFeeApplicantsPerRole),
      flatFeeTimeToFillDays: num(draft.flatFeeTimeToFillDays),
      cpcSpendPerRole: num(draft.cpcSpendPerRole),
      cpcApplicantsPerRole: num(draft.cpcApplicantsPerRole),
      cpcTimeToFillDays: num(draft.cpcTimeToFillDays),
      agencyFeePct: num(draft.agencyFeePct),
      firstYearBase: num(draft.firstYearBase),
      agencyTimeToFillDays: num(draft.agencyTimeToFillDays),
      dailyVacancyCost: num(draft.dailyVacancyCost),
    }),
    [draft, flatFeeMode, useIntroPrice],
  );

  const results = useMemo(() => compareChannels(inputs), [inputs]);
  const flat = useMemo(() => flatFeeSpend(inputs), [inputs]);
  const ourCostPerHire = flatFeeCostPerHire(results);
  const ranked = rankByCostPerHire(results);
  const vacancyOn = inputs.dailyVacancyCost > 0;

  const set = (key: NumericKey) => (next: string) =>
    setDraft((current) => ({ ...current, [key]: next }));

  const resetAll = () => {
    const base = defaultInputs(phase);
    setDraft(toDraft(base));
    setSelectedMode(base.flatFeeMode);
    setUseIntroPrice(base.useIntroPrice);
  };

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '13px 15px', borderRadius: '14px', background: '#EEF2FF', border: '1px solid #C7D2FE' }}>
        <ShieldCheck size={16} color="#4338CA" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
        <p style={{ fontSize: '12.5px', color: '#312E81', margin: 0, lineHeight: 1.55 }}>
          <strong>We sell job postings.</strong> Only our prices are filled in, and they are the prices you
          pay at checkout. Enter every figure for the other two channels from your own invoices. A channel
          you leave empty shows &ldquo;not comparable&rdquo; instead of a zero.
        </p>
      </div>

      <div>
        <h3 style={groupHeading}>Your hiring plan</h3>
        <div className="tool-two-col" style={twoCol}>
          <NumberField id="cph-roles" label="Roles to fill" value={draft.roles} onChange={set('roles')} />
          <NumberField id="cph-hires" label="Hires per role" value={draft.hiresPerRole} onChange={set('hiresPerRole')} />
        </div>
      </div>

      <div style={{ paddingTop: '12px', borderTop: '1px solid #ECE2DA' }}>
        <h3 style={groupHeading}>Flat-fee posting on {brand.name}</h3>
        <p style={groupNote}>
          {promoPhase ? (
            <>
              During our launch promo {FREE_POST_SCOPE_NOTE}. From {FLAT_FEE_PRICING.ladderStartsLabel}: your
              first post is{' '}
            </>
          ) : (
            <>Your first post is{' '}</>
          )}
          {formatUsd(FLAT_FEE_PRICING.introPrice)}, every post after that is{' '}
          {formatUsd(FLAT_FEE_PRICING.postingPrice)} for {FLAT_FEE_PRICING.durationDays} days (
          {formatUsd(FLAT_FEE_COST_PER_DAY)} a day), or buy {FLAT_FEE_PRICING.packPosts} posts for{' '}
          {formatUsd(FLAT_FEE_PRICING.packPrice)}. {RENEWAL_SCOPE_NOTE} Every post includes{' '}
          {FLAT_FEE_PRICING.candidateUnlocksPerPosting} candidate unlocks and{' '}
          {FLAT_FEE_PRICING.inmailsPerPosting} direct messages.
        </p>

        <div style={{ marginBottom: '12px' }}>
          <label htmlFor="cph-flat-mode" style={labelStyle}>How you would buy from us</label>
          <select
            id="cph-flat-mode"
            className="tool-control"
            value={flatFeeMode}
            onChange={(event) => setSelectedMode(event.target.value as FlatFeeMode)}
            style={selectStyle}
          >
            {modeOptions.map(({ mode, label }) => (
              <option key={mode} value={mode}>{label}</option>
            ))}
          </select>
        </div>

        <div className="tool-two-col" style={{ ...twoCol, marginBottom: '12px' }}>
          <NumberField
            id="cph-flat-applicants"
            label="Applicants per role you expect"
            hint={`Starts at ${FLAT_FEE_PRICING.candidateUnlocksPerPosting}, the number of candidate unlocks a posting includes, not an expected response.`}
            value={draft.flatFeeApplicantsPerRole}
            onChange={set('flatFeeApplicantsPerRole')}
          />
          <NumberField
            id="cph-renewals"
            label="Renewals per role"
            hint={`Each renewal adds another ${FLAT_FEE_PRICING.durationDays} days, up to ${FLAT_FEE_PRICING.renewalCapDays} days after the post first went live. It does not add unlocks or messages.`}
            value={draft.renewalsPerRole}
            onChange={set('renewalsPerRole')}
          />
        </div>

        {(flatFeeMode === 'per-post' || flatFeeMode === 'pack') && (
          <label
            htmlFor="cph-intro-price"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              cursor: 'pointer',
              padding: '12px 14px',
              borderRadius: '12px',
              background: '#FAF5F0',
              border: '1px solid #ECE2DA',
            }}
          >
            <input
              id="cph-intro-price"
              className="tool-control"
              type="checkbox"
              checked={useIntroPrice}
              onChange={(event) => setUseIntroPrice(event.target.checked)}
              style={{ width: '17px', height: '17px', flexShrink: 0, marginTop: '2px', accentColor: TOOL_ACCENT, padding: 0 }}
            />
            <span style={{ fontSize: '12.5px', color: '#3F353A', lineHeight: 1.5 }}>
              Apply the intro price: {INTRO_PRICE_SCOPE_NOTE}. Uncheck if a colleague at your domain has already bought a post.
            </span>
          </label>
        )}
      </div>

      <div style={{ paddingTop: '12px', borderTop: '1px solid #ECE2DA' }}>
        <h3 style={groupHeading}>Sponsored / cost-per-click, from your invoice</h3>
        <div className="tool-two-col" style={twoCol}>
          <NumberField id="cph-cpc-spend" label="Sponsored spend per role" value={draft.cpcSpendPerRole} prefix="$" step={50} onChange={set('cpcSpendPerRole')} />
          <NumberField id="cph-cpc-applicants" label="Applicants that spend produced" hint="Completed applications, not clicks or impressions." value={draft.cpcApplicantsPerRole} onChange={set('cpcApplicantsPerRole')} />
        </div>
      </div>

      <div style={{ paddingTop: '12px', borderTop: '1px solid #ECE2DA' }}>
        <h3 style={groupHeading}>Agency / contingency search, from your agreement</h3>
        <div className="tool-two-col" style={twoCol}>
          <NumberField id="cph-agency-pct" label="Contingency rate" value={draft.agencyFeePct} suffix="%" onChange={set('agencyFeePct')} />
          <NumberField id="cph-base" label="First-year base salary" hint={`Starts at the cited national median (${FIRST_YEAR_BASE_SOURCE}).`} value={draft.firstYearBase} prefix="$" step={1000} onChange={set('firstYearBase')} />
        </div>
      </div>

      <div style={{ paddingTop: '12px', borderTop: '1px solid #ECE2DA' }}>
        <h3 style={groupHeading}>Optional: what the vacancy itself costs</h3>
        <p style={groupNote}>
          Zero by default. Enter what an unfilled seat costs you per day. All three time-to-fill fields start at our {FLAT_FEE_PRICING.durationDays}-day posting window.
        </p>
        <div className="tool-two-col" style={twoCol}>
          <NumberField id="cph-vacancy-cost" label="Cost per day unfilled" value={draft.dailyVacancyCost} prefix="$" step={50} onChange={set('dailyVacancyCost')} />
          <NumberField id="cph-flat-ttf" label="Time-to-fill: flat-fee" value={draft.flatFeeTimeToFillDays} suffix="days" onChange={set('flatFeeTimeToFillDays')} />
          <NumberField id="cph-cpc-ttf" label="Time-to-fill: sponsored" value={draft.cpcTimeToFillDays} suffix="days" onChange={set('cpcTimeToFillDays')} />
          <NumberField id="cph-agency-ttf" label="Time-to-fill: agency" value={draft.agencyTimeToFillDays} suffix="days" onChange={set('agencyTimeToFillDays')} />
        </div>
      </div>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow="Your Cost Per Hire · Flat-Fee Posting"
      badge={<NpStamp label={flat.mode === 'promo' ? 'Launch promo' : flat.mode === 'pack' ? 'Multi-post pack' : 'Per-post'} tone="employer" />}
    >
      <div aria-live="polite">
        <NpBigFigure
          value={ourCostPerHire === null ? EMPTY_VALUE : formatUsd(ourCostPerHire)}
          unit="per hire"
          tone="employer"
          verdict={
            <>
              {flat.mode === 'promo' && (
                <>
                  {flat.promoPostings} free {flat.promoPostings === 1 ? 'post' : 'posts'} during the launch
                  promo and {flat.renewals} {flat.renewals === 1 ? 'renewal' : 'renewals'} at{' '}
                  {formatUsd(FLAT_FEE_PRICING.renewalPrice)}
                </>
              )}
              {flat.mode === 'per-post' && (
                <>
                  {flat.introPostings > 0 && `${flat.introPostings} intro post at ${formatUsd(FLAT_FEE_PRICING.introPrice)}, `}
                  {flat.proPostings} {flat.proPostings === 1 ? 'post' : 'posts'} at{' '}
                  {formatUsd(FLAT_FEE_PRICING.postingPrice)} and {flat.renewals}{' '}
                  {flat.renewals === 1 ? 'renewal' : 'renewals'}{perPostRenewalPrices(flat)}
                </>
              )}
              {flat.mode === 'pack' && (
                <>
                  {flat.packs} {flat.packs === 1 ? 'pack' : 'packs'} of {FLAT_FEE_PRICING.packPosts} posts at{' '}
                  {formatUsd(FLAT_FEE_PRICING.packPrice)}
                  {flat.introPostings > 0 && `, ${flat.introPostings} intro post at ${formatUsd(FLAT_FEE_PRICING.introPrice)}`}
                  {flat.proPostings > 0 && `, ${flat.proPostings} ${flat.proPostings === 1 ? 'post' : 'posts'} at ${formatUsd(FLAT_FEE_PRICING.postingPrice)}`}
                  {' '}and {flat.renewals} {flat.renewals === 1 ? 'renewal' : 'renewals'}{perPostRenewalPrices(flat)}
                </>
              )}
              , for a total of <strong>{formatUsd(flat.total)}</strong>.
              {ourCostPerHire !== null && ourCostPerHire > 0 && (
                <>
                  {' '}On your numbers, any channel costing more than <strong>{formatUsd(ourCostPerHire)}</strong> per hire is the more expensive option.
                </>
              )}
              {ourCostPerHire === 0 && (
                <>
                  {' '}That is the launch promo doing the work: {FREE_POST_SCOPE_NOTE}. Switch to the{' '}
                  {FLAT_FEE_PRICING.ladderStartsLabel} option to see what the same roles cost once it ends.
                </>
              )}
            </>
          }
        />
      </div>

      <NpStatTileGrid
        items={[
          { label: 'Total flat-fee spend', value: formatUsd(flat.total) },
          { label: 'Total hires planned', value: Math.round(inputs.roles * inputs.hiresPerRole).toLocaleString('en-US') },
          { label: 'Lowest comparable', value: ranked[0]?.costPerHire !== null && ranked[0] ? formatUsd(ranked[0].costPerHire) : EMPTY_VALUE, tone: 'good' },
        ]}
      />

      {ranked.length > 1 && (
        <p aria-live="polite" style={{ fontSize: '13px', color: '#3F353A', margin: 0, lineHeight: 1.55, padding: '13px 15px', borderRadius: '14px', background: '#FAF5F0', border: '1px solid #ECE2DA' }}>
          On the numbers you entered, <strong>{ranked[0].label.toLowerCase()}</strong> comes out cheapest per
          hire at {formatUsd(ranked[0].costPerHire as number)}, and{' '}
          <strong>{ranked[ranked.length - 1].label.toLowerCase()}</strong> most expensive at{' '}
          {formatUsd(ranked[ranked.length - 1].costPerHire as number)}.
        </p>
      )}

      <ShareableToolbar queryParams={{ roles: inputs.roles, hires: inputs.hiresPerRole }} showPrint onReset={resetAll} />
    </NpResultPaper>
  );

  const detailPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: 0 }}>
        Channel-by-channel cost per hire comparison
      </h3>

      <div style={{ overflowX: 'auto' }}>
        <table className="phone-stack" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '620px' }}>
          <caption style={{ captionSide: 'bottom', textAlign: 'left', fontSize: '11.5px', color: '#6F6168', paddingTop: '8px' }}>
            Cost per hire by channel. Flat-fee figures are priced from our published rates. The other two
            rows use only the numbers you entered.
          </caption>
          <thead>
            <tr style={{ borderBottom: '1px solid #E5D7CE' }}>
              <th scope="col" style={{ textAlign: 'left', padding: '9px 10px 9px 0', fontWeight: 700, color: '#3F353A' }}>Channel</th>
              <th scope="col" style={{ textAlign: 'right', padding: '9px 10px', fontWeight: 700, color: '#3F353A' }}>Spend</th>
              <th scope="col" style={{ textAlign: 'right', padding: '9px 10px', fontWeight: 700, color: '#3F353A' }}>Applicants</th>
              <th scope="col" style={{ textAlign: 'right', padding: '9px 10px', fontWeight: 700, color: '#3F353A' }}>Per applicant</th>
              <th scope="col" style={{ textAlign: 'right', padding: '9px 10px', fontWeight: 700, color: TOOL_ACCENT }}>Per hire</th>
              <th scope="col" style={{ textAlign: 'right', padding: '9px 0 9px 10px', fontWeight: 700, color: '#3F353A' }}>
                {vacancyOn ? 'Per hire + vacancy' : 'Per hire + vacancy (off)'}
              </th>
            </tr>
          </thead>
          <tbody>
            {results.map((result) => (
              <tr key={result.key} style={{ borderBottom: '1px solid #ECE2DA' }}>
                <th scope="row" style={{ textAlign: 'left', padding: '11px 10px 11px 0', fontWeight: 700, color: '#1F1A1D' }}>
                  {result.label}
                </th>
                {result.isComparable ? (
                  <>
                    <td data-label="Spend" style={{ textAlign: 'right', padding: '11px 10px', color: '#5A4A42', fontVariantNumeric: 'tabular-nums' }}>
                      {formatUsd(result.totalSpend)}
                    </td>
                    <td data-label="Applicants" style={{ textAlign: 'right', padding: '11px 10px', color: '#5A4A42', fontVariantNumeric: 'tabular-nums' }}>
                      {result.totalApplicants > 0 ? Math.round(result.totalApplicants).toLocaleString('en-US') : EMPTY_VALUE}
                    </td>
                    <td data-label="Per applicant" style={{ textAlign: 'right', padding: '11px 10px', color: '#5A4A42', fontVariantNumeric: 'tabular-nums' }}>
                      {result.costPerApplicant === null ? EMPTY_VALUE : formatUsd(result.costPerApplicant)}
                    </td>
                    <td data-label="Per hire" style={{ textAlign: 'right', padding: '11px 10px', fontWeight: 800, color: '#9D174D', fontVariantNumeric: 'tabular-nums' }}>
                      {result.costPerHire === null ? EMPTY_VALUE : formatUsd(result.costPerHire)}
                    </td>
                    <td data-label={vacancyOn ? 'Per hire + vacancy' : 'Per hire + vacancy (off)'} style={{ textAlign: 'right', padding: '11px 0 11px 10px', color: '#5A4A42', fontVariantNumeric: 'tabular-nums' }}>
                      {vacancyOn && result.costPerHireWithVacancy !== null
                        ? formatUsd(result.costPerHireWithVacancy)
                        : EMPTY_VALUE}
                    </td>
                  </>
                ) : (
                  <td colSpan={5} style={{ textAlign: 'left', padding: '11px 10px', color: '#6F6168' }}>
                    Not comparable. {result.missingInput}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', gap: '9px', alignItems: 'flex-start', padding: '14px 16px', borderRadius: '14px', background: '#FAF5F0', border: '1px solid #ECE2DA' }}>
        <Info size={15} color="#6F6168" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
        <p style={{ fontSize: '12.5px', color: '#5A4A42', margin: 0, lineHeight: 1.55 }}>
          Cost per hire is spend divided by hires, and nothing else. It says nothing about candidate quality,
          retention, or the recruiter time each channel consumes. An agency fee buys screening work that a
          posting does not, and this comparison cannot price that.
        </p>
      </div>

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '9px' }}>
        <Link href="/post-job" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '999px', background: TOOL_ACCENT, color: '#FFFFFF', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}>
          Post a role <ArrowRight size={14} />
        </Link>
        <Link href="/pricing" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '999px', background: '#EEF2FF', color: '#4338CA', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}>
          Full pricing <ArrowRight size={14} />
        </Link>
        <Link href="/tools/salary-benchmark" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '999px', background: '#FAF5F0', border: '1px solid #E5D7CE', color: '#1F1A1D', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}>
          Check your pay range <ArrowRight size={14} />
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
          figure: ourCostPerHire === null ? EMPTY_VALUE : formatUsd(ourCostPerHire),
          label: 'flat-fee / hire',
        }}
      />
    </div>
  );
}
