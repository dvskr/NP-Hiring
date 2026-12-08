'use client';

/**
 * Multi-state licensure planner (P2 #6).
 *
 * WHAT IT CLAIMS, AND WHY THOSE CLAIMS ARE SAFE
 * Every per-state statement below is read from a sourced dataset this package
 * can stand behind: practice-authority tier comes from lib/state-practice-
 * authority.ts (AANP), the guide link from a published state_spotlight post,
 * the jobs link from a real route. Nothing per-state is asserted about the
 * Nurse Licensure Compact — see the note below.
 *
 * WHY A ROW'S PRACTICE-AUTHORITY LINE IS THE STATE'S DETAILS, NOT ITS TIER
 * Each row used to print one sentence per tier: no collaborative agreement or
 * supervision for full, a physician agreement for reduced, career-long
 * physician supervision for restricted. A tier cannot carry that answer. Full
 * practice states include ones that require collaboration, supervision or a
 * prescribing protocol during a transition period; reduced and restricted
 * states include ones with a route out of the arrangement, a practice
 * agreement in place of supervision, or a non-physician collaborator. So a
 * row prints its state's verified `details` verbatim
 * (plannerPracticeRequirement), and the only tier-level copy is the AANP
 * legend (the shared getAanpTierDefinition), attributed to AANP and stating
 * that states within a tier differ.
 *
 * WHY THERE IS NO PER-STATE COMPACT VERDICT HERE  ← do not "restore" this
 * An earlier revision rendered a member / not-in-the-compact badge per state,
 * a "your multistate RN license covers this state — no separate RN
 * application" verdict, and a "N of 51 jurisdictions are compact members"
 * headline, all derived from LICENSE_GUIDE_NLC_NON_MEMBERS in
 * lib/blog-license-guides.ts (mirrored in lib/pseo/state-narrative.ts).
 *
 * In 2026-07 that set was wrong in both directions: it omitted Alaska, which
 * is NOT an NLC member, listed Connecticut, Rhode Island and Washington as
 * non-members when all three had implemented the compact, and listed
 * Massachusetts as a non-member when it had enacted the compact and was
 * awaiting implementation. NCSBN's own compact site put the count at 43
 * member jurisdictions, against the 38-of-51 the set implied, and the drift
 * test between the two copies only proved they agreed with each other. The
 * verdicts came out rather than ship on that data.
 *
 * The data has since been fixed. On 2026-08-11 the set was corrected and
 * verified against the live NCSBN roster, with Massachusetts moved to a new
 * LICENSE_GUIDE_NLC_ENACTED_PENDING set; both live in
 * lib/blog-license-guides.ts beside NLC_ROSTER_VERIFIED_AT, which records
 * the latest verification. Membership is not a single bit, so the license
 * guides, the state pages (through lib/pseo/practice-environment.ts) and
 * /scope-of-practice read that roster as a three-way status (member;
 * enacted, implementation pending; non-member), and /scope-of-practice
 * prints the verification date beside it.
 *
 * This planner still states the compact RULES (which are stable and correct)
 * and links to NCSBN for the current member list, by choice. "No separate RN
 * application needed" for a named state is actionable, personalized advice
 * on a YMYL surface, and it is only as current as the last roster check, so
 * a per-state verdict here would need the roster re-verified on a fixed
 * cadence (the quarterly check in docs/PENDING_WORK.md) and the verification
 * date shown beside every verdict. The embargo tests in
 * tests/regressions/p2-tools-calculators-routes.test.ts pin the omission;
 * lifting it is a deliberate change to them too.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import {
  ArrowRight, BadgeCheck, ExternalLink, Map as MapIcon,
  ShieldAlert, ShieldCheck, ShieldX, type LucideIcon,
} from 'lucide-react';
import { brand } from '@/config/brand';
import { getAanpTierDefinition, getStatePracticeAuthority } from '@/lib/state-practice-authority';
import ToolStyles from './ToolStyles';

/**
 * Berry Editorial (2026-12-08): the planner wears the Berry look the
 * licensure checker above it wears (components/LicensureChecker.tsx), in
 * place of its indigo header and checked state, slate greys and Tailwind
 * tier tiles. Ink heads, plum #4E3440 words (10.6:1 on cream), muted
 * #6B4655 labels (6.2:1 on apricot, the least), berry marks and links
 * (5.2:1 on blush), cream rows on hairline, and the checker's tier tints:
 * leaf on leaf tint 5.0:1, ink on apricot 12.3:1, berry on blush 5.2:1.
 */
