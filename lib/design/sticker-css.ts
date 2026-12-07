/**
 * The card kit's one static stylesheet, rendered through <StickerStyles />
 * (components/sticker/StickerStyles.tsx) by the guides store pages. The
 * names keep the "sticker" word they were born with; the look is Berry
 * Editorial (owner direction 2026-12-07): white paper cards with a radius
 * of 24, the soft card shadow and at most a hairline, soft pills, round
 * tinted icon mats, hairline accordion rows, Young Serif headings at weight
 * 400 in plum, small Onest eyebrows in berry or deep leaf, and berry pill
 * buttons with a keycap lower edge.
 *
 * Source of truth for the shared rules is app/resources/page.tsx (the first
 * page converted to the system): every rule that page also declares is
 * copied here declaration for declaration, so the two surfaces can never
 * drift apart in the shared classes. That page keeps its own copy (its
 * tests read the file), pinned by tests/regressions/sticker-kit.test.ts.
 *
 * Beyond those: compact tiles and pills, a native <details> accordion,
 * divided lists, a table, a 12 column bento grid, a picture frame and the
 * breadcrumb band the store pages wrap the shared Breadcrumbs component in.
 * The clay JobCard is never restyled here: clay is placed as it is.
 *
 * DELIVERY RULE (inventory.md 6.7): this string is a plain template literal
 * with no interpolation, rendered in a plain <style>. styled-jsx with `${}`
 * deadlocks the Turbopack route compile. Per instance values (chip fill,
 * icon ground) go in inline `style`, never in here. The absence of `${` is
 * pinned by tests/regressions/sticker-kit.test.ts.
 *
 * Tokens are the Berry Editorial custom properties on :root (app/globals.css):
 * --be-cream ground, --be-paper cards, --be-ink plum text, --be-muted body,
 * --be-berry actions and links, --be-blush, --be-leaf-tint and --be-apricot
 * grounds, --be-leaf small accents, --be-hairline rules, the card and frame
 * radii, and the card, lift and keycap button shadows. No rule draws a hard
 * offset shadow, a square card corner, graph paper or an uppercase heading.
 */

/**
 * Chip and stat fills, cycled by index: leaf tint, blush, apricot and the
 * teal clay tint the home page chips use. Every fill carries plum chip text
 * well above 4.5:1.
 */
export const STICKER_FILLS = ['#DCEFE3', '#FBE3EC', '#FFDCC6', '#D5F5F1'] as const;

/** Fill for the nth chip or stat; any integer index wraps around the cycle. */
export function stickerFill(index: number): string {
  const n = STICKER_FILLS.length;
  return STICKER_FILLS[((index % n) + n) % n];
}

