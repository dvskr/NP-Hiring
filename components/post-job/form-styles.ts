/**
 * The post-job form's look, in two parts.
 *
 * 1. Seven sheets, loaded here: components/post-job/post-job.css (the step
 *    bar, a step's centered heading and its section cards, the keys and the
 *    bar under a step, the signed-out card), post-job-fields.css (the pieces
 *    of a field), post-job-choices.css (the choice keys, the chips, the option
 *    tiles), post-job-screening.css (the screening questions),
 *    post-job-review.css (Review and checkout), post-job-world.css (each
 *    step's sheet in its own colour, the coins on their path, the keys with a
 *    picture, and the motion) and post-job-review-objects.css (Review's
 *    package tray, set-up sheet and price ticket, and their entrances). They
 *    hold the flow's own parts on the employer kit's tokens. The steps and the shared fields wear the kit's classes
 *    (ek-input, ek-label, ek-btn) and these pj- classes.
 * 2. The style objects below, for a piece that is still drawn with an inline
 *    style (the description step's card and note, an older field). Each one
 *    is the kit's look written out: a white field with the kit's edge, radius
 *    and 16px text; a white pill with the kit's outline, and a tint with a
 *    teal edge when chosen; the white clay card. They read the kit's own
 *    tokens (employer.css) with their values as fallbacks, so a piece
 *    drawn from them matches a kit part beside it, in a kit zone or out of
 *    one. An inline style cannot draw hover or focus: give such a control the
 *    `focus-ring` class, or better, the kit's class.
 */
import type React from 'react';
import './post-job.css';
import './post-job-fields.css';
import './post-job-choices.css';
import './post-job-screening.css';
import './post-job-review.css';
import './post-job-world.css';
import './post-job-review-objects.css';

// Error text sits at 12px on white. #EF4444 is only 3.76:1 there, below the
// 4.5:1 AA floor for body-size text; #DC2626 is 4.83:1 and reads as the same
// red. The border keeps #EF4444, which is a non-text contrast case.
export const ERROR_TEXT = '#DC2626';

/*
 * The employer kit's own tokens (components/employer/ui/employer.css, set on
 * every `.emp` zone), each with the value it resolves to as the fallback, so
 * a piece drawn from these objects outside a kit zone looks the same.
 */
/** The page ink, as three channels for a see-through line or shadow. */
const INK = 'var(--emp-ink-rgb, var(--text-primary-rgb, 45, 55, 72))';
/** The kit's lines: a field's edge reads by itself (3 to 1), a control's outline is lighter. */
const FIELD_LINE = `var(--emp-field-line, rgba(${INK}, 0.6))`;
const CONTROL_LINE = `var(--emp-line-strong, rgba(${INK}, 0.3))`;
const TEXT = 'var(--emp-ink, var(--text-primary, #2D3748))';
const TEXT_SOFT = 'var(--emp-ink-soft, var(--text-secondary, #4A5568))';
const TEAL_TEXT = 'var(--emp-teal-text, var(--color-primary-text, #115E59))';
const TEAL_LINE = 'var(--emp-control-line, var(--color-primary, #0D9488))';
const TEAL_TINT = 'var(--emp-teal-tint, #F0FDFA)';
const ERROR_INK = 'var(--emp-red-text, var(--color-error-text, #B91C1C))';
const ERROR_TINT = 'var(--emp-red-tint, #FEF2F2)';
const CARD = 'var(--emp-card, #FFFFFF)';
const CONTROL_RADIUS = 'var(--emp-radius-control, 14px)';

/**
 * A white card as an inline style: the fill, edge, radius and two soft shadows
 * of the site's white clay card (components/ui/white-clay.ts), which the kit's
 * cards wear as a class.
 */
export const cardBase: React.CSSProperties = {
  background: CARD,
  borderRadius: 'var(--radius-xl, 24px)',
  border: `1px solid rgba(${INK}, 0.06)`,
  boxShadow: `0 14px 32px -10px rgba(${INK}, 0.14), 0 2px 6px rgba(${INK}, 0.05)`,
};

/** The kit's outlined button as an inline style, never under the 44px tap target, whatever padding a caller sets. */
export const clayBtn: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
  minHeight: '44px',
  padding: '8px 16px', borderRadius: CONTROL_RADIUS,
  fontSize: '15px', fontWeight: 700, lineHeight: 1.25,
  border: `1.5px solid ${TEAL_LINE}`,
  background: CARD, color: TEAL_TEXT,
  boxShadow: `0 8px 16px -12px rgba(${INK}, 0.3), 0 1px 2px rgba(${INK}, 0.06)`,
  cursor: 'pointer', transition: 'background-color 240ms ease, border-color 240ms ease',
  textDecoration: 'none',
};

/**
 * The kit's field as an inline style: white, the kit's edge and radius, 48px
 * tall. Field text is 16px: under that, iOS zooms the page each time a field
 * takes focus.
 */
