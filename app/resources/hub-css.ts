/**
 * Berry Editorial stylesheet for the /resources hub (2026-12-08). Not a route
 * file. The hub prints READ_CSS first (the hero, the band box, band heads,
 * the arrow in a circle, the buttons, the berry band and the scroll motion),
 * then its own paper card rules (kept beside lib/design/sticker-css.ts), then
 * this sheet, so the rules here win over both at equal weight.
 *
 * The parts, in page order:
 *   - .rh-figs: the hero's four figures as ruled columns under the H1.
 *   - .rh-front: the library's front page on white. The lead guide large on
 *     an apricot panel with its drawing on a white plate, two guides as
 *     tinted panels under it, and a ruled index of the other guides beside
 *     them. Under that, the guides store card beside the two guides to read
 *     before applying.
 *   - .rh-check: the licensure checker in its frame on leaf tint.
 *   - .rh-states: the state guides as round windows on apricot.
 *   - .rh-shelf: each blog category on its own ground, the newest post as a
 *     white lead card and the rest as ruled rows; every other shelf mirrors.
 *   - .rh-tools: the tools as a ruled index in two columns on blush, then the
 *     salary calculator and the salary guide download side by side.
 *
 * Motion: panels and shelves rise as they enter, index rows fade in
 * (page-rise-in, scroll driven), all under prefers-reduced-motion:
 * no-preference and only where animation-timeline: view() is supported.
 * Nothing that holds a picture moves.
 *
 * Contrast: berry #B8185F is 6.3:1 on white, 5.2:1 on blush and 4.9:1 on
 * apricot; #9C134F is 6.6:1 on blush and 6.2:1 on apricot; leaf #23704E is
 * 5.7:1 on cream; ink #4E3440 is above 8.5:1 on every light ground.
 *
 * Static CSS only: no template interpolation in a style block.
 */
