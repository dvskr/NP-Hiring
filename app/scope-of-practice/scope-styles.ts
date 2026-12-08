/**
 * app/scope-of-practice/scope-styles.ts: the static stylesheet of
 * /scope-of-practice (page.tsx renders it in a <style>). Plain CSS in one
 * string, with no interpolation, so it never becomes a dynamic style.
 *
 * Grounds, top to bottom: cream hero, leaf tint quick answer, white tier
 * legend, cream explorer, apricot compact note, white state atlas, blush
 * questions, cream related links and the one berry band to close.
 *
 * Widths (2026-12-09): every band after the hero keeps its words in the
 * reading box (--be-band-max). The hero's words keep that box's left edge
 * (--be-hero-inset); only the map reaches out on a wide screen. No link is
 * underlined: each is told apart by its colour and its weight.
 *
 * Motion (the owner's Motion Library, ported): the count pills pop in on
 * load (hero-chips-row); the glance sheet, the compact note and the
 * questions rise or arrive in turn (page-rise-in, page-stagger); the tier
 * tiles land as a diagonal wave (tiles-diagonal-wave); a ring grows round a
 * related tile under the pointer (tiles-ring-grow); the closing arrow leans
 * forward (buttons-arrow-nudge). Screen only, never for reduced motion, and
 * a waiting state only with script. Pictures fade with opacity only.
 */
