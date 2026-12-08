/**
 * The shared Berry Editorial parts of the trust pages: /contact,
 * /testimonials, /press, /editorial-policy and /ai-apps (2026-12-08).
 *
 * The pattern book is the home page (components/HomepageHero.tsx, the
 * FreeToolsBand in app/page.tsx, components/HomepageFAQ.tsx). These rules
 * restate its band box, section headings, buttons, row links and icon mats
 * once for the five pages. Every class carries the `tr-` prefix, so nothing
 * leaks into another page after a client-side navigation.
 *
 * Static CSS only: NO template interpolation in style blocks (styled-jsx
 * dynamic styles deadlock Turbopack).
 *
 * Contrast (WCAG 2.x, measured): ink #3A1626 is 12.3:1 or more on every
 * light ground; #4E3440 is 8.6:1 or more; the muted plum #74505F is 6.9 on
 * white, 6.5 on cream, 5.7 on blush, 5.7 on leaf tint and 5.3 on apricot.
 * Berry #B8185F is 6.0 on cream, 6.3 on white, 5.2 on blush, 5.3 on leaf
 * tint and 4.9 on apricot, and its hover #9C134F is 6.6 on blush. On the
 * berry band, cream #FFF8F2 is 6.0:1 and apricot #FFDCC6 (the coloured word
 * of a heading there, and a link) 4.9:1. Leaf #23704E, the coloured word on
 * leaf tint, is 5.0:1.
 *
 * Motion: entrances only, and only in CSS. A band's words rise and its
 * pictures fade (opacity only on a picture's ancestors) as they scroll into
 * view, on a view timeline where the browser has one; anywhere else they
 * simply stand. Never under prefers-reduced-motion, never in print. The site
 * keeps framer-motion to the four home sections the accessibility statement
 * counts (tests/regressions/p2-trust-surfaces-accessibility-press.test.ts),
 * so these pages add no framer island.
 *
 * Buttons take their keycap edge from the --be-shadow-button token
 * (app/globals.css), the one berry button shadow of the site.
 */
