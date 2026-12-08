/**
 * Berry Editorial layer for the guides pages (2026-12-08). Not a route file.
 * Every guides page prints it after <StickerStyles /> and GUIDES_CSS (and the
 * preview page after GUIDE_PREVIEW_CSS), so its rules win at equal weight:
 *
 *   - the bands take the site's band box (padding, gutter and width tokens);
 *   - section heads sit left at the site's band heading size (--be-h2), one
 *     word of a heading may be an <em> in berry (leaf on leaf tint);
 *   - the store hero follows the site's hero: the words, with the facts as
 *     Berry drawings, keep the bands' left edge and the hero's type sizes,
 *     and the library's offer card stands at the arch's width at the right;
 *   - a product hero (the cover beside its words) takes the hero's spacing;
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

/* Section heads: left, and every section heading at the band heading size
   (2026-12-09: the heads ran half as large again as the other pages' band
   headings). */
.stk-head { text-align: left; max-width: 880px; margin: 0 0 clamp(28px, 3vw, 44px); }
.stk-head .stk-lede { margin: 16px 0 0; max-width: 62ch; font-size: clamp(16.5px, 1.25vw, 19px); color: #4E3440; }
.stk-h2 {
    font-size: var(--be-h2);
    line-height: 1.1;
    letter-spacing: -0.015em;
    color: #3A1626;
    text-wrap: balance;
}
.stk-h1 em, .stk-h2 em { font-style: normal; color: #B8185F; }
.stk-stage-mint .stk-h2 em { color: #23704E; }

/* ── The store hero: the words at the left on the bands' left edge, the
   library's offer card at the right at the arch's width; the row may run
   to the hero width. (2026-12-09: the card took half the row and crowded
   the words, so it narrowed and its covers are drawn a size smaller.) ── */
.stk-stage.gx-hero { padding: clamp(36px, 3.6vw, 64px) var(--be-band-gutter) clamp(48px, 4.6vw, 80px); }
.gx-hero > .stk-inner { max-width: var(--be-hero-max); }
.gx-hero-in { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 40px clamp(40px, 5vw, 88px); }
.gx-hero-words { flex: 1 1 560px; min-width: 0; box-sizing: border-box; padding-left: var(--be-hero-inset); }
.gx-hero .stk-head { margin: 0; max-width: none; }
.gx-hero .stk-h1 { font-size: var(--be-hero-h1); line-height: 1.04; letter-spacing: -0.015em; max-width: 13em; }
.gx-hero .stk-head .stk-lede { margin: clamp(20px, 1.8vw, 28px) 0 0; max-width: 600px; font-size: var(--be-hero-lede); line-height: 1.65; }
.gx-facts { list-style: none; margin: clamp(26px, 2.8vw, 40px) 0 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 28px; max-width: 620px; }
.gx-facts li { display: flex; align-items: center; gap: 12px; font-size: 15.5px; font-weight: 700; line-height: 1.35; color: #3A1626; }
.gx-facts .bi { flex: 0 0 auto; }
.gx-hero .gd-jump { margin: 28px 0 0; text-align: left; }
.gx-hero .gd-hero { flex: 0 0 auto; box-sizing: border-box; width: var(--be-arch-w); max-width: 100%; grid-template-columns: minmax(0, 1fr); box-shadow: 0 30px 60px rgba(58, 22, 38, 0.12); }
.gx-hero .gd-hero-art { background: #FFDCC6; padding: 30px 20px 24px; }
.gx-hero .gd-hero-copy { padding: clamp(24px, 2.2vw, 32px); }
.gx-hero .gd-hero-title { font-size: clamp(24px, 2vw, 30px); }
.gx-hero .gd-price-lg .gd-price-now { font-size: 42px; }

/* A product hero (the cover beside its words) keeps its 1000px box and
   takes the hero's band spacing. */
.stk-stage.gd-product-stage { padding: clamp(36px, 3.6vw, 64px) var(--be-band-gutter) clamp(48px, 4.6vw, 80px); }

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
    /* The library card goes under the words, up to 560px wide and centred:
       on the left it left an empty strip beside it at 768. */
    .gx-hero .gd-hero { width: min(100%, 560px); margin: 0 auto; }
}
@media (max-width: 760px) {
    .gx-hero-words { flex-basis: 100%; }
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