export const SOP_CSS = `
.sop-in { max-width: var(--be-band-max); margin: 0 auto; }
.sop-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: var(--be-h2);
    line-height: 1.1;
    letter-spacing: -0.015em;
    color: #3A1626;
    text-wrap: balance;
}
.sop-h2 em { font-style: normal; color: #B8185F; }
.sop-head {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 18px clamp(28px, 4.6vw, 88px);
    align-items: end;
}
.sop-head p { margin: 0; max-width: 660px; font-size: 17px; line-height: 1.65; color: #4E3440; }
.sop-head a {
    color: #B8185F;
    font-weight: 700;
}
.sop-head a:hover { color: #9C134F; }
.sop-head a:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; border-radius: 4px; }
.sop-ext { display: inline; width: 14px; height: 14px; margin-left: 3px; vertical-align: -1px; }

/* Hero: cream, the answer first, the map on a blush round, its one
   picture. (2026-12-09: the leaf, the apricot round and the dot beside the
   map were dropped so the words get the room.) */
.sop-hero {
    background: #FFF8F2;
    padding: clamp(36px, 3.6vw, 64px) var(--be-band-gutter) clamp(48px, 4.6vw, 80px);
    overflow-x: clip;
}
.sop-hero__in {
    max-width: var(--be-hero-max);
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 40px clamp(40px, 5vw, 88px);
}
.sop-h1 {
    margin: 0;
    max-width: 13em;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: var(--be-hero-h1);
    line-height: 1.04;
    letter-spacing: -0.015em;
    color: #3A1626;
    text-wrap: balance;
}
.sop-lede {
    margin: clamp(20px, 1.8vw, 28px) 0 0;
    max-width: 600px;
    font-size: var(--be-hero-lede);
    line-height: 1.65;
    color: #3A1626;
}
.sop-meta { display: flex; align-items: center; gap: 14px; margin-top: 24px; }
.sop-meta .bi { flex: none; }
.sop-meta p { margin: 0; font-size: 15px; line-height: 1.5; color: #4E3440; }
.sop-byline > p { color: #6B4655 !important; font-size: 14px !important; }
/* The words column. The three tier counts never run two over one: three
   equal columns where the column has room for them (a label may take two
   lines), else one column of pills as wide as the widest. The column is
   the query container, so the switch follows its width, not the window's. */
.sop-hero__text {
    flex: 1 1 560px;
    min-width: 0;
    box-sizing: border-box;
    padding-left: var(--be-hero-inset);
    container: sop-hero-text / inline-size;
}
.sop-counts {
    list-style: none;
    margin: clamp(28px, 2.6vw, 40px) 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: fit-content(100%);
    gap: 12px;
}
@container sop-hero-text (min-width: 620px) {
    .sop-counts { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
.sop-counts li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 20px 10px 10px;
    border-radius: 999px;
}
.sop-counts b {
    display: grid;
    place-items: center;
    min-width: 54px;
    height: 54px;
    padding: 0 8px;
    border-radius: 999px;
    background: #FFFFFF;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: 28px;
    line-height: 1;
}
.sop-counts span { font-size: 15px; font-weight: 700; line-height: 1.25; text-wrap: balance; }
/* The map's own frame, a blush round as wide as the other heroes' arch
   (--be-arch-w, 300 to 480 pixels). The map is drawn whole inside it. */
.sop-stage {
    position: relative;
    overflow: hidden;
    flex: 0 0 auto;
    box-sizing: border-box;
    width: var(--be-arch-w);
    max-width: 100%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #FBE3EC;
}
.sop-stage__frame { position: absolute; inset: 7%; }
.sop-stage__frame img { object-fit: contain; }

/* Quick answer: leaf tint, the answer beside the glance sheet. */
.sop-answer { background: #DCEFE3; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.sop-answer__in {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: clamp(28px, 4.6vw, 88px);
    align-items: start;
}
.sop-answer .sop-h2 em { color: #23704E; }
.sop-answer__summary {
    margin: clamp(20px, 2.2vw, 30px) 0 0;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.6;
    color: #3A1626;
}
.sop-answer__note { margin: 16px 0 0; font-size: 15.5px; line-height: 1.65; color: #3A1626; }
.sop-answer__note a {
    color: #9C134F;
    font-weight: 700;
}
.sop-answer__note a:hover { color: #B8185F; }
.sop-answer__note a:focus-visible { outline: 3px solid #9C134F; outline-offset: 2px; border-radius: 4px; }
.sop-glance {
    padding: clamp(22px, 2.6vw, 38px);
    border-radius: 34px;
    background: #FFFFFF;
    box-shadow: 0 16px 34px rgba(35, 112, 78, 0.10);
}
.sop-glance table { width: 100%; border-collapse: collapse; font-size: 15.5px; line-height: 1.5; }
.sop-glance caption {
    caption-side: top;
    margin-bottom: 14px;
    text-align: left;
    font-family: var(--font-heading);
    font-size: clamp(22px, 1.9vw, 28px);
    line-height: 1.15;
    color: #3A1626;
}
.sop-glance thead th {
    padding: 10px 12px;
    text-align: left;
    font-size: 12.5px;
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: #6B4655;
    border-bottom: 1px solid #EADBD3;
}
.sop-glance tbody th { width: 44%; padding: 14px 12px; text-align: left; vertical-align: top; font-weight: 700; color: #3A1626; }
.sop-glance tbody td { padding: 14px 12px; vertical-align: top; color: #4E3440; }
.sop-glance tbody tr + tr > * { border-top: 1px solid #EADBD3; }
.sop-glance__src { margin: 16px 0 0; font-size: 13.5px; line-height: 1.55; color: #6B4655; }

/* Tier legend: white, a lead tile across the top and two under it, in the
   tier tones. The lead tile runs one row (2026-12-09): two rows tall beside
   the other two it left a green panel empty between its key and its words. */
.sop-tiers { background: #FFFFFF; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.sop-tiers__list {
    list-style: none;
    margin: clamp(30px, 3.4vw, 52px) 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: clamp(14px, 1.6vw, 22px);
}
.sop-tier { padding: clamp(24px, 2.6vw, 40px); border-radius: 34px; }
.sop-tier:nth-child(1) {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: clamp(22px, 2.6vw, 40px);
}
.sop-tier:nth-child(1) p { max-width: 68ch; }
.sop-tier:nth-child(2) { grid-column: 1 / 7; }
.sop-tier:nth-child(3) { grid-column: 7 / 13; }
.sop-tier:nth-child(n + 2) { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 22px; align-items: start; }
/* flex: none, so the lead tile's row layout never squeezes the round mat
   into a sliver beside its paragraph. The lead tile's mat is
   104 pixels, its drawing about 66 (2026-12-09, were 160 and 102). */
.sop-tier__mat {
    flex: none;
    display: grid;
    place-items: center;
    width: 84px;
    height: 84px;
    border-radius: 50%;
    background: #FFFFFF;
}
.sop-tier:nth-child(1) .sop-tier__mat { width: 104px; height: 104px; }
.sop-tier__mat .bi { width: 64%; height: auto; }
.sop-tier h3 {
    margin: 4px 0 10px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(26px, 2.3vw, 36px);
    line-height: 1.1;
}
/* A step above the other two tiles, and always under the section's H2. */
.sop-tier:nth-child(1) h3 { font-size: clamp(27px, 2.4vw, 38px); }
.sop-tier p { margin: 0; font-size: 16.5px; line-height: 1.6; color: #3A1626; }

/* Explorer: cream, the table on a white sheet. */
.sop-explore { background: #FFF8F2; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.sop-sheet {
    margin-top: clamp(28px, 3vw, 44px);
    padding: clamp(20px, 2.6vw, 38px);
    border-radius: 34px;
    background: #FFFFFF;
    box-shadow: 0 16px 34px rgba(122, 62, 28, 0.08);
}

/* Compact note: apricot, the traveller in an arch beside the words. */
.sop-nlc { background: #FFDCC6; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.sop-nlc__in {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: clamp(28px, 4.6vw, 88px);
    align-items: center;
}
.sop-nlc__arch {
    position: relative;
    justify-self: center;
    width: min(100%, 460px);
    aspect-ratio: 4 / 5;
    border-radius: 50% 50% 32px 32px / 40% 40% 32px 32px;
    background: #FFF8F2;
    overflow: hidden;
}
.sop-nlc__frame { position: absolute; inset: 9% 5% 3%; }
.sop-nlc__frame img { object-fit: contain; }
.sop-nlc__text p { margin: 18px 0 0; font-size: 17px; line-height: 1.7; color: #3A1626; }
.sop-nlc__text p:first-of-type { margin-top: clamp(20px, 2.2vw, 30px); }
.sop-nlc__text strong { font-weight: 700; }
.sop-nlc__text a {
    color: #9C134F;
    font-weight: 700;
}
.sop-nlc__text a:hover { color: #B8185F; }
.sop-nlc__text a:focus-visible { outline: 3px solid #9C134F; outline-offset: 2px; border-radius: 4px; }

/* State atlas: white, a ruled index in two columns, each state beside its island. */
.sop-atlas { background: #FFFFFF; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.sop-atlas__list { margin-top: clamp(30px, 3.4vw, 52px); columns: 2; column-gap: clamp(32px, 4.6vw, 88px); }
.sop-state {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    gap: 18px;
    padding: 22px 0;
    border-top: 1px solid #EADBD3;
    break-inside: avoid;
    scroll-margin-top: 96px;
}
.sop-state:target { border-radius: 22px; background: #FFF8F2; box-shadow: 0 0 0 12px #FFF8F2; }
.sop-state__mat {
    position: relative;
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    border-radius: 50%;
    background: #FBE3EC;
    overflow: hidden;
    --bi-wash: #FFFFFF;
}
.sop-state__mat img { object-fit: contain; padding: 7px; }
.sop-state__top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.sop-state__name {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: 24px;
    line-height: 1.15;
    color: #3A1626;
}
.sop-state__code { font-family: var(--font-geist-sans), sans-serif; font-size: 14px; font-weight: 600; color: #6B4655; }
.sop-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 11px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
}
.sop-state__details { margin: 10px 0 12px; font-size: 15.5px; line-height: 1.6; color: #4E3440; }
.sop-state__links { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; }
/* Each link is as wide as its words, with the icon right after them. A
   board name too long for one line wraps inside a block: the radius is
   half the one-line height, so a one-line link stays a pill and a wrapped
   one keeps soft square corners. The last word and the icon never part. */
.sop-state__links a {
    display: block;
    min-height: 34px;
    padding: 6px 13px;
    border-radius: 17px;
    background: #FFF8F2;
    border: 1px solid #EADBD3;
    color: #9C134F;
    font-size: 13.5px;
    font-weight: 700;
    line-height: 20px;
    text-decoration: none;
    text-wrap: pretty;
    transition: background-color 0.18s ease, border-color 0.18s ease;
}
.sop-state__tail { white-space: nowrap; }
.sop-state__tail svg { display: inline-block; margin-left: 4px; vertical-align: -1px; }
.sop-state__links a:hover { background: #FBE3EC; border-color: #F3C6D7; }
.sop-state__links a:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }

/* Questions: blush, the heading beside a ruled list of answers. */
.sop-faq { background: #FBE3EC; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.sop-faq__in {
    display: grid;
    grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.28fr);
    gap: clamp(28px, 4.6vw, 88px);
    align-items: start;
}
/* The bubble and its drawing are kept small (2026-12-09): the icon is 64
   pixels on a 112 pixel bubble. */
.sop-faq__bubble {
    display: grid;
    place-items: center;
    margin-top: clamp(24px, 3vw, 40px);
    width: 112px;
    aspect-ratio: 1;
    border-radius: 50% 50% 50% 12%;
    background: #FFFFFF;
    --bi-wash: #FFDCC6;
}
.sop-faq__bubble .bi { width: 57%; height: auto; }
.sop-faq__item { padding: clamp(20px, 2vw, 28px) 0; border-top: 1px solid rgba(58, 22, 38, 0.14); }
.sop-faq__item:last-child { border-bottom: 1px solid rgba(58, 22, 38, 0.14); }
.sop-faq__item h3 {
    margin: 0 0 10px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(22px, 1.9vw, 28px);
    line-height: 1.2;
    color: #3A1626;
}
.sop-faq__item p { margin: 0; font-size: 16.5px; line-height: 1.7; color: #4E3440; }

/* Related: cream, a bento of three tones. */
.sop-related { background: #FFF8F2; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.sop-bento {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: clamp(14px, 1.6vw, 22px);
}
.sop-bento > li:nth-child(1) { grid-column: 1 / 6; grid-row: 1 / 3; }
.sop-bento > li:nth-child(2), .sop-bento > li:nth-child(3) { grid-column: 6 / 13; }
.sop-tile {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: clamp(24px, 2.6vw, 38px);
    border-radius: 30px;
    color: #3A1626;
    text-decoration: none;
    --bi-wash: #FFFFFF;
}
.sop-tile::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: 0 0 0 3px #B8185F;
    opacity: 0;
    transform: scale(1.04, 1.06);
    transition: opacity 0.25s ease, transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
    pointer-events: none;
}
.sop-tile:hover::after { opacity: 1; transform: none; }
.sop-tile:focus-visible { outline: 3px solid #B8185F; outline-offset: 4px; }
.sop-tile--leaf { background: #DCEFE3; }
.sop-tile--apricot { background: #FFDCC6; }
.sop-tile--blush { background: #FBE3EC; }
.sop-tile h3 {
    margin: 0 0 8px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(24px, 2.1vw, 32px);
    line-height: 1.12;
    color: #3A1626;
}
.sop-bento > li:nth-child(1) .sop-tile__text { margin-top: auto; padding-top: 28px; }
/* The lead tile's title: a step above the other two, under any H2. */
.sop-bento > li:nth-child(1) .sop-tile h3 { font-size: clamp(26px, 2.4vw, 36px); }
.sop-tile p { margin: 0; font-size: 16.5px; line-height: 1.6; color: #3A1626; }
.sop-bento > li:nth-child(n + 2) .sop-tile { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 0 22px; align-items: center; }
.sop-bento > li:nth-child(n + 2) .sop-tile h3 { margin: 0 0 6px; }
.sop-tile__circle {
    display: grid;
    place-items: center;
    flex: none;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: #FFFFFF;
    color: #B8185F;
    transition: background-color 0.2s ease, color 0.2s ease, transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
.sop-bento > li:nth-child(1) .sop-tile__circle { margin-top: 24px; }
.sop-tile:hover .sop-tile__circle, .sop-tile:focus-visible .sop-tile__circle { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }

/* The close: the page's one berry band. */
.sop-cta { background: #B8185F; color: #FFF8F2; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.sop-cta__in {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.7fr);
    gap: clamp(28px, 4vw, 72px);
    align-items: center;
}
.sop-cta .sop-h2 { color: #FFF8F2; }
.sop-cta .sop-h2 em { color: #FFDCC6; }
.sop-cta__row { display: flex; flex-wrap: wrap; gap: 14px; margin-top: clamp(26px, 2.8vw, 40px); }
.sop-cta__go {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 56px;
    padding: 0 28px;
    border-radius: 999px;
    background: #FFF8F2;
    color: #3A1626;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 3px 0 #7E0F40, 0 16px 30px rgba(58, 22, 38, 0.26);
    transition: transform 0.15s ease, background-color 0.15s ease;
}
.sop-cta__go:hover { background: #FFFFFF; transform: translateY(-2px); }
.sop-cta__go:active { transform: translateY(2px); }
.sop-cta__go:focus-visible { outline: 3px solid #FFF8F2; outline-offset: 3px; }
.sop-cta__arrow { display: inline-flex; transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1); }
.sop-cta__go:hover .sop-cta__arrow { transform: translateX(4px); }
.sop-cta__quiet {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 56px;
    padding: 0 26px;
    border-radius: 999px;
    border: 1.5px solid rgba(255, 248, 242, 0.72);
    color: #FFF8F2;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}
.sop-cta__quiet:hover { background: rgba(255, 248, 242, 0.12); border-color: #FFF8F2; transform: translateY(-2px); }
.sop-cta__quiet:focus-visible { outline: 3px solid #FFF8F2; outline-offset: 3px; }
/* The small wall is 240 pixels wide (2026-12-09, was 320), and each
   drawing shows at its own size: 72 on the round, 56 on the leaf. */
.sop-cta__art {
    justify-self: end;
    width: min(100%, 240px);
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr);
    gap: 12px;
    align-items: center;
}
.sop-cta__art > span { display: grid; place-items: center; aspect-ratio: 1; }
.sop-cta__big { grid-row: 1 / 3; border-radius: 50%; background: #FFF8F2; --bi-wash: #FFDCC6; }
.sop-cta__small { border-radius: 100% 22px 22px 22px; background: #FFDCC6; --bi-wash: #FFFFFF; }
.sop-cta__dot { width: 46%; justify-self: center; border-radius: 50%; background: #FFF8F2; }

/* Motion: screen only, never for reduced motion, and a waiting state only with script. */
@media screen and (prefers-reduced-motion: no-preference) {
    .sop-counts li {
        animation: sop-pop 0.62s cubic-bezier(0.2, 1.3, 0.4, 1) both;
        animation-delay: calc(0.25s + var(--i, 0) * 75ms);
    }
}
@keyframes sop-pop {
    from { opacity: 0; transform: translateY(12px) scale(0.6); }
    to { opacity: 1; transform: none; }
}
@media screen and (scripting: enabled) and (prefers-reduced-motion: no-preference) {
    .sop-glance {
        opacity: 0;
        transform: translateY(26px);
        transition: opacity 520ms ease-out, transform 700ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .sop-glance.is-in { opacity: 1; transform: none; }

    .sop-tiers__list .sop-tier {
        opacity: 0;
        transform: translateY(26px) scale(0.94);
        transition: opacity 400ms ease-out calc(var(--i, 0) * 120ms),
            transform 600ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i, 0) * 120ms);
    }
    .sop-tiers__list.is-in .sop-tier { opacity: 1; transform: none; }

    .sop-nlc__arch { opacity: 0; transition: opacity 700ms ease-out; }
    .sop-nlc__text { opacity: 0; transform: translateY(26px); transition: opacity 520ms ease-out 120ms, transform 700ms cubic-bezier(0.22, 1, 0.36, 1) 120ms; }
    .sop-nlc__in.is-in .sop-nlc__arch, .sop-nlc__in.is-in .sop-nlc__text { opacity: 1; transform: none; }

    .sop-faq__item {
        opacity: 0;
        transform: translateY(22px);
        transition: opacity 520ms ease-out, transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .sop-faq__item:nth-child(2) { transition-delay: 90ms; }
    .sop-faq__item:nth-child(3) { transition-delay: 180ms; }
    .sop-faq__item:nth-child(4) { transition-delay: 270ms; }
    .sop-faq__item:nth-child(5) { transition-delay: 360ms; }
    .sop-faq__item:nth-child(6) { transition-delay: 450ms; }
    .sop-faq__item:nth-child(n + 7) { transition-delay: 540ms; }
    .sop-faq__list.is-in .sop-faq__item { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
    .sop-tile::after, .sop-tile__circle, .sop-cta__go, .sop-cta__arrow, .sop-cta__quiet, .sop-state__links a { transition: none; }
}

@media (max-width: 1023px) {
    /* Under the words, the map stands centred. */
    .sop-stage { margin: 0 auto; }
    .sop-cta__in { grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr); }
    .sop-head, .sop-answer__in, .sop-faq__in { grid-template-columns: minmax(0, 1fr); }
    .sop-tiers__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .sop-tier:nth-child(2), .sop-tier:nth-child(3) { grid-column: auto; display: block; }
    .sop-tier:nth-child(n + 2) .sop-tier__mat { margin-bottom: 16px; }
    .sop-nlc__in { grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr); }
    .sop-atlas__list { columns: 1; }
    .sop-faq__head { display: flex; align-items: center; justify-content: space-between; gap: 24px; }
    .sop-faq__bubble { flex: none; margin-top: 0; width: 96px; }
    .sop-bento > li:nth-child(1) { grid-column: 1 / -1; grid-row: auto; }
    .sop-bento > li:nth-child(2), .sop-bento > li:nth-child(3) { grid-column: 1 / -1; }
    .sop-bento > li:nth-child(1) .sop-tile { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 0 22px; align-items: center; }
    .sop-bento > li:nth-child(1) .sop-tile__text { margin-top: 0; padding-top: 0; }
    .sop-bento > li:nth-child(1) .sop-tile h3 { margin: 0 0 6px; font-size: clamp(24px, 2.6vw, 27px); }
    .sop-bento > li:nth-child(1) .sop-tile__circle { margin-top: 0; }
}
@media (max-width: 760px) {
    .sop-cta__in, .sop-nlc__in { grid-template-columns: minmax(0, 1fr); }
    .sop-counts li { padding-right: 16px; }
    .sop-tiers__list { grid-template-columns: minmax(0, 1fr); }
    .sop-tier:nth-child(1) { flex-direction: column; align-items: flex-start; }
    .sop-tier__mat, .sop-tier:nth-child(1) .sop-tier__mat { width: 72px; height: 72px; }
    .sop-sheet { padding: 16px 16px 8px; border-radius: 26px; }
    .sop-glance { border-radius: 26px; }
    .sop-state { grid-template-columns: 52px minmax(0, 1fr); gap: 14px; }
    .sop-state__mat { width: 52px; height: 52px; }
    .sop-state__name { font-size: 21px; }
    .sop-faq__bubble { width: 80px; }
    .sop-bento > li:nth-child(n) .sop-tile { grid-template-columns: minmax(0, 1fr) auto; }
    .sop-bento .sop-tile > .bi { display: none; }
    .sop-cta__go, .sop-cta__quiet { width: 100%; }
}
`;