const BERRY = '#B8185F';
const INK = '#3A1626';
const INK_2 = '#4E3440';
const MUTED = '#6B4655';
const CREAM = '#FFF8F2';
const BLUSH = '#FBE3EC';
const HAIRLINE = '#EADBD3';

const LABEL: CSSProperties = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 700,
  color: MUTED,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  marginBottom: '6px',
};

export type PlannerAuthority = 'full' | 'reduced' | 'restricted';

/**
 * Deliberately carries no compact-membership field. Keeping membership out of
 * the type is what stops a per-state verdict being reintroduced by accident.
 */
export interface PlannerState {
  name: string;
  authority: PlannerAuthority;
  /** Slug of the published licensure guide for this state, when one exists. */
  guideSlug: string | null;
}

interface Props {
  states: readonly PlannerState[];
}

const AUTHORITY_META: Record<PlannerAuthority, {
  label: string;
  color: string;
  bg: string;
  icon: LucideIcon;
}> = {
  full: {
    // AANP's tier name, as on every other surface (getAuthorityLabel), not
    // "Full practice authority": the chip sits above rows whose details
    // describe a transition period before independent practice.
    label: 'Full practice',
    color: '#23704E',
    bg: '#DCEFE3',
    icon: ShieldCheck,
  },
  reduced: {
    label: 'Reduced practice',
    color: INK,
    bg: '#FFDCC6',
    icon: ShieldAlert,
  },
  restricted: {
    label: 'Restricted practice',
    color: BERRY,
    bg: BLUSH,
    icon: ShieldX,
  },
};

const NP = brand.niche.short;
const NPS = `${brand.niche.short}s`;

const TIER_ORDER: readonly PlannerAuthority[] = ['full', 'reduced', 'restricted'];

/**
 * The legend's tier definitions: AANP's own, from the shared
 * getAanpTierDefinition, so this tool and every other surface explain a tier
 * in the same words. That function trims AANP's text to what is true of every
 * state in the tier (see its docblock), which is what lets the legend sit
 * above rows it would otherwise contradict. Do not substitute a local quote.
 */
export const AANP_TIER_LEGEND: readonly { authority: PlannerAuthority; definition: string }[] =
  TIER_ORDER.map((authority) => ({ authority, definition: getAanpTierDefinition(authority) }));

/**
 * States within one tier differ. Both halves are borne out by the verified
 * details in lib/state-practice-authority.ts, which the rows print.
 */
export const TIER_VARIATION_NOTE = `States in the same tier still set different rules. Full practice states differ on whether a newer ${NP} must first work through a transition period and for how long, and some reduced and restricted states let experienced ${NPS} qualify out of the collaborative or supervisory arrangement they otherwise require. Each row gives that state's own requirements.`;

/**
 * The practice-authority line for one planner row: the state's verified
 * details, verbatim. Null when the dataset has no entry for the name, and the
 * row then omits the line rather than fall back to a tier sentence.
 */
export function plannerPracticeRequirement(stateName: string): string | null {
  return getStatePracticeAuthority(stateName)?.details ?? null;
}

/** NCSBN's compact site — the authoritative, current member list. */
const NLC_SOURCE_URL = 'https://www.nursecompact.com/';

function jobsPath(stateName: string): string {
  return `/jobs/state/${stateName.toLowerCase().replace(/\s+/g, '-')}`;
}

