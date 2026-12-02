/**
 * Form tokens for the sign in, sign up, forgot password and reset password
 * pages: design A, "Hello, my name is" (owner's choice, 2026-12-01).
 *
 * The home page's flat language in the board's own colours: square corners,
 * 2px oxblood (#7A1C2B) edges, hard offset shadows with no blur, berry
 * (#BE185D) for the main action. These are the base looks, inline so they beat
 * the site wide input rules in globals.css; hover, focus and pressed states
 * live in components/auth/auth-pages.css (.nb-input, .nb-name-input, .nb-eye)
 * and components/name-badge/name-badge.css (.nb-btn). No inline outline: the
 * focus rule there draws a transparent one, which Windows high contrast mode
 * paints.
 */
import React from 'react';

const OXBLOOD = '#7A1C2B';
const BERRY = '#BE185D';
const INK = '#2B1A1E';

/* ─── Input ───
   50px tall, 16px text (16px also stops iOS Safari zooming in on focus). */
export const inputStyle: React.CSSProperties = {
  width: '100%',
  height: '50px',
  padding: '0 14px',
  borderRadius: 0,
  border: `2px solid ${OXBLOOD}`,
  background: '#FFFFFF',
  boxShadow: 'none',
  fontSize: '16px',
  fontWeight: 500,
  color: INK,
  transition: 'box-shadow 0.14s ease',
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

/* ─── The first and last name on sign up: written on the badge's line, in
   the display face, the way a name goes on a "Hello, my name is" sticker. ─── */
export const nameInputStyle: React.CSSProperties = {
  width: '100%',
  height: '58px',
  padding: '0 4px',
  borderRadius: 0,
  border: 'none',
  borderBottom: `3px solid ${OXBLOOD}`,
  background: 'transparent',
  boxShadow: 'none',
  fontFamily: "var(--font-lora), Georgia, 'Times New Roman', serif",
  fontSize: '28px',
  fontWeight: 600,
  color: '#9D174D',
  transition: 'box-shadow 0.14s ease, border-color 0.14s ease',
  boxSizing: 'border-box',
};

/* ─── Label ─── */
export const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '12.5px',
  fontWeight: 800,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: OXBLOOD,
  marginBottom: '6px',
};

/* ─── Helper text ─── */
export const helperStyle: React.CSSProperties = {
  fontSize: '13px',
  lineHeight: 1.5,
  // #5A4A42 on the white panel is about 8.4:1 (WCAG AA needs 4.5:1).
  color: '#5A4A42',
  margin: '6px 0 0',
};

/* ─── Icon inside the left of an input (employer company and email) ─── */
export const leftIconStyle: React.CSSProperties = {
  position: 'absolute',
  left: '15px',
  top: '50%',
  transform: 'translateY(-50%)',
  color: OXBLOOD,
  pointerEvents: 'none',
};

/* ─── Toggle eye button ───
   44x44 hit area (WCAG 2.5.5, Apple HIG) pinned to the input's right edge,
   inside the 52px that inputWithRightIcon reserves; the glyph is centred.
   Oxblood on white is far past the 3:1 non-text contrast (WCAG 1.4.11). */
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
  borderRadius: 0,
  cursor: 'pointer',
  color: OXBLOOD,
  padding: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

/* ─── Error banner ─── */
export const errorBannerStyle: React.CSSProperties = {
  background: '#FFF1F2',
  border: '2px solid #9F1239',
  borderRadius: 0,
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

/* ─── The main action: berry, hard shadow, capitals ─── */
export const ctaButtonStyle = (loading: boolean): React.CSSProperties => ({
  width: '100%',
  height: '56px',
  padding: '0 24px',
  borderRadius: 0,
  border: `2px solid ${OXBLOOD}`,
  background: BERRY,
  boxShadow: `6px 6px 0 ${OXBLOOD}`,
  color: '#FFFFFF',
  fontSize: '16px',
  fontWeight: 800,
  letterSpacing: '0.03em',
  textTransform: 'uppercase',
  textDecoration: 'none',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '10px',
  cursor: loading ? 'not-allowed' : 'pointer',
  opacity: loading ? 0.7 : 1,
  boxSizing: 'border-box',
});

/* ─── A white chunky button beside or under the main action ─── */
export const secondaryButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  height: '48px',
  padding: '0 20px',
  borderRadius: 0,
  border: `2px solid ${OXBLOOD}`,
  background: '#FFFFFF',
  boxShadow: `4px 4px 0 ${OXBLOOD}`,
  color: OXBLOOD,
  fontSize: '15px',
  fontWeight: 800,
  textDecoration: 'none',
  boxSizing: 'border-box',
};

/* ─── Job highlights and newsletter choices ─── */
export const optInCardStyle: React.CSSProperties = {
  background: '#D5F5F1',
  border: `2px solid ${OXBLOOD}`,
  borderRadius: 0,
  padding: '2px 14px',
};

/* ─── Google button: white, hard shadow ─── */
export const googleBtnStyle: React.CSSProperties = {
  background: '#FFFFFF',
  color: INK,
  border: `2px solid ${OXBLOOD}`,
  borderRadius: 0,
  boxShadow: `4px 4px 0 ${OXBLOOD}`,
  height: '50px',
  padding: '0 16px',
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '10px',
  fontSize: '15px',
  fontWeight: 700,
  cursor: 'pointer',
  boxSizing: 'border-box',
};