export const clayInput: React.CSSProperties = {
  boxSizing: 'border-box',
  width: '100%', minHeight: '48px', padding: '2px 16px', fontSize: '16px', lineHeight: 1.4,
  borderRadius: CONTROL_RADIUS, border: `1px solid ${FIELD_LINE}`,
  background: CARD, color: TEXT,
  boxShadow: 'none',
  outline: 'none', fontFamily: 'inherit',
  transition: 'border-color 140ms ease',
};

/** The same field with an answer to check: the kit's red edge on its red tint. */
export const clayInputError: React.CSSProperties = {
  ...clayInput,
  border: `1px solid ${ERROR_INK}`,
  background: ERROR_TINT,
};

/** A choice not chosen: white with the kit's outline. */
export const clayPill: React.CSSProperties = {
  boxSizing: 'border-box',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  minHeight: '44px',
  padding: '8px 16px', borderRadius: CONTROL_RADIUS,
  fontSize: '15px', fontWeight: 600, lineHeight: 1.25,
  border: `1.5px solid ${CONTROL_LINE}`,
  boxShadow: 'none',
  cursor: 'pointer', transition: 'background-color 240ms ease, border-color 240ms ease, color 240ms ease',
  background: CARD, color: TEXT_SOFT,
};

/** The chosen choice: the kit's teal tint, a teal edge and teal words. */
export const clayPillActive: React.CSSProperties = {
  ...clayPill,
  background: TEAL_TINT,
  color: TEAL_TEXT,
  border: `1.5px solid ${TEAL_LINE}`,
};

export const fieldLabel: React.CSSProperties = {
  display: 'block', fontSize: '13px', fontWeight: 600, lineHeight: 1.4, color: TEXT, marginBottom: '6px',
};

// Hints, counters and the optional mark use --text-tertiary (#586779, about
// 5.9:1 on white). The form used #B0BEC5 (about 1.9:1) and #94A3B8 (about
// 2.6:1) for these, under the 4.5:1 floor.

/** A field's hint, under its label. */
export const fieldHint: React.CSSProperties = {
  fontSize: '13px', color: 'var(--text-tertiary)', margin: '-2px 0 8px', lineHeight: 1.5,
};

/** A field's character counter. */
export const counterText: React.CSSProperties = {
  fontSize: '13px', fontWeight: 400, color: 'var(--text-tertiary)',
};

/** "(optional)" after a label. */
export const optionalMark: React.CSSProperties = {
  fontWeight: 400, color: 'var(--text-tertiary)',
};

/** The line under a step's heading, in the kit's lede ink. */
export const stepNote: React.CSSProperties = {
  fontSize: '15px', color: TEXT_SOFT, margin: '0 0 16px', lineHeight: 1.6,
};

export const errorText: React.CSSProperties = {
  marginTop: '6px', fontSize: '13px', fontWeight: 600, lineHeight: 1.5, color: ERROR_INK, outline: 'none',
};

// The step's error summary: a tint with a full border (no stripe). Its text
// takes --color-error-text through .form-error-text, 5.91:1 on this tint.

export const errorSummaryBox: React.CSSProperties = {
  margin: '0 0 20px', padding: '12px 16px', borderRadius: 'var(--radius-lg, 16px)',
  background: '#FEF2F2', border: '1px solid #FECACA',
};

export const errorSummaryHeading: React.CSSProperties = {
  margin: 0, fontSize: '15px', fontWeight: 700,
};

export const errorSummaryList: React.CSSProperties = {
  listStyle: 'none', margin: 0, padding: 0,
};

export const errorSummaryLink: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', minHeight: '44px',
  fontSize: '14px', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: '3px',
};

/** A tip box: a tint and a full border in its tone, an icon, and the text. */
export const infoBox: React.CSSProperties = {
  display: 'flex', alignItems: 'flex-start', gap: '12px', marginTop: '12px',
  padding: '12px 16px', borderRadius: 'var(--radius-lg, 16px)',
};

/**
 * The tip box tones. Each text colour clears 4.5:1 on its own tint. Amber is
 * the kit's caution tone, the clay apricot since 2026-12-16: no yellow tints.
 */
export const INFO_TONES = {
  blue: { bg: '#EFF6FF', border: '#BFDBFE', text: '#1E40AF' },
  amber: { bg: '#FFF0E2', border: '#F3C49B', text: '#8A3A0C' },
  teal: { bg: '#F0FDFA', border: '#99F6E4', text: '#115E59' },
} as const;

export type InfoTone = keyof typeof INFO_TONES;

/** Advice that never stops the form, set apart from an error by its colour. */
export const warningText: React.CSSProperties = {
  marginTop: '6px', fontSize: '13px', fontWeight: 600, lineHeight: 1.5, color: '#92400E',
};
