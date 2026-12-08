'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Award, CalendarClock, CalendarDays, ClipboardCheck, DollarSign, FileText,
  GraduationCap, Hash, Landmark, Map, Pill, ShieldAlert, ShieldCheck,
  ShieldX, Wallet, type LucideIcon,
} from 'lucide-react';
import StateImage from './StateImage';
import CopyCitation from '@/components/CopyCitation';
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import { checklist } from '@/components/berry/icons/general';
import { brand } from '@/config/brand';
import { getAuthorityLabel, type PracticeAuthority, type StatePracticeInfo } from '@/lib/state-practice-authority';
// Pure (no Prisma), so safe in this client bundle.
import { BENCHMARK_FULL_MIN_EMPLOYERS } from '@/components/tools/benchmark-model';

interface StateGuide {
  name: string;
  slug: string;
}

/**
 * P9 #2c/#2d: a gated per-state benchmark row (lib/salary-analytics
 * getGatedStateBenchmarks), the salary engine's median over the NP analytics
 * pool with each employer counted once, present only for states where at
 * least 5 employers disclose pay. States below that simply have no row and
 * the salary card is omitted (omit, never fabricate). The quartiles are null
 * below 10 employers, so the middle half prints only when both are present.
 */
interface StateSalary {
  state: string;
  medianSalary: number;
  p25: number | null;
  p75: number | null;
  /** Employers behind the published median, each counted once: the sample size. */
  employers: number;
}

interface Props {
  stateGuides: StateGuide[];
  stateSalaries: StateSalary[];
  practiceAuthority: Record<string, StatePracticeInfo>;
}

export interface LicensureStep {
  step: number;
  text: string;
  /** Supporting text under the step, when the step needs more than a title. */
  detail?: string;
  icon: LucideIcon;
}

/* ─── Requirements per state (common baseline + state-specific) ─── */
/* Dead-asset purge (2026-07): step art moved off the retired Supabase
   bucket onto lucide icons (local-asset pattern, b371b37). */
const COMMON_REQUIREMENTS: readonly Omit<LicensureStep, 'step'>[] = [
  { text: 'MSN or DNP from an accredited program', icon: GraduationCap },
  { text: `National ${brand.niche.short} board certification (ANCC or AANPCB)`, icon: Award },
  { text: 'State APRN license application', icon: FileText },
  { text: 'NPI number registration', icon: Hash },
  { text: 'DEA registration for prescribing', icon: Pill },
  { text: 'State-specific CE requirements', icon: CalendarDays },
];

/**
 * The licensure steps for one state: the six that apply everywhere, then that
 * state's own practice requirement, taken VERBATIM from its verified `details`
 * in lib/state-practice-authority.ts.
 *
 * WHY THE LAST STEP NEVER COMES FROM THE TIER  ← do not "simplify" this back
 * This step used to branch on the AANP tier: nothing for a full practice
 * state, "Secure collaborative physician agreement" for a reduced one and
 * "Secure supervising physician agreement" for a restricted one. The tier is
 * too coarse to carry that answer. Several full practice states require a
 * collaborative agreement, supervision or a prescribing protocol during a
 * transition period; several restricted states use a practice agreement
 * rather than supervision, or let experienced clinicians qualify out of the
 * arrangement; and one reduced state accepts a dentist as the collaborator.
 * Each of those contradicted the verified details shown in the same panel.
 * Quoting the details means the step list says what the dataset says, a
 * transition period included, and can never drift from it.
 *
 * The signature takes only `details` on purpose: the steps cannot depend on
 * the tier if the tier is never passed in.
 */
export function buildLicensureSteps(
  stateName: string,
  info: Pick<StatePracticeInfo, 'details'>,
): LicensureStep[] {
  const common = COMMON_REQUIREMENTS.map((req, i) => ({ ...req, step: i + 1 }));
  // Some details already tell the reader to confirm with the board; saying it
  // twice in a row reads as a copy error.
  const confirm = /\bconfirm\b/i.test(info.details)
    ? ''
    : ` Confirm the current rules with the ${stateName} board of nursing before you start practicing.`;
  return [
    ...common,
    {
      step: common.length + 1,
      text: `Practice requirements in ${stateName}`,
      detail: `${info.details}${confirm}`,
      icon: Landmark,
    },
  ];
}

/**
 * The only tier-level sentence the checker prints: who assigns the tier and
 * that it does not settle the per-state question. It names no requirement,
 * because no requirement is shared by every state in a tier.
 */