export const TRUST_BASE_CSS = `
.tr-page { background: #FFF8F2; color: #3A1626; }

/* ── One band box: every band's words start at the hero heading's edge ── */
.tr-band { padding: var(--be-band-pad-y) var(--be-band-gutter); }
.tr-in { max-width: var(--be-band-max); margin: 0 auto; }
/* The page's last band runs under the footer's rounded top corners at every
   width, as the home page's last band does (components/Footer.tsx reads the
   pull): the footer rises 48px and the band carries the same 48px as extra
   padding, so nothing of the band is covered. On a phone the main column
   drops its bottom padding when the footer follows it (app/globals.css), so
   the band meets the footer there too. */
:root:has(.tr-last) { --site-footer-pull: -48px; }
.tr-last { padding-bottom: calc(var(--be-band-pad-y) + 48px); }

/* ── Grounds (bands, tiles and mats). A tinted ground turns the icon wash
   white so the wash still shows. ── */
.tr-g-cream { background: #FFF8F2; --bi-wash: #FBE3EC; }
.tr-g-white { background: #FFFFFF; --bi-wash: #FBE3EC; }
.tr-g-blush { background: #FBE3EC; --bi-wash: #FFFFFF; }
.tr-g-leaftint { background: #DCEFE3; --bi-wash: #FFFFFF; }
.tr-g-apricot { background: #FFDCC6; --bi-wash: #FFFFFF; }
.tr-g-berry { background: #B8185F; color: #FFF8F2; }
.tr-g-leaf { background: #23704E; color: #FFF8F2; }

/* ── Section headings: the site's one section size (--be-h2), then a card
   title a step below it (2026-12-09: the headings were too big) ── */
.tr-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: var(--be-h2);
    line-height: 1.1;
    letter-spacing: -0.015em;
    color: #3A1626;
    text-wrap: balance;
}
.tr-h2 em { font-style: normal; color: #B8185F; }
/* Two sections that share one band each take a step down in size. */
.tr-h2--pair { font-size: clamp(25px, 2.1vw, 34px); line-height: 1.12; }
.tr-g-leaftint .tr-h2 em { color: #23704E; }
.tr-g-berry .tr-h2 { color: #FFF8F2; }
.tr-g-berry .tr-h2 em { color: #FFDCC6; }
.tr-h3 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(20px, 1.6vw, 25px);
    line-height: 1.2;
    letter-spacing: -0.01em;
    color: #3A1626;
    text-wrap: balance;
}

/* ── Words ── */
.tr-lede {
    margin: 0;
    max-width: 60ch;
    font-size: clamp(16px, 1.1vw, 18px);
    line-height: 1.6;
    color: #4E3440;
}
.tr-prose {
    max-width: 68ch;
    font-size: 16px;
    line-height: 1.72;
    color: #4E3440;
}
.tr-prose > * { margin: 0; }
.tr-prose > * + * { margin-top: 14px; }
.tr-prose strong { font-weight: 700; color: #3A1626; }
.tr-muted { color: #74505F; }
.tr-g-berry .tr-prose { color: #FFF8F2; }
.tr-g-berry .tr-prose strong { color: #FFFFFF; }

/* ── Links in running words: never underlined (owner, 2026-12-09). The link
   colour and a heavier weight tell a link from the words around it; on the
   berry band the link takes the apricot of the heading's coloured word. ── */
.tr-link {
    color: #B8185F;
    font-weight: 600;
    text-decoration: none;
    transition: color 0.15s ease;
}
.tr-link:hover { color: #9C134F; }
.tr-link:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; border-radius: 4px; }
.tr-g-berry .tr-link { color: #FFDCC6; }
.tr-g-berry .tr-link:hover { color: #FFFFFF; }
.tr-g-berry .tr-link:focus-visible { outline-color: #FFF8F2; }

/* ── Buttons: the berry pill and the quiet white pill ── */
.tr-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 52px;
    box-sizing: border-box;
    padding: 0 26px;
    border: 0;
    border-radius: 999px;
    background: #B8185F;
    color: #FFFFFF;
    font-family: inherit;
    font-size: 16.5px;
    font-weight: 700;
    line-height: 1.2;
    text-decoration: none;
    cursor: pointer;
    box-shadow: var(--be-shadow-button);
    transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}
.tr-btn:hover { background: #9C134F; transform: translateY(-2px); }
.tr-btn:active { transform: translateY(2px); box-shadow: 0 1px 0 #7E0F40, 0 6px 14px rgba(184, 24, 95, 0.14); }
.tr-btn:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.tr-btn-quiet {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 52px;
    box-sizing: border-box;
    padding: 0 24px;
    border: 1px solid #EADBD3;
    border-radius: 999px;
    background: #FFFFFF;
    color: #3A1626;
    font-family: inherit;
    font-size: 16.5px;
    font-weight: 700;
    line-height: 1.2;
    text-decoration: none;
    transition: transform 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.tr-btn-quiet:hover { border-color: #B8185F; color: #B8185F; transform: translateY(-2px); }
.tr-btn-quiet:active { transform: translateY(1px); }
.tr-btn-quiet:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
/* buttons-arrow-nudge: the arrow leans forward while the button is pointed at,
   and an arrow that points down the page (a jump to a band) steps down. */
.tr-btn__arrow { display: inline-flex; transition: transform 0.18s ease; }
.tr-btn:hover .tr-btn__arrow, .tr-btn-quiet:hover .tr-btn__arrow { transform: translateX(3px); }
.tr-btn:hover .tr-btn__arrow--down, .tr-btn-quiet:hover .tr-btn__arrow--down { transform: translateY(3px); }

/* ── Row links: words on a hairline, an arrow in a circle that turns ── */
.tr-rows { list-style: none; margin: 0; padding: 0; border-bottom: 1px solid #EADBD3; }
.tr-rows > li { border-top: 1px solid #EADBD3; }
.tr-g-leaftint .tr-rows, .tr-g-leaftint .tr-rows > li { border-color: #B7D6C2; }
.tr-g-blush .tr-rows, .tr-g-blush .tr-rows > li { border-color: #F0C6D6; }
.tr-g-apricot .tr-rows, .tr-g-apricot .tr-rows > li { border-color: #F2BC9C; }
.tr-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    min-height: 66px;
    box-sizing: border-box;
    padding: 12px 0;
    color: #3A1626;
    text-decoration: none;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(19px, 1.5vw, 22px);
    line-height: 1.25;
    transition: color 0.15s ease;
}
.tr-row:hover { color: #9C134F; }
.tr-row:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; border-radius: 12px; }
.tr-go {
    flex: 0 0 auto;
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: #FBE3EC;
    color: #B8185F;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
}
.tr-g-blush .tr-go, .tr-g-leaftint .tr-go, .tr-g-apricot .tr-go { background: #FFFFFF; }
a:hover .tr-go, a:focus-visible .tr-go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }

/* ── Mats: a drawing of the icon family on a palette colour, in a shape.
   A page sizes its mats at 112 pixels wide or less, so the drawing, a
   little over half the mat, stays at 65 pixels or less. ── */
.tr-mat {
    position: relative;
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
}
.tr-mat svg { width: 58%; height: auto; aspect-ratio: 1 / 1; }
/* A speech bubble: a circle with one corner left nearly square. */
.tr-mat--bubble { border-radius: 50% 50% 50% 12%; }
/* A true arch on a 4:5 box: the dome is half the width tall (V = 40%). */
.tr-mat--arch { aspect-ratio: 4 / 5; border-radius: 50% 50% 24px 24px / 40% 40% 24px 24px; }

/* ── Entrances on scroll: words rise, pictures fade ── */
@media (prefers-reduced-motion: no-preference) {
    @supports (animation-timeline: view()) {
        .tr-rise {
            animation: tr-rise linear both;
            animation-timeline: view();
            animation-range: entry 0% entry 60%;
        }
        .tr-fade {
            animation: tr-fade linear both;
            animation-timeline: view();
            animation-range: entry 0% entry 60%;
        }
    }
}
@keyframes tr-rise { from { opacity: 0; transform: translateY(24px); } }
@keyframes tr-fade { from { opacity: 0; } }

@media (max-width: 760px) {
    .tr-row { min-height: 58px; font-size: 18.5px; }
    .tr-go { width: 38px; height: 38px; }
}
@media (prefers-reduced-motion: reduce) {
    .tr-btn, .tr-btn-quiet, .tr-btn__arrow, .tr-go, .tr-row, .tr-link { transition: none; }
    .tr-btn:hover, .tr-btn:active, .tr-btn-quiet:hover, .tr-btn-quiet:active,
    .tr-btn:hover .tr-btn__arrow, .tr-btn-quiet:hover .tr-btn__arrow,
    .tr-btn:hover .tr-btn__arrow--down, .tr-btn-quiet:hover .tr-btn__arrow--down,
    a:hover .tr-go, a:focus-visible .tr-go { transform: none; }
}
/* Paper: no entrance, and the berry band's cream words turn to ink, because
   a printer drops the band's colour and would leave them blank. */
@media print {
    .tr-rise, .tr-fade { animation: none !important; }
    .tr-band { padding-top: 28px; padding-bottom: 28px; }
    .tr-g-berry, .tr-g-berry .tr-h2, .tr-g-berry .tr-h2 em, .tr-g-berry .tr-prose,
    .tr-g-berry .tr-prose strong, .tr-g-berry .tr-link { color: #3A1626 !important; }
}
`;
