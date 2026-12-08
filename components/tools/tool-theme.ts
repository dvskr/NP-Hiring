/**
 * Shared visual tokens for the /tools surfaces (P2 #4, #5, #6, #17).
 *
 * Upgraded to the warm editorial "Receipt & Ruler" aesthetic: warm stone desk
 * (#F5F0EB), deepened workbench band (#ECE3D9), crisp white paper cards with
 * layered depth shadows, warm recessed input wells (#F7F2EC), and NP Hiring's
 * berry-rose accent (#BE185D).
 *
 * Plain data only — imported by both server pages and client components.
 */
import type { CSSProperties } from 'react';

/** Berry Editorial warm cream desk background matching the site header with zero seam. */
export const TOOL_HERO_BG = 'var(--be-cream, #FFF8F2)';

/** Deepened warm desk band used for the interactive workbench behind each tool. */
export const TOOL_PANEL_BG = '#F4E9E0';

/** Accent used for tool eyebrows, primary CTAs, and focus rings. */
export const TOOL_ACCENT = '#BE185D';

export const clayCard: CSSProperties = {
  background: '#FFFFFF',
  borderRadius: '24px',
  border: '1px solid rgba(26, 46, 53, 0.08)',
  boxShadow:
    '0 2px 4px rgba(26, 46, 53, 0.06), 0 14px 30px -10px rgba(26, 46, 53, 0.16)',
};

export const iconTile: CSSProperties = {
  width: '48px',
  height: '48px',
  borderRadius: '14px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

/**
 * Form control shared by every tool select/number input.
 *
 * NOTE — deliberately no `outline: 'none'`. These controls are embedded on
 * pages outside /tools (the benchmark picker sits on /for-employers), so the
 * focus indicator cannot depend on a stylesheet the host page happens to
 * inject. The user-agent focus ring is the floor that always renders;
 * TOOL_CONTROL_CSS then upgrades it to the brand ring. See WCAG 2.4.7.
 */
export const controlStyle: CSSProperties = {
  width: '100%',
  minHeight: '46px',
  padding: '11px 14px',
  borderRadius: '12px',
  border: '1px solid #857A70',
  background: '#F7F2EC',
  fontSize: '15px',
  fontWeight: 600,
  color: '#1A2E35',
  fontVariantNumeric: 'tabular-nums',
  transition: 'border-color 150ms ease, background-color 150ms ease',
};

/** Select variant — extra right padding leaves room for the native chevron. */
export const selectStyle: CSSProperties = {
  ...controlStyle,
  padding: '11px 40px 11px 14px',
  appearance: 'none',
  cursor: 'pointer',
};

export const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: '13px',
  fontWeight: 600,
  color: '#1A2E35',
  letterSpacing: '0.01em',
  marginBottom: '7px',
};

/**
 * Rules for the widgets themselves: control focus ring, source-link hover, and
 * the two-column control grid's mobile collapse.
 *
 * OWNED BY THE COMPONENTS, NOT THE PAGE. Every tool widget renders
 * <ToolStyles /> so this travels with it.
 */
export const TOOL_CONTROL_CSS = `
  .tool-control:hover:not(:disabled) {
    border-color: #1A2E35 !important;
  }
  .tool-control:focus-visible {
    border-color: #BE185D !important;
    background-color: #FFFFFF !important;
    outline: 3px solid #BE185D !important;
    outline-offset: 2px !important;
    box-shadow: 0 0 0 4px rgba(190,24,93,0.12) !important;
  }
  .tool-control:focus {
    border-color: #BE185D !important;
    background-color: #FFFFFF !important;
  }
  .tool-link {
    text-decoration: underline;
    text-decoration-color: rgba(157, 23, 77, 0.35);
    text-underline-offset: 3px;
  }
  .tool-link:hover {
    text-decoration-color: #BE185D;
  }
  @media (max-width: 860px) {
    .tool-two-col { grid-template-columns: 1fr !important; }
  }
  /* A phone. minmax(0, 1fr), not 1fr: a plain 1fr column grows to its widest
     content, which pushes a card past the right edge. A pair of fields, and a
     row of three result figures, stand one to a row: side by side each label
     broke over two or three lines. */
  @media (max-width: 760px) {
    .tool-two-col, .tool-pair, .tool-stat-row { grid-template-columns: minmax(0, 1fr) !important; }
    /* A milestone's name takes its own line, its dates the next; beside its
       dates a name ran a word a line. A bar's figure never breaks in two. */
    .tool-milestone { flex-wrap: wrap; }
    .tool-milestone > :first-child { flex-basis: 100%; }
    .tool-bar-value { white-space: nowrap; }
  }
`;

/**
 * Rules for the page chrome around the widgets (cross-link card grid). Only
 * the /tools routes render these classes, so unlike TOOL_CONTROL_CSS this one
 * stays page-owned.
 */
export const TOOL_PAGE_CSS = `
  .tool-card {
    transition: transform 0.25s cubic-bezier(0.165, 0.84, 0.44, 1), box-shadow 0.25s cubic-bezier(0.165, 0.84, 0.44, 1);
  }
  .tool-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 4px 10px rgba(26, 46, 53, 0.09), 0 22px 44px -14px rgba(26, 46, 53, 0.24) !important;
  }
  @media (max-width: 860px) {
    .tool-three-col { grid-template-columns: 1fr !important; }
  }
`;

/** Currency formatter used across the tools (whole dollars). */
export function formatUsd(value: number): string {
  const rounded = Math.round(value);
  return (rounded < 0 ? '-$' : '$') + Math.abs(rounded).toLocaleString('en-US');
}

/** Compact $K formatter for dense stat tiles. */
export function formatUsdK(value: number): string {
  return '$' + Math.round(value / 1000).toLocaleString('en-US') + 'K';
}