export function tierAttributionNote(requirementStep: number): string {
  return `The tier is AANP's state practice environment classification. States in the same tier set different rules, so step ${requirementStep} below gives the requirements that apply here.`;
}

/**
 * What the checker says about processing time, for any state.
 *
 * WHY THERE IS NO NUMBER HERE  ← do not add a weeks estimate back
 * This card used to print a tier-keyed "Estimated Timeline" (a band of weeks
 * per AANP tier, "from application to active license") for every state. Each
 * board of nursing sets its own processing time; the AANP tier has nothing to
 * do with it, and nothing in the repo sourced the bands. The card now names
 * who decides and sends the reader there, and the note under it is one
 * sentence for every state, so it cannot vary by tier.
 */
export function processingTimeHeadline(stateName: string): string {
  return `Set by the ${stateName} board of nursing`;
}

export const PROCESSING_TIME_NOTE =
  "The practice authority tier does not predict it, and it changes over time, so check the board's current guidance before you plan a start date.";

export interface CostOwner {
  label: string;
  /** Who sets and publishes the figure. Never the figure itself. */
  setBy: string;
}

/**
 * Licensure costs and renewal terms, as who sets each one.
 *
 * The block used to print national figures for every state: an exam fee
 * range, a DEA fee, a renewal cycle and a CE hour range. None carried a
 * source or a date, and the renewal and CE ranges are per-state rules that
 * a single national range cannot state for all 51 boards. Each row now names
 * the body that sets the figure, which stays true when the figure changes.
 */
export function licensureCostOwners(stateName: string): CostOwner[] {
  const board = `${stateName} board of nursing`;
  return [
    { label: 'Certification exam fee', setBy: 'Your certifying body' },
    { label: 'DEA registration fee', setBy: 'The DEA' },
    { label: 'License fee and renewal cycle', setBy: board },
    { label: 'State CE hours', setBy: board },
  ];
}

/** The line under the fees block: why it names bodies instead of amounts. */
export const COST_OWNERS_NOTE =
  'Each figure is set by the body named beside it and changes over time, so check the current amount there before you budget.';

/**
 * Badge per AANP tier. The label is AANP's tier name (getAuthorityLabel),
 * never "Full Practice Authority": the badge sits above the state's own
 * requirement step, which for several full practice states describes a
 * transition period first.
 *
 * Berry Editorial (2026-12-08): the tiers take the tints the full practice
 * guide gives them, leaf for full, apricot for reduced and blush for
 * restricted, in place of Tailwind's emerald, amber and red. Leaf #23704E on
 * leaf tint is 5.0:1, ink #3A1626 on apricot 12.3:1 and berry #B8185F on
 * blush 5.2:1.
 */
const AUTHORITY_CONFIG: Record<PracticeAuthority, { label: string; color: string; bg: string; border: string; icon: LucideIcon }> = {
  full: {
    label: getAuthorityLabel('full'),
    color: '#23704E',
    bg: '#DCEFE3',
    border: '#DCEFE3',
    icon: ShieldCheck,
  },
  reduced: {
    label: getAuthorityLabel('reduced'),
    color: '#3A1626',
    bg: '#FFDCC6',
    border: '#FFDCC6',
    icon: ShieldAlert,
  },
  restricted: {
    label: getAuthorityLabel('restricted'),
    color: '#B8185F',
    bg: '#FBE3EC',
    border: '#FBE3EC',
    icon: ShieldX,
  },
};

/* Rounded tile behind each lucide icon */
const iconTile: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
};

const clayCard: React.CSSProperties = {
  background: '#FFFFFF', borderRadius: '20px',
  border: '1px solid rgba(255,255,255,0.5)',
  boxShadow: '6px 6px 16px rgba(0,0,0,0.06), -3px -3px 10px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6), inset -1px -1px 1px rgba(0,0,0,0.02)',
};

function fmt(n: number) {
  return n.toLocaleString('en-US');
}

