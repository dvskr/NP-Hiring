/**
 * Styles for a guide preview page (components/guides/GuidePreviewPage.tsx):
 * the excerpt set like an article on one paper card, the table of contents,
 * the key figure cards and the open FAQ in hairline rows. The Berry
 * Editorial palette of the rest of the store (components/guides/styles.ts):
 * plum ink, berry links, blush and cream tints, white paper with a soft
 * shadow and rounded corners.
 *
 * A plain string with no interpolation (the styled-jsx Turbopack deadlock
 * rule, inventory.md 6.7), rendered after GUIDES_CSS.
 */
export const GUIDE_PREVIEW_CSS = `
  .gd-reading { max-width: 780px; margin: 0 auto; text-align: left; }
  .gd-intro { margin: 0; font-size: 17px; color: var(--be-ink-2); line-height: 1.6; text-wrap: pretty; }
  .gd-section-head { text-align: left; margin: 0 0 24px; }
  .gd-section-head .stk-h2 { text-align: left; }
  .gd-section-note { margin: 12px 0 0; font-size: 16px; color: var(--be-muted); line-height: 1.6; }

  .gd-inline-link { color: var(--be-berry); font-weight: 700; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; }
  .gd-inline-link:hover { color: var(--be-berry-hover); text-decoration-thickness: 2px; }
  .gd-inline-link:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 2px; }

  .gd-excerpt-card {
    background: #fff;
    border: 1px solid var(--be-hairline);
    border-radius: var(--be-radius-card);
    box-shadow: var(--be-shadow-card);
    padding: clamp(22px, 4.5vw, 44px);
  }
  .guide-excerpt { color: var(--be-ink); font-size: 16.5px; line-height: 1.7; overflow-wrap: anywhere; }
  .guide-excerpt h2 { font-size: clamp(1.5rem, 2.8vw, 1.9rem); font-weight: 400; line-height: 1.2; letter-spacing: -0.01em; margin: 44px 0 14px; color: var(--be-ink); text-wrap: balance; }
  .guide-excerpt h3 { font-size: 18px; font-weight: 700; line-height: 1.35; margin: 30px 0 10px; color: var(--be-ink); }
  .guide-excerpt h2:first-child, .guide-excerpt h3:first-child { margin-top: 0; }
  .guide-excerpt p { margin: 0 0 14px; color: var(--be-ink-2); }
  .guide-excerpt strong { color: var(--be-ink); font-weight: 700; }
  .guide-excerpt ul, .guide-excerpt ol { margin: 0 0 16px; padding-left: 22px; }
  .guide-excerpt li { margin: 0 0 6px; color: var(--be-ink-2); }
  .guide-excerpt ul li::marker { color: var(--be-berry); }
  .guide-excerpt ol li::marker { font-weight: 700; color: var(--be-berry); }
  .guide-excerpt-template {
    margin: 6px 0 18px;
    padding: 16px 18px;
    background: var(--be-cream);
    border: 1px solid var(--be-hairline);
    border-radius: 16px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 13px;
    line-height: 1.65;
    color: var(--be-ink);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .guide-excerpt-table, .guide-figure-table { overflow-x: auto; background: #fff; border: 1px solid var(--be-hairline); border-radius: 18px; }
  .guide-excerpt-table { margin: 6px 0 20px; }
  .guide-excerpt-table:focus-visible, .guide-figure-table:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }
  .guide-excerpt table, .guide-figure table { width: 100%; border-collapse: collapse; font-size: 14px; line-height: 1.45; overflow-wrap: normal; }
  .guide-excerpt th, .guide-excerpt td, .guide-figure th, .guide-figure td { padding: 10px 14px; text-align: left; vertical-align: top; border-top: 1px solid rgba(58,22,38,0.08); }
  /* No width floor on an excerpt cell: six columns of at least 120px ran
     wider than the card (about 690px inside at its widest), so the report's
     table of five sources was cut at 1440, 1024 and 768. The columns now
     share the card and wrap their words, a little closer set; a phone still
     stacks each row (phone-stack). */
  .guide-excerpt th, .guide-excerpt td { padding: 10px 12px; }
  .guide-figure th, .guide-figure td { min-width: 88px; }
  .guide-excerpt thead th, .guide-figure thead th {
    background: var(--be-blush);
    color: var(--be-ink);
    font-size: 13.5px;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    border-top: 0;
    border-bottom: 1px solid rgba(58,22,38,0.12);
  }
  .guide-excerpt tbody td:first-child { font-weight: 700; color: var(--be-ink); }
  .guide-excerpt tbody tr:nth-child(even) td { background: var(--be-cream); }
  .guide-excerpt-disclaimer {
    margin: 28px 0 0;
    padding: 14px 18px;
    background: var(--be-blush);
    border-radius: 16px;
    font-size: 14px;
    line-height: 1.6;
    color: var(--be-ink-2);
  }
  .guide-bridge { margin: 24px 0 0; font-size: 16px; line-height: 1.65; color: var(--be-ink); }
  .guide-bridge a { color: var(--be-berry); font-weight: 700; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; white-space: nowrap; }
  .guide-bridge a:hover { color: var(--be-berry-hover); text-decoration-thickness: 2px; }
  .guide-bridge a:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 2px; }

  .guide-toc { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); text-align: left; }
  .guide-toc-entry { background: #fff; border: 1px solid var(--be-hairline); border-radius: 20px; box-shadow: var(--be-shadow-card); padding: 18px 20px; }
  .guide-toc-entry-shown { background: var(--be-blush); border-color: rgba(184,24,95,0.18); }
  /* A part with no sections under its title ("About This Report") keeps its
     own height instead of stretching to the tall card beside it. */
  .guide-toc-entry-bare { align-self: start; }
  .guide-toc-title { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin: 0; font-size: 15.5px; font-weight: 700; color: var(--be-ink); line-height: 1.4; }
  .guide-toc-number { color: var(--be-berry); }
  .guide-toc-page { flex-shrink: 0; font-size: 13px; font-weight: 600; color: var(--be-muted); font-variant-numeric: tabular-nums; }
  .guide-toc-shown {
    display: inline-flex;
    align-items: center;
    margin-top: 10px;
    min-height: 32px;
    box-sizing: border-box;
    padding: 0 14px;
    font-size: 13.5px;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    color: #fff;
    background: var(--be-berry);
    border-radius: 999px;
    text-decoration: none;
  }
  .guide-toc-shown:hover { background: var(--be-berry-hover); }
  .guide-toc-shown:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 2px; }
  .guide-toc-sections { margin: 10px 0 0; padding-left: 18px; display: grid; gap: 3px; font-size: 14px; color: var(--be-muted); line-height: 1.45; }

  .guide-figures { display: flex; flex-wrap: wrap; gap: 20px; text-align: left; }
  .guide-figure {
    flex: 1 1 260px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    background: #fff;
    border: 1px solid var(--be-hairline);
    border-radius: var(--be-radius-card);
    box-shadow: var(--be-shadow-card);
    padding: 24px;
  }
  .guide-figure-wide { flex: 2 1 420px; }
  .guide-figure h3 { margin: 0; font-size: 15px; font-weight: 700; letter-spacing: 0; text-transform: none; color: var(--be-leaf); }
  .guide-figure-number { margin: 0; font-size: clamp(1.8rem, 3.6vw, 2.4rem); font-weight: 400; letter-spacing: -0.015em; color: var(--be-ink); line-height: 1.1; }
  .guide-figure-text { margin: 0; font-size: 15px; color: var(--be-muted); line-height: 1.6; }
  .guide-figure tbody th { font-weight: 700; color: var(--be-ink); }
  .guide-figure td { font-variant-numeric: tabular-nums; color: var(--be-ink-2); }
  .guide-figure-source { margin: auto 0 0; padding-top: 10px; font-size: 12.5px; line-height: 1.5; color: var(--be-muted); border-top: 1px solid var(--be-hairline); }

  .gd-audience { display: grid; gap: 10px; background: #fff; border: 1px solid var(--be-hairline); border-radius: var(--be-radius-card); box-shadow: var(--be-shadow-card); padding: 28px; text-align: left; }
  .gd-audience h2 { margin: 0; font-size: 26px; font-weight: 400; letter-spacing: -0.01em; color: var(--be-ink); display: flex; align-items: center; gap: 12px; text-wrap: balance; }
  .gd-audience h3 { margin: 8px 0 0; font-size: 15.5px; font-weight: 700; color: var(--be-ink); }
  .gd-audience p { margin: 0; font-size: 15.5px; color: var(--be-muted); line-height: 1.65; }

  .guide-faq { display: grid; text-align: left; border-bottom: 1px solid rgba(58,22,38,0.14); }
  .guide-faq-item { border-top: 1px solid rgba(58,22,38,0.14); padding: 20px 2px; }
  .guide-faq-item h3 { margin: 0 0 8px; font-family: var(--font-lora), Georgia, serif; font-size: 19px; font-weight: 400; letter-spacing: -0.005em; color: var(--be-ink); line-height: 1.35; }
  .guide-faq-item p { margin: 0; font-size: 15.5px; color: var(--be-ink-2); line-height: 1.65; }

  .gd-buy-card { background: #fff; border: 1px solid var(--be-hairline); border-radius: var(--be-radius-frame); box-shadow: 0 26px 52px rgba(58,22,38,0.10); padding: clamp(24px, 4vw, 44px); }
  .gd-others { display: grid; gap: 18px; grid-template-columns: minmax(0, 1fr); }
  .gd-other-card { display: flex; flex-direction: row; gap: 14px; align-items: flex-start; text-decoration: none; color: inherit; }
  .gd-other-card .stk-title { font-size: 17px; margin: 0 0 4px; }
  .gd-other-card .stk-desc { margin: 0 0 10px; }

  @media (min-width: 760px) {
    .guide-toc { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .gd-others { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  /* Two to a row, an odd last guide spans its row instead of standing alone
     at the left (owner decision: odd last card span). */
  @media (min-width: 760px) and (max-width: 999px) {
    .gd-others > .gd-other-card:last-child:nth-child(odd) { grid-column: 1 / -1; }
  }
  @media (min-width: 1000px) {
    .gd-others { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
`;
