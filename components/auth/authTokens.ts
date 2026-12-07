/**
 * Form tokens for the sign in, sign up, forgot password and reset password
 * pages, in Berry Editorial (owner's pick, 2026-12-07; of the sign in page:
 * "Redesign it too").
 *
 * Calm paper controls on the white form card: Onest fields with a 1px line
 * and soft corners, a berry pill for the main action, plum ink. These are
 * the base looks, inline so they beat the site wide input rules in
 * globals.css. Hover, focus and pressed states live in
 * components/auth/auth-pages.css (.nb-input, .nb-eye, .nb-btn--berry,
 * .nb-btn--quiet): the button shadows are there too, never inline, so the
 * focus ring and the pressed state can change them. No inline outline: the
 * focus rule there draws the berry ring.
 */
import React from 'react';

/** Plum ink (--be-ink). */
const INK = '#3A1626';
/** Muted plum (--be-muted): 8:1 on white. */
const MUTED = '#6B4655';
/** Berry (--be-berry): 6.3:1 on white, white on it 6.3:1. */
const BERRY = '#B8185F';
/**
 * A field's edge: a 1px line in a deeper hairline, 3.45:1 on the white card,
 * so a field reads as a field (WCAG 1.4.11 asks 3:1 of a control's edge).
 */
const FIELD_LINE = '#A3818F';

/* ─── Input ───
   52px tall, 16px text (16px also stops iOS Safari zooming in on focus). */
export const inputStyle: React.CSSProperties = {
  width: '100%',
  height: '52px',
  padding: '0 16px',
  borderRadius: '14px',
  border: `1px solid ${FIELD_LINE}`,
  background: '#FFFFFF',
  boxShadow: 'none',
  fontSize: '16px',
  fontWeight: 500,
  color: INK,
  transition: 'border-color 0.14s ease',
  boxSizing: 'border-box',
};

export const inputWithRightIcon: React.CSSProperties = {
  ...inputStyle,
  paddingRight: '52px',
};

export const inputWithLeftIcon: React.CSSProperties = {
  ...inputStyle,
  paddingLeft: '44px',
};

/* ─── Label: Onest, plum, sentence case ─── */
export const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '14.5px',
  fontWeight: 600,
  lineHeight: 1.35,
  color: INK,
  marginBottom: '7px',
};

/* ─── Helper text ─── */
export const helperStyle: React.CSSProperties = {
  fontSize: '13px',
  lineHeight: 1.5,
  // #6B4655 on the white card is about 8:1 (WCAG AA needs 4.5:1).
  color: MUTED,
  margin: '6px 0 0',
};

/* ─── Icon inside the left of an input (employer company and email) ─── */
export const leftIconStyle: React.CSSProperties = {
  position: 'absolute',
  left: '16px',
  top: '50%',
  transform: 'translateY(-50%)',
  color: BERRY,
  pointerEvents: 'none',
};

/* ─── Toggle eye button ───
   44x44 hit area (WCAG 2.5.5, Apple HIG) pinned to the input's right edge,
   inside the 52px that inputWithRightIcon reserves; the glyph is centred.
   Muted plum on white is far past the 3:1 non-text contrast (WCAG 1.4.11). */
export const EYE_BTN_TAP_TARGET_PX = 44;

export const eyeBtnStyle: React.CSSProperties = {
  position: 'absolute',
  right: 0,
  top: '50%',
  transform: 'translateY(-50%)',
  width: `${EYE_BTN_TAP_TARGET_PX}px`,
  height: `${EYE_BTN_TAP_TARGET_PX}px`,
  background: 'none',
  border: 'none',
  borderRadius: '999px',
  cursor: 'pointer',
  color: MUTED,
  padding: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

/* ─── Error banner: a soft rose tint with a full hairline, no edge stripe ─── */
export const errorBannerStyle: React.CSSProperties = {
  background: '#FFF1F2',
  border: '1px solid #F5C2CF',
  borderRadius: '14px',
  padding: '12px 14px',
  display: 'flex',
  alignItems: 'start',
  gap: '10px',
};

/** Error words in the banner: #9F1239 on #FFF1F2 is about 7:1. */
export const errorTextStyle: React.CSSProperties = {
  fontSize: '14px',
  lineHeight: 1.5,
  fontWeight: 600,
  color: '#9F1239',
  margin: 0,
};

/** "Confirmation email resent.": #166534 is about 6.5:1 on the banner, 7:1 on white. */
export const resentStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  fontSize: '14px',
  fontWeight: 600,
  color: '#166534',
  margin: '0 0 2px',
};

/* ─── The main action: a berry pill (className "nb-btn nb-btn--berry" gives
   it its keycap edge, its lift and its press) ─── */
export const ctaButtonStyle = (loading: boolean): React.CSSProperties => ({
  width: '100%',
  height: '54px',
  padding: '0 24px',
  borderRadius: '999px',
  border: 'none',
  background: BERRY,
  color: '#FFFFFF',
  fontSize: '16.5px',
  fontWeight: 700,
  textDecoration: 'none',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '10px',
  cursor: loading ? 'not-allowed' : 'pointer',
  opacity: loading ? 0.7 : 1,
  boxSizing: 'border-box',
});

/* ─── A quiet pill beside or under the main action (className
   "nb-btn nb-btn--quiet") ─── */
export const secondaryButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  height: '48px',
  padding: '0 22px',
  borderRadius: '999px',
  border: '1px solid #EADBD3',
  background: '#FFF8F2',
  color: INK,
  fontSize: '15px',
  fontWeight: 700,
  textDecoration: 'none',
  boxSizing: 'border-box',
};

/* ─── Job highlights and newsletter choices: a pale leaf tint panel ─── */
export const optInCardStyle: React.CSSProperties = {
  background: '#F1F8F3',
  border: '1px solid #CFE5D7',
  borderRadius: '16px',
  padding: '2px 16px',
};

/* ─── Google button: a white quiet pill (className "nb-btn nb-btn--quiet") ─── */
export const googleBtnStyle: React.CSSProperties = {
  background: '#FFFFFF',
  color: INK,
  border: `1px solid ${FIELD_LINE}`,
  borderRadius: '999px',
  height: '52px',
  padding: '0 18px',
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '10px',
  fontSize: '15.5px',
  fontWeight: 700,
  cursor: 'pointer',
  boxSizing: 'border-box',
};