export const STICKER_CSS = `
  /* Paper card system: white paper, soft shadow, a hairline at most */
  .stk-grid { display: grid; gap: 24px; }
  .stk-card {
    display: flex;
    flex-direction: column;
    height: 100%;
    box-sizing: border-box;
    background: #fff;
    border: 1px solid var(--be-hairline);
    border-radius: var(--be-radius-card);
    box-shadow: var(--be-shadow-card);
    padding: 24px;
    text-decoration: none;
    color: inherit;
    text-align: left;
    transition: transform 0.22s ease, box-shadow 0.22s ease;
  }
  a.stk-card { cursor: pointer; }
  a.stk-card:hover { transform: translateY(-4px); box-shadow: 0 24px 46px rgba(58,22,38,0.13); }
  a.stk-card:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }
  .stk-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 14px;
  }
  .stk-chip {
    display: inline-block;
    align-self: flex-start;
    padding: 4px 12px;
    border-radius: 999px;
    border: 1px solid rgba(58,22,38,0.06);
    font-size: 13px;
    font-weight: 700;
    line-height: 1.4;
    letter-spacing: 0;
    text-transform: none;
    color: var(--be-ink);
  }
  .stk-icon {
    flex: none;
    width: 36px;
    height: 36px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: var(--be-blush);
    color: var(--be-berry);
  }
  .stk-icon-lg { width: 60px; height: 60px; background: var(--be-leaf-tint); color: var(--be-leaf); }
  /* Raster icon on the round mat: the art fills the circle, and the mat is
     painted the art's own baked ground (inline) so no seam shows. */
  .stk-icon-art { position: relative; overflow: hidden; }
  .stk-title {
    font-weight: 400;
    font-size: 21px;
    line-height: 1.22;
    letter-spacing: -0.01em;
    color: var(--be-ink);
    margin: 0 0 8px;
    text-wrap: balance;
  }
  .stk-desc {
    font-size: 15px;
    color: var(--be-muted);
    line-height: 1.55;
    margin: 0 0 16px;
  }
  .stk-bar {
    margin-top: auto;
    display: flex;
    justify-content: flex-start;
  }
  .stk-action {
    font-size: 15px;
    font-weight: 700;
    color: var(--be-berry);
    white-space: nowrap;
  }
  .stk-wide {
    flex-direction: row;
    align-items: center;
    gap: 24px;
    height: auto;
  }
  .stk-body { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .stk-grid-2 > .stk-card:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .stk-body .stk-chip { margin-bottom: 12px; }
  .stk-more {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 52px;
    box-sizing: border-box;
    padding: 0 28px;
    border: 0;
    border-radius: 999px;
    font-size: 16px;
    font-weight: 700;
    color: #fff;
    background: var(--be-berry);
    box-shadow: var(--be-shadow-button);
    text-decoration: none;
    transition: transform 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
  }
  .stk-more:hover { transform: translateY(-2px); background: var(--be-berry-hover); color: #fff; }
  .stk-more:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--be-keycap); }
  .stk-more:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }
  @media (max-width: 560px) {
    .stk-wide { flex-direction: column; align-items: flex-start; }
    .stk-wide .stk-icon-lg { display: none; }
  }
  /* Stages: each band keeps its own ground, cream, paper, blush, leaf tint or apricot */
  .stk-stage { position: relative; padding: 72px 20px; }
  .stk-stage-grid { background-color: var(--be-cream); }
  .stk-stage-mint { background-color: var(--be-leaf-tint); }
  .stk-stage-peach { background-color: var(--be-apricot); }
  .stk-stage-blush { background-color: var(--be-blush); }
  /* White paper sits beside cream grounds, so a hairline marks where it starts. */
  .stk-stage-cream { background-color: var(--be-paper); border-top: 1px solid var(--be-hairline); }
  .stk-stage-mint .stk-eyebrow { color: var(--be-leaf); }
  /* Content column inside a stage (1100px on /resources; override inline) */
  .stk-inner { max-width: 1100px; margin: 0 auto; }

  /* Headings: a small Onest eyebrow, Young Serif in plum, a muted lede */
  .stk-head { text-align: center; margin: 0 auto 40px; max-width: 680px; }
  .stk-eyebrow {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    color: var(--be-berry);
    margin: 0 0 10px;
  }
  .stk-h1 {
    font-weight: 400;
    font-size: clamp(2.4rem, 5.4vw, 4.2rem);
    line-height: 1.02;
    letter-spacing: -0.02em;
    text-transform: none;
    color: var(--be-ink);
    margin: 0;
    text-wrap: balance;
  }
  .stk-h2 {
    font-weight: 400;
    font-size: clamp(30px, 3.4vw, 46px);
    line-height: 1.08;
    letter-spacing: -0.015em;
    text-transform: none;
    color: var(--be-ink);
    margin: 0;
    text-wrap: balance;
  }
  .stk-lede { font-size: 17px; color: var(--be-muted); line-height: 1.6; max-width: 600px; margin: 14px auto 0; }
  /* Left aligned copy with the action button on the right */
  .stk-head-left {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    flex-wrap: wrap;
    gap: 18px 32px;
    text-align: left;
    max-width: none;
    margin: 0 0 32px;
  }
  .stk-head-left .stk-lede { margin: 14px 0 0; }
  .stk-head-action { margin-top: 22px; }

  /* Stat pills in a hero: a tinted soft pill (fill inline) */
  .stk-stat {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    padding: 12px 22px;
    border-radius: 999px;
    border: 1px solid rgba(58,22,38,0.06);
  }
  .stk-stat-value { font-size: 26px; font-weight: 400; color: var(--be-ink); line-height: 1; }
  .stk-stat-label { font-size: 14px; font-weight: 600; letter-spacing: 0; text-transform: none; color: var(--be-ink-2); }
  .stk-stat-row { display: flex; flex-wrap: wrap; gap: 14px; }

  /* Large frame around an embedded tool: radius 32, the frame shadow */
  .stk-frame { background: #fff; border: 1px solid var(--be-hairline); border-radius: var(--be-radius-frame); box-shadow: 0 26px 52px rgba(58,22,38,0.08); overflow: hidden; }
  /* The embedded checker ships its own rounded, shadowed shell: the frame carries the look, so the shell sits flat inside it */
  .stk-frame > * { border-radius: 0 !important; box-shadow: none !important; border: 0 !important; margin: 0 !important; }

  /* Picture frame: the picture cell (components/ImmersiveImage.tsx) runs
     edge to edge inside a radius 32 frame with a soft shadow, never padded. */
  .stk-img {
    display: block;
    background: #fff;
    border-radius: var(--be-radius-frame);
    box-shadow: 0 26px 52px rgba(58,22,38,0.10);
    overflow: hidden;
  }
  .stk-img > * { display: block; }

  /* State guide tiles: the picture on a round white mat, the name, the action word */
  .stk-state { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 8px 16px; border-radius: 28px; text-decoration: none; transition: transform 0.2s ease, background-color 0.2s ease; }
  .stk-state-img {
    position: relative;
    display: block;
    width: min(100%, 146px);
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 0 0 7px #fff, 0 12px 26px rgba(58,22,38,0.14);
    margin: 7px auto 14px;
  }
  .stk-state-name { font-size: 19px; font-weight: 400; color: var(--be-ink); text-align: center; line-height: 1.25; }
  .stk-state:hover { transform: translateY(-4px); background-color: rgba(255,255,255,0.55); }
  .stk-state:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 4px; }

  /* Article category header */
  .stk-cat-head { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
  .stk-cat-title { font-size: 26px; font-weight: 400; color: var(--be-ink); text-transform: none; letter-spacing: -0.01em; margin: 0; }
  .stk-cat-count {
    font-size: 13px;
    font-weight: 700;
    color: var(--be-ink);
    background: var(--be-apricot);
    border-radius: 999px;
    padding: 3px 11px;
  }

  /* Inline text link: berry, underlined, the line thickens on hover */
  .stk-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    color: var(--be-berry);
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 5px;
  }
  .stk-link:hover { color: var(--be-berry-hover); text-decoration-thickness: 2px; }
  .stk-link:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }

  /* Closing call to action: one plum card with the berry button */
  .stk-cta {
    text-align: center;
    background: var(--be-ink);
    border-radius: var(--be-radius-frame);
    box-shadow: 0 26px 52px rgba(58,22,38,0.16);
    padding: 52px 32px;
    color: var(--be-on-plum);
  }
  .stk-icon-on-berry { margin: 0 auto 18px; background: var(--be-blush); color: var(--be-berry); }
  .stk-cta-title {
    font-size: clamp(28px, 3vw, 40px);
    font-weight: 400;
    text-transform: none;
    letter-spacing: -0.015em;
    line-height: 1.1;
    margin: 0 0 10px;
    color: var(--be-on-plum);
    text-wrap: balance;
  }
  .stk-cta-lede { font-size: 16px; color: var(--be-on-plum-muted); margin: 0 0 28px; }
  .stk-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 52px;
    box-sizing: border-box;
    padding: 0 28px;
    border: 0;
    border-radius: 999px;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    color: #fff;
    background: var(--be-berry);
    box-shadow: var(--be-shadow-button);
    text-decoration: none;
    transition: transform 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
  }
  .stk-btn:hover { transform: translateY(-2px); background: var(--be-berry-hover); color: #fff; }
  .stk-btn:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--be-keycap); }
  .stk-btn:focus-visible { outline: 3px solid #F6C9DA; outline-offset: 3px; }
  .stk-btn-ghost { background: transparent; color: var(--be-on-plum); border: 1px solid rgba(255,248,242,0.45); box-shadow: none; }
  .stk-btn-ghost:hover { background: rgba(255,248,242,0.12); color: var(--be-on-plum); }
  .stk-btn-ghost:active { box-shadow: none; }
  /* The same button on a light stage (pagination, secondary CTAs) needs the berry outline */
  .stk-btn-light:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }
  .stk-btn-sm { min-height: 44px; padding: 0 18px; font-size: 14px; }
  .stk-btn[aria-disabled="true"] { box-shadow: none; opacity: 0.55; pointer-events: none; }

  /* Compact linked tile: label and an optional count badge */
  .stk-tile {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    background: #fff;
    border: 1px solid var(--be-hairline);
    border-radius: 18px;
    box-shadow: 0 8px 20px rgba(58,22,38,0.06);
    color: var(--be-ink);
    text-decoration: none;
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }
  .stk-tile-label { flex: 1; min-width: 0; font-size: 17px; font-weight: 400; line-height: 1.25; }
  .stk-tile:hover { transform: translateY(-2px); box-shadow: var(--be-shadow-lift); }
  .stk-tile:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }
  .stk-tile-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }

  /* Link pill: a soft pill with a hairline */
  .stk-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    box-sizing: border-box;
    padding: 0 16px;
    font-size: 14.5px;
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
  .stk-pill-count {
    font-size: 12.5px;
    font-weight: 700;
    padding: 1px 8px;
    background: var(--be-blush);
    border-radius: 999px;
    line-height: 1.5;
  }
  .stk-pill:hover { transform: translateY(-2px); background: var(--be-blush); color: var(--be-berry); }
  .stk-pill:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 3px; }
  .stk-pill-row { display: flex; flex-wrap: wrap; gap: 12px; }

  /* Accordion: hairline rows on native details and summary, answers always
     in the HTML; the plus turns into a minus as its upright stroke lies down */
  .stk-acc-list { display: flex; flex-direction: column; border-bottom: 1px solid rgba(58,22,38,0.14); }
  .stk-acc { border-top: 1px solid rgba(58,22,38,0.14); }
  .stk-acc > summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    min-height: 56px;
    box-sizing: border-box;
    padding: 12px 2px;
    cursor: pointer;
    list-style: none;
  }
  .stk-acc > summary::-webkit-details-marker { display: none; }
  .stk-acc > summary:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 2px; border-radius: 12px; }
  .stk-acc-q { font-size: 19px; font-weight: 400; line-height: 1.3; letter-spacing: -0.005em; color: var(--be-ink); margin: 0; }
  .stk-acc > summary:hover .stk-acc-q { color: var(--be-berry); }
  .stk-acc-chevron {
    box-sizing: border-box;
    background: #fff;
    border: 1px solid var(--be-hairline);
    color: var(--be-berry);
    transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
  }
  .stk-acc[open] > summary .stk-acc-chevron { background: var(--be-berry); border-color: var(--be-berry); color: #fff; }
  .stk-acc-plus-v { transform-box: fill-box; transform-origin: center; transition: transform 0.25s ease; }
  .stk-acc[open] > summary .stk-acc-plus-v { transform: rotate(90deg); }
  .stk-acc-body { padding: 0 54px 20px 2px; }
  .stk-acc .faq-answer { font-size: 15.5px; color: var(--be-ink-2); line-height: 1.65; margin: 0; }

  /* Divided list inside a static card */
  .stk-list { list-style: none; margin: 0; padding: 0; }
  .stk-list > li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 0;
    border-top: 1px solid rgba(58,22,38,0.10);
    font-size: 15px;
    color: var(--be-ink);
    line-height: 1.4;
  }
  .stk-list > li:first-child { border-top: 0; }
  .stk-list-meta { flex: none; font-size: 13.5px; font-weight: 600; color: var(--be-muted); white-space: nowrap; }
  .stk-list a { color: inherit; text-decoration: none; }
  .stk-list a:hover { color: var(--be-berry); text-decoration: underline; }
  .stk-list a:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 2px; }

  /* Job listings: the clay JobCard (components/JobCard.tsx) is placed as it
     is; no rule here reaches its surface. */

  /* Table: hairline rows, a blush header, rounded outer corners (the
     wrapper's radius clips the header row) */
  .stk-table-wrap {
    overflow-x: auto;
    background: #fff;
    border: 1px solid var(--be-hairline);
    border-radius: var(--be-radius-card);
    box-shadow: var(--be-shadow-card);
  }
  .stk-table { width: 100%; border-collapse: collapse; font-size: 15px; color: var(--be-ink); }
  .stk-table caption {
    caption-side: top;
    text-align: left;
    padding: 18px 20px 12px;
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    color: var(--be-berry);
  }
  .stk-table th {
    text-align: left;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    color: var(--be-ink);
    padding: 12px 20px;
    background: var(--be-blush);
    border-bottom: 1px solid rgba(58,22,38,0.12);
  }
  .stk-table tbody th { font-size: 15px; font-weight: 600; background: transparent; border-bottom: 0; }
  .stk-table td, .stk-table tbody th { padding: 12px 20px; border-top: 1px solid rgba(58,22,38,0.08); }
  .stk-table tbody tr:first-child td, .stk-table tbody tr:first-child th { border-top: 0; }
  .stk-table .stk-num { text-align: right; font-variant-numeric: tabular-nums; }
  .stk-table a { color: var(--be-berry); font-weight: 700; text-decoration: none; }
  .stk-table a:hover { color: var(--be-berry-hover); text-decoration: underline; }
  .stk-table a:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 2px; }

  /* Bento: 12 columns, two columns under 1024px, one column under 768px */
  .stk-bento { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 24px; }
  .stk-span-3 { grid-column: span 3; }
  .stk-span-4 { grid-column: span 4; }
  .stk-span-6 { grid-column: span 6; }
  .stk-span-8 { grid-column: span 8; }
  .stk-span-12 { grid-column: 1 / -1; }

  /* Column helpers for .stk-grid (3 to 2 to 1, 4 to 2 to 1, 5 to 3 to 2) */
  .stk-cols-2 { grid-template-columns: repeat(2, 1fr); }
  .stk-cols-3 { grid-template-columns: repeat(3, 1fr); }
  .stk-cols-4 { grid-template-columns: repeat(4, 1fr); }
  .stk-cols-5 { grid-template-columns: repeat(5, 1fr); }

  /* Breadcrumb band above the hero, on the cream ground: the shared
     Breadcrumbs component is not restyled itself, only framed here (its
     inline colors need !important). A hairline closes the band; no accent
     bar under the header. */
  .pseo-crumb-band { background: var(--be-cream); border-bottom: 1px solid var(--be-hairline); padding: 14px 56px; }
  .pseo-crumb-band nav { margin-bottom: 0; }
  .pseo-crumb-band nav ol { font-size: 14px; font-weight: 600; letter-spacing: 0; text-transform: none; }
  .pseo-crumb-band .bc-link { color: var(--be-berry) !important; }
  .pseo-crumb-band .bc-link:hover { color: var(--be-berry-hover) !important; text-decoration: underline; text-underline-offset: 4px; }
  .pseo-crumb-band .bc-link:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 2px; }
  /* The current page is the H1 directly below, so its crumb is kept for
     assistive technology but not drawn (owner request, 2026-09-16). */
  .pseo-crumb-band nav ol li:last-child { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

  @media (prefers-reduced-motion: reduce) {
    a.stk-card:hover, .stk-more:hover, .stk-more:active, .stk-state:hover, .stk-btn:hover, .stk-btn:active, .stk-tile:hover, .stk-pill:hover { transform: none; }
    a.stk-card, .stk-more, .stk-state, .stk-btn, .stk-tile, .stk-pill, .stk-acc-chevron, .stk-acc-plus-v { transition: none; }
  }
  @media (min-width: 769px) and (max-width: 1024px) {
    .stk-cols-3, .stk-cols-4 { grid-template-columns: repeat(2, 1fr); }
    .stk-cols-5 { grid-template-columns: repeat(3, 1fr); }
    .stk-bento { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .stk-span-3, .stk-span-4, .stk-span-6 { grid-column: span 1; }
    .stk-span-8 { grid-column: 1 / -1; }
  }
  @media (max-width: 768px) {
    .stk-cols-2, .stk-cols-3, .stk-cols-4 { grid-template-columns: 1fr; }
    .stk-cols-5 { grid-template-columns: repeat(2, 1fr); }
    .stk-bento { grid-template-columns: 1fr; }
    .stk-span-3, .stk-span-4, .stk-span-6, .stk-span-8 { grid-column: 1 / -1; }
    .stk-head-left { margin-bottom: 24px; }
    .stk-stage { padding: 60px 16px; }
    .stk-cta { padding: 36px 20px; }
    .stk-acc-body { padding: 0 6px 18px 2px; }
    .pseo-crumb-band { padding: 12px 24px; }
  }
`;