/* Simple inline arrow SVG (no Lucide dependency) */
function ArrowSvg({ size = 16, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

/* Simple inline chevron SVG */
function ChevronSvg() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#B8185F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

export default function LicensureChecker({ stateGuides, stateSalaries, practiceAuthority }: Props) {
  const [selectedState, setSelectedState] = useState('');

  const result = useMemo(() => {
    if (!selectedState) return null;

    const auth = practiceAuthority[selectedState];
    if (!auth) return null;

    const salary = stateSalaries.find(s => s.state === selectedState);
    const guide = stateGuides.find(g => g.name === selectedState);
    const config = AUTHORITY_CONFIG[auth.authority];
    const processingHeadline = processingTimeHeadline(selectedState);
    const costOwners = licensureCostOwners(selectedState);
    const steps = buildLicensureSteps(selectedState, auth);
    const tierNote = tierAttributionNote(steps[steps.length - 1].step);

    return { auth, salary, guide, config, processingHeadline, costOwners, steps, tierNote };
  }, [selectedState, practiceAuthority, stateSalaries, stateGuides]);

  const stateList = Object.keys(practiceAuthority).sort();

  // Convert state name to slug for diorama image path
  const stateSlug = selectedState.toLowerCase().replace(/\s+/g, '-');

  /* Berry Editorial (2026-12-08): the panel's slate greys (#F1F5F9, #94A3B8,
     #64748B), indigo and Tailwind pinks became the Berry palette: ink
     #3A1626 and #4E3440 words, muted #6B4655 labels (6.6:1 on blush, 8.0:1
     on white), cream rows on hairline #EADBD3, berry #B8185F marks and
     buttons, and a drawn checklist in place of the clipboard emoji. Every
     word, figure and link is as it was. The select carries be-input, so the
     site's grey field rules skip it and its own style types it in ink. */
  return (
    <div style={{ ...clayCard, padding: '0', overflow: 'hidden', border: '1px solid #EADBD3' }}>
      {/* ─── Header ─── */}
      <div style={{
        background: '#B8185F',
        padding: '24px 32px',
        display: 'flex', alignItems: 'center', gap: '16px',
        position: 'relative', overflow: 'hidden',
      }}>
        {/* State diorama in header when selected */}
        {selectedState && (
          <div style={{ position: 'absolute', right: '-20px', top: '-20px', bottom: '-20px', width: '200px', opacity: 0.18 }}>
            {/* SEO Fix H15: StateImage falls back if per-state webp is missing. */}
            <StateImage slug={stateSlug} alt="" width={200} height={200} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        )}
        <div style={{
          ...iconTile, width: '52px', height: '52px', borderRadius: '16px',
          background: 'rgba(255,255,255,0.15)', color: '#fff',
          position: 'relative', zIndex: 1,
        }}>
          <ClipboardCheck size={26} aria-hidden="true" />
        </div>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 400, color: '#fff', margin: 0, lineHeight: 1.2 }}>
            {selectedState ? `${selectedState} Licensure` : `${brand.niche.short} Licensure Checker`}
          </h2>
        </div>
      </div>

      {/* ─── State Selector ─── */}
      <div style={{ padding: '28px 32px', borderBottom: '1px solid #EADBD3' }}>
        <label htmlFor="lic-state" style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#6B4655', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
          Select Your State
        </label>
        <div style={{ position: 'relative', maxWidth: '400px' }}>
          <select
            id="lic-state"
            value={selectedState}
            onChange={e => setSelectedState(e.target.value)}
            style={{
              width: '100%', padding: '14px 44px 14px 16px', borderRadius: '14px',
              border: '1px solid #9A7F8A', background: '#FFFFFF',
              fontSize: '16px', fontWeight: 600, color: '#3A1626',
              appearance: 'none', cursor: 'pointer',
              boxShadow: 'none',
              transition: 'border-color 0.2s ease',
            }}
            className="lic-select be-input"
          >
            <option value="">Choose a state…</option>
            {stateList.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <ChevronSvg />
        </div>
      </div>

      {/* ─── Results ─── */}
      {!result ? (
        <div style={{ padding: '48px 32px', textAlign: 'center' }}>
          <div style={{ ...iconTile, width: '72px', height: '72px', borderRadius: '20px', background: '#FBE3EC', color: '#B8185F', margin: '0 auto 16px' }} aria-hidden="true">
            <Map size={34} />
          </div>
          <p style={{ fontSize: '16px', fontWeight: 600, color: '#6B4655', margin: 0 }}>Select a state above</p>
        </div>
      ) : (
        <div className="lic-results-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0' }}>

          {/* LEFT: State Diorama + Practice Authority + Requirements */}
          <div style={{ padding: '28px 32px', borderRight: '1px solid #EADBD3' }}>
            {/* State Diorama */}
            <div style={{
              borderRadius: '16px', overflow: 'hidden', marginBottom: '20px',
              background: '#FFF8F2',
              border: '1px solid #EADBD3',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: '16px',
            }}>
              {/* SEO Fix H15: StateImage falls back if per-state webp is missing. */}
              <StateImage
                slug={stateSlug}
                alt={`${selectedState} 3D illustration`}
                width={200} height={200}
                style={{ width: '160px', height: '160px', objectFit: 'contain' }}
              />
            </div>
            {/* Authority Badge: the AANP tier only. The state's own
                requirement is the last step below (buildLicensureSteps). */}
            <div style={{
              padding: '16px 20px', borderRadius: '16px',
              background: result.config.bg, border: `1.5px solid ${result.config.border}`,
              marginBottom: '24px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                <span style={{ ...iconTile, width: '28px', height: '28px', color: result.config.color }} aria-hidden="true">
                  <result.config.icon size={24} />
                </span>
                <span style={{ fontSize: '15px', fontWeight: 800, color: result.config.color }}>{result.config.label}</span>
              </div>
              <p style={{ fontSize: '12.5px', color: '#4E3440', margin: 0, lineHeight: 1.5 }}>
                {result.tierNote}
              </p>
            </div>

            {/* Requirements Checklist */}
            <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#3A1626', margin: '0 0 14px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Licensure Steps for {selectedState}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {result.steps.map((req) => (
                <div key={req.step} style={{
                  display: 'flex', alignItems: 'flex-start', gap: '12px',
                  padding: '10px 14px', borderRadius: '12px',
                  background: '#FFF8F2', border: '1px solid #EADBD3',
                }}>
                  <span style={{ ...iconTile, width: '28px', height: '28px', borderRadius: '8px', background: '#FBE3EC', color: '#B8185F', marginTop: '2px' }} aria-hidden="true">
                    <req.icon size={16} />
                  </span>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#B8185F' }}>STEP {req.step}</span>
                    <p style={{ fontSize: '13px', color: '#3A1626', margin: '2px 0 0', fontWeight: 500 }}>{req.text}</p>
                    {req.detail && (
                      <p style={{ fontSize: '12.5px', color: '#4E3440', margin: '4px 0 0', lineHeight: 1.5 }}>{req.detail}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT: Processing time + Salary + Fees + CTA */}
          <div style={{ padding: '28px 32px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Processing time: who sets it, never a tier-keyed estimate
                (see processingTimeHeadline). */}
            <div style={{
              padding: '20px', borderRadius: '16px',
              background: '#FBE3EC',
              display: 'flex', alignItems: 'flex-start', gap: '16px',
            }}>
              <div style={{ ...iconTile, width: '44px', height: '44px', borderRadius: '14px', background: '#FFFFFF', color: '#B8185F' }} aria-hidden="true">
                <CalendarClock size={22} />
              </div>
              <div>
                <p style={{ fontSize: '11px', fontWeight: 700, color: '#B8185F', textTransform: 'uppercase', letterSpacing: '0.1em', margin: '0 0 4px' }}>
                  Processing Time
                </p>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#3A1626', lineHeight: 1.25 }}>
                  {result.processingHeadline}
                </div>
                <p style={{ fontSize: '12px', color: '#4E3440', margin: '6px 0 0', lineHeight: 1.5 }}>
                  {PROCESSING_TIME_NOTE}
                  {result.guide && (
                    <>
                      {' '}
                      <Link href={`/blog/${result.guide.slug}`} style={{ color: '#B8185F', fontWeight: 700 }}>
                        The {selectedState} licensure guide links the board.
                      </Link>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Salary Data */}
            {result.salary && (
              <div style={{
                padding: '20px', borderRadius: '16px',
                background: '#FFF8F2', border: '1px solid #EADBD3',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                  <div style={{ ...iconTile, width: '36px', height: '36px', borderRadius: '10px', background: '#DCEFE3', color: '#23704E' }} aria-hidden="true">
                    <DollarSign size={18} />
                  </div>
                  <div>
                    <p style={{ fontSize: '11px', fontWeight: 700, color: '#6B4655', textTransform: 'uppercase', letterSpacing: '0.1em', margin: 0 }}>
                      Median Posted Pay in {selectedState}
                    </p>
                    <div style={{ fontSize: '28px', fontWeight: 800, color: '#3A1626', lineHeight: 1.1 }}>
                      ${fmt(result.salary.medianSalary)}
                    </div>
                  </div>
                </div>
                <p style={{ fontSize: '12px', color: '#6B4655', margin: '0 0 12px' }}>
                  {result.salary.p25 !== null && result.salary.p75 !== null
                    ? `Middle half: $${fmt(result.salary.p25)} to $${fmt(result.salary.p75)}`
                    : `The middle half appears once at least ${BENCHMARK_FULL_MIN_EMPLOYERS} employers disclose pay.`}
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#FBE3EC' }}>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#B8185F' }}>{fmt(result.salary.employers)}</div>
                    <div style={{ fontSize: '11px', color: '#6B4655' }}>Employers disclosing pay</div>
                  </div>
                  <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#DCEFE3' }}>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#23704E' }}>
                      ~${fmt(Math.round(result.salary.medianSalary / 2080))}
                    </div>
                    <div style={{ fontSize: '11px', color: '#6B4655' }}>Per Hour</div>
                  </div>
                </div>
              </div>
            )}

            {/* Fees and renewal: who sets each figure (licensureCostOwners) */}
            <div style={{
              padding: '16px 18px', borderRadius: '14px',
              background: '#FFF8F2', border: '1px solid #EADBD3',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <span style={{ ...iconTile, width: '24px', height: '24px', borderRadius: '6px', background: '#FFDCC6', color: '#3A1626' }} aria-hidden="true">
                  <Wallet size={14} />
                </span>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#3A1626', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Fees and Renewal</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {result.costOwners.map(row => (
                  <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', fontSize: '12.5px' }}>
                    <span style={{ color: '#6B4655' }}>{row.label}</span>
                    <span style={{ fontWeight: 700, color: '#3A1626', textAlign: 'right' }}>{row.setBy}</span>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: '11.5px', color: '#6B4655', margin: '10px 0 0', lineHeight: 1.5 }}>
                {COST_OWNERS_NOTE}
              </p>
            </div>

            {/* CTAs */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: 'auto' }}>
              {result.guide && (
                <Link href={`/blog/${result.guide.slug}`} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                  padding: '14px 24px', borderRadius: '999px', fontWeight: 700, fontSize: '14px',
                  background: '#B8185F', color: '#fff',
                  textDecoration: 'none',
                  boxShadow: 'var(--be-shadow-button)',
                  transition: 'transform 0.2s ease, background-color 0.2s ease',
                }} className="lic-cta-primary">
                  Read Full {selectedState} Guide <ArrowSvg size={16} />
                </Link>
              )}
              <Link href={`/jobs/state/${selectedState.toLowerCase().replace(/\s+/g, '-')}`} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                padding: '12px 24px', borderRadius: '999px', fontWeight: 700, fontSize: '13px',
                background: '#FFFFFF', color: '#B8185F',
                border: '1px solid #EADBD3', textDecoration: 'none',
                transition: 'border-color 0.2s ease, transform 0.2s ease',
              }} className="lic-cta-secondary">
                Browse {selectedState} Jobs <ArrowSvg size={14} color="#B8185F" />
              </Link>
            </div>
          </div>

        </div>
      )}

      {/* ─── Cite This Page ─── */}
      <div style={{
        padding: '24px 32px', borderTop: '1px solid #EADBD3',
        background: '#FFF8F2',
      }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '12px', fontFamily: 'var(--font-heading)', fontSize: '22px', fontWeight: 400, lineHeight: 1.2, color: '#3A1626', margin: '0 0 14px' }}>
          <BerryIconSvg size={40}>{checklist}</BerryIconSvg>
          Cite This Page
        </h3>
        <CopyCitation citation={`${brand.name}. "2026 ${brand.niche.short} State Licensure Checker: Practice Authority & Requirements by State." ${brand.name}, April 2026, ${brand.domain}/resources.`} />
        <p style={{ fontSize: '12.5px', color: '#6B4655', marginTop: '10px' }}>For media inquiries or custom data requests, contact {brand.email.press}.</p>
      </div>

      <style>{`
        .lic-select:focus { outline: none; }
        .lic-select:focus-visible {
          border-color: #B8185F !important;
          outline: 3px solid #B8185F;
          outline-offset: 2px;
        }
        .lic-cta-primary:hover {
          transform: translateY(-2px);
          background: #9C134F !important;
        }
        .lic-cta-secondary:hover {
          transform: translateY(-2px);
          border-color: #B8185F !important;
        }
        @media (prefers-reduced-motion: reduce) {
          .lic-cta-primary:hover, .lic-cta-secondary:hover { transform: none; }
        }
        @media (max-width: 768px) {
          .lic-results-body {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