export const HUB_CSS = `
.rl-head .stk-eyebrow { margin: 0; }

/* Hero figures: ruled columns, a large number over its label. */
.rh-figs { list-style: none; margin: clamp(28px, 2.6vw, 40px) 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 18px 0; }
.rh-figs .stk-stat {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    padding: 2px clamp(18px, 2.2vw, 34px);
    border: 0;
    border-radius: 0;
    background: none;
}
.rh-figs .stk-stat:first-child { padding-left: 0; }
.rh-figs .stk-stat + .stk-stat { border-left: 1px solid #E6D3CA; }
.rh-figs .stk-stat-value { font-size: clamp(28px, 2.4vw, 38px); line-height: 0.95; color: #B8185F; }
.rh-figs .stk-stat:nth-child(2) .stk-stat-value { color: #23704E; }
.rh-figs .stk-stat:nth-child(3) .stk-stat-value { color: #3A1626; }
.rh-figs .stk-stat-label { font-size: 14.5px; font-weight: 700; color: #4E3440; }

/* ── The front page ── */
.rh-front { display: grid; grid-template-columns: minmax(0, 1.18fr) minmax(0, 0.82fr); gap: clamp(28px, 3vw, 48px) clamp(32px, 4.5vw, 80px); align-items: start; }
.rh-front-main { min-width: 0; display: flex; flex-direction: column; gap: 20px; }
.rh-lead {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: clamp(28px, 3.2vw, 52px);
    border-radius: 36px;
    background: #FFDCC6;
    color: #3A1626;
    text-decoration: none;
    --bi-wash: #FBE3EC;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.rh-top { width: 100%; display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.rh-lead .rh-top { margin-bottom: clamp(18px, 2vw, 30px); }
/* The lead's drawing (72px) on a white plate. */
.rh-plate {
    flex: 0 0 auto;
    width: clamp(96px, 8vw, 112px);
    aspect-ratio: 1 / 1;
    border-radius: 50%;
    background: #FFFFFF;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 18px 36px rgba(58, 22, 38, 0.1);
}
.rh-lead-t { margin: 0; max-width: 14em; font-weight: 400; font-size: clamp(26px, 2.3vw, 36px); line-height: 1.08; letter-spacing: -0.015em; color: #3A1626; text-wrap: balance; }
.rh-lead .stk-desc { margin: 16px 0 0; max-width: 46ch; font-size: clamp(16px, 1.2vw, 18px); line-height: 1.6; color: #4E3440; }
.rh-act { margin-top: 22px; display: inline-flex; align-items: center; gap: 10px; font-size: 15.5px; font-weight: 700; color: #B8185F; }
.rh-lead .rh-act { color: #9C134F; }

/* Two guides as tinted panels under the lead. */
.rh-bars { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
.rh-bar {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: clamp(22px, 2.4vw, 34px);
    border-radius: 32px;
    color: #3A1626;
    text-decoration: none;
    --bi-wash: #FFFFFF;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.rh-bar.is-blush { background: #FBE3EC; }
.rh-bar.is-leaf { background: #DCEFE3; }
.rh-bar .rh-top { margin-bottom: 16px; }
.rh-bar-t { margin: 0; font-weight: 400; font-size: clamp(22px, 1.9vw, 28px); line-height: 1.14; letter-spacing: -0.01em; color: #3A1626; text-wrap: balance; }
.rh-bar .stk-desc { margin: 10px 0 0; font-size: 15px; line-height: 1.55; color: #4E3440; }
.rh-bar .rh-act { margin-top: auto; padding-top: 18px; }
.rh-bar.is-blush .rh-act { color: #9C134F; }
.rh-bar.is-leaf .rh-act { color: #9C134F; }

/* On a tinted ground the chip and the arrow circle are white; on white they
   are blush. :where() keeps these at the weight of .rl-go alone, so every
   hover rule (here and in READ_CSS) still turns the circle berry. */
:is(.rh-lead, .rh-bar) .stk-chip { background: #FFFFFF; }
:where(.rh-lead, .rh-bar, .rh-shelf, .rh-tools, .rh-check) .rl-go { background: #FFFFFF; }
:where(.rh-before-card, .rh-shelf-lead, .rh-calc, .rh-shelf.is-white) .rl-go { background: #FBE3EC; }
:is(.rh-lead, .rh-bar, .rh-before-card, .rh-calc):hover { transform: translateY(-4px); box-shadow: 0 24px 46px rgba(58, 22, 38, 0.12); }
:is(.rh-lead, .rh-bar, .rh-before-card, .rh-calc, .rh-shelf-lead):focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
:is(.rh-lead, .rh-bar, .rh-before-card, .rh-calc, .rh-shelf-lead, .rh-entry, .rh-srow, .rh-tool):hover .rl-go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }

/* The ruled index beside the lead. */
.rh-index { list-style: none; margin: 0; padding: 0; }
.rh-index li { border-top: 1px solid #EADBD3; }
.rh-index li:last-child { border-bottom: 1px solid #EADBD3; }
.rh-entry {
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr) 40px;
    align-items: center;
    gap: 16px;
    padding: 16px 12px;
    margin: 0 -12px;
    border-radius: 22px;
    color: #3A1626;
    text-decoration: none;
    transition: background-color 0.18s ease;
}
.rh-entry:hover { background: #FFF8F2; }
.rh-entry:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.rh-kicker { display: block; margin: 0 0 4px; font-size: 13px; font-weight: 700; line-height: 1.3; color: #B8185F; }
.rh-entry-t { margin: 0; font-weight: 400; font-size: clamp(19px, 1.5vw, 22px); line-height: 1.2; color: #3A1626; text-wrap: balance; }
.rh-entry .stk-desc { margin: 4px 0 0; font-size: 14.5px; line-height: 1.5; color: #4E3440; }
.rh-entry .rl-go { width: 40px; height: 40px; }

/* The store card beside the two guides to read before applying. */
.rh-front-foot { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: 20px clamp(24px, 3vw, 48px); align-items: start; }
.rh-before { padding: clamp(22px, 2.6vw, 36px); border-radius: 32px; background: #FFF8F2; border: 1px solid #F0E2D8; }
.rh-before .stk-eyebrow { margin: 0 0 14px; }
.rh-before-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.rh-before-card {
    height: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 22px;
    border-radius: 26px;
    background: #FFFFFF;
    color: #3A1626;
    text-decoration: none;
    box-shadow: 0 10px 24px rgba(58, 22, 38, 0.06);
    --bi-wash: #DCEFE3;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.rh-before-card .rh-top { margin-bottom: 12px; }
.rh-before-card .stk-chip { background: #DCEFE3; }
.rh-before-t { margin: 0; font-weight: 400; font-size: clamp(20px, 1.6vw, 24px); line-height: 1.18; color: #3A1626; text-wrap: balance; }
.rh-before-card .stk-desc { margin: 8px 0 0; font-size: 14.5px; line-height: 1.55; color: #4E3440; }
.rh-before-card .rh-act { margin-top: auto; padding-top: 14px; }

/* ── The licensure checker ── */
.rh-check-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin: 0 0 clamp(28px, 3vw, 44px); }
.rh-check-head .rl-head { margin: 0; }
.rh-check-ico {
    flex: 0 0 auto;
    width: 92px;
    aspect-ratio: 1 / 1;
    border-radius: 50%;
    background: #FFFFFF;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 18px 36px rgba(35, 112, 78, 0.14);
    --bi-wash: #FBE3EC;
}
.rh-after { margin: 26px 0 0; }

/* ── The state guides: round windows, six to a row ── */
.res-state-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 18px 14px; }
.rh-states .stk-state-img { width: min(100%, 132px); }
.rh-states .stk-state-name { font-size: 18px; }
.rh-states .stk-state:hover .stk-state-name { color: #9C134F; }
.rh-states .stk-action { font-size: 14px; color: #9C134F; }

/* ── The blog shelves: each category on its own ground ── */
.rh-shelves { display: flex; flex-direction: column; gap: clamp(18px, 2vw, 28px); }
.rh-shelf { padding: clamp(24px, 3vw, 48px); border-radius: 40px; background: #FFFFFF; --bi-wash: #FFFFFF; }
.rh-shelf.is-blush { background: #FBE3EC; }
.rh-shelf.is-leaf { background: #DCEFE3; }
.rh-shelf.is-apricot { background: #FFDCC6; }
.rh-shelf.is-white { --bi-wash: #FBE3EC; }
.rh-shelf .stk-cat-head { margin-bottom: clamp(18px, 2vw, 28px); gap: 14px; }
.rh-shelf .stk-cat-title { font-size: clamp(22px, 2vw, 30px); line-height: 1.1; }
.rh-shelf .stk-cat-count { background: #FFFFFF; }
.rh-shelf.is-white .stk-cat-count { background: #FFDCC6; }
.rh-shelf-body { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr); gap: 20px clamp(24px, 3vw, 48px); align-items: start; }
.rh-shelf.is-flip .rh-shelf-lead { order: 2; }
.rh-shelf-lead {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: clamp(22px, 2.4vw, 34px);
    border-radius: 30px;
    background: #FFFFFF;
    color: #3A1626;
    text-decoration: none;
    box-shadow: 0 14px 30px rgba(58, 22, 38, 0.07);
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.rh-shelf-lead:hover { transform: translateY(-4px); box-shadow: 0 24px 46px rgba(58, 22, 38, 0.12); }
.rh-shelf.is-white .rh-shelf-lead { background: #FFF8F2; box-shadow: none; border: 1px solid #F0E2D8; }
.rh-shelf-lead .stk-chip { background: #FBE3EC; margin-bottom: 14px; }
.rh-shelf.is-blush .rh-shelf-lead .stk-chip { background: #FFDCC6; }
.rh-post-t { margin: 0; font-weight: 400; font-size: clamp(20px, 1.7vw, 25px); line-height: 1.14; letter-spacing: -0.01em; color: #3A1626; text-wrap: balance; }
.rh-shelf-lead .stk-desc { margin: 10px 0 0; font-size: 15.5px; line-height: 1.55; color: #4E3440; }
.rh-rows { list-style: none; margin: 0; padding: 0; }
.rh-rows li + li { border-top: 1px solid rgba(58, 22, 38, 0.12); }
.rh-srow {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 40px;
    align-items: center;
    gap: 16px;
    padding: 14px 12px;
    margin: 0 -12px;
    border-radius: 20px;
    color: #3A1626;
    text-decoration: none;
    transition: background-color 0.18s ease;
}
.rh-srow:hover { background: rgba(255, 255, 255, 0.7); }
.rh-shelf.is-white .rh-srow:hover { background: #FFF8F2; }
.rh-srow:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.rh-srow-t { margin: 0; font-weight: 400; font-size: clamp(17.5px, 1.35vw, 20px); line-height: 1.24; color: #3A1626; }
.rh-srow .stk-desc { margin: 4px 0 0; font-size: 14.5px; line-height: 1.5; color: #4E3440; }
.rh-srow .rl-go { width: 40px; height: 40px; }
.rh-all { margin: 20px 0 0; }

/* ── Tools and downloads ── */
.rh-tools-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 20px 32px; margin: 0 0 clamp(28px, 3vw, 44px); }
.rh-tools-head .rl-head { margin: 0; }
.rh-tools-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(28px, 4vw, 64px); }
.rh-tools-list li { border-top: 1px solid #E9BFCF; }
.rh-tools-list li:nth-last-child(-n+2) { border-bottom: 1px solid #E9BFCF; }
.rh-tool {
    height: 100%;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr) 40px;
    align-items: center;
    gap: 16px;
    padding: 16px 12px;
    margin: 0 -12px;
    border-radius: 22px;
    color: #3A1626;
    text-decoration: none;
    --bi-wash: #FFFFFF;
    transition: background-color 0.18s ease;
}
.rh-tool:hover { background: rgba(255, 255, 255, 0.62); }
.rh-tool:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.rh-tool-badge { display: block; margin: 0 0 3px; font-size: 12.5px; font-weight: 700; line-height: 1.3; color: #9C134F; }
.rh-tool-t { margin: 0; font-weight: 400; font-size: clamp(18px, 1.4vw, 21px); line-height: 1.2; color: #3A1626; text-wrap: balance; }
.rh-tool-d { margin: 4px 0 0; font-size: 14.5px; line-height: 1.5; color: #4E3440; }
.rh-tool .rl-go { width: 40px; height: 40px; }
.rh-duo { margin: clamp(32px, 3.6vw, 56px) 0 0; display: grid; grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr); gap: 20px; align-items: stretch; }
.rh-calc {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: clamp(24px, 2.8vw, 40px);
    border-radius: 32px;
    background: #FFFFFF;
    color: #3A1626;
    text-decoration: none;
    box-shadow: 0 16px 34px rgba(58, 22, 38, 0.08);
    --bi-wash: #FFDCC6;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.rh-calc .rh-top { margin-bottom: 18px; }
.rh-calc .stk-chip { background: #FBE3EC; }
.rh-calc .rh-act { margin-top: auto; padding-top: 18px; }
.rh-panel-t { margin: 0; font-weight: 400; font-size: clamp(23px, 2vw, 30px); line-height: 1.1; letter-spacing: -0.015em; color: #3A1626; text-wrap: balance; }
.rh-calc .stk-desc, .rh-download .stk-desc { margin: 12px 0 0; font-size: 16px; line-height: 1.6; color: #4E3440; }
.rh-download { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; padding: clamp(24px, 2.8vw, 40px); border-radius: 32px; background: #FFF8F2; }
.rh-download .stk-chip { background: #FFDCC6; margin-bottom: 14px; }
.rh-gate { width: 100%; margin-top: 18px; }
.rh-compare { margin: clamp(28px, 3vw, 40px) 0 0; }

/* ── Entrances ──
   The rise moves the translate property, not transform, so a panel that
   lifts on hover (transform) still lifts after its entrance has filled. */
@media screen and (prefers-reduced-motion: no-preference) {
    @supports (animation-timeline: view()) {
        .rh-lead, .rh-bar, .rh-before, .rh-shelf, .rh-calc, .rh-download {
            animation: rh-rise linear both;
            animation-timeline: view();
            animation-range: entry 0% cover 18%;
        }
        .rh-index li, .rh-tools-list li {
            animation: rl-fade linear both;
            animation-timeline: view();
            animation-range: entry 10% cover 22%;
        }
    }
}
@keyframes rh-rise {
    from { opacity: 0; translate: 0 26px; }
    to { opacity: 1; translate: none; }
}

/* ── Narrower screens ── */
@media (max-width: 1180px) {
    .res-state-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
}
@media (max-width: 1023px) {
    .rh-front, .rh-front-foot, .rh-duo, .rh-shelf-body { grid-template-columns: minmax(0, 1fr); }
    .rh-shelf.is-flip .rh-shelf-lead { order: 0; }
    .res-state-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
/* Phone: one column; the figures two by two; the states two to a row, words only. */
@media (max-width: 760px) {
    .rh-figs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 0; }
    .rh-figs .stk-stat { padding: 0 0 0 16px; }
    .rh-figs .stk-stat:nth-child(odd) { padding-left: 0; border-left: 0; }
    .rh-bars, .rh-before-list, .rh-tools-list { grid-template-columns: minmax(0, 1fr); }
    .rh-tools-list li:nth-last-child(2) { border-bottom: 0; }
    .rh-lead { border-radius: 30px; }
    .rh-plate { width: 88px; }
    .rh-plate > .bi { width: 56px; height: 56px; }
    .rh-entry, .rh-tool { grid-template-columns: 44px minmax(0, 1fr) 36px; gap: 12px; }
    .rh-entry > .bi, .rh-tool > .bi { width: 44px; height: 44px; }
    .rh-entry .rl-go, .rh-tool .rl-go, .rh-srow .rl-go { width: 36px; height: 36px; }
    .rh-check-ico { width: 76px; }
    .rh-check-ico > .bi { width: 52px; height: 52px; }
    .res-state-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .res-state-grid > :last-child:nth-child(odd) { grid-column: 1 / -1; }
    .rh-states .stk-state-name { font-size: 17px; }
    .rh-shelf { padding: 22px 18px; border-radius: 30px; }
    .rh-shelf .stk-cat-head { flex-wrap: wrap; }
    .rh-shelf-lead { padding: 20px; border-radius: 24px; }
}
@media (prefers-reduced-motion: reduce) {
    .rh-lead, .rh-bar, .rh-before-card, .rh-calc, .rh-shelf-lead, .rh-entry, .rh-srow, .rh-tool { transition: none; }
    :is(.rh-lead, .rh-bar, .rh-before-card, .rh-calc, .rh-shelf-lead):hover { transform: none; }
    :is(.rh-lead, .rh-bar, .rh-before-card, .rh-calc, .rh-shelf-lead, .rh-entry, .rh-srow, .rh-tool):hover .rl-go { transform: none; }
}
@media print {
    .rh-lead, .rh-bar, .rh-before, .rh-shelf, .rh-calc, .rh-download, .rh-index li, .rh-tools-list li { animation: none; }
    .rh-lead, .rh-bar, .rh-before, .rh-shelf, .rh-shelf-lead, .rh-calc, .rh-download { background: #FFFFFF; box-shadow: none; }
    .rh-plate, .rh-check-ico, .rl-go { display: none; }
    .rh-front, .rh-front-foot, .rh-duo, .rh-shelf-body, .rh-bars, .rh-tools-list { display: block; }
}
`;
