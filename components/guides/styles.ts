import type { CSSProperties } from 'react';

/**
 * The guides store's look: the card kit (components/sticker,
 * lib/design/sticker-css.ts) in Berry Editorial, plus the few rules the store
 * adds for prices, forms, covers and the product hero. Every store page
 * renders <StickerStyles /> and then <style>{GUIDES_CSS}</style>.
 *
 * GUIDES_CSS is a plain string with no interpolation (the styled-jsx
 * Turbopack deadlock rule, inventory.md 6.7); per instance values go in
 * inline styles.
 *
 * The constants below the comment are kept for the clay blocks that still
 * use them (PsychGuidesCard, GuidePromo's clay variant and GuideShelf: owner
 * rule, a block added to a clay page is clay, and clay stays as it is).
 */

/** Clay block accents (PsychGuidesCard, GuidePromo clay). */
export const OXBLOOD = '#7A1C2B';
export const BERRY = '#BE185D';
export const BERRY_DARK = '#9D174D';
/** Older card ink, kept for callers outside the store. */
export const TITLE_INK = '#2b1a1e';
export const MUTED = '#7a6d70';
export const LEDE = '#5A4A42';

/** Clay surfaces (pricing, tools, job pages). */
export const CLAY_INK = '#1A2E35';
export const CLAY_BODY = '#5A4A42';
export const clayCard: CSSProperties = {
    background: '#FFFFFF',
    borderRadius: '20px',
    border: '1px solid rgba(255,255,255,0.5)',
    boxShadow: '6px 6px 16px rgba(0,0,0,0.06), -3px -3px 10px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6), inset -1px -1px 1px rgba(0,0,0,0.02)',
};

