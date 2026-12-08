/**
 * Bespoke editorial clay icons and minimal SVG vector ornaments for the /tools suite.
 *
 * Uses custom matte polymer clay artwork in public/design/tools/clay/ paired with
 * crisp inline SVG ruler/receipt motifs inspired by the Receipt & Ruler aesthetic.
 */
import type { CSSProperties } from 'react';
import type { ToolCategory } from '@/app/tools/tools-registry';

export type ToolClayKind = 'pay' | 'compare' | 'clinical' | 'licensure' | 'employer' | 'career';

const CLAY_PATHS: Record<ToolClayKind, string> = {
  pay: '/design/tools/clay/pay.webp',
  compare: '/design/tools/clay/compare.webp',
  clinical: '/design/tools/clay/clinical.webp',
  licensure: '/design/tools/clay/licensure.webp',
  employer: '/design/tools/clay/employer.webp',
  career: '/design/tools/clay/career.webp',
};

/** Maps a tool's route or category to its matching bespoke 3D clay icon. */
export function clayKindForTool(path: string, category?: ToolCategory): ToolClayKind {
  if (path.includes('1099-vs-w2') || path.includes('total-comp') || path.includes('cost-of-living')) {
    return 'compare';
  }
  if (path.includes('travel-stipend') || path.includes('specialty-finder') || path.includes('loan-repayment')) {
    return 'career';
  }
  if (path.includes('offer-analyzer') || path.includes('salary-converter') || path.includes('salary-benchmark')) {
    return 'pay';
  }
  if (path.includes('wrvu') || path.includes('em-coding') || path.includes('clinical-hours')) {
    return 'clinical';
  }
  if (path.includes('licensure') || path.includes('prescriptive') || path.includes('tail-coverage') || path.includes('pay-transparency')) {
    return 'licensure';
  }
  switch (category) {
    case 'Compensation & Offers':
      return 'pay';
    case 'Coding & Productivity':
      return 'clinical';
    case 'Licensure & Practice':
      return 'licensure';
    case 'Education & Loans':
      return 'career';
    case 'Hiring & Compliance':
    case 'Clinic Economics':
      return 'employer';
    default:
      return 'pay';
  }
}

export function ToolClayIcon({
  kind,
  size = 56,
  className = '',
  style,
}: {
  readonly kind: ToolClayKind;
  readonly size?: number;
  readonly className?: string;
  readonly style?: CSSProperties;
}) {
  return (
    <span
      className={`nptl-clay-frame ${className}`.trim()}
      style={{ width: `${size}px`, height: `${size}px`, ...style }}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- local static WebP asset */}
      <img src={CLAY_PATHS[kind]} alt="" width={size} height={size} loading="lazy" decoding="async" />
    </span>
  );
}

/**
 * Minimal calibrated editorial ruler divider placed beneath centered tool letterheads.
 * Pure decorative SVG (aria-hidden), zero layout shift.
 */
export function EditorialRulerDivider({ accent = '#BE185D' }: { readonly accent?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginTop: '4px' }} aria-hidden="true">
      <svg width="220" height="16" viewBox="0 0 220 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <line x1="0" y1="8" x2="94" y2="8" stroke="#D9CFC4" strokeWidth="1" />
        <line x1="126" y1="8" x2="220" y2="8" stroke="#D9CFC4" strokeWidth="1" />
        {[16, 32, 48, 64, 80, 140, 156, 172, 188, 204].map((x, idx) => (
          <line
            key={x}
            x1={x}
            y1={idx % 2 === 0 ? 4 : 5.5}
            x2={x}
            y2={idx % 2 === 0 ? 12 : 10.5}
            stroke="#B8ADA1"
            strokeWidth="1"
            strokeLinecap="round"
          />
        ))}
        <rect x="106" y="4" width="8" height="8" rx="2" transform="rotate(45 110 8)" fill={accent} />
      </svg>
    </div>
  );
}