export default function MultiStatePlanner({ states }: Props) {
  const [targets, setTargets] = useState<readonly string[]>([]);

  const byName = useMemo(() => new Map(states.map((s) => [s.name, s])), [states]);

  const toggleTarget = (name: string) =>
    setTargets((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]));

  const planned: PlannerState[] = useMemo(
    () =>
      targets
        .map((name) => byName.get(name))
        .filter((s): s is PlannerState => Boolean(s))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [targets, byName],
  );

  const fullCount = planned.filter((s) => s.authority === 'full').length;
  const reducedCount = planned.filter((s) => s.authority === 'reduced').length;
  const restrictedCount = planned.filter((s) => s.authority === 'restricted').length;

  return (
    <div
      style={{
        background: '#FFFFFF', borderRadius: 'var(--be-radius-card, 24px)', border: `1px solid ${HAIRLINE}`,
        boxShadow: 'var(--be-shadow-card)', padding: '0', overflow: 'hidden',
      }}
    >
      <ToolStyles />

      {/* Header: the checker's berry, its white heading in the heading face. */}
      <div style={{ background: BERRY, padding: '24px 30px', display: 'flex', alignItems: 'center', gap: '15px' }}>
        <span
          style={{
            width: '50px', height: '50px', borderRadius: '15px', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(255,255,255,0.15)', color: '#fff',
          }}
          aria-hidden="true"
        >
          <MapIcon size={25} />
        </span>
        <div>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 400, color: '#fff', margin: 0, lineHeight: 1.2 }}>
            Multi-state licensure planner
          </h2>
        </div>
      </div>

      {/* Inputs */}
      <div style={{ padding: '26px 30px', borderBottom: `1px solid ${HAIRLINE}` }}>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ ...LABEL, marginBottom: '10px' }}>States where you want to practice</legend>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
              gap: '6px',
              maxHeight: '270px',
              overflowY: 'auto',
              padding: '4px',
              border: `1px solid ${HAIRLINE}`,
              borderRadius: '14px',
              background: CREAM,
            }}
          >
            {states.map((s) => {
              const inputId = `planner-target-${s.name.toLowerCase().replace(/\s+/g, '-')}`;
              const checked = targets.includes(s.name);
              return (
                <label
                  key={s.name}
                  htmlFor={inputId}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '9px',
                    padding: '8px 11px', borderRadius: '10px', cursor: 'pointer',
                    background: checked ? BLUSH : 'transparent',
                    fontSize: '13.5px', fontWeight: checked ? 700 : 500,
                    color: checked ? BERRY : INK,
                  }}
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleTarget(s.name)}
                    style={{ width: '16px', height: '16px', accentColor: BERRY, flexShrink: 0, cursor: 'pointer' }}
                  />
                  {s.name}
                </label>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
            <button
              type="button"
              onClick={() => setTargets([])}
              disabled={targets.length === 0}
              style={{
                padding: '8px 16px', borderRadius: '10px',
                border: '1.5px solid rgba(184,24,95,0.25)', background: 'transparent',
                fontSize: '12px', fontWeight: 700,
                color: targets.length === 0 ? '#A3818F' : BERRY,
                cursor: targets.length === 0 ? 'not-allowed' : 'pointer',
              }}
            >
              Clear selection
            </button>
            <span style={{ fontSize: '12px', color: MUTED, alignSelf: 'center' }}>
              {targets.length} selected
            </span>
          </div>
        </fieldset>
      </div>

      {/* Results */}
      {planned.length === 0 ? (
        <div style={{ padding: '44px 30px', textAlign: 'center' }}>
          <span
            style={{
              width: '64px', height: '64px', borderRadius: '18px', margin: '0 auto 14px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: BLUSH, color: BERRY,
            }}
            aria-hidden="true"
          >
            <BadgeCheck size={30} />
          </span>
          <p style={{ fontSize: '16px', fontWeight: 600, color: MUTED, margin: 0 }}>
            Pick the states you are considering
          </p>
        </div>
      ) : (
        <div style={{ padding: '26px 30px' }}>
          {/* Summary tiles */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginBottom: '22px' }}>
            {/* The two counts of every pick on cream; each tier in its own tint. */}
            {[
              { value: planned.length, label: 'States selected', bg: CREAM, color: INK },
              { value: planned.length, label: 'Need their own APRN license', bg: CREAM, color: INK },
              { value: fullCount, label: AUTHORITY_META.full.label, bg: AUTHORITY_META.full.bg, color: AUTHORITY_META.full.color },
              { value: reducedCount, label: 'Reduced practice', bg: AUTHORITY_META.reduced.bg, color: AUTHORITY_META.reduced.color },
              { value: restrictedCount, label: 'Restricted practice', bg: AUTHORITY_META.restricted.bg, color: AUTHORITY_META.restricted.color },
            ].map((tile) => (
              <div
                key={tile.label}
                style={{
                  padding: '14px 16px', borderRadius: '13px', background: tile.bg,
                  border: `1px solid ${tile.bg === CREAM ? HAIRLINE : tile.bg}`,
                }}
              >
                <div style={{ fontSize: '24px', fontWeight: 800, color: tile.color, lineHeight: 1 }}>{tile.value}</div>
                <div style={{ fontSize: '11.5px', color: MUTED, marginTop: '3px', lineHeight: 1.35 }}>{tile.label}</div>
              </div>
            ))}
          </div>

          {/* Per-state rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {planned.map((s) => {
              const meta = AUTHORITY_META[s.authority];
              const AuthorityIcon = meta.icon;
              const requirement = plannerPracticeRequirement(s.name);
              return (
                <div
                  key={s.name}
                  style={{
                    padding: '16px 18px', borderRadius: '14px',
                    background: CREAM, border: `1px solid ${HAIRLINE}`,
                    display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '14px', alignItems: 'start',
                  }}
                  className="planner-row"
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap', marginBottom: '7px' }}>
                      <h3 style={{ fontSize: '15px', fontWeight: 800, color: INK, margin: 0 }}>{s.name}</h3>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 10px', borderRadius: '20px', background: meta.bg, color: meta.color, fontSize: '11px', fontWeight: 700 }}>
                        <AuthorityIcon size={12} aria-hidden="true" /> {meta.label}
                      </span>
                    </div>
                    {requirement && (
                      <p style={{ fontSize: '13px', color: INK_2, margin: '0 0 5px', lineHeight: 1.6 }}>
                        <strong>Practice authority:</strong> {requirement}
                      </p>
                    )}
                    <p style={{ fontSize: '13px', color: INK_2, margin: 0, lineHeight: 1.6 }}>
                      <strong>APRN layer:</strong> {s.name} issues its own APRN license, which the compact does
                      not cover. Confirm current requirements with the {s.name} board of nursing.
                    </p>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', alignItems: 'flex-end' }}>
                    {s.guideSlug && (
                      <Link
                        href={`/blog/${s.guideSlug}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 13px', borderRadius: '18px', background: BLUSH, color: BERRY, fontSize: '12px', fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}
                      >
                        {s.name} guide <ArrowRight size={11} />
                      </Link>
                    )}
                    <Link
                      href={jobsPath(s.name)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '18px', background: '#FFFFFF', border: `1px solid ${HAIRLINE}`, color: BERRY, fontSize: '12px', fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}
                    >
                      {s.name} jobs <ArrowRight size={11} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tier legend: AANP's definitions, attributed, never a per-state claim. */}
          <div style={{ marginTop: '18px', padding: '16px 18px', borderRadius: '14px', background: '#FFFFFF', border: `1px solid ${HAIRLINE}` }}>
            <h3 style={{ fontSize: '12px', fontWeight: 800, color: INK, margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              What the tiers mean
            </h3>
            <p style={{ fontSize: '12.5px', color: INK_2, margin: '0 0 8px', lineHeight: 1.6 }}>
              Full, reduced and restricted are AANP&apos;s state practice environment tiers.
            </p>
            <ul style={{ margin: '0 0 8px', padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              {AANP_TIER_LEGEND.map(({ authority, definition }) => (
                <li key={authority} style={{ fontSize: '12.5px', color: INK_2, lineHeight: 1.6 }}>
                  <strong style={{ color: AUTHORITY_META[authority].color }}>{AUTHORITY_META[authority].label}:</strong> {definition}
                </li>
              ))}
            </ul>
            <p style={{ fontSize: '12.5px', color: INK_2, margin: 0, lineHeight: 1.6 }}>
              {TIER_VARIATION_NOTE}
            </p>
          </div>
        </div>
      )}

      {/* Compact rules — stated as rules, never as a per-state verdict. */}
      <div style={{ padding: '22px 30px 26px', borderTop: `1px solid ${HAIRLINE}`, background: CREAM }}>
        <h3 style={{ fontSize: '13px', fontWeight: 800, color: INK, margin: '0 0 10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          The RN layer: how the Nurse Licensure Compact works
        </h3>
        <ul style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <li style={{ fontSize: '13px', color: INK_2, lineHeight: 1.6 }}>
            The compact covers the <strong>RN license</strong> underneath an APRN credential. It never makes
            an APRN license portable, so a {brand.niche.short} adding a state always files an APRN
            application with that state.
          </li>
          <li style={{ fontSize: '13px', color: INK_2, lineHeight: 1.6 }}>
            A multistate RN license is issued by your <strong>primary state of residence</strong>, and only if
            that state is a compact member. If you live in a non-member state, there is no multistate privilege to
            carry anywhere, whatever the destination.
          </li>
          <li style={{ fontSize: '13px', color: INK_2, lineHeight: 1.6 }}>
            Between two member states, the compact removes only the separate RN endorsement step. For a
            non-member state, you need an RN license by endorsement as well as that state&apos;s APRN license.
          </li>
          <li style={{ fontSize: '13px', color: INK_2, lineHeight: 1.6 }}>
            <strong>Check membership with NCSBN.</strong> Jurisdictions enact the compact and implement it on
            separate timelines, and some are only partly implemented. Check the current list before you plan
            around it.
          </li>
        </ul>
        <a
          href={NLC_SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="tool-link"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '13px', fontSize: '12.5px', fontWeight: 700, color: BERRY, textDecoration: 'none' }}
        >
          NCSBN: current compact member jurisdictions <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>

      <style>{`
        @media (max-width: 640px) {
          .planner-row { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