export const GUIDES_CSS = `
  .gd-pill-row { display: flex; flex-wrap: wrap; gap: 10px; }
  .gd-pill-row-center { justify-content: center; }
  .gd-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 36px;
    box-sizing: border-box;
    padding: 0 14px;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 0;
    text-transform: none;
    color: var(--be-ink);
    background: #fff;
    border: 1px solid var(--be-hairline);
    border-radius: 999px;
  }
  .gd-pill svg { color: var(--be-berry); flex-shrink: 0; }

  .gd-price { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 12px; margin: 0; }
  .gd-price-now { font-weight: 400; color: var(--be-ink); line-height: 1; letter-spacing: -0.01em; }
  .gd-price-was { font-size: 15px; font-weight: 600; color: var(--be-muted); text-decoration: line-through; }
  .gd-price-lg .gd-price-now { font-size: 52px; }
  .gd-price-md .gd-price-now { font-size: 34px; }
  .gd-price-sm .gd-price-now { font-size: 20px; }
  .gd-price-sm .gd-price-was { font-size: 13px; }
  .gd-price-note { margin: 6px 0 0; font-size: 13.5px; font-weight: 700; color: var(--be-berry); line-height: 1.45; }

  .gd-action { display: grid; gap: 10px; width: 100%; }
  .gd-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 52px;
    box-sizing: border-box;
    padding: 0 24px;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    color: #fff;
    background: var(--be-berry);
    border: 0;
    border-radius: 999px;
    box-shadow: var(--be-shadow-button);
    cursor: pointer;
    text-decoration: none;
    transition: transform 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
  }
  .gd-btn:hover:not(:disabled) { transform: translateY(-2px); background: var(--be-berry-hover); }
  .gd-btn:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 var(--be-keycap); }
  .gd-btn:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }
  .gd-btn:disabled { cursor: wait; opacity: 0.75; }
  .gd-btn-light { color: var(--be-ink); background: var(--be-cream); border: 1px solid var(--be-hairline); box-shadow: none; }
  .gd-btn-light:hover:not(:disabled) { background: var(--be-blush); color: var(--be-berry); }
  .gd-btn-light:active:not(:disabled) { box-shadow: none; }
  .gd-btn-auto { width: auto; }

  .gd-form { display: grid; gap: 10px; width: 100%; }
  .gd-input {
    width: 100%;
    min-height: 50px;
    box-sizing: border-box;
    padding: 12px 16px;
    font-size: 16px;
    color: var(--be-ink);
    background: #fff;
    border: 1px solid #9A7F8A;
    border-radius: 14px;
  }
  /* The field carries be-input (ClaimForm), so the site's grey field rules
     skip it; the placeholder rule still reaches it, so it sets its own. */
  .gd-input::placeholder { color: #74505F; opacity: 1; }
  .gd-input:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 2px; }
  .gd-addon {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    font-size: 14px;
    line-height: 1.45;
    color: var(--be-ink);
    background: var(--be-blush);
    border: 1px solid rgba(184,24,95,0.18);
    border-radius: 14px;
    cursor: pointer;
  }
  .gd-addon input { margin-top: 3px; width: 16px; height: 16px; flex-shrink: 0; accent-color: var(--be-berry); }
  .gd-error { margin: 0; font-size: 13.5px; font-weight: 600; color: #B91C1C; }
  .gd-sent {
    display: grid;
    gap: 8px;
    padding: 14px 18px;
    background: var(--be-leaf-tint);
    border: 1px solid rgba(35,112,78,0.18);
    border-radius: 18px;
  }
  .gd-sent p { margin: 0; font-size: 14.5px; font-weight: 600; color: var(--be-ink); line-height: 1.5; overflow-wrap: anywhere; }

  .gd-hero {
    display: grid;
    grid-template-columns: 1.1fr 1fr;
    background: #fff;
    border: 1px solid var(--be-hairline);
    border-radius: var(--be-radius-frame);
    box-shadow: 0 26px 52px rgba(58,22,38,0.10);
    overflow: hidden;
  }
  .gd-hero-art {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px 24px;
    overflow: hidden;
    background-color: var(--be-blush);
  }
  .gd-hero-copy { padding: 38px 34px; display: flex; flex-direction: column; gap: 14px; text-align: left; }
  .gd-hero-title { font-size: clamp(28px, 3.2vw, 40px); font-weight: 400; line-height: 1.1; letter-spacing: -0.015em; text-transform: none; color: var(--be-ink); margin: 0; text-wrap: balance; }
  .gd-hero-copy p.gd-hero-lede { margin: 0; font-size: 16px; color: var(--be-muted); line-height: 1.6; }

  .gd-product-hero { display: grid; grid-template-columns: auto 1fr; gap: 44px; align-items: center; text-align: left; }
  .gd-product-art { display: flex; justify-content: center; }
  .gd-product-copy { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
  .gd-product-sub { margin: 0; font-size: 17px; color: var(--be-muted); line-height: 1.55; }
  .gd-product-action { max-width: 440px; }
  .gd-fine { margin: 0; font-size: 13px; color: var(--be-muted); line-height: 1.55; }

  .gd-chapters { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
  .gd-chapters li { display: flex; gap: 14px; align-items: baseline; font-size: 15.5px; color: var(--be-ink); line-height: 1.5; }
  .gd-chapter-no { min-width: 24px; font-size: 14px; font-weight: 700; color: var(--be-berry); font-variant-numeric: tabular-nums; }
  .gd-checks { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
  .gd-checks li { display: flex; gap: 8px; font-size: 14px; color: var(--be-ink); line-height: 1.45; }
  .gd-checks svg { color: var(--be-leaf); flex-shrink: 0; margin-top: 2px; }
  .gd-meta { margin: 0; font-size: 13px; font-weight: 600; color: var(--be-muted); }

  .gd-split { display: grid; grid-template-columns: 1.4fr 1fr; gap: 28px; align-items: start; }
  .gd-row-card { display: flex; flex-direction: row; gap: 16px; align-items: flex-start; }
  .gd-row-card-center { align-items: center; }
  .gd-cover-wrap { flex-shrink: 0; }
  .gd-table-mark { color: var(--be-leaf); display: inline-block; vertical-align: middle; }
  .gd-table-none { color: var(--be-muted); display: inline-block; vertical-align: middle; }
  .stk-table td.gd-cell-center, .stk-table th.gd-cell-center { text-align: center; }

  /* The psych editions (components/guides/PsychEditionsShelf.tsx): the hero's
     pointer, a quiet pill, and the shelf on its own blush band. */
  .gd-jump { margin: -20px 0 36px; text-align: center; }
  .gd-jump-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    max-width: 100%;
    min-height: 44px;
    box-sizing: border-box;
    padding: 8px 20px;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0;
    text-transform: none;
    color: var(--be-ink);
    background: #fff;
    border: 1px solid var(--be-hairline);
    border-radius: 999px;
    text-decoration: none;
    transition: transform 0.16s ease, background-color 0.16s ease, color 0.16s ease;
  }
  .gd-jump-link:hover { transform: translateY(-2px); background: var(--be-blush); color: var(--be-berry); }
  .gd-jump-link:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }
  .stk-stage.gd-stage-psych { background-color: var(--be-blush); border-top: 0; }
  .gd-attribution { display: block; margin-top: 10px; font-size: 14px; font-weight: 700; color: var(--be-berry); }
  .gd-psych { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 24px; align-items: start; }
  .gd-psych-library { gap: 16px; }
  .gd-psych-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
  .gd-psych-item-foot { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-top: auto; padding-top: 14px; }

  /* A product page's last band, the support line on blush, meets the footer:
     the footer comes 48px up over the blush and the band grows 48px to keep
     its words clear, so the footer's round top corners sit on blush, not on
     a cream notch (components/Footer.tsx reads the pull). */
  :root:has(.gd-support) { --site-footer-pull: -48px; }
  .stk-stage.gd-support { padding-bottom: calc(var(--be-band-pad-y) + 48px); }

  /* The bundles that hold a guide: where three columns fall to two (the
     card kit's tablet step), an odd last bundle spans its row instead of
     standing alone at the left (owner decision: odd last card span). */
  @media (min-width: 769px) and (max-width: 1024px) {
    .gd-bundles > .stk-card:last-child:nth-child(odd) { grid-column: 1 / -1; }
  }

  @media (max-width: 960px) {
    .gd-psych { grid-template-columns: 1fr; }
  }
  @media (max-width: 560px) {
    .gd-psych-grid { grid-template-columns: 1fr; }
  }
  @media (max-width: 860px) {
    .gd-hero { grid-template-columns: 1fr; }
    .gd-split { grid-template-columns: 1fr; }
  }
  @media (max-width: 760px) {
    .gd-product-hero { grid-template-columns: 1fr; gap: 28px; }
    .gd-hero-copy { padding: 28px 20px; }
  }
  /* The store hero's 92px stack is 251px wide: under 360px it is drawn a
     size smaller so it stays inside the library card. */
  @media (max-width: 420px) {
    .gd-price-lg .gd-price-now { font-size: 42px; }
  }
  @media (max-width: 360px) {
    .gd-stack-lg { transform: scale(0.84); margin: -11px 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .gd-btn, .gd-jump-link { transition: none; }
    .gd-btn:hover:not(:disabled), .gd-btn:active:not(:disabled), .gd-jump-link:hover { transform: none; }
  }
`;
