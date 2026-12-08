/**
 * Berry Editorial layer for the guides pages (2026-12-08). Not a route file.
 * Every guides page prints it after <StickerStyles /> and GUIDES_CSS (and the
 * preview page after GUIDE_PREVIEW_CSS), so its rules win at equal weight:
 *
 *   - the bands take the site's band box (padding, gutter and width tokens);
 *   - section heads sit left at the site's section heading size, one word of
 *     a heading may be an <em> in berry (leaf on leaf tint);
 *   - the store hero sets the words beside the library's offer card, with
 *     the facts as Berry drawings;
 *   - the single guides read as a ruled shelf with an arrow in a circle;
 *   - headings rise and cards fade in as they enter (page-rise-in, scroll
 *     driven, only under prefers-reduced-motion: no-preference and where
 *     animation-timeline: view() is supported). A card holding a cover only
 *     fades: nothing that holds a picture moves.
 *
 * Static CSS only: no template interpolation in a style block.
 */
export const GUIDES_EDITORIAL_CSS = `
.stk-stage { padding: var(--be-band-pad-y) var(--be-band-gutter); }
.stk-inner { max-width: var(--be-band-max); }

/* Section heads: left, at the section heading size. */
.stk-head { text-align: left; max-width: 880px; margin: 0 0 clamp(28px, 3vw, 44px); }
.stk-head .stk-lede { margin: 16px 0 0; max-width: 62ch; font-size: clamp(16.5px, 1.25vw, 19px); color: #4E3440; }
.stk-head .stk-h2, .gd-section-head .stk-h2 {
    font-size: clamp(38px, 4.3vw, 66px);
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.stk-h1 em, .stk-h2 em { font-style: normal; color: #B8185F; }
.stk-stage-mint .stk-h2 em { color: #23704E; }

/* ── The store hero ── */
.gx-hero-in { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); gap: 44px clamp(36px, 5vw, 88px); align-items: center; }
.gx-hero .stk-head { margin: 0; }
.gx-hero .stk-h1 { font-size: clamp(42px, 5vw, 80px); line-height: 1.01; letter-spacing: -0.02em; max-width: 13em; }
.gx-facts { list-style: none; margin: clamp(26px, 2.8vw, 40px) 0 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 28px; max-width: 620px; }
.gx-facts li { display: flex; align-items: center; gap: 12px; font-size: 15.5px; font-weight: 700; line-height: 1.35; color: #3A1626; }
.gx-facts .bi { flex: 0 0 auto; }
.gx-hero .gd-jump { margin: 28px 0 0; text-align: left; }
.gx-hero .gd-hero { grid-template-columns: minmax(0, 1fr); box-shadow: 0 30px 60px rgba(58, 22, 38, 0.12); }
.gx-hero .gd-hero-art { background: #FFDCC6; padding: 38px 24px 30px; }
.gx-hero .gd-hero-copy { padding: clamp(26px, 2.6vw, 38px); }

/* ── The single guides: a ruled shelf, two to a row ── */
.gx-shelf { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(28px, 4vw, 64px); }
.gx-shelf li { border-top: 1px solid rgba(35, 112, 78, 0.28); }
.gx-shelf li:nth-last-child(-n+2) { border-bottom: 1px solid rgba(35, 112, 78, 0.28); }
.gx-shelf-row {
    height: 100%;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) 40px;
    align-items: center;
    gap: 18px;
    padding: 18px 12px;
    margin: 0 -12px;
    border-radius: 24px;
    color: #3A1626;
    text-decoration: none;
    transition: background-color 0.18s ease;
}
.gx-shelf-row:hover { background: rgba(255, 255, 255, 0.66); }
.gx-shelf-row:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.gx-shelf-kind { display: block; margin: 0 0 4px; font-size: 13px; font-weight: 700; line-height: 1.3; color: #23704E; }
.gx-shelf-t { margin: 0; font-weight: 400; font-size: clamp(19px, 1.5vw, 23px); line-height: 1.18; color: #3A1626; text-wrap: balance; }
.gx-shelf-d { margin: 6px 0 0; font-size: 14.5px; line-height: 1.5; color: #4E3440; }
.gx-shelf-meta { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; margin: 10px 0 0; }
.gx-shelf-meta .gd-price { margin: 0; }

/* The arrow in a circle: white on the leaf tint; berry, with a quarter turn, on hover. */
.gx-go {
    flex: 0 0 auto;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #FFFFFF;
    color: #B8185F;
    transition: transform 0.2s ease, background-color 0.2s ease, color 0.2s ease;
}
.gx-shelf-row:hover .gx-go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }

/* ── Entrances ── */
@media screen and (prefers-reduced-motion: no-preference) {
    @supports (animation-timeline: view()) {
        .stk-head .stk-h2, .gd-section-head .stk-h2 {
            animation: gx-rise linear both;
            animation-timeline: view();
            animation-range: entry 0% cover 22%;
        }
        .stk-card, .gd-buy-card, .gx-shelf li {
            animation: gx-fade linear both;
            animation-timeline: view();
            animation-range: entry 0% cover 20%;
        }
    }
}
@keyframes gx-rise {
    from { opacity: 0; translate: 0 22px; }
    to { opacity: 1; translate: none; }
}
@keyframes gx-fade {
    from { opacity: 0; }
    to { opacity: 1; }
}

/* ── Narrower screens ── */
@media (max-width: 1023px) {
    .gx-hero-in { grid-template-columns: minmax(0, 1fr); }
    /* Under the words the library card centres: on the left it left an
       empty strip beside it at 768. */
    .gx-hero .gd-hero { width: 100%; max-width: 560px; justify-self: center; }
}
@media (max-width: 760px) {
    .gx-facts, .gx-shelf { grid-template-columns: minmax(0, 1fr); }
    .gx-shelf li:nth-last-child(2) { border-bottom: 0; }
    .gx-shelf-row { grid-template-columns: auto minmax(0, 1fr) 36px; gap: 14px; }
    .gx-go { width: 36px; height: 36px; }
}
@media (prefers-reduced-motion: reduce) {
    .gx-shelf-row, .gx-go { transition: none; }
    .gx-shelf-row:hover .gx-go { transform: none; }
}
@media print {
    .stk-head .stk-h2, .gd-section-head .stk-h2, .stk-card, .gd-buy-card, .gx-shelf li { animation: none; }
    .gx-go { display: none; }
    .gx-hero-in, .gx-shelf { display: block; }
}
`;
